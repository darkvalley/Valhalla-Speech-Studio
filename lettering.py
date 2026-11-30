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

try:
    from .effect_geometry import normalize_effect, draw_effect, text_item as effect_text_item
except ImportError:
    from effect_geometry import normalize_effect, draw_effect, text_item as effect_text_item

KINDS = {"speech", "thought", "narration", "caption", "sfx", "stamp", "free_text", "vector_effect"}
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
        for key in ("connector_start_anchor","connector_end_anchor"):
            if item.get(key) is not None:obj[key]=_num(item[key],0,0,1)
        if item.get("outline_style") in {"solid", "dashed", "broken", "heavy", "thin", "faint", "preset"}:
            obj["outline_style"] = item.get("outline_style")
        # Legacy speech/thought shapes migrate to v2's fully editable vector library.
        if obj["kind"] in ("speech", "thought", "narration", "caption"):
            preset = resolve_preset(obj)
            obj["preset_id"] = preset["id"]
            if obj.get("asset_id", "").startswith("balloons_"):
                obj.pop("asset_id", None)
        if obj["kind"] == "free_text":
            if "stroke_width" not in item:
                obj["stroke_width"] = 0
            _free_normalize(obj)
        if obj["kind"] == "vector_effect":
            normalize_effect(obj)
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
    strength = min(92.0, length * 0.20) * max(0.0, min(1.0, _num(curve,.22,0,1)))
    cx = (ax + bx) / 2 + nx * strength
    cy = (ay + by) / 2 + ny * strength
    pts = []
    for i in range(steps + 1):
        t = i / steps
        s = 1 - t
        pts.append((s * s * ax + 2 * s * t * cx + t * t * bx,
                    s * s * ay + 2 * s * t * cy + t * t * by))
    return pts


def _contour_anchor(points, point):
    """Closest normalized segment position, matching nearestContourAnchor in JS."""
    if not points:return 0.0
    best=float("inf");anchor=0.0
    x,y=point
    for i,a in enumerate(points):
        b=points[(i+1)%len(points)]
        dx,dy=b[0]-a[0],b[1]-a[1]
        u=max(0,min(1,((x-a[0])*dx+(y-a[1])*dy)/max(1e-12,dx*dx+dy*dy)))
        distance=(x-a[0]-dx*u)**2+(y-a[1]-dy*u)**2
        if distance<best:best=distance;anchor=(i+u)/len(points)
    return anchor%1


def _contour_point(points,anchor):
    f=(anchor%1)*len(points);i=int(f);u=f-i
    a,b=points[i],points[(i+1)%len(points)]
    return (a[0]+(b[0]-a[0])*u,a[1]+(b[1]-a[1])*u)


def _contour_normal(points,anchor,center):
    q=_contour_point(points,anchor)
    a=_contour_point(points,anchor-1/len(points));b=_contour_point(points,anchor+1/len(points))
    nx,ny=b[1]-a[1],a[0]-b[0];length=math.hypot(nx,ny)
    if length<1e-9:nx,ny=q[0]-center[0],q[1]-center[1];length=math.hypot(nx,ny) or 1
    if nx*(q[0]-center[0])+ny*(q[1]-center[1])<0:nx,ny=-nx,-ny
    return nx/length,ny/length


def _connection_endpoints(source, target, normals=False):
    sc=shape_points(source,resolve_preset(source),1)
    tc=shape_points(target,resolve_preset(target),1)
    if not sc or not tc:return None
    a=source.get("connector_start_anchor")
    b=source.get("connector_end_anchor")
    if a is None:a=_contour_anchor(sc,(target["x"]+target["w"]/2,target["y"]+target["h"]/2))
    if b is None:b=_contour_anchor(tc,(source["x"]+source["w"]/2,source["y"]+source["h"]/2))
    a,b=_num(a,0,0,1),_num(b,0,0,1)
    start,end=_contour_point(sc,a),_contour_point(tc,b)
    if not normals:return start,end
    ns=_contour_normal(sc,a,(source["x"]+source["w"]/2,source["y"]+source["h"]/2))
    nt=_contour_normal(tc,b,(target["x"]+target["w"]/2,target["y"]+target["h"]/2))
    return start,end,ns,nt


