# Valhalla Speech Studio v2.8.3 — Expression Symbols & lettering

**ComfyUI custom node** voor niet-generatieve speech balloons, thoughts, caption bars en sound effects. Deze release is een **drop-in rebranding** van The Empire Comic Lettering v2.4.7. Er zijn **geen nieuwe nodes, modellen of externe Python-dependencies** nodig.

## Installatie (Windows)

1. Sla de bestaande ComfyUI-workflow op als JSON en kopieer de huidige node-map als back-up **buiten** `custom_nodes`.
2. Sluit ComfyUI volledig af.
3. Verwijder/verplaats de oude map `ComfyUI-TheEmpire-Comic-Lettering` uit `custom_nodes`; laat geen tweede nodekopie onder een andere naam in `custom_nodes` staan.
4. Pak de map `ComfyUI-Valhalla-Speech-Studio` uit de ZIP naar:
   `ComfyUI/custom_nodes/`
5. Start ComfyUI opnieuw en gebruik `Ctrl + Shift + R` in Chrome.
6. Open je bestaande workflow; aansluitingen en de interne workflowregistratie-ID zijn ongewijzigd.

## Eerdere patch 2026-11-25 — alleen input-preview laden (frontend)

- De knop `▶ Run / Queue Prompt` heet nu **`↻ Load connected image`**.
- Haalt de huidige ingang **`image`** rechtstreeks op uit de aangesloten **Valhalla Local Image Browser** of **Load Image**, zonder een ComfyUI Queue Prompt uit te voeren.
- Kan ook een eerder beschikbare upstream-preview gebruiken zonder extra sampling.
- Alleen wanneer de input een berekend beeld is waar geen preview van beschikbaar is, vraagt de node expliciet toestemming voor een **gerichte run van deze node + benodigde upstream afhankelijkheden**. De rest van de workflow wordt niet gequeued.
- `Open Speech Studio Editor`, de drie outputs, editor-layout, maskers en vectorbibliotheek zijn ongewijzigd.

## Historische uitbreiding v2.1

- **18 originele hand-ink vectorpresets:** 14 speech en 4 thought, zonder uitgesneden PNG-balloons of vreemde artefacten.
- **6 bewerkbare SFX-letterstijlen:** Brush Scream, Tall Shout, Outline Cry, Scratchy Yell, Rose Whisper en Heavy Impact. Naast de 12 bestaande SFX-stempels.
- **De 60 eerdere v2-presets blijven werken** en kunnen een nieuwe inktstijl krijgen (`clean`, `quill`, `hand_ink`, `brush`, `fine`, `scratch`, `broken`).
- **Fill opacity 0–100% onafhankelijk** van de totale dekking. Bij 0% is alleen de ballonvulling transparant; de contour en tekst blijven zichtbaar. Snelkeuzes: No fill, 25%, 50%, Full.
- **Lange fijne staarten** (`stem`) en gebogen contour-staarten (`swoop`/`curved`) in de premium stijlen. De groene greep blijft de staart sturen.
- Variabele inktlijndikte en instelbare rand-onregelmatigheid in plaats van uniforme CAD-achtige contouren.
- Een paar stijlen zijn bewust **open of gebroken** en hebben uit zichzelf een transparante vulling (Fragile Open Contour en Fading Whisper).

## Aantallen in v2.1 (historisch)

| Categorie | Vectorstijlen |
|---|---:|
| Speech | 48 (34 v2 + 14 hand-ink) |
| Narrator / caption | 6 |
| Thought | 24 (20 v2 + 4 hand-ink) |
| Bewerkbare SFX-letterstijlen | 6 |
| **Totaal** | **84** |

De eerdere **113 rastereffecten** (12 SFX-stempels, 36 action effects en 65 expressiesymbolen) blijven aanwezig. De oude 63 PNG-speechballonnen blijven verwijderd.

De huidige v2.8.3 bevat **218 bewerkbare vectorpresets** (90 letteringpresets + 128 vector-effecten) en **131 rastereffecten/symbolen**.

## Info en ondersteuning

