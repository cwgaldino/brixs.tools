# BRIXS browser plotting library comparison

These two **experimental pages** compare Plotly.js and BokehJS before replacing
the current custom SVG plotting implementation. Both load the same synthetic
`sample_xy.txt` file and display an experimental spectrum plus a Gaussian.

## Deploy

For a quick test, upload the contents of this folder into `plot-library-test/`
in your existing `brixs.tools` GitHub Pages repository. Then visit:

- `https://YOUR_USERNAME.github.io/brixs.tools/plot-library-test/`
- `.../plot-library-test/plotly.html`
- `.../plot-library-test/bokeh.html`

No build is required, but internet access is needed to load libraries from CDNs.

## Compare

1. Zoom with the mouse wheel, then use the plot toolbar to pan and reset.
2. Click the Gaussian curve (Plotly) or select the point-edit tool (Bokeh).
3. Drag the blue Gaussian marker and check whether the curve updates.
4. Edit FWHM in the input field.
5. Note whether marker dragging conflicts with pan/zoom.
6. Open browser developer tools (Console) if a library reports an error.

This is a **technology spike**, not a replacement fitting tool. It deliberately
omits the full component list, background handling, fit limits, and code export.

Plotly uses a CDN-pinned version 4.1.1 and BokehJS uses 3.8.0. Their APIs may
change. The Bokeh page exercises the standalone JS plotting API and PointDrawTool;
this interaction is more version-sensitive and needs browser verification.
