"""Merged balloons retain the OUTER contour style of each original balloon."""
import copy
import json
import sys
from pathlib import Path
from PIL import ImageChops

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))
from lettering import render_lettering


def _balloon(name, x, y, style, merge_with=None):
    item = {
        'id': name, 'kind': 'speech', 'preset_id': 'speech_classic_oval',
        'x': x, 'y': y, 'w': 280, 'h': 140, 'tail_points': [],
        'text': '', 'font': 'serif', 'font_size': 32,
        'color': '#34271d', 'fill': '#f6eedc', 'stroke': '#49342c',
        'stroke_width': 3, 'opacity': 1, 'fill_opacity': 1,
        'outline_style': style,
    }
    if merge_with:
        item['merge_with'] = merge_with
    return item


def _render(left_style, right_style, reversed_order=False):
    a = _balloon('left', 130, 130, left_style)
    b = _balloon('right', 310, 145, right_style, 'left')
    elements = [b, a] if reversed_order else [a, b]
    return render_lettering(1000, 563,
        json.dumps({'version': 2, 'coordinate_system': 'width1000',
                    'elements': elements}), supersample=1)


def _changed_in_area(a, b, rect):
    diff = ImageChops.difference(a.crop(rect).convert('RGB'), b.crop(rect).convert('RGB'))
    return diff.getbbox() is not None


def check():
    mixed = _render('dashed', 'solid')
    all_solid = _render('solid', 'solid')
    all_dashed = _render('dashed', 'dashed')
    # Dashed gaps survive on the left outside contour, and a continuous stroke
    # survives on the right. This used to fail because merge used one master ink.
    assert _changed_in_area(mixed, all_solid, (125, 120, 295, 290)), 'Left dashed segment disappeared'
    assert _changed_in_area(mixed, all_dashed, (460, 130, 605, 310)), 'Right solid segment disappeared'
    # Changing the ordering of elements must not select the group leader's
    # outline style for the entire merged boundary.
    reordered = _render('dashed', 'solid', reversed_order=True)
    assert _changed_in_area(reordered, _render('solid', 'solid', True), (125, 120, 295, 290))
    assert _changed_in_area(reordered, _render('dashed', 'dashed', True), (460, 130, 605, 310))
    # The union still fills the overlap, rather than painting a dark seam.
    assert mixed.getpixel((348, 198))[:3] == (246, 238, 220)
    return mixed


if __name__ == '__main__':
    (Path(__file__).resolve().parent / 'test_output').mkdir(exist_ok=True)
    image = check()
    image.save(str(Path(__file__).resolve().parent / 'test_output' / 'mixed_outline_merge.png'))
    print('PASS: mixed dashed/solid contours, both layer orders, no inner seam')