def _connector_curve(start,end,ns,nt,curve):
    dx,dy=end[0]-start[0],end[1]-start[1];length=max(1,math.hypot(dx,dy))
    nx,ny=-dy/length,dx/length
    strength=min(92,length*.2)*_num(curve,.22,0,1)
    reach=max(8,length*.38)
    c1=(start[0]+ns[0]*reach+nx*strength,start[1]+ns[1]*reach+ny*strength)
    c2=(end[0]+nt[0]*reach+nx*strength,end[1]+nt[1]*reach+ny*strength)
    return [tuple((1-t)**3*start[k]+3*(1-t)**2*t*c1[k]+3*(1-t)*t*t*c2[k]+t**3*end[k] for k in (0,1)) for t in (i/32 for i in range(33))]


def _connection_bridges(elements, scale):
    lookup={e["id"]:e for e in elements if isinstance(e.get("id"),str) and e.get("visible",True) and e.get("kind") in ("speech","thought")}
    bridges=[]
    for e in lookup.values():
        target=lookup.get(e.get("connect_to")) if isinstance(e.get("connect_to"),str) else None
        if target is None or target is e:continue
        ends=_connection_endpoints(e,target,normals=True)
        if not ends:continue
        start,end,ns,nt=ends
        width=_num(e.get("connector_width"),18,4,60)
        points=_connector_curve(start,end,ns,nt,e.get("connector_curve",.22))
        inset=width/2+max(2,_num(e.get("stroke_width"),2.6,0,40))
        mask_points=[(start[0]-ns[0]*inset,start[1]-ns[1]*inset),*points,(end[0]-nt[0]*inset,end[1]-nt[1]*inset)]
        scale_pts=lambda pts:[(x*scale,y*scale) for x,y in pts]
        bridges.append({"source":e,"target":target,"points":scale_pts(points),"mask_points":scale_pts(mask_points),"width":width*scale})
    return bridges


def _connector_line_style(e):
    preset=resolve_preset(e)
    style=e.get("outline_style")
    if not style or style=="preset":style=preset["shape"].get("line","solid")
    return "dashed" if style=="dashed" else "broken" if style=="broken" or (e.get("ink_style") or preset["shape"].get("ink_style"))=="broken" else "solid"


def _uniform_connection_outline(members):
    def signature(e):
        return (e.get("stroke") or "#50352a",_num(e.get("stroke_width"),2.6,0,40),
                _num(e.get("opacity"),1,0,1),_num(e.get("outline_opacity"),1,0,1))
    return all(_connector_line_style(e)=="solid" and (e.get("ink_style") or resolve_preset(e)["shape"].get("ink_style") or "clean")=="clean"
               and signature(e)==signature(members[0]) for e in members)


def _trace_bridge(draw, points, width, scale=1, style="solid"):
    width=max(1,round(width))
    if style=="solid":
        r=width/2
        for a,b in zip(points,points[1:]):
            dx,dy=b[0]-a[0],b[1]-a[1];length=math.hypot(dx,dy)
            if length<=1e-9:continue
            nx,ny=-dy*r/length,dx*r/length
            draw.polygon([(a[0]+nx,a[1]+ny),(b[0]+nx,b[1]+ny),
                          (b[0]-nx,b[1]-ny),(a[0]-nx,a[1]-ny)],fill=255)
        for x,y in points:draw.ellipse((x-r,y-r,x+r,y+r),fill=255)
        return
    # Same length-based dash pattern as preview. No endcap crosses the joint.
    lengths=(13*scale,9*scale) if style=="dashed" else (27*scale,7*scale)
    on=True;remaining=lengths[0];segment=[]
    for a,b in zip(points,points[1:]):
        dx,dy=b[0]-a[0],b[1]-a[1];dist=math.hypot(dx,dy);pos=0
        while pos<dist-1e-9:
            step=min(remaining,dist-pos)
            if on:
                if not segment:segment.append((a[0]+dx*pos/dist,a[1]+dy*pos/dist))
                segment.append((a[0]+dx*(pos+step)/dist,a[1]+dy*(pos+step)/dist))
            pos+=step;remaining-=step
            if remaining<=1e-9:
                if len(segment)>1:draw.line(segment,fill=255,width=width,joint="curve")
                segment=[];on=not on;remaining=lengths[0 if on else 1]
    if len(segment)>1:draw.line(segment,fill=255,width=width,joint="curve")


