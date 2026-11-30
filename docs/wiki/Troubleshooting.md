# Troubleshooting and known limitations

[Home](Home) · [Installation](Installation-and-Updating) · [Workflows and outputs](Workflows-and-Outputs)

## The node does not appear in ComfyUI

- Check that the node directory is directly inside `ComfyUI/custom_nodes/` and contains `__init__.py`.
- Make sure there is no second copy of the older The Empire Comic Lettering node.
- Fully restart the ComfyUI server and then reload the browser.
- Search for **Valhalla Speech Studio**, under **Valhalla → Comic**.
- Check the ComfyUI terminal for custom node import errors. A working ComfyUI Python environment should provide Pillow, NumPy and PyTorch.

## The editor button is missing or does not respond

Try a hard browser refresh (Ctrl+Shift+R in Chrome on Windows) after restarting ComfyUI. Check the browser developer console for frontend errors. Confirm that the node's `web/` directory is present and complete.

## No preview appears

Connect a valid IMAGE output first. Test with a normal Load Image node and a selected image. Press **↻ Laad aangesloten afbeelding** again.

For a calculated IMAGE without an available preview, the editor may request permission for a targeted execution. Cancel if you do not want to run those upstream dependencies. Alternatively, generate and save the image first, then feed it to Load Image.

## My old workflow opens, but an effect looks different

The internal node ID and preset IDs were deliberately retained. The public release redraws 113 raster effects, so these stamps will not necessarily look identical to the private version. This is expected. Adjust the layout while keeping a backup of the original workflow.

## My layout is not saved after reopening

Click **Opslaan in node** before leaving the editor, and then save the actual ComfyUI workflow. Export JSON as an additional independent backup of important layouts.

## The text in the result looks different from the preview

The frontend and backend may use different installed font files or fallback fonts. Try another available font, leave more space for dialogue, and review an actual full-resolution render before final export.

## Why is my transparent lettering layer not a transparent PNG?

The node exposes the lettering image and coverage mask separately. Use the appropriate alpha or mask-compositing workflow; the standard IMAGE output by itself is not a guarantee of an alpha channel.

## Known limitations of v2.4.9

- Editor controls include Dutch interface labels; this wiki provides English explanations.
- The optional browser integration can use a reduced preview. Final output is rendered from the input tensor.
- Advanced per-glyph hand lettering and automatic word-level emphasis are not fully implemented.
- The standalone renderer and JavaScript test suites passed in release preparation. Full interactive ComfyUI/PyTorch integration on a user's actual installation has not yet been verified as part of that test run.

## Report a problem

Open an issue in the [product issue tracker](https://github.com/darkvalley/Valhalla-Speech-Studio/issues). Include:

- Speech Studio version, operating system, ComfyUI version and frontend version.
- How you installed the node and whether a legacy copy is present.
- Steps to reproduce, expected behavior and actual behavior.
- Relevant console/terminal error text.
- A small workflow or layout JSON, if possible, and a non-sensitive example image.

Remove private paths, credentials and confidential artwork from anything you share publicly.
