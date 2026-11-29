# Installation and updating

[Home](Home) · [Quick start](Quick-Start) · [Troubleshooting](Troubleshooting)

## Requirements

- An existing, working ComfyUI installation.
- A normal ComfyUI Python environment with Pillow, NumPy and PyTorch.
- Git for the clone/update method, or a ZIP extraction utility for manual installation.

No additional model download or extra Python dependency installation is required for this release. Valhalla Local Image Browser is optional.

## Install with Git

Stop ComfyUI completely. Open a terminal in your ComfyUI `custom_nodes` directory and run:

```bash
git clone https://github.com/darkvalley/Valhalla-Speech-Studio.git
```

For example, the resulting directory should look like:

```text
ComfyUI/
  custom_nodes/
    Valhalla-Speech-Studio/
      __init__.py
      lettering.py
      vector_geometry.py
      web/
```

Start ComfyUI again and refresh your browser. Search for **Valhalla Speech Studio** in the node menu, under **Valhalla → Comic**.

## Install without Git

1. Open the [repository](https://github.com/darkvalley/Valhalla-Speech-Studio) and select **Code → Download ZIP**.
2. Extract the archive into `ComfyUI/custom_nodes/`.
3. Ensure the extracted node folder directly contains `__init__.py` and `web/`, not another nested copy of the archive's top-level folder.
4. Restart ComfyUI, then reload the browser.

The directory name is not the workflow registration ID.

## Update an existing Git installation

Save your workflows first and back up any local changes outside `custom_nodes`. Stop ComfyUI. From your Speech Studio installation directory, run:

```bash
git status
git pull --ff-only
```

If Git reports local modifications or a diverged branch, resolve those before updating; do not discard them automatically. Restart ComfyUI and refresh the browser. For a manual ZIP installation, replace the old node directory with a fresh copy rather than keeping two installed copies.

## Migrate from The Empire Comic Lettering

The public product was renamed from the earlier private development node. To preserve your workflow:

1. Save the original ComfyUI workflow JSON and export any important layouts from the old editor.
2. Back up the entire old node directory **outside** `custom_nodes`.
3. Stop ComfyUI and remove the old node directory from `custom_nodes`.
4. Install Valhalla Speech Studio using one of the methods above.
5. Restart, refresh and reopen your original workflow.

**Do not run the old and new nodes side by side.** The registration ID remains `TheEmpireComicLettering` so existing workflow connections can load; two copies can conflict.

Saved vector preset IDs, raster IDs and layout geometry remain compatible, but the public distribution includes 113 independently redrawn raster designs. Older raster-based compositions may therefore look different. Review them before exporting a finished panel.

## Verify installation

Add the node to an empty workflow, connect a Load Image output, then follow the [quick start](Quick-Start). Check that all three outputs are available.

See [Troubleshooting](Troubleshooting) if the node does not appear or the editor fails to load.