def _union_outline(mask,stroke_width):
    """Centered stroke of the outside union, with constant-cost radial probes."""
    r=max(1,round(stroke_width/2));d=max(1,round(r*math.sqrt(.5)))
    lo=mask.copy();hi=mask.copy()
    for dx,dy in ((r,0),(-r,0),(0,r),(0,-r),(d,d),(d,-d),(-d,d),(-d,-d)):
        shifted=Image.new("L",mask.size,0);shifted.paste(mask,(dx,dy))
        lo=ImageChops.darker(lo,shifted);hi=ImageChops.lighter(hi,shifted)
    return ImageChops.subtract(hi,lo)


def _decorated_ellipse(cx,cy,rx,ry,style,tailx,taily,kind):
    points=[]
    for i in range(129):
        a=-math.pi+2*math.pi*i/128
        if style=="burst": r=(1 if i%8<4 else .79)
        elif style=="cloud": r=.88+.11*math.cos(12*a)
        else: r=.96+.028*math.sin(15*a)+.018*math.cos(23*a)
        points.append((cx+rx*math.cos(a)*r,cy+ry*math.sin(a)*r))
    return points


def merge_groups(elements: list[dict], include_connections=False) -> list[list[dict]]:
    """Undirected merge relationships; keep source objects and text independent."""
    valid = {str(e.get("id")): e for e in elements
             if isinstance(e.get("id"), str) and e.get("kind") in ("speech", "thought")
             and e.get("visible", True)}
    neighbors = {key: set() for key in valid}
    for key, e in valid.items():
        links=[e.get("merge_with")]
        if include_connections:links.append(e.get("connect_to"))
        for other in links:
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
    bridges=_connection_bridges(members,scale)
    for bridge in bridges:
        r=bridge["width"]/2
        for x,y in bridge["mask_points"]:limits.extend(((x-r,y-r),(x+r,y+r)))
    if not limits:
        return False
    margin = max(9, round(14 * scale))
    if bridges:margin=max(margin,round((max(_num(m.get("stroke_width"),2.6,0,40) for m in members)/2+4)*scale))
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
    for bridge in bridges:
        _trace_bridge(draw,[translate(p) for p in bridge["mask_points"]],bridge["width"],scale)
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

    def paint_ring(member, bridge=None):
        sw=_num(member.get("stroke_width"),2.6,0,40)*scale
        alpha=_num(member.get("opacity"),1,0,1)*_num(member.get("outline_opacity"),1,0,1)
        if sw<=0 or alpha<=0:return
        mask_ring=_union_outline(mask,sw)
        if bridge is not None:
            region=Image.new("L",mask.size,0)
            style=_connector_line_style(member)
            _trace_bridge(ImageDraw.Draw(region),[translate(p) for p in bridge["mask_points" if style=="solid" else "points"]],bridge["width"]+sw*2,scale,style)
            mask_ring=ImageChops.multiply(mask_ring,region)
        ring=Image.new("RGBA",mask.size,(*_hex(member.get("stroke"),"#50352a"),0))
        ring.putalpha(mask_ring.point(lambda v:round(v*alpha)))
        fill.alpha_composite(ring)

    if bridges and _uniform_connection_outline(members):
        paint_ring(master)
        overlay.alpha_composite(fill,(left,top))
        return True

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
    for bridge in bridges:paint_ring(bridge["source"],bridge)
    overlay.alpha_composite(fill, (left, top))
    return True


# Free lettering: same normalized Catmull-Rom geometry and spacing in the JS editor.
_FREE_POINT_LIMIT = 12
_FREE_TEXT_LIMIT = 120
_FREE_DEFAULT_PATH = [[.08, .5], [.5, .5], [.92, .5]]


def _free_text(value):
    import unicodedata
    return unicodedata.normalize("NFC", str(value or "")).replace("\r", " ").replace("\n", " ").replace("\t", " ")[:_FREE_TEXT_LIMIT]


