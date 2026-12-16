from .wan_vace_keyframe_prep import WanVACEKeyframeControlPrep, WanVACERemoveAddedPadding
from .dogma_samplers import (
    DOGMASamplerSelect,
    register_samplers,
)

register_samplers()

NODE_CLASS_MAPPINGS = {
    "WanVACEKeyframeControlPrep": WanVACEKeyframeControlPrep,
    "WanVACERemoveAddedPadding": WanVACERemoveAddedPadding,
    "DOGMASamplerSelect": DOGMASamplerSelect,
}

NODE_DISPLAY_NAME_MAPPINGS = {
    "WanVACEKeyframeControlPrep": "WAN VACE Keyframe Control Prep",
    "WanVACERemoveAddedPadding": "WAN VACE Remove Added Padding",
    "DOGMASamplerSelect": "DOGMA Sampler Select",
}

__all__ = ["NODE_CLASS_MAPPINGS", "NODE_DISPLAY_NAME_MAPPINGS"]

# >>> DOGMA SEMANTIC V56.4.1 >>>
from .dogma_semantic_v5641 import (
    NODE_CLASS_MAPPINGS as _DOGMA_SEMANTIC_5641,
    NODE_DISPLAY_NAME_MAPPINGS as _DOGMA_SEMANTIC_DISPLAY_5641,
)

try:
    NODE_CLASS_MAPPINGS
except NameError:
    NODE_CLASS_MAPPINGS = {}

try:
    NODE_DISPLAY_NAME_MAPPINGS
except NameError:
    NODE_DISPLAY_NAME_MAPPINGS = {}

NODE_CLASS_MAPPINGS.update(_DOGMA_SEMANTIC_5641)
NODE_DISPLAY_NAME_MAPPINGS.update(_DOGMA_SEMANTIC_DISPLAY_5641)

del _DOGMA_SEMANTIC_5641
del _DOGMA_SEMANTIC_DISPLAY_5641
# <<< DOGMA SEMANTIC V56.4.1 <<<

# >>> DOGMA V56.5 NODES >>>
from .dogma_semantic_v565 import (
    NODE_CLASS_MAPPINGS as _DOGMA_V565_NODE_CLASS_MAPPINGS,
    NODE_DISPLAY_NAME_MAPPINGS as _DOGMA_V565_NODE_DISPLAY_NAME_MAPPINGS,
)

NODE_CLASS_MAPPINGS.update(_DOGMA_V565_NODE_CLASS_MAPPINGS)
NODE_DISPLAY_NAME_MAPPINGS.update(_DOGMA_V565_NODE_DISPLAY_NAME_MAPPINGS)

del _DOGMA_V565_NODE_CLASS_MAPPINGS
del _DOGMA_V565_NODE_DISPLAY_NAME_MAPPINGS
# <<< DOGMA V56.5 NODES <<<
# DOGMA v56.6: opt-in corrected phase-3 nodes.
from .dogma_semantic_v566 import NODE_CLASS_MAPPINGS as _V566, NODE_DISPLAY_NAME_MAPPINGS as _V566_NAMES
NODE_CLASS_MAPPINGS.update(_V566)
NODE_DISPLAY_NAME_MAPPINGS.update(_V566_NAMES)
del _V566, _V566_NAMES

from .dogma_semantic_v567 import NODE_CLASS_MAPPINGS as _V567, NODE_DISPLAY_NAME_MAPPINGS as _V567_NAMES
NODE_CLASS_MAPPINGS.update(_V567)
NODE_DISPLAY_NAME_MAPPINGS.update(_V567_NAMES)
del _V567, _V567_NAMES

from .dogma_semantic_v568 import NODE_CLASS_MAPPINGS as _V568, NODE_DISPLAY_NAME_MAPPINGS as _V568_NAMES
NODE_CLASS_MAPPINGS.update(_V568)
NODE_DISPLAY_NAME_MAPPINGS.update(_V568_NAMES)
del _V568, _V568_NAMES

# DOGMA 1.0.8: optional reference, lazy phase bypass and bounded native refinement.
from .dogma_simplepod_v2 import NODE_CLASS_MAPPINGS as _V108, NODE_DISPLAY_NAME_MAPPINGS as _V108_NAMES
NODE_CLASS_MAPPINGS.update(_V108)
NODE_DISPLAY_NAME_MAPPINGS.update(_V108_NAMES)
del _V108, _V108_NAMES

