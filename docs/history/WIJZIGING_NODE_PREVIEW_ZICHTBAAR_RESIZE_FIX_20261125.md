# Node preview – Visible & Resize Fix (25 november 2026)

## Probleem
Na de vorige resize-fix verdween de hele node-preview, terwijl het plaatje in de lettering-editor nog werkte.

## Oorzaak
LiteGraph/ComfyUI roept het custom-widget draw-callback aan met NODE_WIDGET_HEIGHT (ongeveer 20 px) als argument `height`, ook wanneer het widget via computeLayoutSize() veel meer hoogte heeft. Daardoor rekende de vorige preview 10 px tekenruimte uit en stopte voor het tekenen.

## Wijziging
- Gebruik de door LiteGraph toegekende `widget.computedHeight` in plaats van het draw-argument.
- Vang frontends zonder `computedHeight` af met de vrije ruimte in de node.
- Begrens tekening in X en Y tot de huidige node-afmetingen.
- Laat `node.size` tijdens het tekenen ongemoeid, zodat resizing stabiel blijft.
- Behoud loading via de eigen knop, samengestelde layout/SFX/PNG-overlay, zoom met scrollwiel, editor, pijlen en knikpunten.

## Validatie
- `node tests/test_node_composite_preview.cjs` (inclusief realistische draw(..., 20) en ontbrekende computedHeight): PASS.
- `node tests/test_frontend.cjs`, `test_bend_points.cjs`, `test_dynamic_tails.cjs`, `test_vector_library.cjs`: PASS.
- Python-renderer tests: PASS; één oudere assets-aanwezigheidstest faalt ook in de vorige ZIP vanwege historische `balloons_*.png` bestanden.

## Installatie
1. Stop ComfyUI.
2. Maak een back-up van `custom_nodes/ComfyUI-TheEmpire-Comic-Lettering`.
3. Vervang die map door de map uit deze ZIP.
4. Herstart ComfyUI, ververs de webpagina met Ctrl+Shift+R.
5. Klik eventueel één keer op `Laad aangesloten afbeelding`.

Wijzigt niets op GitHub.
