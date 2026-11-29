# The Empire Comic Lettering — Merge Balloons v2.3

## Doel
Twee of meer *overlappende* speech- of thought-balloons visueel samenvoegen, zonder de tekst of pijlen samen te voegen of te verwijderen. Dit is een andere functie dan `Connected balloon`, dat een verbindingsstrook tekent.

## Bediening
1. Voeg via de uitklapbare Speech of Thought categorie ten minste twee ballonnen toe.
2. Verplaats deze op het canvas tot de ballonlichamen werkelijk overlappen.
3. Selecteer een van de twee ballonnen.
4. Open rechts **Merge Balloons**. Kies de andere overlappende balloon.
5. Klik **Merge geselecteerde ballonnen**. De binnenliggende lijnen verdwijnen, terwijl beide teksten, pijlen, knikpunten en aanhechtingen afzonderlijk bewerkbaar blijven.
6. Klik **Unmerge groep** als je de losse contouren wilt terugzetten.
7. Klik **Opslaan in node** en sla ook de ComfyUI-workflow op.

## Techniek en compatibiliteit
- Niet-destructief: bestaande elementen worden niet samengevoegd tot één tekstobject.
- De JSON legt de relatie vast als optioneel `merge_with: <element-id>`; andere properties en IDs blijven behouden.
- De buitencontour is het resultaat van de echte union van ballonlichamen en pijlpolygonen; binnenliggende randen worden verwijderd.
- De eerste ballon in de lagenvolgorde bepaalt de gemeenschappelijke vul- en contourkleur/dikte.
- Een merge is alleen te activeren als de lichamen elkaar overlappen, niet slechts hun bounding boxes.
- Eerdere niet-gemergede layouts blijven ongewijzigd.
- Meerdere relaties in één groep worden ondersteund; het tijdelijk uit elkaar bewegen wist het merge-kenmerk niet.
- De editor, node-preview en Python-renderer tonen hetzelfde principe.
- Anders dan `Connected balloon` wordt er **geen** extra verbindingsstrook tussen gescheiden ballonnen gemaakt.

## Testen
- tests/test_merge_balloons.py — overlapnaad, oorspronkelijke teksten, unmerge, ontbrekende referenties, 3-delige groep
- tests/test_merge_balloons.cjs — overlapdetectie, groepen, UI/preview-integratie
- bestaande JS/Python regressietests blijven aanwezig.

Niet gepubliceerd naar GitHub.
