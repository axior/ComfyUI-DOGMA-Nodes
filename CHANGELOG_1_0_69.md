# DOGMA 1.0.69 — FLUX 3.1 Video cadence repair and output audio

Correggi scatti now covers FLUX 3.1 Video and Seedance. A FLUX pass compares feature travel with its local trajectory, looks for a repeated gap within each shot and retimes small windows with RIFE. It preserves presentation times, duration, dimensions and the selected audio. No fixed 24-frame assumption. An unconfirmed pattern leaves the second copy unchanged. Quality checks can reject the repair. Keep the original and inspect the comparison on occlusions, rapid moves and cuts.

The FLUX model has an AUDIO OUTPUT switch, on for existing workflows. Turning it off removes the generated audio locally before the two copies are saved. It does not change the provider's cost, reference audio or generation request. If track removal fails the original is retained with a warning. Keep the existing workflow, update DOGMA Nodes through Manager, restart ComfyUI and reload the page.
