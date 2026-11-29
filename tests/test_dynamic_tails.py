"""Regression: independent tail geometry, any number of points, and thought chains."""
from pathlib import Path
import importlib.util, json, sys
root=Path(__file__).resolve().parents[1]
sys.path.insert(0,str(root))
import vector_geometry as g
spec=importlib.util.spec_from_file_location('lettering',root/'lettering.py')
m=importlib.util.module_from_spec(spec);spec.loader.exec_module(m)

speech={'kind':'speech','preset_id':'speech_group_dialogue',
        'x':100,'y':60,'w':370,'h':130,'text':'',
        'tail_points':[{'x':140,'y':340,'width':.12},{'x':210,'y':330,'width':.035},
                       {'x':245,'y':331,'width':.15},{'x':400,'y':340,'width':.10},
                       {'x':445,'y':345,'width':.11}]}
p=g.resolve_preset(speech)
pts=g.shape_points(speech,p)
a=g.independent_tail_segments(pts,speech,p,1)
assert len(a)==5
assert len({t['gap'] for t in a})>1
# Move arrow #3 to precisely the same attachment index as #2;
# neither arrow can be silently dropped nor can the OTHER widths move.
speech2=json.loads(json.dumps(speech))
speech2['tail_points'][2]['x']=speech2['tail_points'][1]['x']
speech2['tail_points'][2]['y']=speech2['tail_points'][1]['y']
b=g.independent_tail_segments(pts,speech2,p,1)
assert len(b)==5
for i in (0,1,3,4):
    assert a[i]['gap']==b[i]['gap']
    assert a[i]['start']==b[i]['start']
    assert a[i]['end']==b[i]['end']
    assert a[i]['tip']==b[i]['tip']

# Save/reload preserves all 5 independent arrows (not truncated to 3).
parsed=m._parse(json.dumps({'version':2,'elements':[speech]}))
assert len(parsed)==1 and len(parsed[0]['tail_points'])==5
assert parsed[0]['tail_points']==speech['tail_points']
image=m.render_lettering(1000,600,json.dumps({'elements':[speech]}),1)
assert image.getbbox() is not None
for point in speech['tail_points']:
    x,y=point['x'],point['y']
    r=image.crop((x-4,y-4,x+5,y+5))
    assert r.getbbox(), f"Arrow missing at ({x},{y})"

# A regular single-arrow speech balloon adds arrows via the same array.
single=dict(speech,preset_id='speech_classic_oval')
assert len(g.independent_tail_segments(g.shape_points(single,g.resolve_preset(single)),single,g.resolve_preset(single),1))==5

# Thought balloons render one trail per tail, even if the preset is chain.
thought={**speech, 'kind':'thought', 'preset_id':'thought_classic_cloud'}
q=g.resolve_preset(thought)
trails=g.thought_trail(g.shape_points(thought,q),thought,q,1)
assert len(trails)==len(thought['tail_points'])*q['tail']['count']
thought_image=m.render_lettering(1000,600,json.dumps({'elements':[thought]}),1)
assert thought_image.getbbox() is not None

# Old saved layouts with three numeric coordinates stay readable.
old={'kind':'speech','preset_id':'speech_group_dialogue','x':100,'y':60,'w':370,'h':130,
     'tail_x':140,'tail_y':340,'tail2_x':210,'tail2_y':330,'tail3_x':445,'tail3_y':345}
assert len(g._tail_anchors(old,g.resolve_preset(old),1))==3
# Attachment is frozen when an arrow tip moves, including at nearby tips.
fixed=json.loads(json.dumps(speech))
for i,t in enumerate(fixed['tail_points']):
    t['anchor']=a[i]['k']/len(pts)
frozen=g.independent_tail_segments(pts,fixed,p,1)
fixed['tail_points'][2]['x']=fixed['tail_points'][4]['x']
fixed['tail_points'][2]['y']=fixed['tail_points'][4]['y']
frozen_after=g.independent_tail_segments(pts,fixed,p,1)
assert [ (t['k'],t['gap']) for t in frozen ]==[ (t['k'],t['gap']) for t in frozen_after ]
parsed=m._parse(json.dumps({'elements':[fixed]}))[0]
assert all(abs(t['anchor']-frozen[i]['k']/len(pts))<1e-8 for i,t in enumerate(parsed['tail_points']))
print('PASS: five independent speech tails, overlapping anchors, thought trails, saved arrays, legacy triple')
