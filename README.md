# Valhalla Speech Studio

![Valhalla Speech Studio](assets/banner.png)

A standalone comic-lettering studio inside ComfyUI. Add editable speech and thought balloons, captions, narration, sound effects and expressive symbols to finished images without regenerating the source pixels.

## Features

- In-node image preview with zoom and pan.
- Built-in visual editor (no new browser tab).
- Editable speech, thought, narration, caption and SFX layouts.
- Free lettering without balloons: editable text paths, custom size profiles and per-letter transforms.
- Independent movable balloon tails and bend points; merge, split and duplicate editable elements.
- Independently adjustable fill and outline opacity, text and effect rotation.
- Info buttons on the node and in the editor, with usage, Wiki, support and custom-change requests.
- Output the composite image, lettering layer and lettering mask.
- Works with any connected IMAGE; optional direct preview integration with Valhalla Local Image Browser.
- No additional AI models required.
- 218 editable vector presets (90 lettering presets + 128 vector effects) and 131 retained original raster effects.

## Installation

> **Clean manual installation package:** runtime files, original branding and example layouts are included. User documentation is available in the Wiki. The full regression suite and development tools are maintained in Beta.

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
2. Click **↻ Load connected image**.
3. Click **✎ Open Speech Studio Editor**.
4. Add and edit balloons, text and effects. Save the layout to the node.
5. Run the workflow to generate the final image, lettering layer and mask.

## Free lettering (v2.5.0)

Use **Aa · Free lettering** to add a word or character sequence without any balloon, caption or raster stamp. Type up to 120 characters; pick a path (straight, rising, falling, arch, valley, wave or vertical) and a size profile. Drag the numbered blue control points to reshape the curve. Double-click the yellow guide to add a point, right-click a point to remove it (2–12 points). Choose whether letters follow the curve or stay upright.

Set the start, middle and end sizes independently, then select a letter to change its size, horizontal and vertical stretch, tilt or offset. Shift-drag a letter to move it directly. Change text/outline colors, outline width, opacity and whole-object rotation. Disable automatic fitting to allow larger, deliberately overlapping glyphs. Guides and handles are editor-only; only the letters render. All settings are stored in the workflow layout JSON.


## Editable vector effects (v2.6.0)

The effect library uses original geometric constructions rather than traced or imported artwork. v2.8.0 contains 128 designs, including 30 Motion Designer presets and 48 Expression symbols.

| Library category | New editable vectors | Retained raster stamps |
|---|---:|---:|
| SFX effects | 16 | 12 |
| Action effects | 18 | 36 |
| Motion lines | 30 | 8 |
| Emotion marks | 16 | 10 |
| Expression symbols | 48 | 65 |
| **Total** | **128** | **131** |

Open one of the five effect galleries. Tiles labeled **VECTOR · DRAG** (or an expression/motion family followed by **· DRAG**) can be dragged onto the image, or clicked to insert at a default position. Search for `vector` to show only the editable designs. Existing raster stamps and Lettered SFX remain available.

- Drag the object normally to reposition it, the corner handle to resize, or the yellow rotation handle to rotate (Shift snaps to 15°).
- In manual mode, gold diamonds control individual components. Drag one to reposition its entire path. Blue dots on the selected path control individual nodes; choose the component in Properties if handles overlap. Shift-drag a gold diamond to prioritize a component over overlapping blue nodes.
- Double-click a selected path segment to insert a node; right-click a blue node to delete it. Add a new stroke or filled shape, duplicate/delete components, change fill (none, ink, paper), smooth/angular geometry, closure, relative width and opacity.
- Adjust global ink/paper colors, paper fill opacity, ink width and overall opacity.
- The optional sound word is independent of the vector paths: edit it in Properties and Shift-drag the orange square to move it. Adjust the text box span/height, size, independent rotation, font and outline.
- Export/import JSON, copy/paste and undo/redo preserve all component geometry. Editing guides never appear in the output image or mask.



## Motion Designer (v2.7.0)

The **Motion lines** gallery now has a family selector: Speed (6), Impact (3), Trailing (14), Tremor & ghost (4), Background motion (3). The 18 existing vector IDs remain available and 12 additional designs are included. Eight legacy raster stamps remain available. Drag any vector tile onto the canvas.

- **Orange / blue handles:** place the origin, direction, contact point or trajectory. Double-click a path segment to add a bend; right-click a path point to remove it (2–8 points for path-based designs).
- **Properties:** change line count (1–48), thickness, taper, spread, pattern variation, fade, stroke length where applicable, direction and seed. Specialized settings include convergence, radial inner gap and wave amplitude/frequency.
- **Quick ink styles:** Graphic novel, Manga, Heroic and Noir adjust density, weight, taper and fade without changing the guide.
- **Protect face / subject:** enable an elliptical clear area. Drag the green center and radius handles; Shift-drag if guide handles overlap. This clips the generated vector strokes, not the underlying image. Only generated geometry is protected (optional text is independent).
- **Manual editing:** choose **Edit individual components** to freeze the generated paths and edit nodes individually. Use **Enable / rebuild Motion Designer** to replace the paths with generated geometry; Undo restores the exact former paths.
- Old layouts retain their existing geometry in manual mode. On newly placed motion designs, the parametric controls are enabled by default. Both parameters and the generated paths are stored in workflow JSON; the backend renders the stored paths directly. Maximum 64 vector components per element.


