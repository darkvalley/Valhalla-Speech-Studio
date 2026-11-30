"""Non-generative lettering renderer. The input pixels are never regenerated.

Canvas coordinates in saved layouts use a virtual 1000-unit-wide canvas.
All x/y/w/h, tail points, and font sizes scale uniformly with the input WIDTH.
"""
from __future__ import annotations

import json
import math
import os
import uuid
from pathlib import Path

import numpy as np
import torch
from PIL import Image, ImageColor, ImageDraw, ImageFont, ImageFilter, ImageChops

try:
    from .vector_geometry import PRESETS, resolve_preset, draw_vector, shape_points, thought_trail, independent_tail_segments
except ImportError:
    from vector_geometry import PRESETS, resolve_preset, draw_vector, shape_points, thought_trail, independent_tail_segments

try:
    import folder_paths
except ImportError:
    folder_paths = None  # standalone renderer tests outside ComfyUI

KINDS = {"speech", "thought", "narration", "caption", "sfx", "stamp"}
ASSET_ROOT = Path(__file__).resolve().parent

def _catalog():
    try:
        entries = json.loads((ASSET_ROOT / "web" / "assets" / "catalog.json").read_text(encoding="utf-8"))["styles"]
    except (OSError, KeyError, ValueError, TypeError):
        return {}
    return {e["id"]: e for e in entries if isinstance(e, dict) and str(e.get("file", "")).startswith("web/assets/styles/")}

ASSETS = _catalog()
FONTS = {
    "sans": ["C:/Windows/Fonts/segoeui.ttf", "C:/Windows/Fonts/arial.ttf", "/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf"],
    "serif": ["C:/Windows/Fonts/georgia.ttf", "C:/Windows/Fonts/times.ttf", "/usr/share/fonts/truetype/dejavu/DejaVuSerif.ttf"],
    "comic": ["C:/Windows/Fonts/comic.ttf", "C:/Windows/Fonts/segoeui.ttf", "/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf"],
    "hand": ["C:/Windows/Fonts/segoepr.ttf", "C:/Windows/Fonts/comic.ttf", "/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf"],
    "impact": ["C:/Windows/Fonts/impact.ttf", "C:/Windows/Fonts/ariblk.ttf", "/usr/share/fonts/truetype/dejavu/DejaVuSansCondensed-Bold.ttf"],
    "bold": ["C:/Windows/Fonts/arialbd.ttf", "C:/Windows/Fonts/segoeuib.ttf", "/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf"],
}


def _font(family: str, pixels: int) -> ImageFont.FreeTypeFont | ImageFont.ImageFont:
    for name in FONTS.get(family, FONTS["sans"]):
        if os.path.isfile(name):
            try:
                return ImageFont.truetype(name, max(6, min(1000, pixels)))
            except OSError:
                continue
    return ImageFont.load_default(size=max(6, min(100, pixels)))


def _hex(value, default: str) -> tuple[int, int, int]:
    if not isinstance(value, str) or not value.startswith("#") or len(value) not in (4, 7):
        value = default
    try:
        return ImageColor.getrgb(value)[:3]
    except (TypeError, ValueError):
        return ImageColor.getrgb(default)


def _num(value, default, low, high) -> float:
    try:
        v = float(value)
        return max(low, min(high, v)) if math.isfinite(v) else default
    except (ValueError, TypeError):
        return default


