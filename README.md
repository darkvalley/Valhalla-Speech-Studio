# Valhalla Speech Studio

![Valhalla Speech Studio](assets/banner.png)

A standalone comic-lettering studio inside ComfyUI. Add editable speech and thought balloons, captions, narration, sound effects and expressive symbols to finished images without regenerating the source pixels.

## Features

- In-node image preview with zoom and pan.
- Built-in visual editor (no new browser tab).
- Editable speech, thought, narration, caption and SFX layouts.
- Independent movable balloon tails and bend points; merge, split and duplicate editable elements.
- Adjustable outlines, fill opacity, text and effect rotation.
- Output the composite image, lettering layer and lettering mask.
- Works with any connected IMAGE; optional direct preview integration with Valhalla Local Image Browser.
- No additional AI models required.
- 90 editable vector presets and 131 original raster effects.

## Installation

Stop ComfyUI, open its `custom_nodes` directory, then run:

```bash
git clone https://github.com/darkvalley/Valhalla-Speech-Studio.git
```

Alternatively, extract the supplied release ZIP so the Valhalla-Speech-Studio folder is directly inside custom_nodes.

Restart ComfyUI and refresh the browser. Search for **Valhalla Speech Studio** under **Valhalla → Comic**.

Upgrading from the private **The Empire Comic Lettering** version? Back up the old folder outside `custom_nodes`, remove the original installation and install this repository. Existing layouts and workflow connections use the unchanged internal node identifier `TheEmpireComicLettering`. Do not install the old and new versions side by side. Raster preset identifiers are unchanged, but 113 stamp designs have been independently redrawn for the public release.

## Quick start

1. Connect a Load Image node (or another IMAGE output) to Valhalla Speech Studio.
2. Click **↻ Laad aangesloten afbeelding** (Load connected image).
3. Click **✎ Open Speech Studio Editor**.
4. Add and edit balloons, text and effects. Save the layout to the node.
5. Run the workflow to generate the final image, lettering layer and mask.

## Examples

- [Minimal Load Image workflow](examples/01_MINIMAL_LoadImage.json)
- [Valhalla Local Image Browser workflow](examples/02_Valhalla_Local_Image_Browser.json) — requires that optional node; select a directory and image on your computer.
- [Merged-balloon layout](examples/03_MERGED_BALLOONS_Layout.json)

See the [Dutch usage guide](docs/START_HIER.md) and [changelog](CHANGELOG.md).

## Preview

![Original raster effect library](previews/valhalla_raster_gallery.jpg)

![Editable speech balloons](previews/THE_EMPIRE_V2_Speech_and_Captions_Preview.jpg)

![Hand-inked balloon gallery](previews/THE_EMPIRE_V2_1_Hand_Ink_Gallery.jpg)

![Thought balloons](previews/THE_EMPIRE_V2_Thought_Preview.jpg)

## License & acknowledgements

MIT License for the original software; see [LICENSE](LICENSE) and [third-party notices](THIRD_PARTY_NOTICES.md).

The project was inspired by [Speech-Bubble-Layer](https://github.com/ukr8b3g-cmyk/Speech-Bubble-Layer).

## Support

Valhalla is an independent enthusiast project. If the node is useful to you, you can support its development at [Ko-fi](https://ko-fi.com/darkvalley).
