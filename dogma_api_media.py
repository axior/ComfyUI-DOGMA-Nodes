"""Prepare private, cached HappyWan copies before a prompt enters Comfy's queue."""
import hashlib
import json
import math
import os
from pathlib import Path
import subprocess
import sys
import threading
import time
import uuid

_LOCK = threading.Lock()
_PROBE = r'''
import av,json,sys
with av.open(sys.argv[1]) as c:
 s=next(iter(c.streams.video),None)
 if s is None: raise ValueError('Nessuna traccia video')
 fps=float(s.average_rate or 0)
 duration=float(c.duration/av.time_base) if c.duration is not None else float(s.duration*s.time_base) if s.duration is not None else 0
 print(json.dumps(dict(fps=fps,duration=duration,width=s.width,height=s.height,audio=[x.codec_context.name for x in c.streams.audio])))
'''


def _run(args, timeout, cancelled):
    flags = subprocess.CREATE_NO_WINDOW if os.name == 'nt' else 0
    process = subprocess.Popen(args, stdout=subprocess.PIPE, stderr=subprocess.PIPE, creationflags=flags)
    started = time.monotonic()
    try:
        while True:
            if cancelled():
                raise InterruptedError('Preparazione video interrotta.')
            if time.monotonic() - started > timeout:
                raise ValueError('Preparazione video troppo lunga. Nessuna generazione inviata; riprova con un altro file.')
            try:
                out, err = process.communicate(timeout=.2)
                break
            except subprocess.TimeoutExpired:
                continue
        if process.returncode:
            raise ValueError('File video non leggibile o conversione non riuscita. Nessuna generazione inviata.')
        return out
    finally:
        if process.poll() is None:
            process.kill()
            process.communicate()


def probe(path, cancelled=lambda: False):
    try:
        data = json.loads(_run([sys.executable, '-c', _PROBE, str(path)], 15, cancelled))
        if not all(math.isfinite(data[k]) and data[k] > 0 for k in ('fps', 'duration', 'width', 'height')):
            raise ValueError()
        return data
    except (ValueError, KeyError) as exc:
        raise ValueError(f'{Path(path).name}: impossibile leggere fps, durata o dimensioni del video.') from exc


def validate(info, name):
    if not 2 <= info['duration'] <= 45:
        raise ValueError(f'{name}: HappyWan accetta video da 2 a 45 secondi ({info["duration"]:.3f}s).')
    w, h = info['width'], info['height']
    if not 240 <= w <= 4096 or not 240 <= h <= 4096 or max(w, h) > 8 * min(w, h):
        raise ValueError(f'{name}: HappyWan richiede lati da 240 a 4096 px e rapporto massimo 8:1 ({w} × {h}).')


def prepare_happywan(files, input_root, resolve, cancelled=lambda: False):
    if not isinstance(files, list) or not files or len(files) > 10 or any(not isinstance(f, str) for f in files):
        raise ValueError('Elenco video HappyWan non valido.')
    root = Path(input_root).resolve()
    entries = []
    # Validate every input before starting any conversion; the source is never edited.
    for file in files:
        source = Path(resolve(file)).resolve()
        if not source.is_relative_to(root) or not source.is_file():
            raise ValueError('Reference video assente o esterna alla cartella input.')
        info = probe(source, cancelled)
        validate(info, source.name)
        entries.append((file, source, info))
    if sum(info['duration'] for _, _, info in entries) > 45.0001:
        raise ValueError('HappyWan: la durata totale dei video di riferimento supera 45 secondi.')
    results = []
    for file, source, info in entries:
        if cancelled():
            raise InterruptedError('Preparazione video interrotta.')
        target = 24 if info['fps'] < 24 else 60 if info['fps'] > 60 else None
        item = dict(original=file, file=file, fps=info['fps'], converted=False)
        if target is None:
            results.append(item)
            continue
        import imageio_ffmpeg
        stat = source.stat()
        key = hashlib.sha256(f'fps-v1|{source}|{stat.st_size}|{stat.st_mtime_ns}|{target}'.encode()).hexdigest()
        folder = root / 'DOGMA_API' / 'happywan'
        folder.mkdir(parents=True, exist_ok=True)
        destination = folder / f'{key}_{target}fps.mp4'
        while not _LOCK.acquire(timeout=.2):
            if cancelled():
                raise InterruptedError('Preparazione video interrotta.')
        try:
            if destination.is_file():
                try:
                    cached = probe(destination, cancelled)
                    valid_cache = cached['fps'] == target and abs(cached['duration'] - info['duration']) <= 1 / target + .002
                    valid_cache = valid_cache and (cached['width'], cached['height']) == (info['width'], info['height'])
                except ValueError:
                    valid_cache = False
                if not valid_cache:
                    destination.unlink()
            if not destination.is_file():
                temp = folder / f'{key}_{uuid.uuid4().hex}.tmp.mp4'
                try:
                    audio = ['-c:a', 'copy'] if all(c in ('aac', 'mp3', 'alac') for c in info['audio']) else ['-c:a', 'aac', '-b:a', '320k']
                    _run([imageio_ffmpeg.get_ffmpeg_exe(), '-hide_banner', '-loglevel', 'error', '-nostdin', '-y',
                          '-i', str(source), '-map', '0:v:0', '-map', '0:a?', '-map_metadata', '0', '-map_chapters', '-1',
                          '-vf', f'fps=fps={target}:start_time=0:round=near', '-fps_mode', 'cfr',
                          '-c:v', 'libx264', '-preset', 'fast', '-crf', '16', '-pix_fmt',
                          'yuv444p' if info['width'] % 2 or info['height'] % 2 else 'yuv420p', '-threads', '4',
                          *audio, '-t', str(info['duration']), '-movflags', '+faststart', str(temp)], 180, cancelled)
                    converted = probe(temp, cancelled)
                    if converted['fps'] != target or abs(converted['duration'] - info['duration']) > 1 / target + .002:
                        raise ValueError('La conversione non conserva correttamente durata e fps. Nessuna generazione inviata.')
                    if (converted['width'], converted['height']) != (info['width'], info['height']):
                        raise ValueError('Dimensioni della copia convertita non valide.')
                    if temp.stat().st_size > 100 * 1024 * 1024:
                        raise ValueError('La copia convertita supera il limite HappyWan di 100 MB.')
                    # Do not publish a cached copy if the source changed during conversion.
                    current = source.stat()
                    if (current.st_size, current.st_mtime_ns) != (stat.st_size, stat.st_mtime_ns):
                        raise ValueError('Il video è stato modificato durante la preparazione. Premi nuovamente Run.')
                    temp.replace(destination)
                finally:
                    temp.unlink(missing_ok=True)
        finally:
            _LOCK.release()
        item.update(file=destination.relative_to(root).as_posix(), converted=True, fps=target,
                    notice=f'Video convertito a {target} fps per HappyWan · originale invariato ({source.name}).')
        results.append(item)
    return {'videos': results}
