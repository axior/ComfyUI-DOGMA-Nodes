# DOGMA Nodes 1.0.7 — one VLM load per image list

Use workflow V56.19. DOGMAVLMListV568 owns one ModernVLM worker per ordered image list, reuses its model sequentially, and clears its private model handle in a finally block. This removes the repeated reload/quantization caused by ordinary Comfy list mapping with unload_after=True. It does not retain a separate model cache per graph node. Empty lists load nothing; mismatched prompts fail before loading. Progress and per-image elapsed times are logged. Cancellation is checked before/after each image; an already-running ModernVLM generation must return before the next check.

All 16 list-fed audit/caption nodes use the adapter. The single-image planner retains its ordinary unload behavior. Audit reasons are capped at 32 tokens and requested in six words. File selectors, diffusion settings, candidate counts and segmentation parameters are preserved. Requires the existing comfyui_vlm_nodes ModernVLM with clear_model API; no additional models. Publish this release, update DOGMA via Manager, restart ComfyUI, and load V56.19.

59 CPU regression tests passed. Frontend import/export and graph wiring validated offline. No GPU benchmark or visual generation has been performed on the pod; further hardware/quantization bottlenecks remain possible.

# DOGMA Nodes 1.0.6 — instance review and local recovery

Workflow V56.18 keeps the supplied SimplePod model filenames and uses KJNodes for explicit memory cleanup. ModernVLM retains its own private-model lifecycle. Update through ComfyUI-Manager after this release is available in the Registry.

Phase 3 detects raw SAM masks with paired boxes, removes speckles without growing ownership, reviews each candidate separately, and searches four overlapping local views to recover missed targets. Valid detections survive rejection of unrelated candidates. Duplicate detections and cross-category overlaps are removed. Captions describe actual crops. Inactive slots do not execute caption or diffusion; a selected visible category with no verified masks after both searches raises an explicit diagnostic instead of silently returning an empty result.

This adds CPU-tested processing and workflow wiring; actual segmentation quality and GPU runtime still require validation on the user's pod. SAM/Qwen can fail. Instance-level review and local search require more analysis than a single category-wide verdict.

# DOGMA Nodes 1.0.5 — Phase 3 mask and caption correction

New opt-in V566 nodes provide per-crop declarative prompts, SAM box ownership cleanup, per-category visual audits, masked img2img latent encoding, and distance-feathered compositing with low-frequency color protection. Existing node IDs retain their behaviour. Use the DOGMA V56.17 workflow. CPU regression tests: `python tests/run.py` (requires pytest).

# DOGMA Nodes

Custom ComfyUI nodes for DOGMA AI video workflows.

## Nodes

### WAN VACE Keyframe Control Prep

Category:

```text
video/WAN VACE
```

This node prepares a WAN VACE control video and control mask video from:

```text
video             IMAGE batch
mask_video        IMAGE batch
reference_frames  IMAGE batch
keyframe_indices  STRING
```

It replaces selected video frames with the corresponding reference frames, turns the mask fully black at those same frames, and pads the result to a WAN VACE-compatible frame count.

WAN VACE expects frame counts in the form:

```text
4n + 1
```

So the node pads the sequence by duplicating frames at the beginning and end, symmetrically, with preference for the beginning when the padding count is odd.

`keyframe_indices` supports comma, space, or semicolon separated values.

Examples:

```text
start, 25, end
0 24 48
first; 32; last
```

Indexing is **0-based**.

```text
0 = first frame
24 = 25th frame
end = last frame
```

Outputs:

```text
control_video       IMAGE batch
control_mask_video  IMAGE batch
frame_count         INT
padding_info        WANVACE_PAD_INFO
```

### WAN VACE Remove Added Padding

Category:

```text
video/WAN VACE
```

This node removes the replicated start/end frames that were added by **WAN VACE Keyframe Control Prep**.

Use it after WAN VACE generation when a later crop-and-stitch step needs the generated video to return to the original unpadded frame count.

Inputs:

```text
video         IMAGE batch
padding_info  WANVACE_PAD_INFO
```

Output:

```text
video        IMAGE batch
frame_count  INT
```

Typical use:

```text
WAN VACE Keyframe Control Prep → padding_info
WAN generated video            → WAN VACE Remove Added Padding
```

### DOGMA Sampler Select

Category:

```text
sampling/custom_sampling/samplers
```

This node returns a DOGMA sampler as a `SAMPLER` object. Use it with `SamplerCustomAdvanced` and any `SIGMAS` source, including custom hand-drawn sigma curves.

The same DOGMA samplers are also registered into normal ComfyUI sampler menus after restart, so they can appear in ordinary `KSampler`, `KSampler Advanced`, and `KSamplerSelect` dropdowns.

Available samplers:

| Sampler | Intended use | Approximate model calls |
|---|---|---:|
| `DOGMA_klein_distilled_REBUILD` | T2I, strong edit, heavily damaged upscale tile | `2 × non-final steps + 1` |
| `DOGMA_klein_distilled_BALANCED` | General T2I / i2i / edit | `2 × non-final steps + 1` |
| `DOGMA_klein_distilled_DETAIL` | Soft edit, good upscale tile, fine reconstruction | `3 × non-final steps + 1` |
| `DOGMA_klein_basemodel_REBUILD` | Fast strong reconstruction, bad source anatomy or structure | `1 × steps` |
| `DOGMA_klein_basemodel_BALANCED` | General base-model work with selective correction | Usually `1.2-1.35 × steps` |
| `DOGMA_klein_basemodel_DETAIL` | Soft edit and upscale refinement; extra work at low sigma | Usually `1.4-1.5 × steps` |

These are experimental ODE samplers designed around **FLUX.2 Klein 9B** workflows: three for the 4-6 step distilled model and three for the 20-50 step base model. No LoRA is included or required.

## Install

Install through ComfyUI Manager as **DOGMA Nodes**, or with:

```text
comfy node install comfyui-dogma-nodes
```

## Notes

The nodes use only PyTorch and ComfyUI's built-in sampler APIs. No extra Python dependencies are required.


## HDR finishing (DOGMA Nodes 1.0.51)

The HDR master workflow uses the same DOGMA Nodes Manager package on Windows and Linux.
`DOGMAHDRColorChunkedV1`, `DOGMAHDRCheckpointV1`, and `DOGMAHDRSaveStreamingV1`
require ComfyUI 0.45.0 or later. Update the existing package; no separate HDR pack
or installer is required. Existing H3 workflows and node identifiers are unchanged.

The master is a 3840x2160 ACEScg RGB HALF EXR sequence (ZIP lossless, AP1/D60).
The optional MOV is ProRes 4444 HLG / BT.2020 with 10-bit 4:4:4 encoder input
and original PCM24 audio; the EXR sequence is the 16-bit floating-point master.
Finishing is sequential per frame, but native VAE decode still returns a complete batch.
Output is under the actual Comfy output folder in `DOGMA_HDR_4K/master_XXXXX/`.

The checkpoint is saved before decode in `DOGMA_HDR_4K/checkpoints/`.
To recover an interrupted export, keep the same source loaded and enter the saved
`.latent` path (relative to Comfy output) in `resume_from`; leave it empty for a new generation.
Do not use `--fp16-intermediates` for the HDR master path.


## HDR controls (DOGMA Nodes 1.0.52 / workflow V4)

Choose everything in the main settings node: final resolution, source colour,
EXR master colour, optional MOV transfer, seed, output directory/prefix.
The model's internal ACEScct conversion is automatic and is separate from the
linear ACEScg/Rec.709 EXR output and BT.2020 HLG/PQ MOV delivery.

Original resolution means native source canvas (aligned internally to LTX),
single-stage eight-step HDR generation and exact original output dimensions.
The latent upsampler and second stage are skipped through a lazy selector.
4K retains the official eight-plus-three two-stage path and UHD final geometry.
Source transfer must match the source's export; sRGB and Rec.709 gamma 2.4 are
different choices. EXRs remain linear 16-bit float; selecting a MOV transfer
does not change the EXR master or the model's working encoding.
The single visible settings group contains independent generation and delivery
producers. Delivery-only changes reuse the model branch while Comfy's relevant
cache is available; this is not persistent recovery across server restarts.


## API Platform V2 / 1.0.54

Open DOGMA_API_PLATFORM_V2.json and press APRI DOGMA / API PLATFORM.
Quantity creates independent native asynchronous partner-node branches inside
one prompt, with a distinct seed per request. Provider limits still apply.
The original graphs are retained but inactive; use Run in the DOGMA panel.
Includes image/video references, per-reference preparation, Seedance video,
project library, workspace copies, Comfy credits/pricing and zoom comparison.
Existing DOGMA and H3 workflows keep their identifiers.