def _free_normalize(item):
    points = []
    source = item.get("path_points")
    if isinstance(source, list):
        for p in source[:_FREE_POINT_LIMIT]:
            if isinstance(p, (list, tuple)) and len(p) == 2:
                points.append([_num(p[0], .5, 0, 1), _num(p[1], .5, 0, 1)])
    item["path_points"] = points if len(points) >= 2 else [p[:] for p in _FREE_DEFAULT_PATH]
    item["text"] = _free_text(item.get("text"))
    for key in ("size_start", "size_mid", "size_end"):
        item[key] = _num(item.get(key), 1, .15, 3)
    item["follow_path"] = item.get("follow_path") is not False
    item["fit_path"] = item.get("fit_path") is not False
    source = item.get("glyph_overrides")
    overrides = {}
    if isinstance(source, dict):
        for i in range(len(item["text"])):
            g = source.get(str(i))
            if isinstance(g, dict):
                overrides[str(i)] = {k: _num(g.get(k), d, lo, hi) for k, d, lo, hi in (
                    ("scale", 1, .15, 3), ("contour_scale", 1, .15, 4), ("stretch", 1, .25, 3), ("stretch_y", 1, .25, 3),
                    ("angle", 0, -180, 180), ("dx", 0, -1, 1), ("dy", 0, -1, 1))}
    item["glyph_overrides"] = overrides
    mode = item.get("free_bg_enabled")
    item["free_bg_enabled"] = "path" if mode == "path" else "yes" if (mode == "yes" or mode is True) else "no"
    for key,default,lo,hi in (("free_bg_margin",10,0,80),("free_bg_border_width",2.5,0,30),("free_bg_opacity",1,0,1),("free_bg_border_opacity",1,0,1),("free_bg_tip_curve",.75,0,1)):
        item[key] = _num(item.get(key),default,lo,hi)
    item["free_bg_color"] = str(item.get("free_bg_color") or item.get("fill") or "#f6eedc")
    item["free_bg_border"] = str(item.get("free_bg_border") or "#50352a")
    # A tip is an offset relative to the associated spline endpoint, not a glyph.
    for side in ("start", "end"):
        key = "free_bg_" + side + "_tip"
        raw = item.get(key)
        item[key] = [_num(v,0,-4,4) for v in raw] if isinstance(raw,(list,tuple)) and len(raw)==2 else None
    return item


def free_path_samples(e):
    """Polyline of a smooth spline, measured in virtual canvas units."""
    points = [(e["x"] + p[0]*e["w"], e["y"] + p[1]*e["h"]) for p in e["path_points"]]
    samples = [(*points[0], 0, 0.0)]
    length = 0.0
    for i in range(len(points)-1):
        a, b, c, d = points[max(0,i-1)], points[i], points[i+1], points[min(i+2,len(points)-1)]
        for j in range(1, 25):
            t = j/24
            xy = tuple(.5*(2*b[k]+(-a[k]+c[k])*t+(2*a[k]-5*b[k]+4*c[k]-d[k])*t*t+(-a[k]+3*b[k]-3*c[k]+d[k])*t*t*t) for k in (0,1))
            length += math.hypot(xy[0]-samples[-1][0], xy[1]-samples[-1][1])
            samples.append((*xy, i, length))
    return samples


