# Styles and effects

[Home](Home) · [Editor guide](Editor-Guide) · [Balloons and tails](Balloons-and-Tails)

The v2.4.9 release includes 90 editable vector presets and 131 raster effects. Vector balloons are not flattened images; raster stamps are supplied transparent image assets that can be positioned and transformed.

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

**Inktstijl** (ink style) changes the contour's visual character. Available styles include clean, quill, hand ink, brush, fine, scratch and broken.

**Contour-onregelmatigheid** adjusts the irregularity of the edge. Lobes/points and shape variation are also available for suitable balloon types. Some deliberately open or broken designs start without an opaque fill.

### Fill, line and opacity

Three independent controls serve different purposes:

| Inspector label | Effect |
|---|---|
| Vulling dekking | Opacity of the balloon fill only (0–100%) |
| Contour dekking | Opacity of the outline, tails, thought trails and contour decorations (0–100%) |
| Hele element dekking | Opacity of the entire element, including outline and text |

To keep a clear outline and visible lettering while showing artwork through the balloon, lower **Vulling dekking**. Select **Geen contour** to hide the entire outline without changing the fill. Set both to 0% for text-only lettering; the fill and contour colors remain saved. In merged groups, fill opacity is shared and each member retains independent outline opacity. For a ghostly object, use **Hele element dekking** instead.

### Lettering

Edit the dialogue or SFX text and adjust the available font, size and visual settings. Installed system fonts vary across platforms; font fallback can make the final render differ slightly from the browser preview.

The rendered effects gallery below illustrates editable typographic effects alongside raster stamps. Arbitrary hand-drawn individual glyph designs, individual-letter rotation and automatic emphasis of individual words are not a complete hand-lettering engine in this version.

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
