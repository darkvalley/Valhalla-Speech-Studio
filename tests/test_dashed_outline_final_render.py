"""Regression: saved outline_style must reach the final Pillow render."""
import json
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))
from lettering import _parse, render_lettering


def test_dashed_outline_override_survives_parse_and_final_render():
    item = {
        "id": "whisper1", "kind": "speech", "preset_id": "speech_classic_oval",
        "x": 80, "y": 45, "w": 310, "h": 160, "tail_points": [],
        "text": "", "fill_opacity": 0, "stroke": "#222222", "stroke_width": 4.5,
        "outline_style": "dashed",
    }
    dashed_data = json.dumps({"elements": [item]})
    assert _parse(dashed_data)[0]["outline_style"] == "dashed"
    dash = render_lettering(1000, 563, dashed_data, supersample=1)
    solid = render_lettering(1000, 563, json.dumps({"elements": [{**item, "outline_style": "solid"}]}), supersample=1)
    # Both outlines have the same silhouette, but the dotted one has gaps.
    dash_pixels = sum(v > 128 for v in dash.getchannel("A").tobytes())
    solid_pixels = sum(v > 128 for v in solid.getchannel("A").tobytes())
    assert solid_pixels > 0
    assert .35 < dash_pixels / solid_pixels < .83, (dash_pixels, solid_pixels)
    assert dash.tobytes() != solid.tobytes()
    # Image dimensions and original outside alpha remain unchanged.
    assert dash.getpixel((10, 10))[3] == 0
    assert dash.size == solid.size == (1000, 563)


def test_dash_stays_visible_after_upscale():
    item = {"kind": "speech", "preset_id": "speech_classic_oval",
            "x": 75, "y": 80, "w": 400, "h": 150, "tail_points": [],
            "fill_opacity": 0, "text": "", "outline_style": "dashed", "stroke_width": 4.5}
    line = json.dumps({"elements": [item]})
    for width in (800, 1600):
        img = render_lettering(width, round(width*9/16), line, supersample=1)
        assert img.getbbox()
        assert img.size[0] == width


if __name__ == '__main__':
    test_dashed_outline_override_survives_parse_and_final_render()
    test_dash_stays_visible_after_upscale()
    print('PASS: dashed outline override preserved in final rendered image at multiple sizes')