def free_glyph_layout(e):
    """Each code point has a center, font size, width stretch and local angle."""
    chars = list(e["text"])
    if not chars:
        return []
    samples = free_path_samples(e)
    length = samples[-1][3]
    sizes, widths, overrides = [], [], []
    for i, ch in enumerate(chars):
        t = i/(len(chars)-1) if len(chars)>1 else .5
        a,b,u = (e["size_start"],e["size_mid"],t*2) if t<=.5 else (e["size_mid"],e["size_end"],t*2-1)
        u = u*u*(3-2*u)
        g = e["glyph_overrides"].get(str(i), {})
        size = min(900, e["font_size"]*(a+(b-a)*u)*g.get("scale",1))
        weight = .40 if ch == " " else .43 if ch in "Iil1!|.,:" else 1.0 if ch in "MW@%mw" else .84
        if not e["follow_path"] and ch != " ":
            weight = max(.94,weight)
        sizes.append(size)
        widths.append(max(1, size*weight*g.get("stretch",1)))
        overrides.append(g)
    total = sum(widths)
    fit = min(1, length/total) if e["fit_path"] and length>1 else 1
    cursor = 0.0
    j = 1
    result = []
    for i, ch in enumerate(chars):
        t = (cursor+widths[i]/2)/total
        cursor += widths[i]
        distance = t*length
        while j<len(samples)-1 and samples[j][3]<distance:
            j+=1
        a,b = samples[j-1],samples[j]
        u = (distance-a[3])/(b[3]-a[3]) if b[3]>a[3] else 0
        x,y = a[0]+(b[0]-a[0])*u,a[1]+(b[1]-a[1])*u
        path_angle = math.degrees(math.atan2(b[1]-a[1],b[0]-a[0]))
        angle = path_angle if e["follow_path"] else 0
        g = overrides[i]
        result.append({"glyph":ch, "index":i, "x":x+g.get("dx",0)*e["w"], "y":y+g.get("dy",0)*e["h"],
                       "size":max(1,min(900,max(1,sizes[i]*fit)*g.get("contour_scale",1))), "contour_base_size":max(1,sizes[i]*fit), "stretch":g.get("stretch",1), "stretch_y":g.get("stretch_y",1), "angle":angle+g.get("angle",0),
                       "path_distance":distance, "path_angle":path_angle, "path_x":x, "path_y":y})
    return result


def _free_glyph_position(item, glyph, scale):
    cx,cy = item["x"]+item["w"]/2,item["y"]+item["h"]/2
    a = math.radians(item["rotation"])
    c,s = math.cos(a),math.sin(a)
    dx,dy = glyph["x"]-cx,glyph["y"]-cy
    return (cx+dx*c-dy*s)*scale,(cy+dx*s+dy*c)*scale


def _expanded_glyph_mask(glyph, item, scale, radius):
    """Font outline expansion uses the same center, size, stretch and tilt as the visible letter."""
    font = _font(item.get("font","comic"),round(glyph["size"]*scale))
    sw=max(0,round(radius*scale))
    ch=glyph["glyph"]
    left,top,right,bottom=font.getbbox(ch,stroke_width=sw)
    if right<=left or bottom<=top:return None
    pad=3
    mask=Image.new("L",(right-left+2*pad,bottom-top+2*pad),0)
    ImageDraw.Draw(mask).text((pad-left,pad-top),ch,font=font,fill=255,stroke_width=sw,stroke_fill=255)
    bbox=mask.getbbox()
    if not bbox:return None
    mask=mask.crop(bbox)
    if abs(glyph["stretch"]-1)>.001 or abs(glyph["stretch_y"]-1)>.001:
        mask=mask.resize((max(1,round(mask.width*glyph["stretch"])),max(1,round(mask.height*glyph["stretch_y"]))),Image.Resampling.BICUBIC)
    angle=glyph["angle"]+item["rotation"]
    if abs(angle)>.01:mask=mask.rotate(-angle,Image.Resampling.BICUBIC,expand=True)
    x,y=_free_glyph_position(item,glyph,scale)
    return mask,round(x-mask.width/2),round(y-mask.height/2)


def _union_mask_patch(mask, patch, x, y):
    l,t=max(0,x),max(0,y)
    r,b=min(mask.width,x+patch.width),min(mask.height,y+patch.height)
    if r<=l or b<=t:return
    clipped=patch.crop((l-x,t-y,r-x,b-y))
    mask.paste(ImageChops.lighter(mask.crop((l,t,r,b)),clipped),(l,t))