# DOGMA 1.0.9: coherent box-prompt masks and reserved recovery after partial success.
from .dogma_semantic_v109 import NODE_CLASS_MAPPINGS as _V109, NODE_DISPLAY_NAME_MAPPINGS as _V109_NAMES
NODE_CLASS_MAPPINGS.update(_V109)
NODE_DISPLAY_NAME_MAPPINGS.update(_V109_NAMES)
del _V109, _V109_NAMES

# DOGMA 1.0.10: restored text SAM refinement, broader coverage and grouped audits.
from .dogma_semantic_v110 import NODE_CLASS_MAPPINGS as _V110, NODE_DISPLAY_NAME_MAPPINGS as _V110_NAMES
NODE_CLASS_MAPPINGS.update(_V110)
NODE_DISPLAY_NAME_MAPPINGS.update(_V110_NAMES)
del _V110, _V110_NAMES

from .dogma_control_v111 import NODE_CLASS_MAPPINGS as _V111, NODE_DISPLAY_NAME_MAPPINGS as _V111_NAMES
NODE_CLASS_MAPPINGS.update(_V111)
NODE_DISPLAY_NAME_MAPPINGS.update(_V111_NAMES)
del _V111, _V111_NAMES

from .dogma_objects_v111 import NODE_CLASS_MAPPINGS as _V111, NODE_DISPLAY_NAME_MAPPINGS as _V111_NAMES
NODE_CLASS_MAPPINGS.update(_V111)
NODE_DISPLAY_NAME_MAPPINGS.update(_V111_NAMES)
del _V111, _V111_NAMES

from .dogma_audit_v111 import NODE_CLASS_MAPPINGS as _V111, NODE_DISPLAY_NAME_MAPPINGS as _V111_NAMES
NODE_CLASS_MAPPINGS.update(_V111)
NODE_DISPLAY_NAME_MAPPINGS.update(_V111_NAMES)
del _V111, _V111_NAMES

from .dogma_control_v111 import register_routes as _register_v111
_register_v111()
del _register_v111
WEB_DIRECTORY = "./web_v111"

# Opt-in robust inventory used by workflow V5.1; existing V111 node IDs unchanged.
from .dogma_planner_v112 import NODE_CLASS_MAPPINGS as _V112, NODE_DISPLAY_NAME_MAPPINGS as _V112_NAMES
NODE_CLASS_MAPPINGS.update(_V112)
NODE_DISPLAY_NAME_MAPPINGS.update(_V112_NAMES)
del _V112, _V112_NAMES

# Category-relative audit, opt-in workflow V5.3. Older workflows remain unchanged.
from .dogma_audit_v114 import NODE_CLASS_MAPPINGS as _V114, NODE_DISPLAY_NAME_MAPPINGS as _V114_NAMES
NODE_CLASS_MAPPINGS.update(_V114)
NODE_DISPLAY_NAME_MAPPINGS.update(_V114_NAMES)
del _V114, _V114_NAMES

# Opt-in mask laboratory; production workflows and older node IDs unchanged.
from .dogma_mask_lab_v115 import NODE_CLASS_MAPPINGS as _LAB115, NODE_DISPLAY_NAME_MAPPINGS as _LAB115_NAMES
NODE_CLASS_MAPPINGS.update(_LAB115)
NODE_DISPLAY_NAME_MAPPINGS.update(_LAB115_NAMES)
del _LAB115, _LAB115_NAMES

# Isolated phase-3 preparation test; production workflows unchanged.
from .dogma_phase3_prep_v117 import NODE_CLASS_MAPPINGS as _PREP117, NODE_DISPLAY_NAME_MAPPINGS as _PREP117_NAMES
NODE_CLASS_MAPPINGS.update(_PREP117)
NODE_DISPLAY_NAME_MAPPINGS.update(_PREP117_NAMES)
del _PREP117, _PREP117_NAMES

from .dogma_integrated_v122 import NODE_CLASS_MAPPINGS as _V122, NODE_DISPLAY_NAME_MAPPINGS as _V122_NAMES
NODE_CLASS_MAPPINGS.update(_V122)
NODE_DISPLAY_NAME_MAPPINGS.update(_V122_NAMES)
del _V122, _V122_NAMES

