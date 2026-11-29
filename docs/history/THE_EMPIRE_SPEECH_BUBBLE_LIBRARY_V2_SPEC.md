> **Historische specificatie v2.0.** Voor nieuwe styles en transparency, zie `THE_EMPIRE_LIBRARY_v2.1_SPEC.md`.

# The Empire Speech Bubble Library — v2.0.0

**Definitieve specificatie** · 40 speech/caption + 20 thought presets · volledig vectorgebaseerd

## Doel en migratie

- De 63 oude PNG-spraakballonnen zijn verwijderd uit de node en uit de assetcatalogus. De 6 oude interne vectorvormen zijn niet langer selecteerbaar als presets.
- Alle 60 nieuwe vormen hebben een stabiel `preset_id` en een eigen geometrieconfiguratie. Lettering wordt zonder generatieve modellen als overlay op de afbeelding gerenderd.
- De bestaande SFX (12), action effects (36) en expression symbols (65) blijven beschikbaar.
- Bestaande layout-JSON met oude `shape_style` of `balloons_*`-assets wordt bij het laden omgezet naar een nabijgelegen v2-vectorstijl. Positie, tekst, spreker, kleur en staartcoördinaten blijven behouden; de exacte oude rastervorm niet.
- Maak een back-up van je workflow voordat je de upgrade gebruikt. Opslaan van een gemigreerde layout overschrijft de oude layout in die workflow.

## Schema en bediening

`preset_id`: een van de 60 IDs hieronder. `kind`: `speech`, `caption` of `thought`.
`shape`: basisvorm, lobes, amplitude, fase, superellipse-exponent, lijntype en ornament.
`tail`: `pointed`, `curved`, `short`, `thin`, `zigzag`, `offscreen`, `dual`, `triple`, `chain`, `none`.
`defaults`: breedte, hoogte, lettergrootte, kleur, lijndikte, transparantie.
Per element instelbaar: `x`, `y`, `w`, `h`, `tail_x`, `tail_y`, `tail2_x`, `tail2_y`, `tail3_x`, `tail3_y`, `trail_count`, `font_size`, `font`, `fill`, `stroke`, `color`, `stroke_width`, `opacity` en `text`.

## Volledige bibliotheek

### Dialogue

| Nr. | ID | Vorm | Staart | Toepassing |
|---:|---|---|---|---|
| 1 | `speech_classic_oval` | Classic Oval (ellipse) | pointed | Neutrale alledaagse dialoog |
| 2 | `speech_classic_round` | Classic Round (ellipse) | pointed | Korte directe uitspraken |
| 3 | `speech_wide_oval` | Wide Oval (ellipse) | pointed | Langere horizontale dialogen |
| 4 | `speech_tall_oval` | Tall Oval (ellipse) | pointed | Smalle of verticale composities |
| 5 | `speech_soft_rectangle` | Soft Rectangle (superellipse) | pointed | Zachte moderne dialoog |
| 6 | `speech_rounded_box` | Rounded Box (superellipse) | pointed | Strakke goed leesbare dialoog |
| 7 | `speech_flat_bottom` | Flat Bottom (flat) | pointed | Stabiel uitgelijnde tekst |
| 8 | `speech_bean` | Bean (bean) | curved | Organische, losse dialoog |
| 9 | `speech_organic_dialogue` | Organic Dialogue (blob) | pointed | Natuurlijke asymmetrische tekst |
| 10 | `speech_classic_comic` | Classic Comic (ellipse) | pointed | Klassieke comicballon |

### Caption

| Nr. | ID | Vorm | Staart | Toepassing |
|---:|---|---|---|---|
| 11 | `caption_box_classic` | Caption Classic (superellipse) | none | Verteltekst in strak kader |
| 12 | `caption_box_rounded` | Caption Rounded (superellipse) | none | Zacht vertelkader |
| 13 | `caption_box_empire` | Empire Narrator (superellipse) | none | The Empire vertelstrook |
| 14 | `caption_scroll` | Scroll Caption (scroll) | none | Historische of herinneringsvertelling |
| 15 | `caption_note` | Note Caption (note) | none | Korte notitie of terzijde |
| 16 | `speech_caption_hybrid` | Caption Hybrid (superellipse) | short | Caption met subtiele spraakstaart |

### Emotional

| Nr. | ID | Vorm | Staart | Toepassing |
|---:|---|---|---|---|
| 17 | `speech_rough_handdrawn` | Rough Hand-drawn (rough) | pointed | Emotionele of instabiele dialoog |
| 18 | `speech_nervous` | Nervous (rough) | thin | Spanning en nervositeit |
| 19 | `speech_embarrassed` | Embarrassed (blob) | short | Gênante, aarzelende uitspraken |
| 20 | `speech_crying` | Crying (droop) | curved | Snikken en emotionele spraak |
| 21 | `speech_anger_compressed` | Anger Compressed (angular) | short | Ingehouden boosheid |
| 22 | `speech_panic_wobble` | Panic Wobble (rough) | zigzag | Paniek, haast en onrust |
| 23 | `speech_romantic_soft` | Romantic Soft (petal) | curved | Tedere, zachte dialogen |
| 24 | `speech_seductive_curve` | Seductive Curve (bean) | curved | Intieme, elegante dialoog |

### Whisper

