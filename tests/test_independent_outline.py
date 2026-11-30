"""Independent fill and outline controls, including merge and connection strips."""
import json
import sys
from pathlib import Path
from PIL import Image
import numpy as np

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))
from lettering import PRESETS, _parse, render_lettering, render_pil

BASE = dict(id="a", kind="speech", preset_id="speech_classic_oval",
            x=100, y=100, w=280, h=140, tail_points=[], text="",
            fill="#ffffff", stroke="#111111", color="#000000",
            stroke_width=6, opacity=1)

def render(*items):
    return render_lettering(1000, 600, json.dumps({"elements": items}), supersample=1)

def alpha(im):
    return np.asarray(im.getchannel("A"))

def test_independent_opacity():
    # No outline is genuinely invisible, not a transparent stroke that
    # punches a hole through the visible fill.
    visible_fill = render(dict(BASE, fill_opacity=1, outline_opacity=0))
    assert visible_fill.getpixel((240,170)) == (255,255,255,255)
    assert not np.any((alpha(visible_fill)>0) & (np.asarray(visible_fill)[:,:,0]<255))
    outline = render(dict(BASE, fill_opacity=0, outline_opacity=1))
    assert outline.getpixel((240,170))[3] == 0 and alpha(outline).max() == 255
    faint = render(dict(BASE, fill_opacity=0, outline_opacity=.25))
    assert 62 <= alpha(faint).max() <= 64
    semi_over_fill = render(dict(BASE, fill_opacity=1, outline_opacity=.25))
    assert semi_over_fill.getpixel((240,170)) == (255,255,255,255)
    assert np.any((np.asarray(semi_over_fill)[:,:,0]>17)&(np.asarray(semi_over_fill)[:,:,0]<255)&(alpha(semi_over_fill)==255))
    invisible = dict(BASE, fill_opacity=0, outline_opacity=0)
    assert render(invisible).getbbox() is None
    text_only = render(dict(invisible, text="Hello", font_size=45))
    assert alpha(text_only).max() == 255 and text_only.getbbox()
    assert text_only.getbbox()[0] > BASE["x"] and text_only.getbbox()[2] < BASE["x"]+BASE["w"]
    source = Image.new("RGB", (1000,600), "#457a9a")
    final, layer = render_pil(source, json.dumps({"elements":[invisible]}))
    assert final.tobytes() == source.tobytes() and layer.getbbox() is None
    # Old workflow defaults match an explicitly opaque outline.
    assert render(BASE).tobytes() == render(dict(BASE, outline_opacity=1)).tobytes()
    for v, expected in [(-1,0),(2,1),("invalid",1),(None,1)]:
        obj = _parse(json.dumps({"elements":[dict(BASE,outline_opacity=v)]}))[0]
        assert obj["outline_opacity"] == expected

def test_all_presets_and_tails():
    for p in PRESETS.values():
        if p["kind"] not in ("speech", "thought", "caption"):
            continue
        base = dict(BASE, kind=p["kind"], preset_id=p["id"], tail_x=340, tail_y=400,
                    tail_points=[{"x":340,"y":400,"width":.08}])
        assert render(dict(base, fill_opacity=0, outline_opacity=0)).getbbox() is None, p["id"]
        fill = render(dict(base, fill_opacity=1, outline_opacity=0))
        assert fill.getbbox() and not np.any((alpha(fill)>0) & (np.asarray(fill)[:,:,0]<255)), p["id"]
        assert render(dict(base, fill_opacity=0, outline_opacity=1)).getbbox(), p["id"]

def test_merged_members_and_connector():
    a = dict(BASE, fill_opacity=0, outline_opacity=0)
    b = dict(BASE, id="b", x=290, merge_with="a", fill_opacity=1, outline_opacity=1)
    merged = render(a,b)
    assert alpha(merged)[:, :260].max()==0, "Hidden member's outline must not leak"
    assert alpha(merged)[:, 410:].max()==255, "Other member's outline must remain"
    assert alpha(merged)[170,340]==0, "Transparent group fill"
    assert render(a,dict(b,outline_opacity=0)).getbbox() is None
    filled = render(dict(a,fill_opacity=1),dict(b,outline_opacity=0))
    assert filled.getpixel((340,170)) == (255,255,255,255)
    b = dict(BASE,id="b",x=650,fill_opacity=0,outline_opacity=0)
    a = dict(a,connect_to="b",connector_width=30,connector_curve=0)
    assert render(a,b).getbbox() is None
    fill = render(dict(a,fill_opacity=1),b)
    assert fill.getpixel((500,170)) == (255,255,255,255)
    outline = render(dict(a,outline_opacity=1),b)
    assert outline.getpixel((500,170))[3]==0 and alpha(outline)[145:195,495:505].max()==255

if __name__ == "__main__":
    test_independent_opacity()
    test_all_presets_and_tails()
    test_merged_members_and_connector()
    print("PASS: independent fill/outline, all balloon presets, text-only, merged per-member contours, and connector transparency")
