"""Valhalla Speech Studio for ComfyUI (standalone custom node)."""
from .lettering import ValhallaSpeechStudio

# Keep the original registration key so saved workflows continue to load.

NODE_CLASS_MAPPINGS = {"TheEmpireComicLettering": ValhallaSpeechStudio}
NODE_DISPLAY_NAME_MAPPINGS = {"TheEmpireComicLettering": "Valhalla Speech Studio"}
WEB_DIRECTORY = "./web"
__all__ = ["NODE_CLASS_MAPPINGS", "NODE_DISPLAY_NAME_MAPPINGS", "WEB_DIRECTORY"]
