# The Empire | Comic Lettering — Category Accordion UI

## Wat is gewijzigd?

De linkerzijbalk gebruikt nu grote, uitklapbare categorieknoppen in plaats van losse toevoegknoppen met een tweede dropdown voor de stijlen.

- Klik op **Speech balloon**, **Thought balloon**, **Narrator bar**, **Caption**, **Lettered SFX**, **SFX-stempels**, **Action effects**, **Motion lines**, **Emotion marks** of **Expressie-symbolen**.
- De geselecteerde categorie opent direct **onder de knop**; een klik op de knop plaatst niets op de afbeelding.
- Klik vervolgens op een stijltegel om die toe te voegen (of om de stijl van een reeds geselecteerd element van hetzelfde type te veranderen).
- De zoekfunctie is per open categorie beschikbaar. Bij een volgende categorie sluit de vorige galerij.
- Stijlen staan in een ruimere 2-koloms rasterweergave, met grotere voorbeelden en labels.
- De galerij scrolt binnen de linkerzijbalk; het afbeeldingscanvas ligt in een afzonderlijke kolom.
- Narrator bar en Caption delen hun zes vectorstijlen, maar blijven verschillende elementtypen.

## Compatibiliteit

- De bestaande layout-JSON en alle opgeslagen lettering, ballonnen, pijlen, knikpunten, connecties en iconen blijven behouden.
- De Node Preview Overlay, Input Preview en resizelogica zijn niet gewijzigd.
- Gebaseerd op de laatste werkende Motion / Dynamic / Connected / Emotion v2.2-build.
- Geen wijzigingen op GitHub.

## Installatie

1. Sluit ComfyUI.
2. Maak een back-up van de bestaande map `ComfyUI-TheEmpire-Comic-Lettering`.
3. Vervang deze map onder `custom_nodes` door de map uit de ZIP.
4. Start ComfyUI opnieuw en gebruik zo nodig `Ctrl+Shift+R` om de JavaScript-cache te legen.

## Testopmerking

Frontend- en compositie-regressietests zijn gecontroleerd; de uiteindelijke werking moet nog worden nagekeken op de lokale Windows-installatie.
