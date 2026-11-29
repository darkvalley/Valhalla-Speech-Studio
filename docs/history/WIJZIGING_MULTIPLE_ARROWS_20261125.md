# The Empire Comic Lettering — multi-arrow fix (25 November 2026)

This is a complete replacement ZIP of ComfyUI-TheEmpire-Comic-Lettering, built
on the **Input Preview Fix** previously delivered. It does not modify Valhalla
or any GitHub repository.

## New in editor

1. Select a **speech** or **thought** balloon on the canvas or Layers list.
2. **Right-click** on any desired image position: a new editable tail tip is
   inserted at that position. A colored round handle appears instantly.
3. Drag a handle with the left mouse button to position only that arrow/tail.
   Each arrow keeps its own attachment width and its starting point on the
   balloon. Moving one tip cannot shrink or remove any of the other arrows.
4. Repeat up to 32 tail tips per balloon. Undo (Ctrl+Z) removes the last add.
5. Speech tails use the selected preset's shape; thought balloons keep thought
   trails (sequences of small thought circles) toward each individual tip.
6. The Properties sidebar exposes each tip's X and Y coordinates. Old layouts
   with single/dual/triple tails work without conversion until editing.

## Data compatibility

The optional `tail_points` list is authoritative for edited balloons, e.g.
`[{"x":240,"y":340,"width":0.085,"anchor":0.72}, ...]`.
The old `tail_x`, `tail_y`, `tail2_x`, ..., `tail3_y` fields remain synchronized
for the first three arrows when edited. The backend accepts 0..32 tail points
and preserves the array during rendering. Legacy files with no tail_points
continue to use their existing preset-based tail count.

## What else stays unchanged

- Previous **Laad aangesloten afbeelding** button and preview fix
- Existing speech, thought, caption, narrator, SFX and gallery behavior
- Existing save and output slots
- No mandatory new dependency or workflow change

## Install (Windows, without Git)

1. Close ComfyUI.
2. Back up the current `ComfyUI-TheEmpire-Comic-Lettering` directory.
3. Extract this ZIP into `ComfyUI/custom_nodes/`, replacing that directory.
   Avoid a nested duplicate directory.
4. Restart ComfyUI; hard refresh the browser (Ctrl+Shift+R).
5. Reopen the editor on a speech balloon and right-click the canvas.

## Test status

Passed: JS syntax, Python syntax, frontend input-preview regression, JS vector
library, JS dynamic tail attachments, Python dynamic tail attachments,
Python 84-preset rendering, old dual/triple tail rendering, independent alpha,
and renderer smoke tests.

Known pre-existing issue: `tests/test_assets.py` asserts that old balloon PNG
assets do not exist, but the original installed archive includes them.
This is unrelated to the arrow change. Not tested against the user's live
ComfyUI environment.