## API Platform V3 / 1.0.55
Open DOGMA_API_PLATFORM_V3.json: one launcher node. The panel appears before asynchronous initialization. Folder navigation stays in the browser. Stop cancels DOGMA jobs; provider billing for already completed work still applies. Remaining time is an estimate from completed jobs when available.


## API Platform V4 / 1.0.56
Open DOGMA_API_PLATFORM_V4.json: one launcher node. The panel appears before asynchronous initialization. Folder navigation stays in the browser. Stop cancels DOGMA jobs; provider billing for already completed work still applies. Remaining time is an estimate from completed jobs when available.


## API Platform V5 / 1.0.57 — selective video repair

Enable **Correggi scatti** in Video to save both the original and `_FIX.mp4`. Both Ref → Video and First / Last frame use the same local repair. The setting does not change paid API inputs, quantities or seeds. A verified unchanged copy is produced when no reliable problem is detected. If processing fails or is stopped, the original remains available and the panel shows a warning.

The detector operates on small previews; RIFE reconstructs only selected frames at source resolution. Reliable pans with repeated jumps may additionally receive small camera translations, capped at 0.4% of width/height. This extends a thin edge strip by reflection instead of cropping or zooming. Camera refinement and interpolation share one encoding pass. Clean clips, poorly tracked shots, zooms and reversing camera paths are not stabilized. Frame count, timestamps, source bit depth and audio packet identity are checked before accepting the second file. A motion-based quality gate is an additional check, not a guarantee against every possible visual artifact. The method is independent of source fps and has no fixed clip-duration setting; processing time and memory grow with frame count and resolution. It does not impose 24 fps. CUDA and NVIDIA video encoding provide the fast path; CPU/software fallback is slower. First use includes model download and GPU initialization. No video is uploaded to another service. Generative deformations or newly invented content cannot be reliably restored by a cadence repair.

RIFE 4.26 code/weights: https://github.com/hzwer/Practical-RIFE (MIT; LICENSE_RIFE.txt). Verified weights are automatically cached under `models/DOGMA/rife`. Architecture derived from the official model archive, revision `01fdc7e97404120c243c3ea7b427046e5dc7643e`. DOGMA motion detection, timestamp planning and integration are separate from RIFE inference. No other ComfyUI interpolation extension is required.


## Standalone Seedance fix / 1.0.58

`Load Video → DOGMA / Fix video Seedance → Save Video` uses only the generated video. No original footage, API generation, credentials or credits are needed. The node reuses the unchanged 1.0.57 repair engine and its cached RIFE weights. Progress and a short result message are reported in ComfyUI. Clips without confidently detected stutter are returned unchanged; a rejected correction is explicitly reported as unchanged.

Use MP4 and codec **auto** in Save Video to preserve the corrected stream without another encoding pass. The supplied standalone workflow writes to `output/DOGMA/SeedanceFix/Seedance_FIX_*.mp4`. Duration, fps, frame timestamps, dimensions, color depth and audio are checked by the repair engine. The uploaded source is not overwritten. The fix runs outside the async event loop; Stop cancels processing and removes that attempt's partial files. Intermediate output and diagnostics live in ComfyUI's temp directory, so cached results can be saved again without repeating inference.

Existing API Platform, H3 and HDR workflows remain compatible. The same package supports Windows and the pod. No extra node pack is required.


## Correggi scatti: precise MP4 timing / 1.0.59

Fix the shared repair encoder used by API Platform's **Correggi scatti** switch and the standalone Seedance fix node. MP4's default 1000 Hz movie clock could truncate fractional-second clip ends and trigger "La durata del file corretto è cambiata", even with every frame and timestamp intact. For example, a 457-frame, 24 fps clip was rejected because the reported duration differed by eight video-clock ticks.

Both the NVIDIA and software encoder now use the source video's time base for the MP4 movie and video track clocks. The strict checks on frame count, timestamps, duration, fps, dimensions, color depth and copied audio remain in place. This changes only the container timing; motion analysis, interpolation, quality gates and correction settings are unchanged. It adds no interpolation or encoding pass.