def _parse(layout_json: str) -> list[dict]:
    if not layout_json or not layout_json.strip():
        return []
    try:
        data = json.loads(layout_json)
    except (TypeError, ValueError, json.JSONDecodeError):
        return []
    if not isinstance(data, dict) or not isinstance(data.get("elements", []), list):
        return []
    result = []
    for item in data["elements"][:150]:
        if not isinstance(item, dict) or item.get("kind") not in KINDS:
            continue
        if not item.get("visible", True):
            continue
        obj = dict(item)
        obj["text"] = str(item.get("text", ""))[:4000]
        for key, default, lo, hi in (
            ("x", 80, -1000, 2000), ("y", 70, -1000, 3000),
            ("w", 280, 20, 2500), ("h", 140, 20, 2000),
            ("tail_x", 250, -1000, 2000), ("tail_y", 310, -1000, 3000),
            ("font_size", 35, 6, 300), ("stroke_width", 2.5, 0, 40),
            ("rotation", 0, -180, 180), ("opacity", 1, 0, 1),

        ):
            obj[key] = _num(item.get(key), default, lo, hi)
        for key, default, lo, hi in (
            ("tail2_x", obj["x"] + obj["w"] * .3, -1000, 2000),
            ("tail2_y", obj["y"] + obj["h"] + 65, -1000, 3000),
            ("tail3_x", obj["x"] + obj["w"] * .55, -1000, 2000),
            ("tail3_y", obj["y"] + obj["h"] + 90, -1000, 3000),
            ("tail_width", .085, .01, .2),
            ("trail_count", 3, 1, 8),
        ):
            if key in item:
                obj[key] = _num(item[key], default, lo, hi)
        # Unlimited-editor dynamic arrows are bounded to 32 safe editable points.
        # Absent field means an untouched legacy single/dual/triple preset.
        if isinstance(item.get("tail_points"), list):
            points=[]
            for t in item["tail_points"][:32]:
                if not isinstance(t,dict):continue
                try:
                    x=float(t["x"]);y=float(t["y"])
                except (TypeError,ValueError,KeyError):continue
                if not (math.isfinite(x) and math.isfinite(y)):continue
                point={"x":max(-1000,min(2000,x)),"y":max(-1000,min(3000,y)),
                       "width":_num(t.get("width",obj.get("tail_width",.085)),.085,.008,.17)}
                if "anchor" in t:point["anchor"]=_num(t["anchor"],0,0,1)
                # Authored per-arrow bend points. Keep their stable progress t
                # during save/reload; constrain coordinates for safe rendering.
                if isinstance(t.get("bend_points"),list):
                    bends=[]
                    for b in t["bend_points"][:24]:
                        if not isinstance(b,dict):continue
                        try:bx=float(b["x"]);by=float(b["y"]);bt=float(b["t"])
                        except (TypeError,ValueError,KeyError):continue
                        if not all(math.isfinite(v) for v in (bx,by,bt)):continue
                        bends.append({"x":max(-1000,min(2000,bx)),
                                      "y":max(-1000,min(3000,by)),
                                      "t":max(.001,min(.999,bt))})
                    point["bend_points"]=sorted(bends,key=lambda b:b["t"])
                points.append(point)
            obj["tail_points"]=points
        # Optional v2.1/v2.2 controls: when absent, use the individual preset default.
        for key, default in (("fill_opacity",1), ("outline_opacity",1), ("ink_roughness",.12), ("tail_curve",.4), ("connector_curve", .22)):
            if key in item:
                obj[key] = _num(item[key], default, 0, 1)
        if "connector_width" in item:
            obj["connector_width"] = _num(item["connector_width"], 18, 4, 60)
        if isinstance(item.get("connect_to"), str):
            obj["connect_to"] = item["connect_to"][:120]
        if item.get("outline_style") in {"solid", "dashed", "broken", "heavy", "thin", "faint", "preset"}:
            obj["outline_style"] = item.get("outline_style")
        # Legacy speech/thought shapes migrate to v2's fully editable vector library.
        if obj["kind"] in ("speech", "thought", "narration", "caption"):
            preset = resolve_preset(obj)
            obj["preset_id"] = preset["id"]
            if obj.get("asset_id", "").startswith("balloons_"):
                obj.pop("asset_id", None)
        result.append(obj)
    return result


def _wrap(draw: ImageDraw.ImageDraw, text: str, font, maxwidth: float) -> list[str]:
    output = []
    for paragraph in text.replace("\r", "").split("\n"):
        if not paragraph.strip():
            output.append("")
            continue
        words = paragraph.split(" ")
        row = ""
        for word in words:
            test = f"{row} {word}".strip() if row else word
            if draw.textlength(test, font=font) <= maxwidth or not row:
                row = test
                continue
            output.append(row)
            row = word
        if row:
            output.append(row)
    return output or [""]


