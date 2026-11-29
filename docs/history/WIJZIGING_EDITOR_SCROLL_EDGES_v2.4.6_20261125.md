# The Empire Comic Lettering v2.4.6 — Editor Zoom/Scroll Fix

## Probleem
Bij inzoomen in de **lettering-editor** kon het linkerdeel van het panel
niet bereikt worden met de horizontale scrollbalk. De scrollcontainer gebruikte
`align-items:center`; te brede flex-elementen worden daardoor deels vóór
het scrollnulpunt geplaatst.

## Oplossing
- Scrollcontainer: `align-items:stretch` en `scrollbar-gutter:stable`.
- Canvas: `align-self:flex-start`, `margin-inline:auto`, `flex:none`.
- Een afbeelding die past blijft gecentreerd; bij overflow begint de
  scrollbar bij de werkelijke linkerrand van de afbeelding.
- De bestaande zoom rond de muispositie blijft behouden.
- Geen wijzigingen aan de node-preview, haar middle-mouse panning, de
  opgeslagen layouts of de Python-renderer.

## Validatie
- In Chromium getest bij 35%, 100%, 150%, 300% en 500% zoom.
- Beide horizontale randen bereikbaar via `scrollLeft=0` en maximale
  `scrollLeft`.
- 13 JavaScript-regressietests en 11 Python-tests geslaagd.
