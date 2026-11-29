# The Empire | Comic Lettering v2.4.1 — Kopiëren als nieuw object

Gebaseerd op de opgeschoonde v2.4-build (131 actieve PNG-assets).

## Nieuw

- De bestaande `Dupliceren`-actie heet nu `⧉ Kopieer als nieuw`.
- Een geselecteerde speech- of thought-balloon heeft rechts ook `⧉ Kopieer als nieuwe balloon`.
- `Ctrl+D` maakt direct een onafhankelijke kopie met een nieuw ID.
- `Ctrl+C` kopieert het geselecteerde lettering-element naar het interne clipboard van de geopende editor.
- `Ctrl+V` plakt dat element als een nieuw, onafhankelijk object. Deze kopieerbuffer is bewust editor-lokaal en niet het Windows-klembord.
- Kopieën staan 32 eenheden naar rechts/onder, verschijnen bovenaan de lagen en zijn direct geselecteerd.
- Tekst, lettertype, kleuren, opacity, vector/preset, pijlen, aanhechtingen en knikpunten blijven behouden.
- Externe `merge_with` en `connect_to` koppelingen worden niet gekopieerd, zodat de nieuwe balloon nooit stilzwijgend aan dezelfde groep hangt.
- Kopiëren heeft geen invloed op het origineel; de clone bevat geen gedeelde objectreferenties.
- Undo/Redo ondersteunt het toevoegen van kopieën.

## Behouden

- Merge Balloons, Accordion UI, Motion Lines, Dynamic SFX, Emotion Marks, stippellijnen, losse pijlen, ankerpunten, knikpunten en node preview.
- De bestaande `layout_json`-structuur blijft compatibel; er is geen migratie nodig.

## Test

- `node tests/test_copy_balloon.cjs` — bron blijft onaangetast, geometrie blijft onafhankelijk, legacy-voorbeelden en toetscombinaties.
- Bestaande JavaScript-regressietests: geslaagd.
- Python-renderer standalone: 2 afzonderlijke balloon-ID's/pijlen renderbaar.

Er zijn geen GitHub-wijzigingen doorgevoerd.
