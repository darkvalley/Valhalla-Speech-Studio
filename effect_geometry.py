"""Original editable comic effect geometry shared with the Speech Studio canvas."""
from __future__ import annotations
import json, math
from pathlib import Path
from PIL import Image, ImageDraw, ImageColor

LIBRARY_PATH = Path(__file__).resolve().parent / "web/assets/effect_library.json"
EFFECTS = {p["id"]: p for p in json.loads(LIBRARY_PATH.read_text(encoding="utf-8"))["presets"]}
MAX_PARTS, MAX_POINTS = 64, 64

def number(v, default, lo, hi):
    try:
        v=float(v)
        return max(lo,min(hi,v)) if math.isfinite(v) else default
    except (ValueError, TypeError, OverflowError):
        return default

def normalize_part(raw):
    if not isinstance(raw,dict) or not isinstance(raw.get("points"),list):
        return None
    points=[[number(p[0],.5,-1.5,2.5),number(p[1],.5,-1.5,2.5)] for p in raw["points"][:MAX_POINTS] if isinstance(p,(list,tuple)) and len(p)==2]
    closed=raw.get("closed") is True and len(points)>=3
    if len(points)<2:return None
    fill=raw.get("fill")
    return {"name":str(raw.get("name") or "Ink stroke")[:80], "points":points,"closed":closed,
            "smooth":raw.get("smooth") is True,"fill":fill if closed and fill in ("ink","paper") else "none",
            "weight":number(raw.get("weight"),1,0,4),"opacity":number(raw.get("opacity"),1,0,1)}

def normalize_effect(item):
    preset=EFFECTS.get(str(item.get("effect_id")),{})
    raw=item.get("effect_parts")
    if not isinstance(raw,list):raw=preset.get("parts",[])
    item["effect_parts"]=[p for x in raw[:MAX_PARTS] if (p:=normalize_part(x)) is not None]
    item["effect_id"]=str(item.get("effect_id") or "")[:100]
    item["effect_weight"]=number(item.get("effect_weight"),1,.1,4)
    item["effect_fill_alpha"]=number(item.get("effect_fill_alpha"),1,0,1)
    item["effect_text_size"]=number(item.get("effect_text_size"),1,.15,3)
    item["effect_text_outline"]=number(item.get("effect_text_outline"),.8,0,8)
    item["effect_text_angle"]=number(item.get("effect_text_angle"),preset.get("text_angle",0),-180,180)
    box=item.get("effect_text_box")
    if not isinstance(box,(list,tuple)) or len(box)!=4:box=preset.get("text_box",[.5,.5,.60,.36])
    item["effect_text_box"]=[number(box[0],.5,-1.5,2.5),number(box[1],.5,-1.5,2.5),number(box[2],.6,.03,2),number(box[3],.36,.03,2)]
    item["text"]=str(item.get("text") or "")[:120]
    item["text_stroke"]=str(item.get("text_stroke") or "#f6eedc")
    return item

def samples(part):
    """Shared Catmull-Rom interpolation. Anchors remain directly editable."""
    pts=part["points"]; n=len(pts); closed=part["closed"]
    if not part["smooth"] or n<3:
        return pts+[pts[0]] if closed else pts[:]
    def at(i):return pts[i%n] if closed else pts[max(0,min(n-1,i))]
    out=[pts[0]]
    for i in range(n if closed else n-1):
        a,b,c,d=(at(i-1),at(i),at(i+1),at(i+2))
        for j in range(1,9):
            t=j/8
            out.append([.5*(2*b[k]+(-a[k]+c[k])*t+(2*a[k]-5*b[k]+4*c[k]-d[k])*t*t+(-a[k]+3*b[k]-3*c[k]+d[k])*t*t*t) for k in (0,1)])
    return out

def world_point(item,point):
    x,y=(point[0]-.5)*item["w"],(point[1]-.5)*item["h"]
    a=math.radians(item.get("rotation",0));c,s=math.cos(a),math.sin(a)
    return (item["x"]+item["w"]/2+x*c-y*s,item["y"]+item["h"]/2+x*s+y*c)

def width(item,part):
    return max(.5,min(item["w"],item["h"])*.021)*item["effect_weight"]*part["weight"]

def rgb(value,default):
    try:return ImageColor.getrgb(value)[:3]
    except (ValueError,TypeError):return ImageColor.getrgb(default)[:3]

def draw_effect(overlay,item,scale):
    """Render vector parts at native output resolution, no raster source assets.
    Per-part fills and strokes are alpha-composited, including at intersections.
    """
    opacity=item["opacity"]
    if opacity<=0:return
    ink=rgb(item.get("stroke"),"#50352a")
    paper=rgb(item.get("fill"),"#f6eedc")
    for part in item["effect_parts"]:
        alpha=opacity*part["opacity"]
        if alpha<=0:continue
        points=[tuple(c*scale for c in world_point(item,p)) for p in samples(part)]
        sw=width(item,part)*scale
        radius=max(2,sw/2+2)
        l=max(0,math.floor(min(x for x,y in points)-radius));t=max(0,math.floor(min(y for x,y in points)-radius))
        r=min(overlay.width,math.ceil(max(x for x,y in points)+radius+1));b=min(overlay.height,math.ceil(max(y for x,y in points)+radius+1))
        if r<=l or b<=t:continue
        local=[(x-l,y-t) for x,y in points]
        # Separate fill and outline preserve alpha when ink overlaps paper.
        if part["closed"] and part["fill"]!="none":
            fa=alpha*(item["effect_fill_alpha"] if part["fill"]=="paper" else 1)
            if fa>0:
                layer=Image.new("RGBA",(r-l,b-t))
                ImageDraw.Draw(layer).polygon(local,fill=(*(paper if part["fill"]=="paper" else ink),round(255*fa)))
                overlay.alpha_composite(layer,(l,t))
        if sw>0:
            layer=Image.new("RGBA",(r-l,b-t));d=ImageDraw.Draw(layer)
            stroke=(*ink,round(255*alpha));px=max(1,round(sw))
            d.line(local,fill=stroke,width=px,joint="curve")
            # Rounded caps match Canvas lineCap. Draw joins on a single alpha layer.
            rr=px/2
            for x,y in (local if len(local)==2 else [local[0],local[-1]]):
                d.ellipse((x-rr,y-rr,x+rr,y+rr),fill=stroke)
            overlay.alpha_composite(layer,(l,t))

def text_item(item):
    """An independent, transformable text anchor inside the parent FX."""
    x,y,w,h=item["effect_text_box"]
    cx,cy=world_point(item,[x,y])
    ww,hh=max(20,item["w"]*w),max(20,item["h"]*h)
    return {"kind":"free_text","text":item["text"],"x":cx-ww/2,"y":cy-hh/2,"w":ww,"h":hh,
            "font":item.get("font") or "bold","font_size":max(6,min(300,hh*.95*item["effect_text_size"])),
            "path_points":[[.02,.5],[.5,.5],[.98,.5]],"fit_path":True,"follow_path":False,
            "size_start":1,"size_mid":1,"size_end":1,"glyph_overrides":{},"rotation":((item["rotation"]+item["effect_text_angle"]+180)%360)-180,
            "opacity":item["opacity"],"color":item.get("color") or "#32251f","stroke":item["text_stroke"],
            "stroke_width":item["effect_text_outline"],"outline_opacity":1}