def _fit(draw, item: dict, scale: float, allowed_w: float, allowed_h: float, sfx=False):
    requested = item["font_size"] * scale
    if sfx:
        mode = str(item.get("sfx_style") or "classic")
        family = "hand" if mode=="whisper" else "impact" if mode in ("brush","tall","heavy") else "bold"
    else:
        family = str(item.get("font", "sans"))
    text = item["text"]
    if sfx:
        return _font(family, int(requested)), text.split("\n")
    # Fit text in shape, shrink only if needed; never grow to change expected hierarchy.
    for size in range(int(requested), max(6, int(requested * .35)) - 1, -max(1, int(scale * .7))):
        font = _font(family, size)
        lines = _wrap(draw, text, font, max(10, allowed_w))
        line_h = max(size * 1.22, 7)
        if len(lines) * line_h <= allowed_h and all(draw.textlength(line, font=font) <= allowed_w + 1 for line in lines):
            return font, lines
    size = max(6, int(requested * .35))
    font = _font(family, size)
    return font, _wrap(draw, text, font, max(10, allowed_w))


def _styled_polygon(cx, cy, rx, ry, tail_x, tail_y, style, with_tail):
    """Consistent editable tails on oval, cloud, rough, burst and box outlines."""
    points=[]
    if style=="box":
        x, y = cx-rx, cy-ry
        w, h = rx*2,ry*2
        radius=max(4,min(14,w*.07,h*.18))
        for ox,oy,start in (
            (x+w-radius,y+radius,-math.pi/2),
            (x+w-radius,y+h-radius,0),
            (x+radius,y+h-radius,math.pi/2),
            (x+radius,y+radius,math.pi),
        ):
            for i in range(13):
                a=start+i*math.pi/24
                points.append((ox+radius*math.cos(a),oy+radius*math.sin(a)))
    else:
        for i in range(192):
            angle=-math.pi+2*math.pi*i/192
            if style=="burst":f=1 if i%12<6 else .79
            elif style=="cloud":f=.88+.11*math.cos(12*angle)
            elif style=="rough":f=.96+.028*math.sin(15*angle)+.018*math.cos(23*angle)
            else:f=1
            points.append((cx+rx*math.cos(angle)*f,cy+ry*math.sin(angle)*f))
    if not with_tail:
        return points
    target_angle=math.atan2((tail_y-cy)/max(ry,1),(tail_x-cx)/max(rx,1))
    k=min(range(len(points)),key=lambda i:abs(math.atan2(
        math.sin(math.atan2((points[i][1]-cy)/max(ry,1),(points[i][0]-cx)/max(rx,1))-target_angle),
        math.cos(math.atan2((points[i][1]-cy)/max(ry,1),(points[i][0]-cx)/max(rx,1))-target_angle))))
    n=len(points);gap=max(2,round(n*.026))
    return [points[(k+gap+i)%n] for i in range(n-2*gap+1)]+[(tail_x,tail_y)]


def _speech_polygon(cx, cy, rx, ry, tail_x, tail_y, with_tail):
    # Preserve older test imports, if any.
    return _styled_polygon(cx, cy, rx, ry, tail_x, tail_y, "oval", with_tail)


