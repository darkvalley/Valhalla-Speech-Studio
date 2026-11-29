# The Empire | Comic Lettering v2.4.7 — Merge contour styles

## Bugfix
Bij het samenvoegen van een gestippelde speech-balloon met een balloon met
vaste contour werd vroeger de buitenrand getekend met alleen de stijl van het
eerste element in de mergegroep. Daardoor verdween de stippellijn.

De editor en ComfyUI Python-renderer bewaren nu per balloon de eigen
`outline_style`, contourkleur en lijndikte op het zichtbare buitenrandsegment.
Alleen de samengevoegde vulling gebruikt zoals voorheen de hoofdballonstijl;
interne overlaplijnen blijven onzichtbaar.

## Validatie
- Nieuwe regressietest `tests/test_merge_mixed_outline.py` voor mixed styles,
  beide volgordes en geen binnennaad.
- Chromium Canvas 2D-regressietest met een gestippelde + een vaste balloon.
- Bestaande tests voor multi-arrow, merge, copy, zoom, preview en PNG-assets
  blijven onaangetast.

Deze ZIP is een lokale BETA-fix; er is niets naar GitHub gepubliceerd.
