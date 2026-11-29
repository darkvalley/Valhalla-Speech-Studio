# The Empire — Comic Lettering | Node Preview Overlay Fix (25 November 2026)

## Probleem

De node-preview gebruikte alleen de bronafbeelding. Effecten zoals **BANG!**, PNG-symbolen, speech balloons, thought bubbles en SFX bleven onzichtbaar totdat de volledige ComfyUI-workflow werd uitgevoerd. Daarnaast bevatten oudere workflows vaak een extra grote grijze ruimte onder de preview.

## Gewijzigd

- Na **Laad aangesloten afbeelding** toont de node de geladen bron *met de opgeslagen `layout_json` lettering eroverheen*. Er is geen `Queue Prompt` nodig.
- De renderer van de node-preview gebruikt dezelfde `drawElement()` als de popup-editor (PNG-assets, vectorvormen, tekst, opacity en losse knikpijlen).
- De compositie wordt in de browser gecachet en uitsluitend opnieuw opgebouwd als de bronafbeelding, layout, de PNG-iconen of de vectorbibliotheek wijzigt.
- Een aangepaste layout is direct zichtbaar na **Opslaan in node**.
- De hoogte van het preview-widget wordt bepaald op basis van de beeldverhouding. Overtollige grijze ruimte onderaan de node wordt automatisch weggenomen.
- Bestaande functies blijven intact: invoerafbeelding rechtstreeks laden, 100%-knop, scroll-zoom, multi-arrow, knikpunten, bestaande layouts en de drie image/mask outputs.
- Deze wijziging is volledig lokaal; GitHub wordt niet aangepast.

## Belangrijk

- De node-preview toont de **opgeslagen** lettering. Gebruik **Opslaan in node** in de editor en bewaar daarna je ComfyUI-workflow voor permanent behoud.
- De backend gebruikt bij een echte workflow-run nog steeds `lettering.py`. De live node-preview rendert de opslagen overlay client-side en voert geen model uit.
- Als de bron van een generator zonder beschikbare preview komt, blijft de expliciete bestaande optie bestaan om alleen de node met noodzakelijke voorgangers uit te voeren.

## Tests

- `node tests/test_node_composite_preview.cjs`
- `node tests/test_frontend.cjs`
- `node tests/test_dynamic_tails.cjs`
- `node tests/test_bend_points.cjs`
- `node tests/test_vector_library.cjs`

Bij een geïnstalleerde ComfyUI: controleer `BANG!` en PNG-stempels na Opslaan in node, zonder Queue Prompt.
