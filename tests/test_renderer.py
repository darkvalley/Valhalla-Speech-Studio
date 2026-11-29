import importlib.util
import json
from pathlib import Path
import numpy as np
from PIL import Image

MODULE = Path(__file__).resolve().parents[1] / 'lettering.py'
import sys
sys.path.insert(0,str(MODULE.parent))
spec=importlib.util.spec_from_file_location('lettering', MODULE)
m=importlib.util.module_from_spec(spec)
spec.loader.exec_module(m)

def test_empty_no_change():
    source=Image.new('RGB',(400,225),(35,65,95))
    result,layer=m.render_pil(source,json.dumps({'elements':[]}))
    assert list(result.getdata())==list(source.getdata())
    assert layer.getbbox() is None

def test_lettering_visible_and_source_not_mutated():
    base=Image.new('RGB',(1200,675),(60,80,110))
    before=base.tobytes()
    layout={'elements':[
        {'kind':'narration','x':30,'y':30,'w':400,'h':102,'text':'A quiet evening.','font_size':33},
        {'kind':'speech','x':590,'y':88,'w':320,'h':160,'tail_x':840,'tail_y':320,'text':'Where did everyone go?','font_size':32},
        {'kind':'sfx','x':760,'y':360,'w':190,'h':90,'rotation':-18,'text':'CLICK','font_size':53},
        {'kind':'thought','x':100,'y':360,'w':255,'h':145,'tail_x':350,'tail_y':530,'text':'Hmm...'}
    ]}
    result,overlay=m.render_pil(base,json.dumps(layout))
    assert base.tobytes()==before
    assert overlay.getbbox() is not None
    assert result.getpixel((1150,645))==base.getpixel((1150,645))
    assert result.getpixel((45,45))!=base.getpixel((45,45))
    # No fixed Linux-only output path: keeps this test portable on Windows.

if __name__=='__main__':
    test_empty_no_change()
    test_lettering_visible_and_source_not_mutated()
    print('PASS: empty overlay preserves original; 4 kinds render; outside pixels unchanged')