def free_path_contour(e, glyphs=None):
    """Shared vector ribbon centerline and variable radius (virtual units).

    Nominal font box projected across the spline tangent, independent of font
    availability. Individual letter offsets do not move the editable guide.
    Smooth interpolation across spaces; rounded ends and joins in both renderers.
    """
    glyphs = free_glyph_layout(e) if glyphs is None else glyphs
    if not glyphs or not e["text"].strip():
        return []
    stroke = e["stroke_width"] if e.get("outline_opacity", 1) > 0 else 0
    anchors = []
    for g in glyphs:
        a = math.radians(g["angle"] - g["path_angle"])
        half = (g["size"]/2 + stroke) * (abs(math.sin(a))*g["stretch"] + abs(math.cos(a))*g["stretch_y"])
        anchors.append((g["path_distance"], max(.5, half)))
    samples = free_path_samples(e)
    if samples[-1][3] <= 1e-9:
        return [(samples[0][0], samples[0][1], max(r for _,r in anchors))]
    # Add exact glyph-center samples after direct edits, so narrow size
    # changes are not missed by the ordinary 24-step spline sampling.
    if any(g.get("contour_scale",1)!=1 for g in e["glyph_overrides"].values()):
        samples = sorted(samples+[(g["path_x"],g["path_y"],0,g["path_distance"]) for g in glyphs],key=lambda p:p[3])
    j = 0
    result = []
    for x,y,_,distance in samples:
        while j < len(anchors)-1 and anchors[j+1][0] <= distance:
            j += 1
        d,r = anchors[j]
        if j < len(anchors)-1 and distance > d:
            end,r2 = anchors[j+1]
            t = min(1, (distance-d)/(end-d)) if end>d else 0
            t = t*t*(3-2*t)
            r += (r2-r)*t
        result.append((x,y,r))
    return result


def free_path_tip_polygons(item, ribbon, added):
    """Tapered tips with tangent-continuous Bézier shoulders.

    Each end is a single sampled closed region, united with the ribbon.
    The outer mask uses an expanded cap and a bounded miter at the tip.
    """
    if not ribbon or item.get("free_bg_enabled") != "path":
        return []
    result = []
    margin = item["free_bg_margin"]
    curve = item.get("free_bg_tip_curve",.75)
    for side, endpoint in (("start", ribbon[0]), ("end", ribbon[-1])):
        tip = item.get("free_bg_" + side + "_tip")
        if tip is None:
            continue
        x,y,r = endpoint
        dx,dy = tip[0]*item["w"],tip[1]*item["h"]
        distance = math.hypot(dx,dy)
        inside = max(.5,r+margin)
        if distance <= inside + 1e-6:
            continue
        ux,uy = dx/distance,dy/distance
        extra = max(0,added-margin)
        def world(a,b):
            return (x+ux*a-uy*b,y+uy*a+ux*b)
        if curve <= 1e-9:
            radius = max(.5,r+added)
            length = distance + extra*min(8,distance/inside)
            theta = math.acos(min(1,radius/length))
            bx,half = radius*math.cos(theta),radius*math.sin(theta)
            result.append((world(bx,-half),world(length,0),world(bx,half)))
            continue
        # Form the inner spline first, then offset its sides along their
        # actual normals. This maintains a constant outline width at the
        # curved shoulder instead of tapering the ink towards the tip.
        radius,length = inside,distance
        theta = math.acos(min(1,radius/length))*(1-.25*curve)
        bx,half = radius*math.cos(theta),radius*math.sin(theta)
        span = length-bx
        tangent = min(span*.42,half*.82/max(.00001,math.cos(theta)))
        p0=(bx,-half)
        p1=(bx+tangent*math.sin(theta),-half+tangent*math.cos(theta))
        p2=(length-span*.24,-half*(.22-.13*curve))
        p3=(length,0)
        top=[]
        for i in range(33):
            t=i/32;u=1-t
            a,b = (u*u*u*p0[k]+3*u*u*t*p1[k]+3*u*t*t*p2[k]+t*t*t*p3[k] for k in (0,1))
            da,db = (3*u*u*(p1[k]-p0[k])+6*u*t*(p2[k]-p1[k])+3*t*t*(p3[k]-p2[k]) for k in (0,1))
            speed = max(1e-9,math.hypot(da,db))
            if i==32:
                a,b=length+extra*min(12,speed/max(1e-9,db)),0
            else:
                a,b=a+extra*db/speed,b-extra*da/speed
            top.append((a,b))
        result.append(tuple(world(a,b) for a,b in top)+tuple(world(a,-b) for a,b in reversed(top[:-1])))
    return result


