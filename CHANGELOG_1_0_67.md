# DOGMA 1.0.67 — Reference ordering and gallery navigation

Drag an existing reference thumbnail to change its position in the reference list. The saved order is used by generation; disabled references, masks, crop settings, hidden modes and First/Last frame roles remain attached to their own reference. Interactive controls keep their normal behavior, external file drops still replace a reference, and dropping outside the list cancels the reorder. No additional drag handle is added.

The gallery viewer now has previous/next arrows and Left/Right keyboard navigation. Navigation follows the filtered gallery order, includes individual files in multi-output results, and skips cards without media. It updates the same dialog, resets image fit, refreshes the comparison source and tools, and disposes video playback and comparison resources when changing items. Keyboard navigation leaves text fields, zoom inputs and timeline sliders available for editing. Reference previews and explicit A/B comparison keep their separate behavior.

Existing workflows remain compatible. No balance-reader or model changes are included.