When enabled, API Platform saves the generated original and a second locally processed copy in the existing project/scene workspace. Turning the switch off skips repair. Stop and real processing errors retain the original and report the outcome; an unsuccessful correction is never presented as repaired. Existing workflows and node IDs are compatible, with no new dependencies and the same code on Windows and the pod.


## Compare controls and sidebar alignment / 1.0.60

API Platform now has a compact **Compare** switch next to **Mostra errori** in the gallery filters and at the right of the enlarged image toolbar. Both controls share one saved session preference. OFF removes the original/reference overlay and divider immediately; ON enables the existing pointer comparison. Existing sessions default to ON. Selecting an explicit A/B pair still opens the comparison automatically and enables Compare. The enlarged-image switch is unavailable when there is no second image to compare.

The extra left inset below the Image/Video tabs is removed from the controls and Image Edit row. References, prompt, filename/workspace and model sections now align with the left edge of the tabs; their existing right edge is preserved. Works in Image and Video mode. Existing node IDs, generation behavior, video repair and workflow JSON are unchanged.


## Drag to reorder models / 1.0.61

Drag an existing model heading up or down to change the order of the blocks under **MODELS**. The order is saved with the session/workflow, including when switching between Image and Video. No new buttons or drag handles are added. A normal click still expands or collapses the model; switches, quantities and parameters keep their usual behavior. Drag near the sidebar edge to scroll, or release outside the list / press Escape to cancel.

The visible switches in model headings, Image Edit, the date row and video repair align with the left edge of the Image/Video tabs and section dividers. Their existing click targets and text positions are preserved; switches inside reference thumbnails and parameter fields keep their own inset.

Generation quantities and seeds, API execution, video repair behavior and existing workflow identifiers remain unchanged. Previous workflows load with their original model order.


## Seedream Custom dimensions and reference replacement / 1.0.62

Seedream Custom dimensions such as **2816 × 1485** are submitted exactly as entered. The previous DOGMA check incorrectly treated the native widget's increment of 2 as a mandatory divisibility rule. Selecting a size preset now validates that preset, rather than the unused Custom values. Current Seedream pixel-count and aspect-ratio limits are checked before submission; errors identify and reveal the affected fields. Correcting a value allows Run to be retried without reopening Comfy. Submission cleanup also restores the queue hooks and releases the DOGMA lock after preparation or queue failures. No automatic retries or dimension rounding are introduced.

Drop an image or video file directly on an existing reference thumbnail to replace that slot. Drops elsewhere keep adding references. If multiple files are dropped onto a thumbnail, the first replaces it and the remaining files are added. Replacement preserves position, enabled state, modes and First/Last role; old masks, crops and previews are discarded because they belong to the previous file. A failed upload leaves the old reference intact. Image-only modes still reject video, and First/Last mode still permits at most two images.

Existing workflow JSON, model ordering, compare controls and video-repair behavior remain unchanged.


## HappyWan / 1.0.63

- Add HappyWan below Seedance in Video. Drag either model heading to reorder; persist the order independently of image-model order. Existing workflows gain HappyWan disabled by default.
- Use official Comfy partner nodes for text/reference to video, first/last frames, video edit and video extend; expose native HappyWan and HappyWan Prime parameters.
- Accept image, video and audio references. Edit uses the first enabled video as its source; subsequent videos are numbered from @Video2. Extend accepts one source video and returns the new portion, matching the native node.
- Preserve native parameter values, Run xN, per-model quantity, distinct rerun seeds, output folders/metadata, library filters and the existing Comfy authentication/billing path.
- Keep Seedance stutter repair restricted to Seedance outputs. No provider keys or additional inference dependencies are introduced.

Requires ComfyUI Nightly with HappyWan nodes (merged December 7, 2026). Verified against commit 875fe0f451880f1ea51a75fea0f2e830505c1f1e. No paid generation during verification.


## Nano Banana 3 / 1.0.64

- Add Nano Banana 3 to the existing Nanobanana MODEL selector using the native GeminiNanoBanana3 partner API node. Keep Nano Banana Pro / Nano Banana 2 and preserve the model and parameters saved in existing workflows.
- Expose the native 1K, 2K, 4K, 8K and Custom resolution modes, aspect ratios, background transparency, thinking level, response modalities and system prompt. Custom dimensions follow the native limits without treating widget increments as divisibility constraints.
- Send up to 14 reference images through separate native inputs, retaining each reference's size and DOGMA preparation settings. Preserve quantities, Run xN, native pricing and authentication.
- Save all returned image batches in one library record, including different sizes and alpha channels; preserve metadata, project/scene folders and portable workspace sidecars.
- Keep image/video ordering, HappyWan, Seedance and the video repair pipeline unchanged. Existing workflow files remain valid.

