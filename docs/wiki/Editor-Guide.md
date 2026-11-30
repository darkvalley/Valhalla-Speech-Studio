# Editor guide

[Home](Home) · [Quick start](Quick-Start) · [Balloons and tails](Balloons-and-Tails)

The in-browser editor keeps the image and the editable lettering separate. Artwork is the background; each lettering object has its own layout, properties and layer position.

Most editor controls use Dutch labels in v2.4.9. The translations below are included to help English-speaking users.

## Info and support

Open **ⓘ Info** on the node or in the editor toolbar. It shows a quick-start guide, shortcuts, the MIT license, the illustrated Wiki, [Ko-fi support](https://ko-fi.com/darkvalley) and [custom-change requests](https://ko-fi.com/c/f6d9423b8b). Closing Info leaves the editor and unsaved changes intact.

## Workspace

| Area | Purpose |
|---|---|
| Asset library | Browse and search available preset categories |
| Canvas | Position and resize elements over the image |
| Properties / inspector | Edit text, style, opacity, tails and other settings for the selection |
| Layers | Select and change each element's stacking order |
| Toolbar | Zoom, import/export layouts, undo/redo, save or cancel |

Choose a presentation theme such as **Valhalla · Sepia** or **Classic · Zwart-wit** if preferred. The editor theme is not an effect applied to your output.

## Select, move and resize

Select an element on the canvas or in the layer list. Drag it to reposition it, and use the resize handles to change its size. Select the appropriate parent object before editing its properties.

For rotatable effects and lettered SFX, use the rotation controls/handle; holding Shift while dragging the rotation handle snaps to 15-degree steps.

Use **Fit** to fit your artwork to the canvas. The editor has zoom controls and a scrollable stage. On the node preview, use the mouse wheel to zoom and the middle mouse button to pan.

## Manage elements and layers

- **⧉ Kopieer als nieuw** — duplicate the selected object with a new identity.
- **Kopieer** — copy an object into the editor's internal clipboard.
- **Plak als nieuw** — paste an independently editable copy.
- **Verwijder** — delete the selected object or active tail/bend when applicable.
- Move layers forward or backward to control which elements overlap others.

The layer list represents the stacking order from back to front. Copying an object is useful when you want a consistent balloon design across a panel.

## Shortcuts

| Shortcut | Action |
|---|---|
| Ctrl+Z | Undo |
| Ctrl+Y or Ctrl+Shift+Z | Redo |
| Ctrl+D | Duplicate |
| Ctrl+C | Copy selected object |
| Ctrl+V | Paste as new object |
| Delete / Backspace | Delete active element, tail or bend |
| Escape | Cancel editor |

Object copy, paste, duplicate and delete shortcuts are not intercepted while typing in a text input. Command/Meta also works for the editor's Ctrl-based shortcuts.

## Save and reuse layouts

- **Opslaan in node** saves the current layout to the node. Save the ComfyUI workflow afterward.
- **Annuleren** closes the editor without applying the current editing session.
- **Export JSON** exports the layout separately.
- **Import JSON** loads a compatible layout; review its placement against the current image before saving.

The `layout_json` format uses the stable `width1000` coordinate system — the reference width is 1000 layout units. Layout coordinates are not fixed source-image pixels. This helps keep lettering proportional when using images of different resolutions, although a different aspect ratio or composition may still require adjustment.

## Further reading

- [Tail geometry and merged contours](Balloons-and-Tails)
- [Typography, opacity and effect styles](Styles-and-Effects)
- [Final rendering versus preview](Workflows-and-Outputs)
