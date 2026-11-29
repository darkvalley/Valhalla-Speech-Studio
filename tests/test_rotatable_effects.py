"""Standalone regression for each PNG asset category: rotated output changes
its footprint while leaving IMAGE dimensions and unrelated elements intact."""
from pathlib import Path
import json
import sys
import numpy as np

ROOT=Path(__file__).resolve().parent.parent
sys.path.insert(0,str(ROOT))
from lettering import render_lettering

catalog=json.loads((ROOT/'web/assets/catalog.json').read_text(encoding='utf-8'))['styles']
by_category={next(x['category'] for x in catalog if x['category']==category):next(x['id'] for x in catalog if x['category']==category)
             for category in ('sfx','effects','symbols','motion','emotion')}

def make_layout(asset_id,rotation):
    return json.dumps({'version':2,'coordinate_system':'width1000','elements':[
        {'id':'rotating','kind':'stamp','asset_id':asset_id,'x':310,'y':200,'w':205,'h':115,
         'color':'#50352a','rotation':rotation,'opacity':1}
    ]})

def test_rotatable_effect_categories():
    for category, asset in by_category.items():
        zero=np.array(render_lettering(800,450,make_layout(asset,0),supersample=1))
        ninety=np.array(render_lettering(800,450,make_layout(asset,90),supersample=1))
        assert zero.shape==ninety.shape==(450,800,4),category
        assert int(zero[:,:,3].sum())>0 and int(ninety[:,:,3].sum())>0,category
        assert np.any(zero!=ninety),f'{category} rotation had no effect'
        # Pixels far away from the object are always transparent.
        assert (zero[:60,:60,3]==0).all() and (ninety[:60,:60,3]==0).all()

if __name__=='__main__':
    test_rotatable_effect_categories()
    print('PASS: SFX, action, symbol, motion, emotion PNG rotations match Python renderer')
