"""Bend points preserve fixed arrow thickness and survive Python layout parse."""
from pathlib import Path
import importlib.util, json, math, sys
root=Path(__file__).resolve().parents[1]
sys.path.insert(0,str(root))
import vector_geometry as vg
spec=importlib.util.spec_from_file_location('lettering',root/'lettering.py')
mod=importlib.util.module_from_spec(spec);spec.loader.exec_module(mod)

def approx(a,b,eps=1e-5):return abs(a-b)<eps
speech={'kind':'speech','preset_id':'speech_classic_oval','x':80,'y':60,'w':480,'h':120,
        'text':'Your dialogue','fill':'#F7F0DF','stroke':'#49352A',
        'tail_points':[
            {'x':430,'y':460,'width':.085,'anchor':.76,
             'bend_points':[{'x':360,'y':255,'t':.35},{'x':285,'y':340,'t':.69}]},
            {'x':140,'y':365,'width':.12,'anchor':.33}
        ]}
parsed=mod._parse(json.dumps({'elements':[speech]}))[0]
assert parsed['tail_points'][0]['bend_points']==speech['tail_points'][0]['bend_points']
contour=vg.shape_points(parsed,vg.resolve_preset(parsed))
a=vg.independent_tail_segments(contour,parsed,vg.resolve_preset(parsed),1)
assert len(a)==2 and len(a[0]['path'])>50
base=a[0]['start'];other=a[0]['end'];half=math.dist(base,other)/2
center=vg.curved_tail_center(((base[0]+other[0])/2,(base[1]+other[1])/2),a[0]['tip'],speech['tail_points'][0]['bend_points'])
path=a[0]['path']
assert len(path)==len(center)*2-1
for i in range(1,len(center)-1):
    actual=math.dist(path[i],path[-(i+1)])
    expected=2*half*(1-center[i][0])
    assert approx(actual,expected,1e-3),(i,actual,expected)
assert a[0]['path'][0]==a[0]['start']
assert a[0]['path'][-1]==a[0]['end']
assert a[0]['path'][len(center)-1]==a[0]['tip']
# Moving one bend alters only the owner's path, not its original width or the neighbor.
moved=json.loads(json.dumps(parsed));moved['tail_points'][0]['bend_points'][0]['y']-=25
b=vg.independent_tail_segments(contour,moved,vg.resolve_preset(moved),1)
assert b[0]['gap']==a[0]['gap'] and b[0]['start']==a[0]['start'] and b[0]['end']==a[0]['end']
assert b[0]['path']!=a[0]['path']
assert b[1]==a[1]
# Removing all bends falls back to exactly the legacy geometry.
unbent=json.loads(json.dumps(parsed));unbent['tail_points'][0]['bend_points']=[]
c=vg.independent_tail_segments(contour,unbent,vg.resolve_preset(unbent),1)
assert c[0]['path']==vg._ink_tail_path(c[0]['start'],c[0]['end'],c[0]['tip'],c[0]['kind'],.4,1)
# Thought tails use the same authored centerline, with circles following it.
thought=json.loads(json.dumps(parsed));thought['kind']='thought';thought['preset_id']='thought_classic_cloud'
p=vg.resolve_preset(thought);pts=vg.shape_points(thought,p)
new=vg.thought_trail(pts,thought,p,1)
thought['tail_points'][0]['bend_points']=[]
old=vg.thought_trail(pts,thought,p,1)
assert new!=old and len(new)==len(old)
# Saved render does not throw and includes both arrow tips.
im=mod.render_lettering(1000,600,json.dumps({'elements':[speech]}),1)
assert im.getbbox()
for t in speech['tail_points']:
    x,y=t['x'],t['y']
    assert im.crop((x-5,y-5,x+6,y+6)).getbbox(),f'Missing tip {x},{y}'
print('PASS: bent arrows preserved, stable full-width taper, independent sibling, no-bend fallback, thought curvature, saved raster')
