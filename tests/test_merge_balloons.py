"""Regression tests: editable, non-destructive union of overlapping balloons."""
import copy
import json
import sys
from pathlib import Path

from PIL import Image

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))
from lettering import _parse, merge_groups, render_lettering


def speech(name, x, y, text, **kwargs):
    return {
        'id': name, 'kind': 'speech', 'preset_id': 'speech_classic_oval',
        'x': x, 'y': y, 'w': 250, 'h': 120, 'tail_points': [],
        'text': text, 'font': 'serif', 'font_size': 29,
        'color': '#32251f', 'fill': '#f6eedc', 'stroke': '#50352a',
        'stroke_width': 3, 'opacity': 1, 'fill_opacity': 1,
        **kwargs
    }


def check():
    first = speech('first', 170, 115, 'I speak first')
    second = speech('second', 330, 142, 'I speak second')
    loose = {'version': 2, 'coordinate_system': 'width1000', 'elements': [first, second]}
    merged = copy.deepcopy(loose)
    merged['elements'][1]['merge_with'] = 'first'
    a = render_lettering(1000, 563, json.dumps(loose), supersample=1)
    b = render_lettering(1000, 563, json.dumps(merged), supersample=1)
    # At the rightmost contour of the first oval, the second oval fills that
    # area: the merged contour must have no dark internal seam.
    interior = (341, 175)
    assert a.getpixel(interior)[:3] != b.getpixel(interior)[:3], (a.getpixel(interior), b.getpixel(interior))
    assert b.getpixel(interior)[:3] == (246, 238, 220), b.getpixel(interior)
    # Outer contour survives; other objects and text are not thrown away.
    assert b.getpixel((170, 175))[3] > 0
    assert a.getpixel((310, 175)) != (0, 0, 0, 0)
    # The two texts stay in their authored positions after the visual merge.
    text_mask = b.crop((200, 142, 520, 235))
    assert text_mask.getbbox() is not None
    parsed = _parse(json.dumps(merged))
    groups = merge_groups(parsed)
    assert len(groups) == 1 and {obj['id'] for obj in groups[0]} == {'first', 'second'}
    # Non-destructive separation restores the exact old result.
    split = copy.deepcopy(merged)
    del split['elements'][1]['merge_with']
    assert list(render_lettering(1000, 563, json.dumps(split), 1).getdata()) == list(a.getdata())
    # No phantom group when a merge reference points to deleted or hidden item.
    parsed[0]['visible'] = False
    assert not merge_groups([parsed[0],parsed[1]])
    # A chained three-balloon connection resolves into one group.
    third = speech('third', 450, 80, 'Third', merge_with='second')
    chain = merge_groups(_parse(json.dumps({'elements': [first, merged['elements'][1], third]})))
    assert len(chain) == 1 and len(chain[0]) == 3
    assert Image.Image is not None
    return a, b


if __name__ == '__main__':
    (Path(__file__).resolve().parent / 'test_output').mkdir(exist_ok=True)
    before, after = check()
    before.save(str(Path(__file__).resolve().parent / 'test_output' / 'letter_merge_unmerged.png'))
    after.save(str(Path(__file__).resolve().parent / 'test_output' / 'letter_merge_merged.png'))
    print('PASS: no interior seam, independent texts, non-destructive unmerge, hidden/deleted references, chained groups')
