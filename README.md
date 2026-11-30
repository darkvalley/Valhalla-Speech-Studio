# Valhalla Speech Studio

![Valhalla Speech Studio](assets/banner.png)

A standalone comic-lettering studio inside ComfyUI. Add editable speech and thought balloons, captions, narration, sound effects and expressive symbols to finished images without regenerating the source pixels.

## Features

- In-node image preview with zoom and pan.
- Built-in visual editor (no new browser tab).
- Editable speech, thought, narration, caption and SFX layouts.
- Independent movable balloon tails and bend points; merge, split and duplicate editable elements.
- Independently adjustable fill and outline opacity, text and effect rotation.
- Info buttons on the node and in the editor, with usage, Wiki, support and custom-change requests.
- Output the composite image, lettering layer and lettering mask.
- Works with any connected IMAGE; optional direct preview integration with Valhalla Local Image Browser.
- No additional AI models required.
- 90 editable vector presets and 131 original raster effects.

## Installation

**ComfyUI Manager:** after the first Registry publication, search for `Valhalla Speech Studio` (package ID `valhalla-speech-studio`). Select the stable version, install, then restart ComfyUI. The manual Git installation below works independently of Registry availability.

### Manual installation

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
- [Merged balloons with bends](examples/04_BENT_MERGED_BALLOONS_Layout.json) — editable layout matching the rendered Wiki demonstration.

See the [illustrated Wiki](https://github.com/darkvalley/Valhalla-Speech-Studio/wiki), [Dutch usage guide](https://github.com/darkvalley/Valhalla-Speech-Studio/blob/main/docs/START_HIER.md) and [changelog](CHANGELOG.md).

## Preview

![Speech tails with zero to three bend points](https://raw.githubusercontent.com/darkvalley/Valhalla-Speech-Studio/main/previews/speech-studio-tail-bends.png)

See [Balloons and tails](https://github.com/darkvalley/Valhalla-Speech-Studio/wiki/Balloons-and-Tails) and [Styles and effects](https://github.com/darkvalley/Valhalla-Speech-Studio/wiki/Styles-and-Effects) for more actual rendered examples.

## License & acknowledgements

MIT License for the original software; see [LICENSE](LICENSE) and [third-party notices](THIRD_PARTY_NOTICES.md).

The project was inspired by [Speech-Bubble-Layer](https://github.com/ukr8b3g-cmyk/Speech-Bubble-Layer).

## Support

Valhalla is an independent enthusiast project. If the node is useful to you, you can support its development at [Ko-fi](https://ko-fi.com/darkvalley). You can also [request a custom change or feature](https://ko-fi.com/c/f6d9423b8b).

## Comfy Registry publishing (maintainers)

The Registry package is built from this standalone repository using `pyproject.toml` and `.comfyignore`. The publisher is `darkvalley`; the package ID is `valhalla-speech-studio`. Runtime assets under `web/assets/`, the official banner, examples and license notices are retained. Development tests, tools, repository-only Wiki sources and large preview galleries are excluded.

1. In [repository Actions secrets](https://github.com/darkvalley/Valhalla-Speech-Studio/settings/secrets/actions), add `COMFYUICUSTOMNODES` with a Comfy Registry **Publishing API Key** for the `darkvalley` publisher. Do not commit the key.
2. Open [Publish Valhalla Speech Studio to Comfy Registry](https://github.com/darkvalley/Valhalla-Speech-Studio/actions/workflows/publish-registry.yml) and select **Run workflow** on `main`.
3. Verify the expected version (currently `2.4.9`). Leave the publication checkbox off for a dry run, or enable it to publish the approved version. The workflow runs the Python and JavaScript suites, validates Registry metadata with Comfy CLI and verifies the complete package before publishing.

Pushes run validation only. Registry uploads are manual and require the publication checkbox and the secret. Registry versions are immutable; for subsequent releases update the manifest, changelog and expected version before publishing.