# Content-versioned UI and non-invasive review outputs; V122 identifiers remain valid.
from pathlib import Path as _DogmaPath
from .dogma_frontend_v123 import register_frontend as _register_frontend123
_register_frontend123(_DogmaPath(__file__).parent / WEB_DIRECTORY)
del _register_frontend123, _DogmaPath
from .dogma_review_v123 import NODE_CLASS_MAPPINGS as _V123, NODE_DISPLAY_NAME_MAPPINGS as _V123_NAMES
NODE_CLASS_MAPPINGS.update(_V123)
NODE_DISPLAY_NAME_MAPPINGS.update(_V123_NAMES)
del _V123, _V123_NAMES

from .dogma_coherence_v124 import NODE_CLASS_MAPPINGS as _V124, NODE_DISPLAY_NAME_MAPPINGS as _V124_NAMES
NODE_CLASS_MAPPINGS.update(_V124)
NODE_DISPLAY_NAME_MAPPINGS.update(_V124_NAMES)
del _V124, _V124_NAMES

# Isolated signs workflow; previous node classes and frontend are unchanged.
from .dogma_signs_v125 import NODE_CLASS_MAPPINGS as _SIGNS125, NODE_DISPLAY_NAME_MAPPINGS as _SIGNS125_NAMES, register_routes as _signs_routes125
NODE_CLASS_MAPPINGS.update(_SIGNS125)
NODE_DISPLAY_NAME_MAPPINGS.update(_SIGNS125_NAMES)
_signs_routes125()
del _SIGNS125, _SIGNS125_NAMES, _signs_routes125

# Independent manual-mask workflow. Never replace any existing node ID.
try:
    from .dogma_local_v126 import NODE_CLASS_MAPPINGS as _LOCAL126, NODE_DISPLAY_NAME_MAPPINGS as _LOCAL126_NAMES, register_routes as _local_routes126
    if set(_LOCAL126).intersection(NODE_CLASS_MAPPINGS):
        raise RuntimeError("DOGMA Local 126: node ID collision")
    _local_routes126()
    NODE_CLASS_MAPPINGS.update(_LOCAL126)
    NODE_DISPLAY_NAME_MAPPINGS.update(_LOCAL126_NAMES)
except Exception as _local126_error:
    print("[DOGMA Local 126] Manual inpaint unavailable; existing nodes preserved:", _local126_error)


# Optional H3 Director. Existing node IDs and web directory remain unchanged.
try:
    from .dogma_h3_director_v133 import NODE_CLASS_MAPPINGS as _H3_133, NODE_DISPLAY_NAME_MAPPINGS as _H3_133_NAMES
    if set(_H3_133).intersection(NODE_CLASS_MAPPINGS):
        raise RuntimeError("DOGMA H3 Director: node ID collision")
    NODE_CLASS_MAPPINGS.update(_H3_133)
    NODE_DISPLAY_NAME_MAPPINGS.update(_H3_133_NAMES)
    del _H3_133, _H3_133_NAMES
except Exception as _h3_133_error:
    print("[DOGMA H3 Director] H3 support unavailable; existing nodes preserved:", _h3_133_error)


# H3 Director V2: additive registration; preserve all earlier workflows.
try:
    from .dogma_h3_director_v134 import NODE_CLASS_MAPPINGS as _H3_134, NODE_DISPLAY_NAME_MAPPINGS as _H3_134_NAMES
    if set(_H3_134).intersection(NODE_CLASS_MAPPINGS):
        raise RuntimeError("DOGMA H3 Director V2: node ID collision")
    NODE_CLASS_MAPPINGS.update(_H3_134)
    NODE_DISPLAY_NAME_MAPPINGS.update(_H3_134_NAMES)
    del _H3_134, _H3_134_NAMES
except Exception as _h3_134_error:
    print("[DOGMA H3 Director V2] Unavailable; existing nodes preserved:", _h3_134_error)


# Optional HDR finishing. Older Comfy versions retain all previous DOGMA nodes.
try:
    from .dogma_hdr_streaming import NODE_CLASS_MAPPINGS as _HDR151, NODE_DISPLAY_NAME_MAPPINGS as _HDR151_NAMES
    if set(_HDR151).intersection(NODE_CLASS_MAPPINGS):
        raise RuntimeError("DOGMA HDR: node ID collision")
    NODE_CLASS_MAPPINGS.update(_HDR151)
    NODE_DISPLAY_NAME_MAPPINGS.update(_HDR151_NAMES)
    del _HDR151, _HDR151_NAMES
