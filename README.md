# brixs.tools

A small, static landing page for future BRIXS browser tools.

## Repository structure

```text
index.html                 # brixs.tools landing page
style.css                  # landing page styles
.nojekyll                  # GitHub Pages configuration
fitting-tool/
    index.html             # browser fitting constructor
    style.css
    app.js
    test.txt               # sample experimental XY data
    tests.js               # numerical and parsing tests
```

## Publish with GitHub Pages

1. Create a repository, for example `brixs.tools`.
2. Upload the **contents** of this package to the repository root on `main`.
3. Go to **Settings > Pages**.
4. Under **Build and deployment**, choose **Deploy from a branch**.
5. Choose `main`, `/(root)`, and save.
6. GitHub Pages will provide the site URL. For a normal project repository it
   is `https://YOUR_USERNAME.github.io/brixs.tools/`.
7. The fitting tool will be at `https://YOUR_USERNAME.github.io/brixs.tools/fitting-tool/`.

If you later use a custom domain such as `brixs.tools`, configure DNS and
**Settings > Pages > Custom domain** separately. Naming the repository
`brixs.tools` does not register or configure the domain.

## Test locally

```bash
python -m http.server 8000
```

Open `http://localhost:8000/`, click **Fitting tool**, then load `test.txt`.
To run the non-UI tests: `node fitting-tool/tests.js`.

## Add another tool

1. Create a folder such as `normalization-tool/` containing `index.html`.
2. Add another card to the `catalog` section in the root `index.html`, with
   `href="./normalization-tool/"`.
3. Update the count next to **Available tools**.

## Prototype limitation

The fitting tool constructs a model and exports BRIXS Python code. It does not
run nonlinear fitting inside the browser yet. Uploaded user files remain local;
`fitting-tool/test.txt` is deliberately public as part of this repository.
