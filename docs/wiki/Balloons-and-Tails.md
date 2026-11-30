# Balloons and tails

[Home](Home) · [Editor guide](Editor-Guide) · [Styles and effects](Styles-and-Effects)

Speech and thought balloons are editable procedural shapes rather than pre-cut PNG balloon graphics. Their bodies, text and tails can be adjusted individually.

## Direct a balloon toward a character

Select a speech or thought balloon and drag its green tail-tip handle. This changes the destination without moving the balloon itself.

Tail attachments can also be moved along the contour. Use the inspector to refine the width and natural curvature. Presets with multiple tails have independent tip positions.

To add another arrow or thought trail, select a speech/thought balloon and right-click the canvas at the desired destination. A balloon supports up to 32 tails.

## Bend a tail

Double-click an existing arrow or thought trail to insert a bend point. Drag that point to adjust the path, for example around another balloon or character. A tail can contain up to 24 bend points.

Select a specific tail or bend point before pressing Delete or Backspace if you want to remove it rather than the whole balloon.

Tail shape and width can be adjusted separately from the bend geometry.

### Rendered comparison: zero to three bends

The same body, tail attachment and speaker are used in every panel below. Only the authored bend points change. The numbered gold handles are explanatory annotations; they are not part of the lettering output. Double-click the tail to add a point, then drag it to steer the path.

![Rendered straight tail and tails with one, two and three bend points](https://raw.githubusercontent.com/darkvalley/Valhalla-Speech-Studio/main/previews/speech-studio-tail-bends.png)

## Merge balloons

Merging is useful for connected speech, extended dialogue and groups of overlapping balloons.

1. Place two speech or thought balloons so their bodies overlap.
2. Select one balloon.
3. Find **Merge Balloons** in the inspector.
4. Choose the overlapping target from the selector.
5. Click **⛓ Merge selected balloons**.

The result is a combined silhouette rather than two outlines crossing through one another. The merged group remains editable: the component bodies, texts and tails remain independent. The group shares the first balloon's fill and fill opacity; every member keeps its own exterior contour style and opacity. Use the shared fill-opacity control from any selected group member.

To separate the group, select one of its members and press **↶ Unmerge group**.

**Tip:** The older linked-balloon/connecting-strip option is separate from a true contour merge. Use merge for overlapping shapes; use a connecting strip for a linked appearance.

### Rendered comparison: independent and merged tails

The examples below show two and three independently directed speech tails, a curved thought-circle trail, and two overlapping balloons combined into a single silhouette while keeping their text and tails editable.

![Rendered two-speaker and three-speaker balloons, curved thought trail and merged balloons](https://raw.githubusercontent.com/darkvalley/Valhalla-Speech-Studio/main/previews/speech-studio-advanced-balloons.png)

**Try it yourself:** Download the raw [merged balloons with bends layout](https://github.com/darkvalley/Valhalla-Speech-Studio/blob/main/examples/04_BENT_MERGED_BALLOONS_Layout.json). Connect a source image, open the Speech Studio editor, and use **Import JSON**. The example uses the 1000-unit reference width and a 1000 × 570 panel composition. Adjust positions for your own artwork.

## Choose a balloon shape

The following are starting points, not fixed rules:

| Use | Possible approach |
|---|---|
| Normal dialogue | Rounded or clean speech shape |
| Whisper | Fine, open or broken outline |
| Shout | Sharp, spiked or heavy-ink silhouette |
| Thought | Scalloped body with a thought trail |
| Multiple speakers | Independently positioned tails or multiple overlapping balloons |
| Narration | Caption or narration rectangle without a speech tail |

For real rendered examples of ink, whisper, shout and caption styles, see [Styles and effects](Styles-and-Effects).

## Readability tips

Leave room around the dialogue, keep tails clearly associated with the intended speaker, and avoid crossing tails through important artwork where possible. Plan balloon positions in the natural reading order of the page before fine-tuning the lettering.


## Seamless connected balloons (v2.8.0)

For non-overlapping speech or thought balloons, select **Connected balloon →**. The connection is part of one filled silhouette, without crossbars at its mouths. Drag purple **S / T** handles along the source / target contours, or **M** to move both together. Width is an independent property; moving handles never changes it. Reset connector anchors or undo to restore the prior placement. The group shares its first balloon's fill, while text, tails and individual outline controls remain editable.