Import the [six-effect Motion Designer layout](examples/07_MOTION_DESIGNER_Layout.json).

## Expression symbols, glyph backgrounds & seamless connectors (v2.8.0)

### Expression symbols

The **Expression symbols** gallery now contains 48 editable vector designs and retains all 65 raster stamps. Use the family filter to find attention & emphasis (10), surprise & alarm (11), stress & agitation (7), joy & affection (9), hesitation & thought (6) and gesture & punctuation (5). Thirty-two new independent geometric designs complement the existing sixteen. Drag a tile onto the panel; resize or rotate it, drag its gold component handles and reshape its blue nodes. Properties permit independent component fill, opacity, weight, duplication, deletion and added points. No reference image or traced vector is included.


### Letter-following background

Under **Free lettering → Background & outline**, set **Background shape → Follow letter contours**. Choose background color, opacity, margin (0–80 virtual canvas units), border color, border width and border opacity independently of the glyph ink and letter outline. Backgrounds track the actual letter shapes, size, tilt, stretch and path. Overlapping contours fuse into one shape without an internal border; wider spaces remain open until the chosen margin joins them. The margin is applied in the local letter geometry and follows its transformations. Existing text without an explicit background remains unchanged.

**Follow path contour (v2.8.1)** adds a continuous rounded ribbon along the full editable curve. Its thickness smoothly follows the fitted letter size and stretch, fills spaces, and adapts whenever you reshape the path. Use the same background color, margin, border and opacity controls. Moving a single letter separately does not move the path itself. [Try both modes](examples/09_FREE_LETTERING_PATH_CONTOUR_Layout.json).

**Pointed path ends (v2.8.2):** select a path-contour text and drag the orange **S** (start) or **E** (end) diamond outward to extend either end into a sharp point. The letters and blue path points remain in place. Drag inward, right-click a diamond or choose **Round start / Round end / Round both ends**. The two tips are independent and follow object movement, rotation and resizing. [Editable pointed example](examples/10_FREE_LETTERING_POINTED_CONTOUR_Layout.json).

**Individual contour resize (v2.8.3):** select free lettering and drag either magenta handle above or below each character. The selected glyph and its local background width change together, without reflowing the other letters or moving the blue path controls. Right-click a magenta handle to reset that glyph, or use **Contour resize × (no reflow)** for precision. The original letter scale control remains available for reflow. Orange S/E tips now have smooth Bézier shoulders and evenly offset borders; use **Tip curvature** (0 = original straight point, 1 = maximum curvature). [Editable demo](examples/11_FREE_LETTERING_CONTOUR_RESIZE_Layout.json).

### Seamless connected balloons

Choose **Connected balloon →** to connect non-overlapping speech or thought balloons. Both bodies, their attached tails and the variable-curvature bridge are rendered as one union; the two internal mouth outlines are removed. Purple handles **S** and **T** independently move the source and target connections along the actual contours; **M** moves both together. Connector width (4–60) is not changed by moving the anchors. Use **Reset connector anchors** to restore automatic positioning. The visual group uses the first balloon's shared fill (like Merge Balloons), while independent text/tails and individual outline styles are retained. Clean matching solid outlines are traced from the outside union; mixed outlines retain their original styles. Undo/redo, JSON import/export and saved workflow links persist.


Import the [editable demo layout](examples/08_EXPRESSION_BACKGROUND_CONNECTOR_Layout.json) to try all three features.

## Examples

- [Minimal Load Image workflow](examples/01_MINIMAL_LoadImage.json)
- [Valhalla Local Image Browser workflow](examples/02_Valhalla_Local_Image_Browser.json) — requires that optional node; select a directory and image on your computer.
- [Merged-balloon layout](examples/03_MERGED_BALLOONS_Layout.json)
- [Free lettering demonstration](examples/05_FREE_LETTERING_Layout.json) — import six editable text-only objects on a 16:9 panel.
- [Editable vector-effects demonstration](examples/06_VECTOR_EFFECTS_Layout.json) — ten original component-editable effects for a 16:9 panel.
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
3. Verify the expected version (currently `2.8.3`). Leave the publication checkbox off for a dry run, or enable it to publish the approved version. The production workflow checks the example layouts and real CPU PyTorch output, verifies JavaScript syntax, validates Registry metadata with Comfy CLI and verifies the complete clean package before publishing. Full regression suites remain in the development repository.

Pushes run validation only. Registry uploads are manual and require the publication checkbox and the secret. Registry versions are immutable; for subsequent releases update the manifest, changelog and expected version before publishing.