Klik op **ⓘ Info** op de node of in de bovenste balk van de editor. Hier vind je uitleg, de Wiki, de MIT-licentie, [Ko-fi](https://ko-fi.com/darkvalley) en [aanvragen voor een custom wijziging](https://ko-fi.com/c/f6d9423b8b). Het sluiten van Info bewaart je nog niet opgeslagen editorbewerkingen.

## Gebruik in de editor

1. `Valhalla Load Image (Local Folder)` (of `Load Image`) -> `Valhalla Speech Studio` -> `Save Image`.
2. Klik op `↻ Load connected image` om de **ingangsafbeelding** op te halen. Dit start **geen** volledige workflow. Bij `Valhalla Local Image Browser` en `Load Image` wordt de preview meteen geladen. Bij een berekende IMAGE zonder beschikbare preview wordt eerst toestemming gevraagd voor uitsluitend de lettering-node plus noodzakelijke voorgangers.
3. Klik op **Open Speech Studio Editor**. Alle bewerkingen blijven in dezelfde ComfyUI-tab.
4. Kies links `Speech`, `Thought`, `Captions` of `Lettered SFX`. Je kunt zoeken naar `Ink`, `Whisper`, `Shout`, `Crying`, etc.
5. Verplaats/vergroot elementen rechtstreeks op het panel. Sleep de groene greep om de staart te richten; bij Dual/Group blijven de overige staarten zelfstandig instelbaar.
6. Rechts onder **Fill opacity** bepaal je hoeveel van de oorspronkelijke afbeelding door de ballon zichtbaar blijft. **Outline opacity** bepaalt onafhankelijk de zichtbaarheid van de rand en de staarten. Kies **No fill** en **No outline** om uitsluitend de tekst te behouden. Bij een merge is de vulling gezamenlijk; de contour blijft per oorspronkelijke ballon instelbaar. **Overall opacity** beïnvloedt óók tekst en rand: gebruik die alleen als je werkelijk het volledige element wilt vervagen.
7. Verander eventueel `Ink style`, `Outline roughness`, `Tail: natural curvature` en `Font`. De Windows-fontkeuzes `Segoe Print` en `Impact` gebruiken systeemfonts, met veilige fallbacks.
8. Klik **Save to node** en sla je ComfyUI-workflow op. Alleen als je de definitieve `image`/`lettering_layer`/`lettering_mask` outputs wilt renderen, gebruik je de normale ComfyUI Queue Prompt.

## Compatibiliteit en beperkingen

- Alle IDs van de v2.0 Library zijn behouden. `layout_json` gebruikt nog steeds `width1000` coördinaten; oude layouts worden in het geheugen gemigreerd en pas gewijzigd bij opslaan in de editor.
- Zichtbare node-naam: **Valhalla Speech Studio**; categorie: `Valhalla/Comic`.
- De interne workflowregistratie-ID blijft `TheEmpireComicLettering` zodat bestaande workflows automatisch laden. De Python-klasse heet nu `ValhallaSpeechStudio`. De in-/uitgangen, `layout_json`, preset-IDs en opgeslagen geometrie blijven ongewijzigd.
- Losse PNG-balloons worden niet teruggebracht. Dit zijn **nieuwe, oorspronkelijk getekende procedurele stijlen**, geïnspireerd door algemene comic-inktconventies, geen exacte tracings van de aangeleverde voorbeelden.
- Geavanceerde handlettering met willekeurige lettervormen, individuele letterrotaties of automatische nadruk op één woord uit een zin is **niet** volledig geïmplementeerd. De zes SFX-letterstijlen zijn een eerste bewerkbare typografische basis.
- Sommige Windows lettertypes zijn mogelijk niet aanwezig. Dan gebruikt de renderer een fallback, waardoor de finale tekstvorm iets kan afwijken van de browserpreview.
- De ontwikkeltests draaien buiten ComfyUI; v2.8.3 is door de maintainer in de eigen ComfyUI-installatie getest. De Valhalla-previewroute levert een verkleinde preview (maximaal 640 px); de definitieve node-output gebruikt de originele `IMAGE`-tensor.

## Bestanden

- `web/assets/vector_library_v2.json` — declaratieve bron van **84** stijlen
- `vector_geometry.py` — Pillow-renderer inclusief penseeldikte, gebogen staart en aparte fill alpha
- `web/js/valhalla_speech_vectors_v2.js` — vergelijkbare browsergeometrie
- `web/js/valhalla_speech_studio.js` — ingebouwde editor met opacity-quick-controls, galerij en zoom
- `previews/THE_EMPIRE_V2_1_Hand_Ink_Gallery.jpg` — daadwerkelijke render van 18 nieuwe ballonvormen
- `history/THE_EMPIRE_LIBRARY_v2.1_SPEC.md` — definities van de 24 nieuwe stijlen

De volledige ontwikkeltests en testtools blijven in de Beta-repository; deze openbare release bevat de runtime en gebruikersdocumentatie.

**GitHub/Valhalla/The Empire Movements zijn niet gewijzigd.**

## Vrije lettering (nieuw in 2.5.0)

Klik links op **Aa · Free lettering**, typ je tekst en kies een vorm- en grootteverloop. Sleep de blauwe punten om het pad te vervormen. Voeg punten toe met dubbelklik op de gele lijn en verwijder ze met rechtsklik (2–12 punten). Selecteer een letter voor eigen grootte, horizontale en verticale rek, kanteling en verschuiving. Gebruik Shift+slepen om die letter direct te verplaatsen. Ook kleur, lettercontour, totale rotatie en dekking zijn instelbaar. De tekst blijft vrij van ballonnen en alle instellingen blijven bewerkbaar na opslaan.

Importeer desgewenst `examples/05_FREE_LETTERING_Layout.json` om zes verschillende, volledig bewerkbare voorbeeldteksten te testen op een 16:9-paneel.

## Originele vector-effecten (v2.6.0)

Sleep een **VECTOR · DRAG**-tegel uit de SFX-, Action-, Motion-, Emotion- of Expression-galerij op je afbeelding. Verplaats het gehele effect, gebruik het gele rotatiehandvat of de hoekgreep om de grootte aan te passen. Sleep de gouden ruitjes om losse onderdelen te verplaatsen en blauwe punten om het geselecteerde pad te vervormen. Met dubbelklik voeg je een knooppunt toe, met rechtsklik verwijder je het. Shift-sleep het oranje vierkantje om het geluidswoord los te verplaatsen. In **Properties** kunnen componenten worden toegevoegd, gekopieerd en verwijderd, contouren en vulling worden ingesteld en de tekst los worden bewerkt. Alle onderdelen worden bewaard in de workflow-JSON.

Importeer `examples/06_VECTOR_EFFECTS_Layout.json`.


## Motion Designer (v2.7.0)

Open **Motion lines**, kies een van de vijf families en sleep een vector naar het paneel. Sleep het oranje beginpunt en blauwe richtings-/routepunten om de beweging te bepalen. Dubbelklik op een trajectsegment voor een knikpunt; rechtsklik op een punt om het te verwijderen. Pas **Line count**, **Stroke / trail length**, **Spread**, **Line thickness**, **Taper**, **Variation**, **Fade**, **Pattern seed** en de familiespecifieke instellingen aan. Kies **Graphic novel**, **Manga**, **Heroic** of **Noir** voor een snelle stijlwisseling.

Schakel **Protect face / subject** in en sleep de groene handgrepen voor een uitsparing in het lijnwerk. Kies **Edit individual components** om de vectoronderdelen afzonderlijk te bewerken. Met **Enable / rebuild Motion Designer** vervang je de handmatige geometrie; Undo herstelt die. Oudere layouts behouden hun lijnen. Voorbeeld: `examples/07_MOTION_DESIGNER_Layout.json`. Zie ook `MOTION_DESIGNER.md`.


## Expression Symbols & lettering (v2.8.0)

- **Expression symbols** bevat nu 48 vectorontwerpen in zes families. Selecteer de familie en sleep een tegel naar je afbeelding. Bewerk afzonderlijke componenten met de gouden ruitjes en blauwe knooppunten.
- **Free lettering → Background & outline → Follow letter contours**: stel de achtergrondkleur, opaciteit, marge, randkleur, randdikte en randopaciteit in. De vorm volgt de lettercontouren en overlappende contouren worden samengevoegd. Zonder achtergrondinstelling blijft oude lettering ongewijzigd.
- **Connected balloon →**: selecteer een andere ballon. De verbinding vormt één silhouet met beide ballonnen, zonder interne dwarslijn. Sleep de paarse **S** (bron), **T** (doel) of **M** (beide) grepen; de breedte blijft behouden. **Reset connector anchors** herstelt de automatische positie. De groep deelt één vulling, tekst en staarten blijven onafhankelijk.

Voorbeeld: `examples/08_EXPRESSION_BACKGROUND_CONNECTOR_Layout.json`.

## Path contour (v2.8.1)

Kies **Follow path contour** bij **Background shape** om de volledige tekstcurve van een doorlopende, afgeronde achtergrond te voorzien, inclusief de spaties. De breedte volgt de lettergrootte en stretch. De marge, achtergrond en rand blijven instelbaar. De oorspronkelijke **Follow letter contours** blijft beschikbaar.

## Pointed path ends (v2.8.2)

Sleep de oranje S- of E-ruit naar buiten om het begin of einde van de contour in een punt te trekken. Sleep terug naar binnen, klik met rechts op de ruit of gebruik Round start / Round end om de afgeronde vorm te herstellen. De letters en blauwe padpunten blijven op hun plek.

## Individual contour resize (v2.8.3)

Sleep de magenta boven- of ondergreep van een letter om deze en de lokale padcontour te vergroten of verkleinen, zonder de andere letters te verschuiven. Rechtsklik op de greep om terug te zetten. De oranje S/E-grepen trekken de uiteinden nu in vloeiend gebogen punten; Tip curvature regelt de kromming (0 is de oude rechte vorm).
