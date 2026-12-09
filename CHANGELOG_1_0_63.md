# DOGMA 1.0.63 — HappyWan

- Add HappyWan below Seedance in Video. Drag either model heading to reorder; persist the order independently of image-model order. Existing workflows gain HappyWan disabled by default.
- Use official Comfy partner nodes for text/reference to video, first/last frames, video edit and video extend; expose native HappyWan and HappyWan Prime parameters.
- Accept image, video and audio references. Edit uses the first enabled video as its source; subsequent videos are numbered from @Video2. Extend accepts one source video and returns the new portion, matching the native node.
- Preserve native parameter values, Run xN, per-model quantity, distinct rerun seeds, output folders/metadata, library filters and the existing Comfy authentication/billing path.
- Keep Seedance stutter repair restricted to Seedance outputs. No provider keys or additional inference dependencies are introduced.

Requires ComfyUI Nightly with HappyWan nodes (merged December 7, 2026). Verified against commit 875fe0f451880f1ea51a75fea0f2e830505c1f1e. No paid generation during verification.
