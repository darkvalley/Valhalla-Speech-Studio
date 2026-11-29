# The Empire | Comic Lettering — Node Preview Resize Fix (2026-11-25)

## Opgelost
- Preview wordt binnen de node getekend; geen inhoud meer voorbij de onderste of rechter nodegrens.
- Preview is weer schaalbaar door de hele node te vergroten of te verkleinen.
- Standaard ComfyUI `computeLayoutSize()` geeft een *growable* widget met een minimale hoogte afgestemd op de beeldverhouding van de geladen afbeelding.
- Geen `node.size`-mutaties meer vanuit de draw-functie. Dit voorkwam verkeerde en verspringende nodegrenzen.
- De zichtbare preview wordt ook tijdens snelle resize-bewegingen expliciet afgeknipt binnen de beschikbare ruimte.
- Node-preview blijft de opgeslagen speech/thought/SFX/stamp-lettering tonen zonder workflow-run.
- Scrollzoom en `Preview 100%` blijven behouden.

## Gedrag
- Breder maken: de minimale previewhoogte wordt mee berekend zodat de afbeelding groter kan worden.
- Hoger maken: de preview mag meegroeien met de beschikbare hoogte.
- Smaller/lager maken: ComfyUI beheert de minimale nodehoogte en het canvas voorkomt overflow.
- Reeds opgeslagen grootte wordt niet tijdens tekenen automatisch verkleind; pas de nodegrootte aan via de normale resize-handle.

## Tests
- `node tests/test_node_composite_preview.cjs` test de compositie, reset van afmetingen, enlarge/shrink, en de grenzen van de preview.
- Alle bestaande JS- en Python-renderertests geslaagd (exclusief bestaande `test_assets.py` met oude assets).

Geen code naar GitHub gepubliceerd.
