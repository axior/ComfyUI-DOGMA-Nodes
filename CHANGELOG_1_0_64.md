# DOGMA 1.0.64 — Nano Banana 3

- Add Nano Banana 3 to the existing Nanobanana MODEL selector using the native GeminiNanoBanana3 partner API node. Keep Nano Banana Pro / Nano Banana 2 and preserve the model and parameters saved in existing workflows.
- Expose the native 1K, 2K, 4K, 8K and Custom resolution modes, aspect ratios, background transparency, thinking level, response modalities and system prompt. Custom dimensions follow the native limits without treating widget increments as divisibility constraints.
- Send up to 14 reference images through separate native inputs, retaining each reference's size and DOGMA preparation settings. Preserve quantities, Run xN, native pricing and authentication.
- Save all returned image batches in one library record, including different sizes and alpha channels; preserve metadata, project/scene folders and portable workspace sidecars.
- Keep image/video ordering, HappyWan, Seedance and the video repair pipeline unchanged. Existing workflow files remain valid.

This integration covers image generation/editing through GeminiNanoBanana3. The separate GeminiNanoBanana3SVG layered-vector workflow is not part of this release.
Requires a ComfyUI version containing GeminiNanoBanana3, already present in the tested installation. Verified with native schemas/execution (network mocked), native PNG saving and UI interaction. No paid generation during verification.
