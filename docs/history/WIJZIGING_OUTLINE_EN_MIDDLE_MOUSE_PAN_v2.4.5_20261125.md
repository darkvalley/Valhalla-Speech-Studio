# The Empire | Comic Lettering v2.4.5 — Outline & Preview Pan Fix

Gebaseerd op de laatst gepubliceerde v2.4.4 Effect Rotation-build.

## 1 — Stippellijn in de uiteindelijke render
- `vector_geometry.py::draw_vector` respecteert nu `outline_style` (`solid`, `dashed`, `broken`) van het afzonderlijke element, in plaats van alleen de presetstijl.
- De Python-renderer verdeelt dashes op **padlengte in pixels** (JS-equivalent: 13/9 voor stippellijn en 27/7 voor onderbroken lijn, geschaald met afbeeldingsbreedte) in plaats van op het aantal polygonpunten. Hierdoor blijven de stippels ook bij grotere afbeeldingen zichtbaar.
- Bestaande layouts zonder override gebruiken nog steeds de presetstijl.

## 2 — Middelste muisknop op de node-preview
- Scrollwiel: bestaande zoom 25–1000% behouden.
- **Middelste muisknop ingedrukt + slepen** op het beeld in de node-preview: afbeelding verschuiven, niet het hele ComfyUI-canvas.
- Pan is begrensd tot de zichtbare beeldranden en geschaald op de huidige ComfyUI-canvaszoom.
- Als de afbeelding in de preview past, wordt pan op 0 teruggezet.
- Een nieuw geladen image begint op 100% en gecentreerd.
- De native ComfyUI-imagepreview blijft uitgeschakeld; alleen de eigen lettering-preview is zichtbaar.

## Testen
- `tests/test_dashed_outline_final_render.py`: dashed override, uiteindelijke rasterrender en opschalen.
- `tests/test_node_preview_middle_pan.cjs`: middle-button-drag, ComfyUI-canvaszoom, begrenzing en behoud van nodegrootte.
- Alle bestaande JavaScript- en standalone Python-regressietests behouden.

Geen GitHub-publicatie.
