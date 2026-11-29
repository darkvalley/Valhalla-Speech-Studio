# The Empire | Comic Lettering v2.4.4 — Effect Rotation

Gebaseerd op v2.4.3 Single Preview + no Preview 100% button.

## Nieuw
- Bij geselecteerde PNG-effecten (SFX-stempels, Action Effects, Motion Lines, Emotion Marks, Symbols) verschijnt een **gele draaigreep** boven het object.
- Greep slepen = vrij roteren rond het **objectcentrum**; **Shift** = in stappen van 15°.
- Rechts bij eigenschappen: **Rotatie (graden)**, een gesynchroniseerde **schuifregelaar** en presets −90°, 0°, +90° en 180°.
- Selectie en vergrotingsgreep volgen de gedraaide rechthoek.
- Lettered SFX ondersteunen dezelfde bediening.
- `rotation` blijft een veld van hetzelfde bestaande element in de layout-JSON; geen schema-migratie.
- Draaigreep en selectie verschijnen alleen in de editor en nooit in de gerenderde overlay.

## Behouden
- 131 actieve PNG-assets; 90 vectorpresets.
- Merge Balloons, Copy Balloon, Multi-Arrow, Bend Points, draggable anchors.
- Eén node-preview; twee knoppen; geen `Preview 100%`.
- Geen GitHub-publicatie.

## Validatie
- 11 JavaScript-tests en 10 standalone Python-regressietests geslaagd.
- Interactie in ComfyUI moet lokaal nog worden gecontroleerd.
