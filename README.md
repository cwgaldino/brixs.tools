# brixs.tools

A minimal static website for GitHub Pages. No build process or backend.

## Publish

Upload the **contents** of this directory to the root of your GitHub repository.
In Settings > Pages choose Deploy from a branch, `main`, `/(root)`.

- `/index.html`: simple landing page.
- `/fitting-tool/index.html`: fitting tool interface.
- `/fitting-tool/app.js`: parsing, plotting, model editing and numerical fit.
- `/fitting-tool/style.css`: layout.
- `/.nojekyll`: disable Jekyll processing.

## Try it

1. Open the fitting tool and choose **Load sample data**, or drop a `.txt`, `.dat`, `.csv`, or `.xy` file containing two numeric columns.
2. Add a Gaussian peak and adjust its centre, amplitude, and FWHM in the right panel.
3. Use the Bokeh plot toolbar to pan/zoom. Use the point-edit tool to move the selected peak's marker; use the other point-edit tool for the two fit-limit diamonds.
4. Add additional components or a background. Set fitting limits.
5. Click **Fit data** to run bounded least squares locally in your browser.
6. Copy the generated BRIXS Python code. The generated code expects `x` and `y` to be loaded in Python separately.

## Scope and caveats

This is an experimental, browser-only implementation. The numerical optimizer is a compact damped Gauss-Newton/Levenberg-Marquardt-style method with finite-difference Jacobian and projected bounds. It does not provide lmfit's uncertainties, expressions, constraints, reference components, or multi-spectrum fitting. A fit can converge to a local minimum, so inspect results and use sensible initial guesses.

The pseudo-Voigt `mix` parameter and the linear background convention are browser-side approximations; verify generated code against the BRIXS fitting API before relying on those component types. The BokehJS API is pinned to 3.8.0 and loaded from its CDN, so the plotting interface needs internet access.

All uploaded data stays in the browser; no server upload is performed by this app.

## Smoke tests

- Drop a two-column text file anywhere on the page; confirm point count.
- Add a Gaussian and verify parameter fields update the red model.
- Select the Bokeh point editing tool and drag the blue peak marker.
- Change the fit min/max and verify dashed lines move.
- Fit sample data and check that SSE decreases and parameter values update.
- Copy the Python code and verify the component names/arguments against your installed BRIXS version.
