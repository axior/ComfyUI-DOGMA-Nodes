# DOGMA Nodes 1.0.72 | SR11

Three nodes in DOGMA/SR11, with the original workflow IDs.
- DOGMASR11Serie expands the bundled 160-node graph for a single square 860 px image.
- DOGMASR11Intermedio reproduces the 8-bit RGB conversion between passes.
- DOGMASR11Ricomponi stitches the overlapping 1024 px tiles and protects the silhouette.

Update DOGMA Nodes in ComfyUI Manager and restart ComfyUI. Disable any separate
dogma_sr11 installation to avoid duplicate IDs. Existing SR11 workflows remain compatible.
The preset targets architecture on a uniform light background. Disable profilo for other backgrounds.

The compact node also uses DOGMAEvidenceGateV381, current ComfyUI core nodes and
external nodes from basic_data_handling, comfyui-cv, comfyui_essentials,
comfyui_layerstyle, ComfyUI-NKD-Basic-Tools, comfyui-easy-use and comfyui-impact-pack.
Model files referenced by the preset are not included or downloaded.
- SolordZ_MOSS_realism_v1_bf16.safetensors
- flux2-vae.safetensors
- ideogram_4.6_int8_convrot.safetensors
- qwen3.5_9b_w4a8_gptq.safetensors
- qwen3vl_8b_int8_convrot.safetensors
