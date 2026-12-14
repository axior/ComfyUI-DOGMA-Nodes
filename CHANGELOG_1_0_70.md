# DOGMA 1.0.70 — FLUX 3.1 silent video output

With AUDIO OUTPUT off, DOGMA now removes audio in a private folder before saving the MP4 or starting motion repair. This avoids replacing a file already opened by another application on Windows. The node verifies that the output contains no audio and that the compressed video and timing are preserved. It can use either FFmpeg or PyAV. When verification fails, the original is kept with a warning and diagnostics in the ComfyUI log.

The existing workflow and generation settings are unchanged. Update DOGMA Nodes through ComfyUI Manager and restart ComfyUI.
