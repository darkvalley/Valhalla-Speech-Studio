"""v2 smoke tests for editable and independent tails, render quality and migration."""
from pathlib import Path
import json, importlib.util
root=Path(__file__).resolve().parents[1]
import sys
sys.path.insert(0,str(root))
spec=importlib.util.spec_from_file_location('lettering',root/'lettering.py')
m=importlib.util.module_from_spec(spec);spec.loader.exec_module(m)
from vector_geometry import PRESETS
assert len(PRESETS)==90
for name,p in PRESETS.items():
    kind=p['kind']
    item={'kind':kind,'preset_id':name,'x':105,'y':65,'w':285,'h':165,'tail_x':300,'tail_y':305,
          'tail2_x':160,'tail2_y':300,'tail3_x':232,'tail3_y':330,'text':'Hello','font_size':26}
    image=m.render_lettering(760,450,json.dumps({'version':2,'elements':[item]}),1)
    assert image.getbbox(),name
    if kind=='thought':
        a=m.render_lettering(760,450,json.dumps({'elements':[item]}),1)
        item['tail_x']=425
        b=m.render_lettering(760,450,json.dumps({'elements':[item]}),1)
        assert a.tobytes()!=b.tobytes(),name
    if kind=='speech' and p['tail']['type'] not in ('none','chain'):
        item['text']=''
        a=m.render_lettering(760,450,json.dumps({'elements':[item]}),1)
        item['tail_y']=355
        b=m.render_lettering(760,450,json.dumps({'elements':[item]}),1)
        assert a.tobytes()!=b.tobytes(),name
# Both/three separately movable tips must be physically painted in output pixels.
for name,count in [('speech_dual_tail',2),('speech_group_dialogue',3)]:
    item={'kind':'speech','preset_id':name,'x':100,'y':80,'w':260,'h':120,'tail_x':300,'tail_y':284,
          'tail2_x':155,'tail2_y':268,'tail3_x':228,'tail3_y':316,'text':''}
    layer=m.render_lettering(800,500,json.dumps({'elements':[item]}),1)
    for tx,ty in [(300,284),(155,268),(228,316)][:count]:
        assert layer.getpixel((int(tx*.8),int(ty*.8)))[3]>0,(name,tx,ty)
# Previously saved styles retain content and become new vector presets
for kind,shape in [('speech','rough'),('thought','cloud'),('narration','box')]:
    elements=m._parse(json.dumps({'elements':[{'kind':kind,'shape_style':shape,'text':'Old dialogue','x':100,'y':20}]}))
    assert elements[0]['preset_id'] in PRESETS
    assert elements[0]['text']=='Old dialogue'
print('PASS: 90 renderable presets, all vector tails react, dual/triple independent, legacy migration')