def _path_ribbon_mask(mask, item, scale, ribbon, added):
    """Paint a single union of rounded discs and tapered connecting quads."""
    if not ribbon:
        return
    a = math.radians(item["rotation"])
    c,s = math.cos(a),math.sin(a)
    cx,cy = item["x"]+item["w"]/2,item["y"]+item["h"]/2
    points = [((cx+(x-cx)*c-(y-cy)*s)*scale,
               (cy+(x-cx)*s+(y-cy)*c)*scale,max(.5,(r+added)*scale)) for x,y,r in ribbon]
    draw = ImageDraw.Draw(mask)
    for x,y,r in points:
        draw.ellipse((x-r,y-r,x+r,y+r),fill=255)
    for (x,y,r),(u,v,q) in zip(points,points[1:]):
        length = math.hypot(u-x,v-y)
        if length <= 1e-9:
            continue
        nx,ny = -(v-y)/length,(u-x)/length
        draw.polygon([(x-nx*r,y-ny*r),(u-nx*q,v-ny*q),(u+nx*q,v+ny*q),(x+nx*r,y+ny*r)],fill=255)
    for triangle in free_path_tip_polygons(item,ribbon,added):
        draw.polygon([((cx+(x-cx)*c-(y-cy)*s)*scale,
                       (cy+(x-cx)*s+(y-cy)*c)*scale) for x,y in triangle],fill=255)


def _draw_free_background(overlay, item, scale, glyphs):
    if item.get("free_bg_enabled") not in ("yes", "path"):return
    opacity=item["opacity"]
    fa=item["free_bg_opacity"]*opacity
    ba=item["free_bg_border_opacity"]*opacity
    bw=item["free_bg_border_width"]
    if fa<=0 and (ba<=0 or bw<=0):return
    margin=item["free_bg_margin"]+(item["stroke_width"] if item.get("outline_opacity",1)>0 else 0)
    inner=Image.new("L",overlay.size,0)
    outer=Image.new("L",overlay.size,0) if ba>0 and bw>0 else None
    if item["free_bg_enabled"] == "path":
        ribbon = free_path_contour(item, glyphs)
        _path_ribbon_mask(inner,item,scale,ribbon,item["free_bg_margin"])
        if outer is not None:
            _path_ribbon_mask(outer,item,scale,ribbon,item["free_bg_margin"]+bw)
    else:
        for g in glyphs:
            if not g["glyph"].strip():continue
            patch=_expanded_glyph_mask(g,item,scale,margin)
            if patch:_union_mask_patch(inner,*patch)
            if outer is not None:
                patch=_expanded_glyph_mask(g,item,scale,margin+bw)
                if patch:_union_mask_patch(outer,*patch)
    def paint(mask,color,alpha):
        box=mask.getbbox()
        if not box or alpha<=0:return
        a=mask.crop(box)
        if alpha<1:a=a.point(lambda v:round(v*alpha))
        layer=Image.new("RGBA",a.size,(*color,0));layer.putalpha(a)
        overlay.alpha_composite(layer,box[:2])
    if outer is not None:
        paint(ImageChops.subtract(outer,inner),_hex(item["free_bg_border"],"#50352a"),ba)
    paint(inner,_hex(item["free_bg_color"],"#f6eedc"),fa)


