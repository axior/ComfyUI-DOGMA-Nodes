"""Limit only native image GETs for opted-in DOGMA output branches.

Comfy does not expose a per-prompt download policy. Keep the native generator,
auth, decoder and saver. The shared helper is a pass-through outside a marked
image branch. No URL, credentials or tensor are kept in the retry registry.
"""
import asyncio
import functools
from io import BytesIO
import json
import logging
import secrets
import sys
import threading
import time

_LOG = logging.getLogger(__name__)
_SECONDS = 45
_WINDOW = 30
_WAITING = {}
_LOCK = threading.Lock()
_IMAGES = {'ByteDanceSeedreamNodeV3', 'Flux3ImageNode', 'GeminiImage2Node',
           'GeminiNanoBanana3', 'OpenAIGPTImageNodeV2'}


def _target():
    from comfy_execution.utils import get_executing_context
    from server import PromptServer
    ctx = get_executing_context()
    if not ctx:
        return None
    server = PromptServer.instance
    running, _ = server.prompt_queue.get_current_queue_volatile()
    for row in running:
        if row[1] != ctx.prompt_id:
            continue
        graph, key = row[2], str(ctx.node_id)
        if graph.get(key, {}).get('class_type') not in _IMAGES:
            continue
        for node in graph.values():
            if node.get('class_type') != 'DOGMAAPIImageOutputV2':
                continue
            inputs = node['inputs']
            if inputs.get('images') != [key, 0]:
                continue
            meta = json.loads(inputs['metadata'])
            if meta.get('boundedDownload') is True and str(meta.get('generator')) == key:
                return server, row[3].get('client_id'), ctx.prompt_id, key
    return None


def _notify(target, attempt, **fields):
    server, client, prompt, key = target
    _LOG.info('[DOGMA] Image download prompt=%s node=%s attempt=%s stage=%s',
              prompt, key, attempt, fields.get('stage', 'start'))
    if client:
        try:
            server.send_sync('dogma_image_download', dict(prompt_id=prompt, node=key,
                             attempt=attempt, **fields), client)
        except Exception:
            _LOG.warning('[DOGMA] Download status could not be delivered.')


def request_retry(ticket):
    # The opaque, single-use ticket is delivered to the submitting client only.
    with _LOCK:
        entry = _WAITING.pop(ticket, None)
        if not entry or time.monotonic() >= entry[0]:
            return False
        entry[1].set()
        return True


async def _manual(target, helpers):
    if not target[1]:
        return False
    signal = threading.Event()
    ticket = secrets.token_urlsafe(24)
    deadline = time.monotonic() + _WINDOW
    with _LOCK:
        _WAITING[ticket] = (deadline, signal)
    try:
        _notify(target, 2, stage='waiting', ticket=ticket, seconds=_WINDOW)
        while time.monotonic() < deadline:
            if helpers.is_processing_interrupted():
                raise helpers.ProcessingInterrupted('Task cancelled')
            if signal.is_set():
                return True
            await asyncio.sleep(.2)
        return signal.is_set()
    finally:
        with _LOCK:
            _WAITING.pop(ticket, None)


async def _attempt(original, args, kwargs, seconds, helpers):
    # The native helper translates CancelledError to ProcessingInterrupted.
    # Check the deadline outside the task to distinguish a timeout from Stop.
    task = asyncio.create_task(original(*args, **kwargs))
    deadline = time.monotonic() + seconds
    try:
        while True:
            if helpers.is_processing_interrupted():
                raise helpers.ProcessingInterrupted('Task cancelled')
            left = deadline - time.monotonic()
            if left <= 0:
                raise TimeoutError()
            done, _ = await asyncio.wait([task], timeout=min(.4, left))
            if done:
                return task.result()
    finally:
        if not task.done():
            task.cancel()
            await asyncio.gather(task, return_exceptions=True)


def _guard(original, helpers):
    @functools.wraps(original)
    async def guarded(*args, **kwargs):
        dest = args[1] if len(args) > 1 else kwargs.get('dest')
        try:
            target = _target() if isinstance(dest, BytesIO) else None
        except (AttributeError, KeyError, TypeError, IndexError, ValueError, ImportError):
            target = None
        if not target:
            return await original(*args, **kwargs)
        seconds = min(kwargs.get('timeout') or _SECONDS, _SECONDS)
        options = dict(kwargs, timeout=seconds, max_retries=0)
        for attempt in (1, 2, 3):
            if helpers.is_processing_interrupted():
                raise helpers.ProcessingInterrupted('Task cancelled')
            dest.seek(0)
            dest.truncate(0)
            _notify(target, attempt)
            try:
                result = await _attempt(original, args, options, seconds, helpers)
            except (asyncio.CancelledError, helpers.ProcessingInterrupted):
                raise
            except Exception as exc:
                _LOG.warning('[DOGMA] Image GET failed node=%s attempt=%s cause=%s',
                             target[3], attempt, type(exc).__name__)
                if attempt == 1:
                    await asyncio.sleep(.5)
                    continue
                if attempt == 2 and await _manual(target, helpers):
                    continue
                break
            else:
                _notify(target, attempt, stage='received')
                return result
        raise RuntimeError('Download immagine non riuscito dopo la generazione. '
                           'Nessuna nuova generazione inviata. Run avvia una nuova richiesta a pagamento.') from None
    guarded._dogma_download = True
    return guarded


def install():
    """Install once, lazily after Comfy has registered the partner nodes."""
    try:
        from comfy_api_nodes.util import download_helpers as helpers
        from nodes import NODE_CLASS_MAPPINGS
        if not hasattr(helpers, 'is_processing_interrupted') or not hasattr(helpers, 'ProcessingInterrupted'):
            return False
        with _LOCK:
            original = helpers.download_url_to_bytesio
            if not getattr(original, '_dogma_download', False):
                helpers.download_url_to_bytesio = _guard(original, helpers)
            # OpenAI imports the byte helper directly instead of the tensor helper.
            node = NODE_CLASS_MAPPINGS.get('OpenAIGPTImageNodeV2')
            module = sys.modules.get(getattr(node, '__module__', ''))
            direct = getattr(module, 'download_url_to_bytesio', None)
            if direct and not getattr(direct, '_dogma_download', False):
                module.download_url_to_bytesio = _guard(direct, helpers)
        return True
    except (ImportError, AttributeError):
        return False