This integration covers image generation/editing through GeminiNanoBanana3. The separate GeminiNanoBanana3SVG layered-vector workflow is not part of this release.
Requires a ComfyUI version containing GeminiNanoBanana3, already present in the tested installation. Verified with native schemas/execution (network mocked), native PNG saving and UI interaction. No paid generation during verification.


## HappyWan preparation / 1.0.65

- Prepare videos before submitting a paid generation. HappyWan inputs below 24 fps get a cached 24 fps copy; inputs above 60 fps get a 60 fps copy. Valid rates including 29.97 stay unchanged. Keep the original file/reference and use the copy only for HappyWan, including mixed HappyWan/Seedance batches.
- Preserve dimensions and audio timing. Convert video with H.264 CRF 16; copy compatible audio, encode other audio as AAC. Frame-rate conversion changes frame sampling, never playback speed; duration can differ by at most one target frame. No interpolation or Seedance motion repair is applied.
- Validate HappyWan input duration, dimensions, aspect ratio and total video duration before queueing. Media reading/conversion runs in bounded subprocesses outside the Comfy execution queue and is cancellable. Reuse verified cached copies and show a small conversion notice in the job and saved metadata.
- Reconcile pending/running/error/interrupted jobs against the actual Comfy queue and history. Recover execution_error records even when completed=false. A Stop acknowledgement stays 'Interruzione in corso' until confirmed; do not enqueue behind an unconfirmed Stop. Clear stale jobs after server restart instead of leaving infinite loading cards.
- Automatic source/output video comparison for HappyWan Edit and explicit Seedance Edit. Save the original source with each output, use the existing Compare switch and hover divider in gallery and viewer, synchronize playback/seek/pause by time, and mute the source to avoid duplicate audio. Recover the source of older edits from available Comfy history without regenerating them. Missing sources fall back to normal playback. Reference and Extend tasks do not assume a one-to-one edit comparison.
- Preserve all node identifiers, model settings and existing workflows. No local installation or Comfy core modification. Add imageio-ffmpeg dependency for the same conversion path on Windows and pods.

Tested with real video/audio conversions, simulated queue/error/Stop/retry sequences, and browser playback of a real HappyWan edit and its source: gallery divider, viewer divider, Compare toggle, seek and cleanup. No paid generation launched by these tests. This prevents invalid input and stale UI state from blocking DOGMA; it cannot guarantee recovery from every upstream service or Comfy core failure.


## DOGMA 1.0.66 — Conversion notice placement

Keep the HappyWan video conversion notice only in the gray status line above the gallery. Remove its duplicate orange text from both pending and completed output cards. Conversion, saved metadata, comparison and generation behavior are unchanged. Existing workflows remain compatible.


## DOGMA 1.0.67 — Reference ordering and gallery navigation

Drag an existing reference thumbnail to change its position in the reference list. The saved order is used by generation; disabled references, masks, crop settings, hidden modes and First/Last frame roles remain attached to their own reference. Interactive controls keep their normal behavior, external file drops still replace a reference, and dropping outside the list cancels the reorder. No additional drag handle is added.

The gallery viewer now has previous/next arrows and Left/Right keyboard navigation. Navigation follows the filtered gallery order, includes individual files in multi-output results, and skips cards without media. It updates the same dialog, resets image fit, refreshes the comparison source and tools, and disposes video playback and comparison resources when changing items. Keyboard navigation leaves text fields, zoom inputs and timeline sliders available for editing. Reference previews and explicit A/B comparison keep their separate behavior.

Existing workflows remain compatible. No balance-reader or model changes are included.


## DOGMA 1.0.68 — FLUX 3.1 Video and image download recovery

FLUX 3.1 Video joins the reorderable video list after HappyWan, disabled by default. Existing workflows and custom model orders are retained. The official ComfyUI BFL video nodes are required. Ref → Video uses text alone when there are no active references, or up to eight images, videos and audio files in total. First / Last frame uses a single First frame. The first active video is available for comparison. Controls and pricing use the native node definitions.

