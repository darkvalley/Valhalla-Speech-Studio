"""Regression for a separately draggable speech/thought tail root."""
import copy,json,sys
from pathlib import Path
root=Path(__file__).resolve().parents[1]
sys.path.insert(0,str(root))
import vector_geometry as v
import lettering

item={'kind':'speech','preset_id':'speech_classic_oval','x':92,'y':44,'w':420,'h':170,'text':'Hi',
      'tail_points':[{'x':170,'y':390,'anchor':.28,'width':.11,
                      'bend_points':[{'x':175,'y':270,'t':.5}]},
                     {'x':390,'y':325,'anchor':.67,'width':.045}]}
p=v.resolve_preset(item)
pts=v.shape_points(item,p)
before=v.independent_tail_segments(pts,item,p,1)
other=copy.deepcopy(item)
other['tail_points'][0]['anchor']=.85
after=v.independent_tail_segments(pts,other,p,1)
assert before[0]['k']!=after[0]['k']
assert before[0]['gap']==after[0]['gap']
assert before[0]['tip']==after[0]['tip']
assert before[0]['bends']==after[0]['bends']
assert before[1]==after[1]
assert lettering._parse(json.dumps({'elements':[other]}))[0]['tail_points']==other['tail_points']
# Pixel render changes, proving the stored anchor is not a preview-only control.
source=lettering.render_lettering(1000,600,json.dumps({'elements':[item]}),1)
changed=lettering.render_lettering(1000,600,json.dumps({'elements':[other]}),1)
from PIL import ImageChops
assert ImageChops.difference(source,changed).getbbox() is not None
thought={'kind':'thought','preset_id':'thought_classic_cloud',**{k:v for k,v in item.items() if k not in ('kind','preset_id')}}
pt=v.resolve_preset(thought)
cloud=v.shape_points(thought,pt)
original=v.thought_trail(cloud,thought,pt,1)
th2=copy.deepcopy(thought);th2['tail_points'][0]['anchor']=.9
modified=v.thought_trail(cloud,th2,pt,1)
assert len(original)==len(modified)
assert original[0]!=modified[0]
assert original[pt['tail']['count']:]==modified[pt['tail']['count']:]
print('PASS: independent Python attachment, preserved width/tips/bends, saved JSON, changed final render')
