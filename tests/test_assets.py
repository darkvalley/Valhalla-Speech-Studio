"""v2 asset and library integrity smoke tests."""
import importlib.util
import json
from pathlib import Path
from PIL import Image

root=Path(__file__).resolve().parents[1]
import sys
sys.path.insert(0,str(root))
spec=importlib.util.spec_from_file_location('lettering',root/'lettering.py')
module=importlib.util.module_from_spec(spec);spec.loader.exec_module(module)
manifest=json.loads((root/'web/assets/catalog.json').read_text(encoding='utf-8'))
styles=manifest['styles']
assert len(styles)==131
assert len(module.ASSETS)==131
assert not any(x['category']=='balloons' for x in styles)
# Legacy PNG balloon sheets remain in the package for backward compatibility, but are not selectable.
assert len(set(x['id'] for x in styles))==131
assert all((root/x['file']).exists() for x in styles)
lib=json.loads((root/'web/assets/vector_library_v2.json').read_text(encoding='utf-8'))
assert lib['version']=='2.2' and lib['schema']=='the_empire_lettering_library_v2'
assert len(lib['presets'])==90
assert len(set(p['id'] for p in lib['presets']))==90
assert sum(p['kind']=='speech' for p in lib['presets'])==48
assert sum(p['kind']=='caption' for p in lib['presets'])==6
assert sum(p['kind']=='thought' for p in lib['presets'])==24
assert all(p['editable'] and p['source'] in ('original_vector','original_procedural_ink_v2_1','original_vector_v2_2') for p in lib['presets'])
assert sum(p['kind']=='sfx' for p in lib['presets'])==12
for asset_id,meta in module.ASSETS.items():
    layout=json.dumps({'elements':[{'kind':'stamp','asset_id':asset_id,'text':'','x':70,'y':40,'w':170,'h':120,'rotation':-10}]})
    assert module.render_lettering(320,180,layout,1).getbbox(),asset_id
base=Image.new('RGB',(640,360),(31,67,91));old=base.tobytes()
layout=json.dumps({'version':1,'elements':[{'kind':'speech','asset_id':'balloons_inked_17','x':20,'y':30,'w':250,'h':120,'tail_x':200,'tail_y':200,'text':'Legacy bubble'}]})
final,overlay=module.render_pil(base,layout)
assert base.tobytes()==old and final.size==base.size and overlay.getbbox()
injected=json.dumps({'elements':[{'kind':'stamp','asset_id':'../../../../../etc/passwd','x':10,'y':10,'w':60,'h':30,'text':''}]})
assert module.render_lettering(320,180,injected).getbbox() is None
print('PASS: 90 editable styles, 131 retained assets, migrated old speech layout, whitelist')
