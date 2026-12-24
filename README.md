# DexTrust project page

Static site for GitHub Pages. No build step and no external CDNs (fonts are self-hosted, so the page also loads where Google Fonts is blocked).

## Deploy (recommended: `gh-pages` branch of the code repo)

```bash
git clone https://github.com/HaoxuanXU1024/DexTrust.git
cd DexTrust
git checkout --orphan gh-pages        # empty branch, unrelated to main
git rm -rf . 2>/dev/null || true
# copy the contents of this folder here (index.html, static/, .nojekyll, README.md)
git add -A
git commit -m "Project page"
git push -u origin gh-pages
```

Then on GitHub: Settings → Pages → Source: *Deploy from a branch* → `gh-pages` / `(root)`.
The page will be at https://haoxuanxu1024.github.io/DexTrust/ (the repo must be public on a free account).

`main` stays code-only; the website never touches it.

## Things to fill in later

| What | Where |
|---|---|
| arXiv link | `index.html`, `window.DEXTRUST_LINKS.arxiv` near the top. Empty shows "Paper (arXiv soon)". |
| arXiv id in BibTeX | `index.html`, the `<pre id="bibtex">` block (`journal = {arXiv preprint arXiv:XXXX.XXXXX}`) |
| More rollout sequences | Add `static/videos/seq_<i>.mp4` (1464×270 strip) and `seq_<i>_m.mp4` (636×484 phone layout) with matching `.jpg` posters, then add the object name to `SEQ` in `static/js/main.js`. |

## Local preview

```bash
python -m http.server 8000   # then open http://localhost:8000
```

## Files

- `index.html` – content
- `static/css/style.css` – styles
- `static/js/demo3d.js` – the 3D contact-gate demo (three.js, Wuji hand from its official URDF/meshes; mesh data in `static/demo/demo.json`)
- `static/js/vendor/` – three.js r180 (MIT), self-hosted so the page also loads where CDNs are blocked
- `static/js/main.js` – charts (numbers copied from the paper tables), the rollout player, lazy video playback
- `static/videos/seq_*` – DexYCB rollouts: input video, noisy reference, Wuji, XHand, Inspire, played in sync at half speed (`_m` = phone layout)
- `static/videos/rw_*` – real-world pairs: human video on the left, robot on the right
- `static/images/` – figures exported from the paper PDFs (WebP), `social_card.jpg` for link previews
- `static/fonts/` – Hanken Grotesk and Literata (SIL Open Font License, licenses included)