def _render_asset(overlay: Image.Image, item: dict, scale: float) -> bool:
    meta=ASSETS.get(str(item.get("asset_id") or ""))
    if not meta: return False
    path=(ASSET_ROOT / meta["file"]).resolve()
    if not path.is_relative_to((ASSET_ROOT/"web"/"assets"/"styles").resolve()): return False
    try:
        with Image.open(path) as source: sprite=source.convert("RGBA")
    except (OSError, ValueError): return False
    x,y=round(item["x"]*scale),round(item["y"]*scale)
    w,h=max(12,round(item["w"]*scale)),max(12,round(item["h"]*scale))
    sprite=sprite.resize((w,h), Image.Resampling.LANCZOS)
    pixels=np.asarray(sprite).copy()
    darkness=1-np.mean(pixels[:,:,:3].astype(np.float32),axis=2)/255
    is_stamp=item["kind"]=="stamp"
    if is_stamp:
        pixels[:,:,:3]=np.asarray(_hex(item.get("color"),"#49342c"),dtype=np.uint8)
        pixels[:,:,3]=(pixels[:,:,3].astype(np.float32)*np.clip(darkness*2.3,0,1)*item["opacity"]).astype(np.uint8)
    else:
        fill=np.asarray(_hex(item.get("fill"),"#f6eedc"),dtype=np.float32)
        stroke=np.asarray(_hex(item.get("stroke"),"#49342c"),dtype=np.float32)
        pixels[:,:,:3]=(fill[None,None,:]*(1-darkness[:,:,None])+stroke[None,None,:]*darkness[:,:,None]).astype(np.uint8)
        pixels[:,:,3]=(pixels[:,:,3].astype(np.float32)*item["opacity"]).astype(np.uint8)
    sprite=Image.fromarray(pixels,"RGBA")
    if is_stamp and abs(item["rotation"])>.01:
        layer=Image.new("RGBA",overlay.size,(0,0,0,0));layer.alpha_composite(sprite,(x,y))
        overlay.alpha_composite(layer.rotate(-item["rotation"],resample=Image.Resampling.BICUBIC,center=(x+w/2,y+h/2),expand=False))
    else:overlay.alpha_composite(sprite,(x,y))
    return True


def _nearest_point(points, target):
    tx, ty = target
    best = None
    best_d = float("inf")
    for x, y in points:
        d = (x - tx) ** 2 + (y - ty) ** 2
        if d < best_d:
            best_d = d
            best = (x, y)
    return best


def _quadratic_points(start, end, curve=.22, steps=20):
    ax, ay = start
    bx, by = end
    dx, dy = bx - ax, by - ay
    length = max(1.0, math.hypot(dx, dy))
    nx, ny = -dy / length, dx / length
    strength = min(92.0, length * 0.20) * max(0.0, min(1.0, float(curve or .22)))
    cx = (ax + bx) / 2 + nx * strength
    cy = (ay + by) / 2 + ny * strength
    pts = []
    for i in range(steps + 1):
        t = i / steps
        s = 1 - t
        pts.append((s * s * ax + 2 * s * t * cx + t * t * bx,
                    s * s * ay + 2 * s * t * cy + t * t * by))
    return pts


