"""Build the documentation galleries using the actual Speech Studio renderer.

Run in the node's normal ComfyUI Python environment. Only the panel backgrounds,
titles, speaker icons and optional numbered bend markers are documentation art;
all balloons, captions, text, tails and effects use the public renderer.
"""
from __future__ import annotations

import json
import math
import sys
from pathlib import Path

from PIL import Image, ImageDraw, ImageFont

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT))
from lettering import render_pil, PRESETS

OUT = ROOT / "previews"
PANEL_W, PANEL_H = 1000, 570
GOLD = "#d8b681"
IVORY = "#f5ebd6"
MUTED = "#bead96"
DARK = "#1b1a19"
FONTS = Path("/usr/share/fonts/truetype/dejavu")
FONT_FALLBACK = {
    "sans": ["C:/Windows/Fonts/segoeui.ttf", FONTS/"DejaVuSans.ttf"],
    "bold": ["C:/Windows/Fonts/segoeuib.ttf", FONTS/"DejaVuSans-Bold.ttf"],
    "serif": ["C:/Windows/Fonts/georgia.ttf", FONTS/"DejaVuSerif-Bold.ttf"],
}

def font(n, family="sans"):
    for f in FONT_FALLBACK[family]:
        if Path(f).exists():
            return ImageFont.truetype(str(f), n)
    return ImageFont.load_default(size=n)

def tip(x,y,anchor=.75,width=.11,bends=()):
    return {"x":x, "y":y, "anchor":anchor, "width":width,
            "bend_points":[{"x":px,"y":py,"t":t} for px,py,t in bends]}

def balloon(id, text, x,y,w,h, *, preset="speech_classic_oval", kind="speech", tails=None, **kw):
    p=PRESETS[preset]
    return {"id":id, "kind":kind, "preset_id":preset, "text":text,
            "x":x,"y":y,"w":w,"h":h, "tail_points":tails or [],
            "font":"serif","font_size":43,"fill":"#fff2d8","stroke":"#3d271c",
            "color":"#30251c","stroke_width":5,"opacity":1,"fill_opacity":1,
            "ink_style":p["defaults"].get("ink_style","clean"),
            "ink_roughness":p["defaults"].get("ink_roughness",.12),
            "tail_curve":p["defaults"].get("tail_curve",.4),**kw}

def sfx(id,text,x,y,w,h,preset,**kw):
    p=PRESETS[preset]["defaults"]
    return {"id":id,"kind":"sfx","preset_id":preset,"text":text,"x":x,"y":y,"w":w,"h":h,
            "font":"impact","font_size":100,"opacity":1,"color":"#f6d59b","stroke":"#38241e",
            "sfx_style":p.get("sfx_style","classic"),"rotation":-8,**kw}

def stamp(id, asset, x,y,w,h, color="#f2c378", **kw):
    return {"id":id,"kind":"stamp","asset_id":asset,"text":"","x":x,"y":y,"w":w,"h":h,
            "color":color,"opacity":1,"rotation":0,**kw}

def background(speakers=(), *, accent=(85,60,46)):
    # Deliberately quiet, stylized great-hall backdrop keeps the native ink
    # readable without using external illustrations or existing lettering.
    im=Image.new("RGB",(PANEL_W,PANEL_H))
    d=ImageDraw.Draw(im)
    for y in range(PANEL_H):
        t=y/(PANEL_H-1)
        c=tuple(round((23,24,26)[i]*(1-t)+accent[i]*t) for i in range(3))
        d.line((0,y,PANEL_W,y),fill=c)
    # Faint architectural framing and floor line.
    for x in (25,335,665,975):
        d.line((x,0,x,420),fill="#423b34",width=2)
        d.line((x-19,0,x-19,405),fill="#332f2b",width=1)
    for x in (180,500,820):
        d.arc((x-155,8,x+155,285),180,360,fill="#393631",width=2)
    d.line((0,455,PANEL_W,455),fill="#5b4937",width=2)
    d.line((0,550,PANEL_W,550),fill="#594634",width=2)
    # A tiny silhouette at each speech destination, with a clear mouth
    # target. Illustrative documentation silhouettes, not renderer shapes.
    for x,y,name in speakers:
        body_y=y+57
        d.ellipse((x-21,y+5,x+21,y+47),fill="#bd916a",outline="#f1c58b",width=2)
        d.rounded_rectangle((x-37,body_y-5,x+37,min(body_y+55,PANEL_H-5)),radius=20,
                            fill="#6d5341",outline="#c39e73",width=2)
        d.arc((x-11,y+20,x+11,y+38),0,180,fill="#392b21",width=2)
        if name:
            d.text((x,min(body_y+20,PANEL_H-15)),name,font=font(17,"bold"),fill=IVORY,anchor="mm")
    return im