except Exception as _hdr151_error:
    print("[DOGMA HDR] HDR nodes unavailable (requires ComfyUI >= 0.45.0); previous DOGMA nodes preserved:", _hdr151_error)


# Explicit HDR source/master/delivery controls, additive to the 1.0.51 nodes.
try:
    from .dogma_hdr_controls import NODE_CLASS_MAPPINGS as _HDR152, NODE_DISPLAY_NAME_MAPPINGS as _HDR152_NAMES
    if set(_HDR152).intersection(NODE_CLASS_MAPPINGS):
        raise RuntimeError("DOGMA HDR controls: node ID collision")
    NODE_CLASS_MAPPINGS.update(_HDR152)
    NODE_DISPLAY_NAME_MAPPINGS.update(_HDR152_NAMES)
    del _HDR152, _HDR152_NAMES
except Exception as _hdr152_error:
    print("[DOGMA HDR controls] Unavailable; existing DOGMA nodes preserved:", _hdr152_error)


# API Platform: additive launcher; all existing node identifiers remain valid.
try:
    from .dogma_api_platform import NODE_CLASS_MAPPINGS as _API153, NODE_DISPLAY_NAME_MAPPINGS as _API153_NAMES
    if set(_API153).intersection(NODE_CLASS_MAPPINGS):
        raise RuntimeError("DOGMA API Platform: node ID collision")
    NODE_CLASS_MAPPINGS.update(_API153)
    NODE_DISPLAY_NAME_MAPPINGS.update(_API153_NAMES)
    del _API153, _API153_NAMES
except Exception as _api153_error:
    print("[DOGMA API Platform] Launcher unavailable; previous DOGMA nodes preserved:", _api153_error)


# API Platform V2: reference preparation, project library and native video output.
try:
    from .dogma_api_platform_v2 import NODE_CLASS_MAPPINGS as _APIV2, NODE_DISPLAY_NAME_MAPPINGS as _APIV2_NAMES, register_routes as _APIV2_ROUTES
    if set(_APIV2).intersection(NODE_CLASS_MAPPINGS):
        raise RuntimeError("DOGMA API V2: node ID collision")
    _APIV2_ROUTES()
    NODE_CLASS_MAPPINGS.update(_APIV2)
    NODE_DISPLAY_NAME_MAPPINGS.update(_APIV2_NAMES)
    del _APIV2, _APIV2_NAMES, _APIV2_ROUTES
except Exception as _apiv2_error:
    print("[DOGMA API V2] Unavailable; previous DOGMA nodes preserved:", _apiv2_error)


# Standalone Seedance fix: same engine as API Platform, one VIDEO input.
try:
    from .dogma_video_fix_node import NODE_CLASS_MAPPINGS as _FIX158, NODE_DISPLAY_NAME_MAPPINGS as _FIX158_NAMES
    if set(_FIX158).intersection(NODE_CLASS_MAPPINGS):
        raise RuntimeError("DOGMA Seedance fix: node ID collision")
    NODE_CLASS_MAPPINGS.update(_FIX158)
    NODE_DISPLAY_NAME_MAPPINGS.update(_FIX158_NAMES)
    del _FIX158, _FIX158_NAMES
except Exception as _fix158_error:
    print("[DOGMA Seedance fix] Unavailable; previous DOGMA nodes preserved:", _fix158_error)


# DOGMA SR11 | integrated in DOGMA Nodes
try:
    from .dogma_sr11 import (
        NODE_CLASS_MAPPINGS as _sr11_classes,
        NODE_DISPLAY_NAME_MAPPINGS as _sr11_names,
    )
    if set(_sr11_classes).intersection(NODE_CLASS_MAPPINGS):
        raise RuntimeError("SR11 class ID collision")
    NODE_CLASS_MAPPINGS.update(_sr11_classes)
    NODE_DISPLAY_NAME_MAPPINGS.update(_sr11_names)
    del _sr11_classes, _sr11_names
except Exception as _sr11_error:
    print("[DOGMA SR11] Unable to load SR11. Existing nodes preserved.", _sr11_error)