def _draw_connections(overlay: Image.Image, elements: list[dict], scale: float):
    grouped = {str(member.get("id")): i for i, members in enumerate(merge_groups(elements)) for member in members}
    lookup = {str(item.get("id")): item for item in elements if isinstance(item.get("id"), str)}
    for item in elements:
        if item.get("visible", True) is False:
            continue
        if item.get("kind") not in ("speech", "thought"):
            continue
        target_id = str(item.get("connect_to") or "")
        if not target_id:
            continue
        other = lookup.get(target_id)
        if str(item.get("id")) in grouped and grouped.get(str(item.get("id"))) == grouped.get(target_id):
            continue
        if not other or other.get("visible", True) is False or other.get("kind") not in ("speech", "thought"):
            continue
        try:
            item_preset = resolve_preset(item)
            other_preset = resolve_preset(other)
            item_shape = shape_points(item, item_preset, scale)
            other_shape = shape_points(other, other_preset, scale)
        except Exception:
            continue
        if not item_shape or not other_shape:
            continue
        other_center = ((other["x"] + other["w"] / 2) * scale, (other["y"] + other["h"] / 2) * scale)
        item_center = ((item["x"] + item["w"] / 2) * scale, (item["y"] + item["h"] / 2) * scale)
        start = _nearest_point(item_shape, other_center)
        end = _nearest_point(other_shape, item_center)
        if not start or not end:
            continue
        points = _quadratic_points(start, end, item.get("connector_curve", .22), 20)
        opacity = _num(item.get("opacity"), 1, 0, 1)
        fill_opacity = _num(item.get("fill_opacity"), item_preset.get("defaults", {}).get("fill_opacity", 1), 0, 1)
        outline_opacity = _num(item.get("outline_opacity"), 1, 0, 1)
        if not (opacity and (fill_opacity or outline_opacity)):
            continue
        stroke = (*_hex(item.get("stroke"), "#49342c"), int(255 * opacity * outline_opacity))
        fill = (*_hex(item.get("fill"), "#f8f1df"), int(255 * opacity * fill_opacity))
        outer = max(3, round((_num(item.get("connector_width"), 18, 4, 60) + _num(item.get("stroke_width"), 2.5, 0, 40) * 2) * scale))
        inner = max(1, round(_num(item.get("connector_width"), 18, 4, 60) * scale))
        # Isolate each connector: its transparent core must not erase an
        # earlier connector, and a hidden outline must not erase its fill.
        pad = outer + 2
        left = max(0, math.floor(min(p[0] for p in points) - pad))
        top = max(0, math.floor(min(p[1] for p in points) - pad))
        right = min(overlay.width, math.ceil(max(p[0] for p in points) + pad))
        bottom = min(overlay.height, math.ceil(max(p[1] for p in points) + pad))
        if right <= left or bottom <= top:
            continue
        connector = Image.new("RGBA", (right-left, bottom-top))
        draw = ImageDraw.Draw(connector)
        local = [(x-left, y-top) for x,y in points]
        if stroke[3]:
            draw.line(local, fill=stroke, width=outer, joint="curve")
        draw.line(local, fill=fill, width=inner, joint="curve")
        overlay.alpha_composite(connector, (left, top))


def _decorated_ellipse(cx,cy,rx,ry,style,tailx,taily,kind):
    points=[]
    for i in range(129):
        a=-math.pi+2*math.pi*i/128
        if style=="burst": r=(1 if i%8<4 else .79)
        elif style=="cloud": r=.88+.11*math.cos(12*a)
        else: r=.96+.028*math.sin(15*a)+.018*math.cos(23*a)
        points.append((cx+rx*math.cos(a)*r,cy+ry*math.sin(a)*r))
    return points


def merge_groups(elements: list[dict]) -> list[list[dict]]:
    """Undirected merge relationships; keep source objects and text independent."""
    valid = {str(e.get("id")): e for e in elements
             if isinstance(e.get("id"), str) and e.get("kind") in ("speech", "thought")
             and e.get("visible", True)}
    neighbors = {key: set() for key in valid}
    for key, e in valid.items():
        other = e.get("merge_with")
        if isinstance(other, str) and other in valid and other != key:
            neighbors[key].add(other)
            neighbors[other].add(key)
    groups = []
    seen = set()
    for key in valid:
        if key in seen:
            continue
        frontier = [key]
        seen.add(key)
        members = []
        while frontier:
            active = frontier.pop(0)
            members.append(valid[active])
            for other in neighbors[active]:
                if other not in seen:
                    seen.add(other)
                    frontier.append(other)
        if len(members) > 1:
            groups.append(members)
    return groups


