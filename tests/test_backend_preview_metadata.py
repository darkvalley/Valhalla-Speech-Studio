"""The execution preview must not produce a ComfyUI native image widget."""
import importlib.util
from pathlib import Path
from types import SimpleNamespace
import torch

ROOT = Path(__file__).resolve().parents[1]
spec = importlib.util.spec_from_file_location("lettering_preview_metadata", ROOT / "lettering.py")
import sys
sys.path.insert(0, str(ROOT))
module = importlib.util.module_from_spec(spec)
spec.loader.exec_module(module)

def test_only_private_source_preview(tmp_path):
    original_folder_paths = module.folder_paths
    module.folder_paths = SimpleNamespace(get_temp_directory=lambda: str(tmp_path))
    try:
        img = torch.ones((1, 32, 52, 3), dtype=torch.float32) * 0.5
        result = module.TheEmpireComicLettering().apply_lettering(img, '{"elements":[]}')
        assert len(result["result"]) == 3
        assert "images" not in result["ui"]
        assert len(result["ui"]["tecl_source_preview"]) == 1
        ref = result["ui"]["tecl_source_preview"][0]
        assert (tmp_path / ref["filename"]).exists()
        assert ref["type"] == "temp"
    finally:
        module.folder_paths = original_folder_paths

if __name__ == "__main__":
    from tempfile import TemporaryDirectory
    with TemporaryDirectory() as d:
        test_only_private_source_preview(Path(d))
    print("PASS: backend has private preview key and no native ComfyUI images")
