# The Empire | Comic Lettering v2.4.2 — Single Node Preview

## Fix

Er is nog maar één preview binnen de ComfyUI-node:
- De bestaande eigen lettering-preview (met overlays, zoom en resize) blijft behouden.
- De tweede, automatisch door ComfyUI onderaan toegevoegde afbeeldingspreview wordt niet meer gegenereerd.
- Na uitvoering blijft de bovenste preview beschikbaar dankzij `tecl_source_preview` (private UI metadata in plaats van `ui.images`).
- Een overgebleven native `$$canvas-image-preview`-widget uit een oude sessie wordt bij het configureren of uitvoeren van de node verwijderd.

## Compatibiliteit

- De drie bestaande outputs `image`, `lettering_layer` en `lettering_mask` blijven ongewijzigd.
- De knoppen voor direct laden en scrollwiel-zoom blijven behouden.
- Copy Balloon, Merge Balloons, Accordion UI, speech/thought en alle bestaande effects blijven intact.
- Geen wijzigingen in afbeeldings- of layoutdata.

## Test

- `node tests/test_single_node_preview.cjs`
- `python tests/test_backend_preview_metadata.py`