def _merged_silhouette(overlay: Image.Image, members: list[dict], scale: float):
    """True union of opaque body/tail masks; stroke only the outside edge."""
    shapes = []
    limits = []
    for element in members:
        preset = resolve_preset(element)
        body = shape_points(element, preset, scale)
        if not body:
            continue
        tails = independent_tail_segments(body, element, preset, scale) if element["kind"] == "speech" else []
        circles = thought_trail(body, element, preset, scale) if element["kind"] == "thought" else []
        shapes.append((body, tails, circles))
        limits.extend(body)
        for t in tails:
            if t["kind"] != "stem":
                limits.extend([t["start"], *t["path"]])
        for x, y, r in circles:
            limits.extend(((x-r, y-r), (x+r, y+r)))
    if not limits:
        return False
    margin = max(9, round(14 * scale))
    left = max(0, int(math.floor(min(p[0] for p in limits))) - margin)
    top = max(0, int(math.floor(min(p[1] for p in limits))) - margin)
    right = min(overlay.width, int(math.ceil(max(p[0] for p in limits))) + margin)
    bottom = min(overlay.height, int(math.ceil(max(p[1] for p in limits))) + margin)
    if right <= left or bottom <= top:
        return True
    width, height = right - left, bottom - top
    mask = Image.new("L", (width, height), 0)
    draw = ImageDraw.Draw(mask)
    def translate(p):
        return (p[0]-left, p[1]-top)
    for body, tails, circles in shapes:
        draw.polygon([translate(p) for p in body], fill=255)
        for t in tails:
            if t["kind"] != "stem":
                draw.polygon([translate(t["start"]), *[translate(p) for p in t["path"]]], fill=255)
        for x, y, r in circles:
            draw.ellipse((x-r-left,y-r-top,x+r-left,y+r-top), fill=255)
    master = members[0]
    opacity = _num(master.get("opacity"), 1, 0, 1)
    fill_opacity = _num(master.get("fill_opacity"), resolve_preset(master).get("defaults", {}).get("fill_opacity", 1), 0, 1)
    # The fill is shared, but each visible OUTER perimeter segment retains
    # its originating balloon's dashed/solid style, color and stroke width.
    max_stroke = max(_num(member.get("stroke_width"), 2.6, 0, 40) for member in members)
    radius = max(1, min(18, round(max_stroke * scale) + 2))
    eroded = mask.filter(ImageFilter.MinFilter(radius * 2 + 1))
    outer_perimeter = ImageChops.subtract(mask, eroded)

    fill_mask = mask.point(lambda value: round(value * opacity * fill_opacity))
    fill = Image.new("RGBA", mask.size, (*_hex(master.get("fill"), "#f6eedc"), 0))
    fill.putalpha(fill_mask)

    # draw_vector already handles authored dashed styles and individual tails.
    # Draw each member on its own transparent layer, then clip its outline to
    # the OUTSIDE of the union. Overlapping interior outlines stay invisible.
    for member in members:
        preset = resolve_preset(member)
        local = dict(member)
        for key in ("x", "tail_x", "tail2_x", "tail3_x"):
            if key in local:
                local[key] = float(local[key]) - left / scale
        for key in ("y", "tail_y", "tail2_y", "tail3_y"):
            if key in local:
                local[key] = float(local[key]) - top / scale
        if isinstance(member.get("tail_points"), list):
            local["tail_points"] = []
            for point in member["tail_points"]:
                if not isinstance(point, dict):
                    continue
                moved = dict(point)
                moved["x"] = float(point["x"]) - left / scale
                moved["y"] = float(point["y"]) - top / scale
                if isinstance(point.get("bend_points"), list):
                    moved["bend_points"] = [
                        {**bend, "x": float(bend["x"]) - left / scale,
                         "y": float(bend["y"]) - top / scale}
                        for bend in point["bend_points"] if isinstance(bend, dict)
                    ]
                local["tail_points"].append(moved)
        single_ink = Image.new("RGBA", mask.size, (0, 0, 0, 0))
        stroke_color = (*_hex(member.get("stroke"), "#50352a"),
                        round(255 * _num(member.get("opacity"), 1, 0, 1)))
        width_px = max(1, round(_num(member.get("stroke_width"), 2.6, 0, 40) * scale))
        draw_vector(ImageDraw.Draw(single_ink), local, preset, scale,
                    (0, 0, 0, 0), stroke_color, width_px)
        visible_alpha = ImageChops.multiply(single_ink.getchannel("A"), outer_perimeter)
        single_ink.putalpha(visible_alpha)
        fill.alpha_composite(single_ink)
    overlay.alpha_composite(fill, (left, top))
    return True


