# Styles and effects

[Home](Home) · [Editor guide](Editor-Guide) · [Balloons and tails](Balloons-and-Tails)

The v2.8.3 release includes 90 editable lettering presets, 128 vector effects and 131 raster effects. Vector balloons are not flattened images; raster stamps are supplied transparent image assets that can be positioned and transformed.

## Editable vector presets

| Category | Presets |
|---|---:|
| Speech | 48 |
| Thought | 24 |
| Narration / caption (shared) | 6 |
| Lettered SFX | 12 |
| **Total** | **90** |

Search the library by names such as `Ink`, `Whisper`, `Shout` or `Crying`. Select an appropriate category and then adjust the newly added object.

### Rendered style examples

These examples use the actual v2.4.7 renderer with original vector presets on an illustrative dark background. Compare the ink contour, spiked shout silhouette, translucent whisper and caption-plus-dialogue composition.

![Rendered hand-ink, shout, translucent whisper and caption with dialogue](https://raw.githubusercontent.com/darkvalley/Valhalla-Speech-Studio/main/previews/speech-studio-style-examples.png)

### Ink and contour

**Ink style** changes the contour's visual character. Available styles include clean, quill, hand ink, brush, fine, scratch and broken.

**Outline roughness** adjusts the irregularity of the edge. Lobes/points and shape variation are also available for suitable balloon types. Some deliberately open or broken designs start without an opaque fill.

### Fill, line and opacity

Three independent controls serve different purposes:

| Inspector label | Effect |
|---|---|
| Fill opacity | Opacity of the balloon fill only (0–100%) |
| Outline opacity | Opacity of the outline, tails, thought trails and contour decorations (0–100%) |
| Overall opacity | Opacity of the entire element, including outline and text |

To keep a clear outline and visible lettering while showing artwork through the balloon, lower **Fill opacity**. Select **No outline** to hide the entire outline without changing the fill. Set both to 0% for text-only lettering; the fill and contour colors remain saved. In merged groups, fill opacity is shared and each member retains independent outline opacity. For a ghostly object, use **Overall opacity** instead.

### Lettering

Edit the dialogue or SFX text and adjust the available font, size and visual settings. Installed system fonts vary across platforms; font fallback can make the final render differ slightly from the browser preview.

The rendered effects gallery below illustrates editable typographic effects alongside raster stamps. Arbitrary hand-drawn individual glyph designs, individual-letter rotation and automatic emphasis of individual words are not a complete hand-lettering engine in this version.

## Original component-editable vector effects

The five effect galleries contain 128 independently designed vectors:

| Category | New vectors |
|---|---:|
| SFX effects | 16 |
| Action effects | 18 |
| Motion lines | 30 |
| Emotion marks | 16 |
| Expression symbols | 48 |

Drag a **VECTOR · DRAG** tile onto the image. In manual mode, select the effect to access gold diamonds (move an entire path), blue points (reshape a selected component) and an orange text anchor (Shift-drag to move the optional sound word). Double-click a selected path to add a node; right-click a blue node to delete it. Use the component list to select overlapping paths. The Properties panel can add, duplicate, delete and reset components, change fill modes, path closure, smoothness, ink width and opacity.

Import the [ten-effect example layout](https://github.com/darkvalley/Valhalla-Speech-Studio/blob/main/examples/06_VECTOR_EFFECTS_Layout.json) over a 16:9 image to experiment with individual components and independent SFX text. All render geometry is stored in layout JSON; editor-only guides are never rendered. The original geometry is authored procedurally without stock or traced art.

## Motion Designer

Filter Motion lines by Speed, Impact, Trailing, Tremor & ghost or Background motion. Place one of 30 vector designs. Move the orange origin and blue guide points on the canvas; path designs allow adding or removing route points. Change density, length, spread, thickness, taper, variation, fade, seed and specialized family inputs in Properties. Choose a quick ink style. Enable **Protect face / subject** and position the green elliptical exclusion zone. Select **Edit individual components** to switch to manual node editing; **Enable / rebuild Motion Designer** replaces paths (Undo restores them). Old layouts open in manual mode with their geometry unchanged.

Try the [six-effect Motion Designer example layout](https://github.com/darkvalley/Valhalla-Speech-Studio/blob/main/examples/07_MOTION_DESIGNER_Layout.json).

## Expression symbols

Choose one of six families in the gallery: Attention & emphasis, Surprise & alarm, Stress & agitation, Joy & affection, Hesitation & thought, Gesture & punctuation. All 48 original vectors, including 32 new designs, support drag/drop and individual component editing.

Try the [expression, lettering background and connector example layout](https://github.com/darkvalley/Valhalla-Speech-Studio/blob/main/examples/08_EXPRESSION_BACKGROUND_CONNECTOR_Layout.json).

## Raster effect library

| Category | Assets |
|---|---:|
| SFX stamps | 12 |
| Action effects | 36 |
| Expressive symbols | 65 |
| Motion effects | 8 |
| Emotion effects | 10 |
| **Total** | **131** |

Use raster stamps for impact marks, movement and emotional expression. Select a stamp, move or resize it and rotate it where appropriate. Arrange its layer relative to other lettering.

### Rendered effects in context

See editable CLANG! and WHOOSH! lettering, motion marks, emotion symbols and the BOOM! raster stamp used together in actual rendered compositions.

![Rendered vector SFX, motion effects, expression symbols and raster SFX](https://raw.githubusercontent.com/darkvalley/Valhalla-Speech-Studio/main/previews/speech-studio-effect-examples.png)

Of these effects, 113 were independently redrawn for public distribution; 18 existing procedural effects were retained. Legacy IDs are preserved so that old layouts still identify their intended assets, but the new drawings may look different from the private-development artwork.

For attribution and asset provenance, see [License and support](License-and-Support).

## Free lettering

Click **Aa · Free lettering** for text without a balloon. Pick one of seven editable paths and five size profiles; drag numbered points or double-click the guide to add a point. Right-click a point to delete it. Use start/middle/end sizes for custom gradients and select individual letters for size, stretch, rotation and offset. Shift-drag moves a single letter. Choose path-following or upright letters, optional automatic fitting, text color, outline and opacity. The editor-only guides do not render.

### Background shape

Under **Background & outline**, choose one of three modes:

- **None** — text only.
- **Follow letter contours** — the fill and outline closely follow individual transformed glyphs; overlapping contours fuse without internal borders.
- **Follow path contour** — a continuous adaptive-width ribbon along the path, including spaces between letters. Each magenta grip resizes an individual letter and its local contour; independently draggable orange S/E grips create curved or straight pointed ends.

Set independent fill and border colors, opacities, margin and border width. Existing free lettering stays transparent unless the user enables the option. See [direct contour resize and smooth tips](Editor-Guide#direct-contour-resize-and-smooth-tips-v283) for the illustrated guide and editable example.