def _draw_free_text(overlay, item, scale):
    """Optional glyph-contour background plus independently transformed lettering."""
    opacity = item["opacity"]
    if not opacity or not item["text"].strip():
        return
    cx,cy = item["x"]+item["w"]/2,item["y"]+item["h"]/2
    a = math.radians(item["rotation"])
    c,s = math.cos(a),math.sin(a)
    ink = (*_hex(item.get("color"), "#322720"),255)
    contour = (*_hex(item.get("stroke"), "#49342c"),255)
    stroke_width = max(0,round(item["stroke_width"]*scale))
    outline_alpha = _num(item.get("outline_opacity"),1,0,1)
    if not outline_alpha:
        stroke_width = 0
    glyphs=free_glyph_layout(item)
    _draw_free_background(overlay,item,scale,glyphs)
    for glyph in glyphs:
        ch = glyph["glyph"]
        if not ch.strip():
            continue
        font = _font(item.get("font","comic"),round(glyph["size"]*scale))
        # Tight glyph image: use the actual visible bbox rather than a baseline.
        left,top,right,bottom = font.getbbox(ch,stroke_width=stroke_width)
        if right<=left or bottom<=top:
            continue
        pad = 3
        layer = Image.new("RGBA",(right-left+2*pad,bottom-top+2*pad))
        xy = (pad-left,pad-top)
        draw = ImageDraw.Draw(layer)
        if stroke_width:
            draw.text(xy,ch,font=font,fill=contour,stroke_width=stroke_width,stroke_fill=contour)
            if outline_alpha<1:
                layer.putalpha(layer.getchannel("A").point(lambda v:round(v*outline_alpha)))
        inner = Image.new("RGBA",layer.size)
        ImageDraw.Draw(inner).text(xy,ch,font=font,fill=ink)
        layer.alpha_composite(inner)
        bounds = layer.getbbox()
        if not bounds:
            continue
        layer = layer.crop(bounds)
        if abs(glyph["stretch"]-1)>.001 or abs(glyph["stretch_y"]-1)>.001:
            layer = layer.resize((max(1,round(layer.width*glyph["stretch"])),max(1,round(layer.height*glyph["stretch_y"]))),Image.Resampling.BICUBIC)
        angle = glyph["angle"]+item["rotation"]
        if abs(angle)>.01:
            layer = layer.rotate(-angle,Image.Resampling.BICUBIC,expand=True)
        if opacity<1:
            layer.putalpha(layer.getchannel("A").point(lambda v:round(v*opacity)))
        dx,dy = glyph["x"]-cx,glyph["y"]-cy
        x,y = (cx+dx*c-dy*s)*scale,(cy+dx*s+dy*c)*scale
        overlay.alpha_composite(layer,(round(x-layer.width/2),round(y-layer.height/2)))


def _draw_effect_text(overlay, item, scale):
    """Set one word or a short phrase using natural font spacing in the FX box."""
    label=effect_text_item(item)
    text=_free_text(label["text"]).strip()
    if not text or label["opacity"]<=0:return
    max_w,max_h=label["w"]*scale,label["h"]*scale
    sw=max(0,round(label["stroke_width"]*scale))
    sz=max(1,round(label["font_size"]*scale))
    font=_font(label["font"],sz)
    left,top,right,bottom=font.getbbox(text,stroke_width=sw)
    ratio=min(1,max_w/max(1,right-left),max_h/max(1,bottom-top))
    if ratio<1:
        font=_font(label["font"],max(1,math.floor(sz*ratio)))
        left,top,right,bottom=font.getbbox(text,stroke_width=sw)
    pad=3;layer=Image.new("RGBA",(max(1,right-left+2*pad),max(1,bottom-top+2*pad)))
    alpha=round(label["opacity"]*255)
    ImageDraw.Draw(layer).text((pad-left,pad-top),text,font=font,fill=(*_hex(label["color"],"#32251f"),alpha),
        stroke_width=sw,stroke_fill=(*_hex(label["stroke"],"#f6eedc"),alpha))
    if abs(label["rotation"])>.01:layer=layer.rotate(-label["rotation"],Image.Resampling.BICUBIC,expand=True)
    cx=(label["x"]+label["w"]/2)*scale;cy=(label["y"]+label["h"]/2)*scale
    overlay.alpha_composite(layer,(round(cx-layer.width/2),round(cy-layer.height/2)))


def _draw_item(overlay: Image.Image, item: dict, scale: float, suppress_balloon_shape: bool = False):
    if item["kind"] == "free_text":
        _draw_free_text(overlay,item,scale)
        return
    if item["kind"] == "vector_effect":
        draw_effect(overlay,item,scale)
        if item["text"].strip():
            _draw_effect_text(overlay,item,scale)
        return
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
    groups = merge_groups(elements, include_connections=True)
    group_of = {id(item): group for group in groups for item in group}
    rendered = set()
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
    DESCRIPTION = "Valhalla Speech Studio v2.8.3: direct per-letter contour resize handles, smooth curved path tips, editable balloons and 218 original vector presets."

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