Each generation card now tracks the API node and save node separately. Estimated elapsed time does not select the phase. For image branches submitted from this version, compatible ComfyUI installations guard native result file downloads. Each GET has a 45-second deadline, one automatic retry and a 30-second opportunity to request one final download from the same response. Stop cancels the wait. The retry never resubmits the generation. URLs and credentials are excluded from the retry action. Inline images, API queueing, generation, decoding and local disk writes are outside this download deadline.

Use the current workflow. Install DOGMA through Manager and restart ComfyUI.


## DOGMA 1.0.69 — FLUX 3.1 Video cadence repair and output audio

Correggi scatti now covers FLUX 3.1 Video and Seedance. A FLUX pass compares feature travel with its local trajectory, looks for a repeated gap within each shot and retimes small windows with RIFE. It preserves presentation times, duration, dimensions and the selected audio. No fixed 24-frame assumption. An unconfirmed pattern leaves the second copy unchanged. Quality checks can reject the repair. Keep the original and inspect the comparison on occlusions, rapid moves and cuts.

The FLUX model has an AUDIO OUTPUT switch, on for existing workflows. Turning it off removes the generated audio locally before the two copies are saved. It does not change the provider's cost, reference audio or generation request. If track removal fails the original is retained with a warning. Keep the existing workflow, update DOGMA Nodes through Manager, restart ComfyUI and reload the page.


## DOGMA 1.0.70 — FLUX 3.1 silent video output

With AUDIO OUTPUT off, DOGMA now removes audio in a private folder before saving the MP4 or starting motion repair. This avoids replacing a file already opened by another application on Windows. The node verifies that the output contains no audio and that the compressed video and timing are preserved. It can use either FFmpeg or PyAV. When verification fails, the original is kept with a warning and diagnostics in the ComfyUI log.

The existing workflow and generation settings are unchanged. Update DOGMA Nodes through ComfyUI Manager and restart ComfyUI.


## DOGMA 1.0.71 — Seedream 5.5 preset validation

API Platform accepts the presets advertised by the selected ComfyUI Seedream model, including 3504 × 2336 (3:2) on 4K-capable 5.5 nodes. Custom sizes support up to 8,294,400 pixels with this node. Older 5.5 installations and 5.0 Pro/Flash keep their lower limits.

Width and height appear when Custom is selected. Switching to a preset preserves the last manual size in the workflow. Only the outgoing generation inputs are normalized to keep unused fields from causing a validation error.

Update DOGMA Nodes through ComfyUI Manager, restart ComfyUI and reload the page. Existing workflows remain compatible.

## DOGMA 1.0.73 — HappyWan motion repair

API Platform now uses the existing **Correggi scatti** switch for HappyWan and HappyWan Prime. The setting applies to Reference, Edit, Extend and First / Last frame. Leave it off to save the generated clip alone.

With the switch on, DOGMA keeps the original and writes a second MP4. It checks each shot separately for repeated frames paired with jumps and for recurring motion gaps with a drifting interval. It uses optical flow for small, well-tracked shifts and the existing RIFE 4.26 model for other corrections. No new API generation is sent. The HappyWan path leaves framing alone.

The output keeps frame count, timestamps, size and any audio tracks. When there is insufficient evidence or the motion check fails to confirm improvement, the second copy stays unchanged. As with other interpolation, check fine moving details and occlusions before delivery.

Update DOGMA Nodes through ComfyUI Manager, restart ComfyUI and reload the page. Existing workflows and SR11 nodes remain compatible.

## DOGMA 1.0.74 — Viewer timestamps and A/B video wipe

The enlarged viewer shows the local completion date and time beside each generated filename. Both timestamps remain visible in A/B mode. Older records with only a start time are marked as Avvio. Records without timing information show only their filename.

Choose A/B on two video results, then select **Affiancati** or **Barra**. Move the pointer across the video to reveal A on the left and B on the right. You can also focus the divider and use the left and right arrow keys. The divider holds its position when the pointer leaves.

Changing the layout keeps both videos at the same playback position. The shorter video holds its final frame after it ends. The last layout is remembered while API Platform stays open. Single edits retain their original reference comparison.

Update DOGMA Nodes through ComfyUI Manager, restart ComfyUI and reload the page. Existing workflows remain compatible.