def render_panel(elements, speakers=(), markers=False, accent=(85,60,46)):
    bg=background(speakers,accent=accent)
    payload=json.dumps({"version":2,"coordinate_system":"width1000","elements":elements},ensure_ascii=False)
    result, overlay=render_pil(bg,payload)
    assert overlay.getbbox() is not None, "empty example"
    if markers:
        # Documentation-only overlay, clearly distinguished from the actual output.
        d=ImageDraw.Draw(result)
        for elt in elements:
            for t in elt.get("tail_points",[]):
                for i,b in enumerate(t.get("bend_points",[]),1):
                    x,y=b["x"],b["y"];r=9
                    d.ellipse((x-r,y-r,x+r,y+r),fill="#2b352c",outline="#f9d395",width=3)
                    d.line((x+10,y-7,x+25,y-22),fill="#edbe82",width=2)
                    d.rounded_rectangle((x+22,y-42,x+55,y-16),radius=5,fill="#342d25",outline="#a98255",width=1)
                    d.text((x+38,y-29),str(i),font=font(19,"bold"),fill="#fff2d8",anchor="mm")
    return result

def gallery(filename, eyebrow, heading, intro, cards, foot):
    width=1760; pad=44; gap=24
    card_w=(width-2*pad-gap)//2
    art_w=card_w-16
    art_h=round(art_w*PANEL_H/PANEL_W)
    card_h=art_h+141
    rows=math.ceil(len(cards)/2)
    top=150
    height=top+rows*card_h+(rows-1)*gap+68
    im=Image.new("RGB",(width,height),DARK)
    d=ImageDraw.Draw(im)
    d.rectangle((0,0,width,7),fill=GOLD)
    d.text((pad,26),eyebrow.upper(),font=font(19,"bold"),fill=GOLD)
    d.text((pad,52),heading,font=font(44,"serif"),fill=IVORY)
    d.text((pad,111),intro,font=font(23),fill=MUTED)
    for i,(label,description,items,speakers,markers,accent) in enumerate(cards):
        x=pad+(i%2)*(card_w+gap)
        y=top+(i//2)*(card_h+gap)
        d.rounded_rectangle((x,y,x+card_w,y+card_h),radius=16,fill="#292623",outline="#66513c",width=2)
        d.text((x+20,y+14),f"{i+1:02d}",font=font(22,"bold"),fill=GOLD)
        d.text((x+65,y+12),label,font=font(29,"bold"),fill=IVORY)
        panel=render_panel(items,speakers,markers,accent)
        im.paste(panel.resize((art_w,art_h),Image.Resampling.LANCZOS),(x+8,y+58))
        d.line((x+16,y+art_h+71,x+card_w-16,y+art_h+71),fill="#5b4835",width=1)
        # Wrap short captions, preserving a readable type size at wiki width.
        words=description.split()
        lines=[]; line=""
        for word in words:
            nxt=f"{line} {word}".strip()
            if line and d.textlength(nxt,font=font(21))>card_w-38:
                lines.append(line);line=word
            else:line=nxt
        lines.append(line)
        for n,row in enumerate(lines):
            d.text((x+18,y+art_h+83+n*27),row,font=font(21),fill=MUTED)
        assert len(lines)<=2,(label,lines)
    d.text((pad,height-38),foot,font=font(19),fill=GOLD,anchor="lm")
    im.save(OUT/filename,optimize=True)
    return im

def card(label,description,items,speakers=(),markers=False,accent=(85,60,46)):
    return label,description,items,speakers,markers,accent

def build():
    OUT.mkdir(exist_ok=True)
    route_cards=[]
    # Match exactly the same body, attachment and speaker in each case.
    routes=[
        ("Straight tail","No bend points • the conventional direct pointer.", []),
        ("One bend","A single authored point redirects the pointer smoothly.", [(490,365,.50)]),
        ("Two bends","Two independent points create a flowing S-shaped route.", [(440,375,.30),(680,350,.64)]),
        ("Three bends","Three points steer the tail along a deliberately curved path.", [(410,304,.25),(540,395,.52),(730,400,.78)]),
    ]
    for label,desc,bends in routes:
        e=balloon("speech","Over here!",75,40,510,190,tails=[tip(850,460,.74,.065,bends)],font_size=57)
        route_cards.append(card(label,desc,[e],[(850,468,"A")],True))
    gallery("speech-studio-tail-bends.png","Valhalla Speech Studio · Rendered examples","Shape the path of a speech tail",
            "Same balloon, same speaker, different bend-point geometry.",route_cards,
            "Actual renderer output · Numbered gold markers explain authored bends; they are not part of the exported image.")

    dual=balloon("dual","We agree.",230,42,540,180,preset="speech_dual_tail",font_size=54,
        tails=[tip(155,460,.88,.060,[(125,310,.60)]),tip(840,460,.62,.060,[(805,280,.45),(755,390,.76)])])
    triple=balloon("triple","To Valhalla!",240,37,520,175,preset="speech_group_dialogue",font_size=49,
        tails=[tip(155,455,.88,.065,[(185,315,.6)]),tip(500,455,.75,.07,[(540,330,.55)]),
               tip(850,455,.62,.060,[(830,290,.36),(775,390,.74)])])
    thought=balloon("thought","What if we\ntry another way?",62,27,600,200,kind="thought",preset="thought_classic_cloud",
        font_size=36,stroke_width=1.5,trail_count=6,tails=[tip(845,460,.72,.09,[(395,335,.36),(730,330,.69)])])
    left=balloon("left","Wait!",80,40,470,175,preset="speech_classic_oval",font_size=51,
        tails=[tip(175,455,.84,.065,[(150,302,.48)])])
    right=balloon("right","Listen!",420,70,490,178,preset="speech_whisper_cloud",font_size=52,
        outline_style="dashed",merge_with="left",
        tails=[tip(850,455,.64,.055,[(855,300,.48),(800,390,.78)])])
    advanced=[
        card("Two speakers","Two tails with separate anchors, widths and bend points.",[dual],[(155,468,"A"),(840,468,"B")],True),
        card("Three speakers","A shared speech balloon; each pointer can be moved independently.",[triple],[(155,468,"A"),(500,468,"B"),(850,468,"C")],True),
        card("Curved thought trail","Thought circles follow the same editable bend-point geometry.",[thought],[(845,468,"A")],True),
        card("Merged balloons","A shared silhouette, separate dialogue and separate tail routes.",[left,right],[(175,468,"A"),(850,468,"B")],True),
    ]
    gallery("speech-studio-advanced-balloons.png","Valhalla Speech Studio · Rendered examples","More than one way to speak",
        "Independent tail geometry, thought chains and true contour merging.",advanced,
        "Actual renderer output · Every balloon, text object and tail remains editable in the saved layout.")

    # Layout corresponding exactly to the merged example, reusable in the editor.
    demo={"version":2,"library":"Valhalla Speech Studio v2.4.7","coordinate_system":"width1000",
          "elements":[left,right]}
    (ROOT/"examples/04_BENT_MERGED_BALLOONS_Layout.json").write_text(json.dumps(demo,indent=2)+"\n",encoding="utf-8")
    
    ink=balloon("ink","Stay with me.",110,50,590,180,preset="speech_ink_brush_oval",font_size=47,
        tails=[tip(850,455,.72,.065,[(420,365,.36),(700,340,.70)])],stroke_width=6)
    shout=balloon("shout","HOLD THE\nGATE!",160,55,655,240,preset="speech_shout_spike",font_size=58,
        tails=[tip(850,435,.62,.065,[(785,340,.55)])],stroke_width=6,fill="#ffe8ab")
    whisper=balloon("whisper","Keep your voice down.",80,63,765,190,preset="speech_whisper_dashed",
        tails=[tip(845,455,.68,.060,[(605,310,.41),(710,390,.75)])],
        fill_opacity=.25,stroke="#e9c28d",color="#fff2d9",stroke_width=4.5,font_size=45)
    cap=balloon("caption","At the gates of Valhalla…",45,30,835,92,kind="caption",preset="caption_scroll",
               font_size=34,fill="#eac784",stroke_width=3.5)
    dial=balloon("dialogue","We are not alone.",130,165,550,170,preset="speech_ink_swoop",
                  tails=[tip(850,455,.71,.065,[(530,380,.43),(700,378,.70)])],font_size=43)
    styles=[
        card("Hand-inked dialogue","Original procedural ink contour and a smooth two-bend tail.",[ink],[(850,468,"A")],False),
        card("Shout","A spiked silhouette with heavy contour and an authored bend.",[shout],[(850,450,"A")],False,(105,52,39)),
        card("Whisper · translucent fill","Dashed outline and independent 25% fill; artwork remains visible underneath.",[whisper],[(845,468,"A")],False),
        card("Narration + dialogue","A caption establishes the scene; a curved speech bubble continues it.",[cap,dial],[(850,468,"A")],False),
    ]
    gallery("speech-studio-style-examples.png","Valhalla Speech Studio · Rendered examples","Give every voice a different character",
            "Choose a vector preset, then adjust the contour, shape, fill and tail.",styles,
            "Actual renderer output · Original vector presets · No generated or pre-cut balloon graphics.")

    effects=[
        card("Impact & lettering","Editable vector SFX over an original action burst.",[
            stamp("burst","effects_action_marks_03",185,45,630,460,"#e3b460",rotation=-8),
            sfx("impact","CLANG!",180,130,640,260,"sfx_heavy_impact",font_size=119,rotation=-12)
        ],accent=(83,45,32)),
        card("Motion & rotation","A rotated swoosh arc and speed lines can guide the reading direction.",[
            stamp("speed","motion_speedlines_horizontal",20,95,920,310,"#b39173",opacity=.75),
            stamp("swoosh","motion_swoosh_arc",260,105,580,350,"#f6cf95",rotation=-20),
            sfx("rush","WHOOSH!",160,150,700,215,"sfx_slash_angle",font_size=95,rotation=-12)
        ]),
        card("Emotion & symbols","Combine expression stamps with an editable thought balloon.",[
            balloon("confusion","Wait… what?",80,36,570,185,preset="thought_anxious_thought",kind="thought",font_size=48,
                    tails=[tip(750,450,.73,.1,[(560,315,.50)])],stroke_width=1.5,trail_count=6),
            stamp("question","symbols_expressions_10",730,60,160,160,"#f7cd8a",rotation=9),
            stamp("sweat","emotion_sweat_pair",810,285,110,110,"#e6b875")
        ],[(750,460,"A")]),
        card("Raster SFX stamp","A ready-made BOOM! stamp and focus marks, positioned and rotated independently.",[
            stamp("rays","motion_focus_burst",115,5,790,520,"#e5b56e",opacity=.65),
            stamp("boom","sfx_pop_words_08",210,90,590,345,"#ffdaa1",rotation=-12),
            stamp("impact","effects_action_marks_07",710,310,210,190,"#f7d193",rotation=17)
        ],accent=(95,50,41)),
    ]
    gallery("speech-studio-effect-examples.png","Valhalla Speech Studio · Rendered examples","Make the page move",
            "Editable lettered SFX, raster stamps, motion lines and emotion symbols.",effects,
            "Actual renderer output · Original public asset library · All objects are positioned independently.")

if __name__=="__main__":
    build()
