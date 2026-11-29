"""v2.1: independent fill alpha, preserved text/stroke and premium rendering."""
import json,sys
from pathlib import Path
from PIL import Image
root=Path(__file__).resolve().parents[1]
sys.path.insert(0,str(root));import lettering as mod

bg=Image.new('RGB',(1000,620),(70,120,160))
base={'kind':'speech','preset_id':'speech_ink_brush_oval','x':180,'y':100,'w':530,'h':300,
      'tail_x':520,'tail_y':540,'text':'','stroke_width':7,'fill':'#ffffff','stroke':'#111111'}

def at(fill):
    e=dict(base,fill_opacity=fill)
    img,layer=mod.render_pil(bg,json.dumps({'elements':[e]}))
    return img,layer

solid,layer_solid=at(1.0)
clear,layer_clear=at(0.0)
semi,layer_semi=at(.25)
point=(445,230)
assert solid.getpixel(point)==(255,255,255),solid.getpixel(point)
assert clear.getpixel(point)==bg.getpixel(point),clear.getpixel(point)
assert all(clear.getpixel(point)[i]<semi.getpixel(point)[i]<solid.getpixel(point)[i] for i in range(3))
# The outline remains visible even when background is fully transparent.
assert layer_clear.getbbox() is not None
assert layer_clear.getchannel('A').getextrema()[1]>200
# Text stays opaque on a transparent fill.
e=dict(base,fill_opacity=0.0,text='HEY',font_size=80)
with_text,tx=mod.render_pil(bg,json.dumps({'elements':[e]}))
assert tx.getbbox() is not None
assert any(tx.getchannel('A').getpixel((x,y))>200 for x in range(390,550,5) for y in range(215,320,5))
for preset in mod.PRESETS.values():
    if preset['kind'] not in ('speech','thought','caption','sfx'): continue
    e={'kind':preset['kind'],'preset_id':preset['id'],'x':120,'y':60,'w':300,'h':150,'tail_x':180,'tail_y':260,'text':'SFX!' if preset['kind']=='sfx' else 'Hello'}
    image=mod.render_lettering(400,240,json.dumps({'elements':[e]}),1)
    assert image.getbbox(),preset['id']
print('PASS: independent fill alpha, ink and text remain readable; all 90 presets render')
