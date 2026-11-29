# The Empire | Comic Lettering — knikpunten voor pijlen (25 november 2026)

Deze ZIP is een **complete vervanging** van de vorige Multi-Arrow Fix. De eerdere
Input Preview Fix en onafhankelijke speech/thought-pijlen blijven behouden.

## Bediening

1. Open de lettering-editor en **selecteer** een speech- of thought-balloon.
2. **Dubbelklik op een bestaande pijl/gedachte-staart** om ter plaatse een
   knikpunt toe te voegen. Er verschijnt een kleiner **oranje bolletje**.
3. **Sleep het oranje bolletje** om de pijl vloeiend te buigen.
4. Klik op een knikpunt: het wordt **geel**. Gebruik **Delete / Backspace**
   of **✕ Verwijder geselecteerd knikpunt** in het rechter eigenschappenpaneel.
   De ballon en andere pijlen worden niet verwijderd.
5. **Rechtermuisklik** op het canvas met geselecteerde balloon blijft een
   **nieuwe pijl** toevoegen. De grote gekleurde bolletjes blijven de eindpunten.
6. **Ctrl+Z / Ctrl+Y** blijven werken voor toevoegen, verplaatsen en verwijderen.

Maximaal 24 knikpunten per pijl; maximaal 32 pijlen per ballon.

## Breedte & rendering

- Elke pijl behoudt zijn eigen vaste aanhechtingspositie en breedte.
- De nieuwe gebogen middenlijn volgt de knikpunten met zachte interpolatie.
- De pijldikte neemt alleen af tussen de oorspronkelijke aanhechting en de punt.
  Toevoegen en slepen van een knikpunt mag de pijl niet breder maken.
- Python-output gebruikt dezelfde kromme als de JavaScript-preview.
- Thought trails leiden de gedachtecirkelreeks langs dezelfde kromme.
- Bij zeer extreme bochten of kruisende pijlen kunnen vormen elkaar fysiek
  overlappen; daarvoor kan een knikpunt worden verplaatst of verwijderd.

## Layoutcompatibiliteit

De velden `tail_points` (met `x`, `y`, `width`, `anchor`) blijven ongewijzigd.
Nieuw, **optioneel per pijl**:

```json
"bend_points": [{"x": 300, "y": 220, "t": 0.35}]
```

`t` geeft een vaste positie tussen de ballonrand (0) en de pijlpunt (1) aan.
Oude layouts zonder `bend_points` gebruiken exact de oude pijlrendering.
De eerste drie legacy-tailcoördinaten blijven compatibel.

## Installatie (Windows / zonder Git)

1. Sluit ComfyUI af.
2. Maak een backup van `custom_nodes/ComfyUI-TheEmpire-Comic-Lettering`.
3. Pak de map `ComfyUI-TheEmpire-Comic-Lettering` uit deze ZIP uit in
   `ComfyUI/custom_nodes/` en **vervang** de bestaande map (niet erbinnen).
4. Start ComfyUI opnieuw en gebruik **Ctrl+Shift+R** in de browser.
5. Open een bestaand panel, selecteer een speech-balloon en probeer dubbelklik.

Geen aanvullende custom nodes nodig, geen wijzigingen aan workflows,
GitHub, Valhalla of The Empire Story Bible.

## Validatie

Alle bestaande JS/Python editor-, geometry- en renderertests plus nieuwe
knikpunt-regressietests zijn geslaagd. Eén bestaande `test_assets.py` van de
original ZIP is bewust niet veranderd; die toetst of oude PNG's niet bestaan
terwijl die assets nog onderdeel zijn van de oorspronkelijke levering.
Een interactieve test in de Windows ComfyUI-installatie is nog niet uitgevoerd.
