# Changelog

## 2.8.3

- Add independent upper/lower magenta contour resize handles for every visible free-text glyph. The local ribbon width and glyph size change together without reflow, with right-click reset, undo/redo and a precise Contour resize × control.
- Smooth pointed path ends with tangent-continuous Bézier shoulders, normal-offset borders and a Tip curvature slider (0 preserves the previous straight points).
- Preserve the existing blue path and orange start/end handles, unchanged glyph spacing, saved JSON, rotation and node registration.

## 2.8.2

- Add independent draggable orange S/E handles to Follow path contour backgrounds. Pull either rounded end outward to create a sharp, seamless tangent point; drag inward, right-click or use Round start/end to reset.
- Preserve the lettering path and glyph positions, normalized tip offsets, rotation, resizing, duplication, undo/redo and JSON round trips. Fill and independent border opacity remain unchanged.

## 2.8.1

- Add **Follow path contour** for free lettering: a continuous rounded, variable-width background around the editable text spline, including spaces.
- Retain the original glyph-following contour and its saved settings; both options support independent fill, margin, outline and opacity.
- Synchronize preview and native render geometry, retain editable path handles and preserve existing workflow IDs.

## 2.8.0

- 32 new original vector expression designs: 48 editable symbols, six searchable families, 65 retained raster stamps.
- Optional free-lettering background follows the actual stretched, rotated glyph silhouettes; independently adjustable fill, margin, background border and opacity. Overlaps form a single union without inner borders.
- Connected speech/thought balloons now share one body / bridge silhouette, removing internal attachment crossbars; matching solid outlines follow the outside union. Mixed outline styles remain independent.
- Purple S, T and M connector handles slide one or both endpoints on the actual contours while preserving width. Stable normalized anchors, reset and undo/redo.
- Retain all existing IDs, original expression paths, motion designs and free-text defaults; include renderer galleries, example layout and regression tests.

## 2.7.0

- Motion Designer: 30 parametric vector motion designs (18 existing IDs, 12 additional designs), grouped into five filterable families.
- Adjustable stroke count, length, spread, weight, taper, variation, fade, direction and deterministic seed; specialized radial, perspective and wave controls.
- Drag motion origin, direction, radius or multi-point route; insert and remove bends directly on the canvas.
- Optional draggable elliptical subject-protection zone clips generated strokes; four quick ink styles.
- Freeze generated paths for manual editing, rebuild explicitly, and undo. Legacy layouts keep their exact component geometry and stable node IDs.
- Store generated vector paths with parameters in layout JSON; existing native renderer continues to produce composited output, overlay and mask.
- Include the actual rendered 30-design gallery, editable example and research notes; regression tests for interactions, preservation and final render.

## 2.6.0

- Add 84 original component-editable vector effects across SFX, Action, Motion, Emotion and Expression (174 total editable vector presets).
- Drag a VECTOR tile onto the canvas or click it to insert. Move, rotate, resize and reorder the entire effect.
- Drag individual component diamonds or selected path nodes. Insert/remove nodes; add, duplicate and remove strokes/shapes. Change relative ink width, fill mode and opacity.
- Edit the sound word separately, with an independent text anchor, width, height, size, rotation, font, color and outline.
- Store full normalized geometry in workflow JSON; share the same curve sampling/rotations with the native-resolution Pillow renderer. Legacy IDs, raster stamps, node inputs/outputs and old layouts are preserved.
- English editor UI, tooltips and messages. Original procedural FX source and actual-render gallery included; no reference images or traced shapes.

## 2.5.0

- Add independent free lettering: typed words and letters without a balloon.
- Seven path presets, five size profiles, draggable curved path points (2–12), individual letter sizing, stretching, tilt and offsets, and Shift-drag letter positioning.
- Save the complete editable geometry in layout JSON; use the same spline and character layout in the editor, node preview and Pillow renderer.
- Retain all existing balloon, stamp, SFX, transparency and Info features.

## 2.4.9

- Add a shared Info dialog on the ComfyUI node and in the editor, including usage, MIT license, Wiki, Ko-fi support and the custom-change request link.
- Keep unsaved editor changes and existing workflows intact when the dialog opens or closes.

## 2.4.8

- Independently control balloon fill and contour opacity, including speech tails, thought trails, caption decorations and connector strips.
- Add quick actions for no fill and no contour; both at 0% leave only the text.
- A merged group shares its fill opacity, while each balloon retains its own outside contour opacity. Existing layouts default to a fully visible contour.

## 2.4.7

First public release under the Valhalla Speech Studio name, based on the previous private The Empire Comic Lettering development version.

- 113 independently redrawn raster effects for public redistribution; preserve stable asset identifiers.
- Integrated editor for speech, thought, captions, narration and sound effects.
- Independently editable balloon tails, attachment points, bend points and contour styles.
- Merge and unmerge balloons, copy existing objects and rotate effects.
- Interactive input/composite preview with zoom and pan.
- Keeps the original ComfyUI workflow node identifier for backward compatibility.