| Nr. | ID | Vorm | Staart | Toepassing |
|---:|---|---|---|---|
| 25 | `speech_whisper_dashed` | Whisper Dashed (ellipse) | thin | Zacht fluisteren |
| 26 | `speech_whisper_fade` | Whisper Fade (ellipse) | thin | Heel zacht spreken |
| 27 | `speech_whisper_cloud` | Whisper Cloud (cloud) | short | Zachte, bijna gedachte-achtige spraak |
| 28 | `speech_secretive` | Secretive (superellipse) | short | Geheimzinnig spreken |
| 29 | `speech_breath` | Breath (wave) | curved | Zachte ademspraak |
| 30 | `speech_fragile` | Fragile (rough) | thin | Kwetsbare stem |

### Shout

| Nr. | ID | Vorm | Staart | Toepassing |
|---:|---|---|---|---|
| 31 | `speech_shout_spike` | Shout Spike (burst) | pointed | Schreeuw of luide uitroep |
| 32 | `speech_burst_heavy` | Heavy Burst (burst) | short | Explosieve uitroep |
| 33 | `speech_alarm` | Alarm (burst) | pointed | Waarschuwing of alarm |
| 34 | `speech_shock_jagged` | Shock Jagged (jagged) | zigzag | Plotselinge shock |
| 35 | `speech_command` | Command (angular) | short | Autoritair bevel |
| 36 | `speech_electric` | Electric (jagged) | zigzag | Elektrische, gejaagde uitroep |

### Special

| Nr. | ID | Vorm | Staart | Toepassing |
|---:|---|---|---|---|
| 37 | `speech_offscreen` | Off-screen (ellipse) | offscreen | Spreker buiten het panel |
| 38 | `speech_dual_tail` | Dual Tail (ellipse) | dual | Twee sprekers tegelijk |
| 39 | `speech_group_dialogue` | Group Dialogue (superellipse) | triple | Gezamenlijke uitspraak van een groep |
| 40 | `speech_broken_dialogue` | Broken Dialogue (rough) | thin | Afgebroken of verzwakte woorden |

### Thought / Basic

| Nr. | ID | Vorm | Staart | Toepassing |
|---:|---|---|---|---|
| 41 | `thought_classic_cloud` | Classic Cloud (cloud) | chain | Neutrale gedachten |
| 42 | `thought_soft_cloud` | Soft Cloud (cloud) | chain | Zachte ontspannen gedachten |
| 43 | `thought_dense_cloud` | Dense Cloud (cloud) | chain | Drukke gedachten |
| 44 | `thought_whisper_thought` | Whisper Thought (cloud) | chain | Onzekere innerlijke stem |

### Thought / Narrative

| Nr. | ID | Vorm | Staart | Toepassing |
|---:|---|---|---|---|
| 45 | `thought_dream_cloud` | Dream Cloud (cloud) | chain | Droom en fantasie |
| 46 | `thought_memory_bubble` | Memory Bubble (cloud) | chain | Herinnering of flashback |
| 55 | `thought_caption_hybrid` | Thought Caption Hybrid (superellipse) | chain | Literaire innerlijke monoloog |
| 56 | `thought_empire_ornate` | Ornate Empire Thought (cloud) | chain | Verfijnde klassieke gedachte |
| 57 | `thought_torn_paper` | Torn Paper Thought (torn) | chain | Beschadigde herinnering |
| 58 | `thought_faded_ghost` | Faded Ghost Thought (cloud) | chain | Vage of vervagende gedachte |
| 60 | `thought_broken_thought` | Broken Thought (rough) | chain | Afgebroken gedachten |

### Thought / Emotional

| Nr. | ID | Vorm | Staart | Toepassing |
|---:|---|---|---|---|
| 47 | `thought_romantic_thought` | Romantic Thought (petal) | chain | Verliefdheid en verlangen |
| 48 | `thought_anxious_thought` | Anxious Thought (rough) | chain | Onrust en onzekerheid |
| 49 | `thought_panic_thought` | Panic Thought (jagged) | chain | Schrik of paniek in gedachten |
| 51 | `thought_gloom_bubble` | Gloom (droop) | chain | Verdriet en teleurstelling |
| 52 | `thought_angry_thought` | Angry Thought (angular) | chain | Ingehouden innerlijke woede |
| 53 | `thought_heat_thought` | Heat Thought (wave) | chain | Warmte, spanning en opwinding |
| 54 | `thought_embarrassed_thought` | Embarrassed Thought (cloud) | chain | Schaamte of ongemak |

### Thought / Special

| Nr. | ID | Vorm | Staart | Toepassing |
|---:|---|---|---|---|
| 50 | `thought_confusion_spiral` | Confusion Spiral (spiral) | chain | Verwarring en desoriëntatie |
| 59 | `thought_multi_chain` | Multi-Thought Chain (stack) | chain | Gedachten die elkaar opvolgen |

## Renderregels

1. De zichtbare vorm, staarten en thought-trail worden volledig procedureel getekend in Python (render) en JavaScript (editorpreview).
2. Niets wordt uit raster-sheets geknipt; daardoor zijn er geen resten van naburige bubbles of schaalartefacten.
3. De hoofdstaart is direct versleepbaar via een groene greep. Dual/Group-presets krijgen respectievelijk twee of drie grepen. Thought-trails bestaan uit losse cirkels en gebruiken dezelfde hoofdgreep.
4. De uiteindelijke comic-render blijft even groot als de bronafbeelding en de originele pixels worden niet opnieuw gegenereerd.
5. De volgorde van de elementen wordt opgeslagen in de workflow; ondersteunde oudere schema’s worden bij laden gemigreerd.

## Bestandstructuur

- `web/assets/vector_library_v2.json` is de machineleesbare bronspecificatie.
- `web/assets/catalog.json` bevat uitsluitend SFX/action/expressie-assets.
- `lettering.py` en `web/js/valhalla_speech_studio.js` implementeren dezelfde geometrieparameters.
