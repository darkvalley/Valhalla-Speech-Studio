# Third-party notices

## Inspiration / attribution

This project was inspired by [Speech-Bubble-Layer](https://github.com/ukr8b3g-cmyk/Speech-Bubble-Layer).
Its MIT notice is reproduced below to preserve applicable attribution for any reused material.

## Graphic assets

The public Valhalla Speech Studio library includes 218 original procedural vector presets (90 lettering presets and 128 vector effects) and 131 original raster effects. Of the raster effects, 113 were independently redrawn for the first public release and 18 are retained from the original procedural effect expansion. No graphics from the four unverified private-development source sheets are distributed in this repository. Legacy asset IDs are retained for workflow compatibility; the art is visually different.

The 116 base vector effects (including 32 new expression designs in v2.8.0) are defined by original source code in `tools/generate_vector_effect_library.py`, which builds new shapes from independently authored coordinate paths, seeded geometric constructions and elementary comic conventions. The resulting coordinate data is in `web/assets/effect_library.json`. The 12 additional Motion Designer presets and the 18 upgraded motion constructions are authored in the editor JavaScript. No reference images, stock art, extracted outlines, tracing, watermarked artwork or font files are included. The original effect definitions are distributed with the project's MIT license. This provenance statement is not a legal warranty of non-infringement.

The existing raster effects are produced by `tools/generate_original_assets.py`. It renders lettering using the installed DejaVu Sans font; font files are not redistributed. See [DejaVu Fonts license](https://dejavu-fonts.github.io/License.html).

## Speech-Bubble-Layer license

MIT License

Copyright (c) 2026 ukr8b3g-cmyk

Permission is hereby granted, free of charge, to any person obtaining a copy
of this software and associated documentation files (the "Software"), to deal
in the Software without restriction, including without limitation the rights
to use, copy, modify, merge, publish, distribute, sublicense, and/or sell
copies of the Software, and to permit persons to whom the Software is
furnished to do so, subject to the following conditions:

The above copyright notice and this permission notice shall be included in all
copies or substantial portions of the Software.

THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR
IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY,
FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE
AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER
LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM,
OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE
SOFTWARE.
