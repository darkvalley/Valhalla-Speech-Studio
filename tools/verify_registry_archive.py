"""Fail closed if the Registry ZIP is corrupt, incomplete or includes extra files."""
import json
import tomllib
from pathlib import Path
from zipfile import ZipFile

ROOT = Path(__file__).resolve().parents[1]
archives = list(ROOT.glob("*.zip"))
assert len(archives) == 1, f"Expected exactly one Registry archive, found {archives}"
manifest = json.loads((ROOT / "web/assets/catalog.json").read_text(encoding="utf8"))
style_files = {entry["file"] for entry in manifest["styles"]}
assert len(style_files) == len(manifest["styles"]) == 131
assert all(p.startswith("web/assets/styles/") and p.endswith(".png") for p in style_files)
vector_lib = json.loads((ROOT / "web/assets/vector_library_v2.json").read_text(encoding="utf8"))
assert len(vector_lib["presets"]) == 90
expected = {
    "__init__.py", "lettering.py", "vector_geometry.py", "pyproject.toml",
    "README.md", "LICENSE", "THIRD_PARTY_NOTICES.md", "CHANGELOG.md",
    "assets/banner.png", "assets/banner.svg", "assets/icon.svg",
    "web/assets/catalog.json", "web/assets/vector_library_v2.json",
    "web/js/valhalla_speech_studio.js", "web/js/valhalla_speech_vectors_v2.js",
    "examples/01_MINIMAL_LoadImage.json",
    "examples/02_Valhalla_Local_Image_Browser.json",
    "examples/03_MERGED_BALLOONS_Layout.json",
    "examples/04_BENT_MERGED_BALLOONS_Layout.json",
} | style_files
with ZipFile(archives[0]) as archive:
    names = archive.namelist()
    assert len(names) == len(set(names)), "Duplicate ZIP entries"
    assert archive.testzip() is None, "Corrupt ZIP"
    missing = expected - set(names)
    extra = set(names) - expected
    assert not missing, f"Missing files: {sorted(missing)}"
    assert not extra, f"Unexpected files: {sorted(extra)}"
    for name in expected:
        assert archive.read(name) == (ROOT / name).read_bytes(), f"Payload mismatch: {name}"
    config = tomllib.loads(archive.read("pyproject.toml").decode("utf8"))
    print(f"Verified {config['project']['name']} {config['project']['version']}: "
          f"{len(names)} files, {len(style_files)} raster assets, 90 vector presets, official banner; "
          f"{archives[0].stat().st_size:,} bytes")