def _draw_item(overlay: Image.Image, item: dict, scale: float, suppress_balloon_shape: bool = False):
    x = round(item["x"] * scale)
    y = round(item["y"] * scale)
    w = max(12, round(item["w"] * scale))
    h = max(12, round(item["h"] * scale))
    cx, cy = x + w / 2, y + h / 2
    width = max(1, round(item["stroke_width"] * scale))
    opacity = item["opacity"]
    fill = (*_hex(item.get("fill"), "#f8f1df"), int(255 * opacity))
    stroke = (*_hex(item.get("stroke"), "#49342c"), int(255 * opacity))
    ink = (*_hex(item.get("color"), "#322720"), int(255 * opacity))
    kind = item["kind"]
    # Compose each element on its own layer: semi-transparent fills blend with the
    # original without diminishing the text or stroke and preserve overlapping layers.
    target = Image.new("RGBA", overlay.size, (0, 0, 0, 0))
    asset_drawn = _render_asset(target, item, scale) if item.get("asset_id") and not suppress_balloon_shape else False
    draw = ImageDraw.Draw(target)
    if not suppress_balloon_shape and not asset_drawn and kind in ("speech", "thought", "caption", "narration"):
        preset = resolve_preset(item)
        # A translucent contour must blend over the fill, not punch a hole
        # through it. Keep the old/default fully opaque path unchanged.
        outline_opacity = _num(item.get("outline_opacity"), 1, 0, 1)
        if 0 < outline_opacity < 1:
            outline_layer = Image.new("RGBA", overlay.size)
            draw_vector(draw, item, preset, scale, fill, stroke, width,
                        outline_draw=ImageDraw.Draw(outline_layer))
            target.alpha_composite(outline_layer)
        else:
            draw_vector(draw, item, preset, scale, fill, stroke, width)
    if not item["text"].strip() or kind == "stamp":
        overlay.alpha_composite(target)
        return
    if kind == "sfx":
        font, lines = _fit(draw, item, scale, w, h, sfx=True)
        mode = str(item.get("sfx_style") or "classic")
        fs = item["font_size"] * scale
        gap = fs*1.06
        total_h = len(lines)*gap
        weight = {"brush":4.0,"tall":2.5,"outline":4.0,"scratch":2.5,"whisper":.8,"heavy":6.0}.get(mode,2.5)
        for idx, line in enumerate(lines):
            tw = draw.textlength(line, font=font)
            px = cx - tw/2
            py = cy - total_h/2 + idx*gap
            fill_ink=(0,0,0,0) if mode=="outline" else ink
            if mode=="scratch":
                draw.text((px+scale, py-scale),line,font=font,fill=fill_ink,stroke_width=max(1,round(weight*scale)),stroke_fill=stroke,anchor="lt")
            draw.text((px, py), line, font=font, fill=fill_ink,
                      stroke_width=max(1, round(weight*scale)), stroke_fill=stroke, anchor="lt")
        # Positive degree in layout means clockwise in canvas coordinates.
        if abs(item["rotation"]) > .01:
            target = target.rotate(-item["rotation"], resample=Image.Resampling.BICUBIC,
                                   center=(cx,cy), expand=False)
        overlay.alpha_composite(target)
        return
    pad_x = (38 if asset_drawn else 19) * scale if kind in ("speech", "thought") else 17 * scale
    pad_y = (24 if asset_drawn else 16) * scale if kind in ("speech", "thought") else 12 * scale
    available_w, available_h = max(10, w-2*pad_x), max(10, h-2*pad_y)
    font, lines = _fit(draw, item, scale, available_w, available_h)
    line_height = max(font.size * 1.22, 9 * scale) if hasattr(font, "size") else 22*scale
    top = cy - (len(lines)*line_height)/2
    for i, line in enumerate(lines):
        tw = draw.textlength(line, font=font)
        px = x+pad_x if kind in ("narration", "caption") else cx - tw/2
        py = top + i*line_height
        draw.text((px, py), line, font=font, fill=ink, anchor="lt")
    overlay.alpha_composite(target)


