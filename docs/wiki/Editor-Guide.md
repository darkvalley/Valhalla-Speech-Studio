# Editor guide

[Home](Home) · [Quick start](Quick-Start) · [Balloons and tails](Balloons-and-Tails)

The in-browser editor keeps the image and the editable lettering separate. Artwork is the background; each lettering object has its own layout, properties and layer position.

The editor uses English controls and labels throughout.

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

Choose a presentation theme such as **Valhalla · Sepia** or **Classic · Black and white** if preferred. The editor theme is not an effect applied to your output.

## Select, move and resize

Select an element on the canvas or in the layer list. Drag it to reposition it, and use the resize handles to change its size. Select the appropriate parent object before editing its properties.

For rotatable effects and lettered SFX, use the rotation controls/handle; holding Shift while dragging the rotation handle snaps to 15-degree steps.

Use **Fit** to fit your artwork to the canvas. The editor has zoom controls and a scrollable stage. On the node preview, use the mouse wheel to zoom and the middle mouse button to pan.

## Component-editable vector effects

Drag a VECTOR gallery tile directly onto the image or click it to insert. Select the effect: the yellow rotation handle and corner resize control transform the whole object. Gold diamonds move components; select one and reshape the blue nodes. Shift-drag a gold diamond if it overlaps a blue node. Shift-drag the orange square to reposition independent text. The Properties panel also offers component selection, added strokes/shapes, duplicate/delete/reset, fill mode, line weight, smooth/angular paths, opacity and separate typography controls.

## Manage elements and layers

- **⧉ Duplicate** — duplicate the selected object with a new identity.
- **Copy** — copy an object into the editor's internal clipboard.
- **Paste as new** — paste an independently editable copy.
- **Delete** — delete the selected object or active tail/bend when applicable.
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

- **Save to node** saves the current layout to the node. Save the ComfyUI workflow afterward.
- **Cancel** closes the editor without applying the current editing session.
- **Export JSON** exports the layout separately.
- **Import JSON** loads a compatible layout; review its placement against the current image before saving.

The `layout_json` format uses the stable `width1000` coordinate system — the reference width is 1000 layout units. Layout coordinates are not fixed source-image pixels. This helps keep lettering proportional when using images of different resolutions, although a different aspect ratio or composition may still require adjustment.

## Further reading

- [Tail geometry and merged contours](Balloons-and-Tails)
- [Typography, opacity and effect styles](Styles-and-Effects)
- [Final rendering versus preview](Workflows-and-Outputs)

### Free lettering

**Aa · Free lettering** adds a separate text-only layer. The start/middle/end sizing controls are independent of the shape presets. Drag blue points to reshape the path, double-click the yellow guide to insert a point, right-click a point to remove it, and Shift-drag a glyph to reposition it. Select a letter in the properties panel for further adjustments.

### Free lettering background shapes (v2.8.1)

Choose **Background shape** under **Background & outline**: None, Follow letter contours (expanded glyph silhouettes), or Follow path contour (continuous rounded ribbon with variable width along the full editable spline, including spaces). Both modes preserve the independently adjustable fill, margin, border and opacity. Individual letter offsets do not move the path.

**Pointed path ends (v2.8.2):** drag the orange S/E diamonds to sharpen either end independently, without moving the lettering or the blue path points. Right-click a diamond, drag it back inward, or use the Round start/end controls to reset.

### Direct contour resize and smooth tips (v2.8.3)

1. Add **Aa · Free lettering**, enter text and select the lettering object.
2. In **Background & outline**, choose **Follow path contour** for a continuous ribbon.
3. Drag the magenta upper or lower handle attached to a letter outward to enlarge it, or inward to shrink it. Both glyph size and local contour width follow. Other letters keep their position and size; deliberate overlap is possible.
4. Right-click a magenta handle to reset that letter's contour resize, or adjust **Contour resize × (no reflow)** in the selected-letter inspector. **Letter size × (reflow)** remains available for resizing with redistributed spacing.
5. Drag the orange **S** or **E** diamond beyond the rounded end to create a pointed tip. Adjust **Tip curvature** from 0 (straight shoulders) to 1 (smooth curved shoulders). Right-click the orange handle or use **Round start/end** to restore the rounded cap.

The blue path nodes move the lettering baseline; the magenta nodes change individual size, and the orange nodes shape the endpoints. All changes support Undo/Redo and JSON save/reopen. The background keeps its independently adjustable margin, color, outline and opacity. Guides are editor-only.

![Actual native lettering render with editor grip guides above; individual first O enlarged and H reduced below. Both ends taper into smooth points.](https://raw.githubusercontent.com/darkvalley/Valhalla-Speech-Studio/main/previews/speech-studio-contour-resize.png)

*Top: editor guide with per-letter magenta grips; bottom: rendered result after resizing two letters independently. The final image contains no editor handles.*

Try the [editable v2.8.3 example layout](https://github.com/darkvalley/Valhalla-Speech-Studio/blob/main/examples/11_FREE_LETTERING_CONTOUR_RESIZE_Layout.json) by downloading the JSON and importing it in the editor.
