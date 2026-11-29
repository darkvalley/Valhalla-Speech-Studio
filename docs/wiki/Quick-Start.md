# Quick start: your first comic panel

[Home](Home) · [Installation](Installation-and-Updating) · [Editor guide](Editor-Guide)

## 1. Connect an image

Start with an already finished image. Add three nodes:

```text
Load Image → Valhalla Speech Studio → Save Image
                    image (IMAGE) ──────┘
```

Connect **Load Image: IMAGE** to the Speech Studio `image` input, then connect the Speech Studio `image` output to Save Image.

You can also use any compatible upstream IMAGE output. The optional Valhalla Local Image Browser is convenient for browsing local artwork.

## 2. Load the preview

Select your source image and click **↻ Laad aangesloten afbeelding** (Load connected image) on the Speech Studio node.

The button tries to load a file-backed image or an available upstream preview without running the complete workflow. If an upstream calculated image is unavailable, Speech Studio asks before performing a targeted execution of the lettering node and its required dependencies.

## 3. Open the studio

Click **✎ Open Speech Studio Editor**. The editor opens inside your current ComfyUI tab. It is not a separate website.

- Choose a speech or thought preset from the library.
- Select the new balloon, drag it into position and resize it.
- Enter your dialogue in the properties panel.
- Drag the green tail handle toward the speaking character.
- Adjust the font size and shape until the words fit comfortably.

Use **Fit** to see the whole image and the zoom buttons for detail.

## 4. Add the rest of the lettering

Add more balloons for the reading order, a narration/caption for contextual text, or an SFX element for impact. Use the layer controls to arrange overlapping objects.

For example:

- Add a speech balloon in the upper left with “Stay close.”
- Add a second balloon near the other character, reading “I heard something.”
- Add a caption with “A moment later…”
- Add a small motion effect or a lettered SFX.

Everything remains editable in the layout.

## 5. Save and render

1. Click **Opslaan in node** (Save to node).
2. Save the **ComfyUI workflow** itself so that its layout is preserved in `layout_json`.
3. Run the usual ComfyUI Queue/Run action when you are ready to render.
4. Save Image writes your finished composite.

Opening the editor and saving its layout are different from executing the final image pipeline.

## Continue learning

- [Editor guide and shortcuts](Editor-Guide)
- [Advanced tails and merged balloons](Balloons-and-Tails)
- [Styles and effect gallery](Styles-and-Effects)
- [Example workflows and separate output layers](Workflows-and-Outputs)
