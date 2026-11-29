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

## Merge balloons

Merging is useful for connected speech, extended dialogue and groups of overlapping balloons.

1. Place two speech or thought balloons so their bodies overlap.
2. Select one balloon.
3. Find **Merge Balloons** in the inspector.
4. Choose the overlapping target from the selector.
5. Click **⛓ Merge geselecteerde ballonnen** (Merge selected balloons).

The result is a combined silhouette rather than two outlines crossing through one another. The merged group remains editable: the component bodies, texts and tails remain independent. The group's base fill and contour styling follow its first balloon, with individual contour treatment retained where supported.

To separate the group, select one of its members and press **↶ Unmerge groep** (Unmerge group).

**Tip:** The older linked-balloon/connecting-strip option is separate from a true contour merge. Use merge for overlapping shapes; use a connecting strip for a linked appearance.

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

![Hand-ink balloon gallery](https://raw.githubusercontent.com/darkvalley/Valhalla-Speech-Studio/main/previews/THE_EMPIRE_V2_1_Hand_Ink_Gallery.jpg)

![Thought balloon gallery](https://raw.githubusercontent.com/darkvalley/Valhalla-Speech-Studio/main/previews/THE_EMPIRE_V2_Thought_Preview.jpg)

## Readability tips

Leave room around the dialogue, keep tails clearly associated with the intended speaker, and avoid crossing tails through important artwork where possible. Plan balloon positions in the natural reading order of the page before fine-tuning the lettering.
