# The Empire | Comic Lettering — Versleepbare aanhechtingspunten

**25 november 2026 — BETA voor lokale test, nog niet naar GitHub gepubliceerd.**

## Nieuwe bediening

1. Selecteer een bestaande speech- of thought-balloon in de lettering-editor.
2. Op de rand van de balloon verschijnt nu **per pijl een klein rood bolletje met een lichte rand**.
3. **Klik en sleep het rode bolletje** langs de ballonrand om het aanhechtingspunt van die ene pijl te verplaatsen. Het bolletje blijft automatisch op de daadwerkelijke (ook handgetekende) contour.
4. Het **grote gekleurde bolletje** blijft de pijlpunt; het **oranje bolletje** blijft een knikpunt.
5. `Ctrl+Z` draait een verplaatsing terug; `Ctrl+Y` herhaalt hem. Klik **Opslaan in node** en sla ook de ComfyUI-workflow op.

Rechtermuisklik voor een nieuwe pijl en dubbelklik voor een knikpunt blijven ongewijzigd.

## Techniek

- Het bestaande JSON-veld `tail_points[i].anchor` (0..1) wordt gebruikt. Nieuw schema niet nodig; oude layouts worden bij de eerste bewerking compatibel omgezet.
- Het anker is gekoppeld aan een positie op de **echte vector-/inktcontour**, niet aan een vaste horizontale of verticale lijn. Dezelfde opgeslagen ankerpositie wordt gebruikt door de JavaScript-editor en de Python-renderer.
- Een ankerverplaatsing verandert **niet** de `x`/`y` van de pijlpunt, de `width`, de `bend_points`, of de andere `tail_points`.
- Ook thought-balloon-gedachteketens beginnen bij het nieuwe aanhechtingspunt.
- Het rode bolletje is een editor-bedieningspunt en komt niet in de uiteindelijke afbeelding of lettering_layer terecht.
- Geen extra ComfyUI-node, dependencies of repository-wijzigingen.

## Installatie

1. Sluit ComfyUI.
2. Maak een back-up van je bestaande `custom_nodes/ComfyUI-TheEmpire-Comic-Lettering`.
3. Pak deze complete ZIP uit zodat de **map** `ComfyUI-TheEmpire-Comic-Lettering` direct onder `custom_nodes` staat; vervang de oude map.
4. Start ComfyUI opnieuw en voer `Ctrl+Shift+R` uit in de browser.

## Teststatus

- Bestaande JS-tests: preview, lettering, 84 vectorpresets, pijlen en knikpunten zijn geslaagd.
- Nieuwe JS/Python-regressietests controleren ankerverplaatsing, vaste breedtes, ongewijzigde pijlpunt/bends/andere pijlen, thought trails en opslaan/renderen.
- Bestaande Python-rendertests zijn geslaagd via directe uitvoering. De oude assettest is niet gewijzigd.
- Een interactieve run op de Windows-werkstation van de gebruiker kan hier niet worden uitgevoerd.
