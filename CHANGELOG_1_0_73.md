# DOGMA 1.0.73 — HappyWan motion repair

API Platform now uses the existing **Correggi scatti** switch for HappyWan and HappyWan Prime. The setting applies to Reference, Edit, Extend and First / Last frame. Leave it off to save the generated clip alone.

With the switch on, DOGMA keeps the original and writes a second MP4. It checks each shot separately for repeated frames paired with jumps and for recurring motion gaps with a drifting interval. It uses optical flow for small, well-tracked shifts and the existing RIFE 4.26 model for other corrections. No new API generation is sent. The HappyWan path leaves framing alone.

The output keeps frame count, timestamps, size and any audio tracks. When there is insufficient evidence or the motion check fails to confirm improvement, the second copy stays unchanged. As with other interpolation, check fine moving details and occlusions before delivery.

Update DOGMA Nodes through ComfyUI Manager, restart ComfyUI and reload the page. Existing workflows and SR11 nodes remain compatible.
