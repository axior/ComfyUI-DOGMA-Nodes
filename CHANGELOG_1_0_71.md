# DOGMA 1.0.71 — Seedream 5.5 preset validation

API Platform accepts the presets advertised by the selected ComfyUI Seedream model, including 3504 × 2336 (3:2) on 4K-capable 5.5 nodes. Custom sizes support up to 8,294,400 pixels with this node. Older 5.5 installations and 5.0 Pro/Flash keep their lower limits.

Width and height appear when Custom is selected. Switching to a preset preserves the last manual size in the workflow. Only the outgoing generation inputs are normalized to keep unused fields from causing a validation error.

Update DOGMA Nodes through ComfyUI Manager, restart ComfyUI and reload the page. Existing workflows remain compatible.
