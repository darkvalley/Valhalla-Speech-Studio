# Workflows and outputs

[Home](Home) · [Quick start](Quick-Start) · [Editor guide](Editor-Guide)

## Inputs and outputs

| Name | ComfyUI type | Purpose |
|---|---|---|
| `image` (input) | IMAGE | Original connected image |
| `layout_json` | STRING | Saved editable lettering layout |
| `image` (output) | IMAGE | Source image composited with lettering |
| `lettering_layer` | IMAGE | Lettering rendered separately as an image |
| `lettering_mask` | MASK | Lettering coverage, for masking and compositing |

### A. Final comic panel

```text
Load Image → Valhalla Speech Studio → Save Image
                         image ──────────┘
```

Use the composite output for a finished panel. Lettering is rendered deterministically over the original image without a new diffusion model or sampling pass for the lettering itself. Source pixels outside the lettering are preserved.

### B. Separate lettering and mask

```text
Valhalla Speech Studio
  image           → Save Image
  lettering_layer → Save Image or downstream image processing
  lettering_mask  → Mask processing / compositing
```

The lettering layer is an IMAGE tensor and the coverage is provided separately as a MASK. Do not assume that saving the IMAGE output alone creates a transparent RGBA PNG. Use the mask with an appropriate downstream compositing or alpha-handling node when transparency is needed.

## Downloadable examples

The examples are hosted in the main product repository.

| Example | Use |
|---|---|
| [01 — Minimal Load Image](https://github.com/darkvalley/Valhalla-Speech-Studio/blob/main/examples/01_MINIMAL_LoadImage.json) | Standard workflow with a file-backed image |
| [02 — Valhalla Local Image Browser](https://github.com/darkvalley/Valhalla-Speech-Studio/blob/main/examples/02_Valhalla_Local_Image_Browser.json) | Alternative workflow requiring the optional Valhalla browser node |
| [03 — Merged balloons layout](https://github.com/darkvalley/Valhalla-Speech-Studio/blob/main/examples/03_MERGED_BALLOONS_Layout.json) | Editable layout demonstrating merged balloons |
| [04 — Merged balloons with bends](https://github.com/darkvalley/Valhalla-Speech-Studio/blob/main/examples/04_BENT_MERGED_BALLOONS_Layout.json) | Editable layout matching the rendered merged-balloon example |

Download the raw JSON of the first or second example and open it as a ComfyUI workflow. Choose your own local image before loading the preview.

The third and fourth files are **layout JSON, not standalone ComfyUI workflows**. Open Speech Studio's editor on a connected image and use **Import JSON** to load either one. For the fourth example, see the [rendered comparison](Balloons-and-Tails).

## Preview versus final render

The preview loading button handles several cases:

- **Load Image**: loads the connected file-backed image directly.
- **Valhalla Local Image Browser**: uses the browser's image preview route, when available.
- **Previously executed upstream node**: can reuse an available cached image preview.
- **Calculated IMAGE without a preview**: asks for confirmation before running Speech Studio and the required upstream dependencies, rather than queuing the entire workflow.

The optional Valhalla browser route supplies a reduced preview (up to 640 pixels). The final renderer uses the original connected IMAGE tensor, not that reduced thumbnail. Preview and output can differ slightly because of font availability and rendering differences.

Save the edited layout to the node, save the workflow, and run the normal ComfyUI queue to generate the final outputs.
