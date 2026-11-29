# The Empire Speech Bubble Library v2.1 — uitbreidingsspecificatie

De bestaande v2.0-specificatie wordt uitgebreid, niet overschreven. Behouden: 40 speech/caption en 20 thought. Nieuw: 14 ink-speech, 4 ink-thought en 6 native text-SFX. **84 actieve preset-IDs**.

## De 24 nieuwe stijlen

| ID | Naam | Type | Functie |
|---|---|---|---|
| `speech_ink_brush_oval` | Hand-Inked Oval | speech | Expressieve dialoog met onregelmatige penseelrand |
| `speech_ink_long_stem` | Long Ink Stem | speech | Lange fijne, organisch doorlopende spreekstaart |
| `speech_ink_reed` | Reed Pen Oval | speech | Natuurlijk gekrabbelde dialoog en zachte stem |
| `speech_ink_swoop` | Swooping Tail | speech | Vloeiende, sierlijke gebogen staart |
| `speech_ink_nervous` | Trembling Ink | speech | Bevende stem, spanning en aarzeling |
| `speech_ink_fragile` | Fragile Open Contour | speech | Halfover transparante ballon met onderbroken rand |
| `speech_ink_fading` | Fading Whisper | speech | Zachte, bijna doorschijnende fluistervorm |
| `speech_ink_cry` | Crying Drift | speech | Zwakke uitgesproken woorden met scheve, hangende rand |
| `speech_ink_shard` | Ink Shard Shout | speech | Kreet met aan de rechterzijde uitschietende contour |
| `speech_ink_splinter` | Splinter Burst | speech | Stervormige geschreeuwde tekst met scherpe splinters |
| `speech_ink_breakout` | Breakout Emphasis | speech | Zachte aanloop die uitbarst in hoekige nadruk |
| `speech_ink_rough_page` | Torn-Edge Statement | speech | Ruwe papierachtige speech met beschadigde rand |
| `speech_ink_dialogue_ribbon` | Ink Ribbon | speech | Horizontale lange handgetekende dialogen |
| `speech_ink_jagged_stem` | Jagged Long Cry | speech | Nerveuze uitroep met langgerekte staart |
| `thought_ink_whisper` | Ink Whisper Thought | thought | Lichte handgetekende gedachten met zachte vulling |
| `thought_ink_fragile` | Broken Memory Thought | thought | Onvaste of fragmentarische herinnering |
| `thought_ink_dark` | Heavy Ink Thought | thought | Zware, turbulente interne monoloog |
| `thought_ink_floating` | Floating Reverie | thought | Halftransparante dagdroom |
| `sfx_brush_ink` | Brush Scream | sfx | Groot schuin penseelwoord |
| `sfx_tall_shout` | Tall Shout | sfx | Smalle hoge geschreeuwde letters |
| `sfx_outline_cry` | Outline Cry | sfx | Hol getekende letters met zwarte omtrek |
| `sfx_rough_shout` | Scratchy Yell | sfx | Ruige nerveuze letterrand |
| `sfx_rose_whisper` | Rose Whisper | sfx | Gedempte donkerroze zachte letters |
| `sfx_heavy_impact` | Heavy Impact | sfx | Zware hoofdletters met krachtige outline |

## Rendering contract

- `kind`: `speech`, `thought`, `caption` of `sfx`.
- `preset_id`: stabiele machine-ID, binnen `web/assets/vector_library_v2.json`.
- `fill_opacity`: afzonderlijke opacity op de balloon-interior, waarde 0.0–1.0, default uit de preset. Bij 0.0 blijven letters en contour ongewijzigd.
- `opacity`: algemene laagopacity inclusief tekst; bestaat al sinds v2.
- `ink_style`: `clean`, `quill`, `hand_ink`, `brush`, `fine`, `scratch`, `broken`.
- `ink_roughness`: 0–1 deterministische inktonregelmatigheid, variabele breedte.
- `tail_curve`: 0–1 natuurlijke kromming van de aansluting naar de spreker.
- `tail_x`, `tail_y`: coördinaten van de vrije staartpunt. `tail2_*` en `tail3_*` blijven geldig voor speciale v2-vormen.
- `trail_count`: aantal gedachte-cirkels (thoughts).
- `sfx_style`: één van `brush`, `tall`, `outline`, `scratch`, `whisper`, `heavy`; tekst blijft wijzigbaar.
- Alle coördinaten zijn genormaliseerd op `width1000`.

## Ontwerp en visuele bedoeling

Zwaardere hand-ink contouren (Brush Oval, Shard Shout), lange smalle penstaarten (Long Stem, Jagged Long Cry), transparant fluisteren (Fading Whisper), open/onregelmatige gedachten (Broken Memory Thought) en een asymmetrische uitroep (`Breakout Emphasis`). De nieuwe stijlen worden procedureel gerenderd en maken geen gebruik van bitmap-uitsneden.

## Compatibiliteit

De `preset_id`-waarden van de 60 bestaande v2-stijlen blijven bestaan, net als alle 113 SFX-/effects-/symbols-assets. Saved JSON-layouts kunnen zonder geconverteerde bestandskopie in de renderer worden gebruikt. De oude v2-specificatie blijft beschikbaar als `THE_EMPIRE_SPEECH_BUBBLE_LIBRARY_V2_SPEC.md` voor historische referentie.