def render_lettering(width: int, height: int, layout_json: str, supersample: int = 2) -> Image.Image:
    """Return a native-resolution RGBA lettering layer (never alters the source)."""
    elements = _parse(layout_json)
    if not elements:
        return Image.new("RGBA", (width, height), (0, 0, 0, 0))
    factor = max(1, min(3, int(supersample)))
    canvas = Image.new("RGBA", (width * factor, height * factor), (0, 0, 0, 0))
    scale = (width * factor)/1000.0
    groups = merge_groups(elements)
    group_of = {id(item): group for group in groups for item in group}
    rendered = set()
    _draw_connections(canvas, elements, scale)
    for item in elements:
        group = group_of.get(id(item))
        if group is None:
            _draw_item(canvas, item, scale)
            continue
        key = id(group)
        if key in rendered:
            continue
        rendered.add(key)
        if _merged_silhouette(canvas, group, scale):
            for part in group:
                _draw_item(canvas, part, scale, suppress_balloon_shape=True)
        else:
            for part in group:
                _draw_item(canvas, part, scale)
    if factor > 1:
        canvas = canvas.resize((width, height), Image.Resampling.LANCZOS)
    return canvas


def render_pil(source: Image.Image, layout_json: str) -> tuple[Image.Image, Image.Image]:
    base = source.convert("RGBA")
    letter_layer = render_lettering(base.width, base.height, layout_json)
    composite = Image.alpha_composite(base, letter_layer).convert("RGB")
    return composite, letter_layer


class ValhallaSpeechStudio:
    """An overlay/editor node: no text-to-image model, no prompt, no popup."""

    @classmethod
    def INPUT_TYPES(cls):
        return {"required": {
            "image": ("IMAGE",),
            "layout_json": ("STRING", {"default": '{"version":1,"coordinate_system":"width1000","elements":[]}',
                                      "multiline": True}),
        }}

    RETURN_TYPES = ("IMAGE", "IMAGE", "MASK")
    RETURN_NAMES = ("image", "lettering_layer", "lettering_mask")
    FUNCTION = "apply_lettering"
    CATEGORY = "Valhalla/Comic"
    DESCRIPTION = "Valhalla Speech Studio v2.4.9: editable merge of overlapping balloons, independent text and tails, connected balloons and motion/emotion FX."

    def apply_lettering(self, image, layout_json):
        batch = []
        layers = []
        masks = []
        preview = None
        for frame in image:
            rgb = (frame[:, :, :3].detach().cpu().numpy().clip(0, 1)*255).round().astype(np.uint8)
            original = Image.fromarray(rgb, "RGB")
            final, overlay = render_pil(original, layout_json)
            final_np = np.asarray(final, dtype=np.float32).copy()/255.0
            rgb_overlay = np.asarray(overlay.convert("RGB"), dtype=np.float32).copy()/255.0
            alpha = np.asarray(overlay.getchannel("A"), dtype=np.float32).copy()/255.0
            batch.append(torch.from_numpy(final_np))
            layers.append(torch.from_numpy(rgb_overlay))
            masks.append(torch.from_numpy(alpha))
            if preview is None:
                preview = original.copy()
        ui = {}
        if preview is not None and folder_paths is not None:
            try:
                preview.thumbnail((1600, 1600), Image.Resampling.LANCZOS)
                filename = "valhalla_speech_studio_source_" + uuid.uuid4().hex[:12] + ".png"
                Path(folder_paths.get_temp_directory()).mkdir(parents=True, exist_ok=True)
                preview.save(Path(folder_paths.get_temp_directory()) / filename)
                # Use a private metadata key instead of ComfyUI's standard
                # `images` preview. The latter creates an unwanted second
                # image widget below our own scroll-zoom lettering preview.
                # The JavaScript extension picks up `tecl_source_preview`.
                ui = {"tecl_source_preview": [{"filename": filename, "subfolder": "", "type": "temp"}]}
            except (OSError, ValueError):
                ui = {}
        return {"ui": ui, "result": (torch.stack(batch), torch.stack(layers), torch.stack(masks))}


# Legacy Python import for third-party callers and prior tests.
TheEmpireComicLettering = ValhallaSpeechStudio
