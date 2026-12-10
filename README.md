# Zhenjiang Li — personal website

Static personal website with English and Chinese homepages for `https://leolee416.github.io`.

## Preview

Run `python3 -m http.server 8080` in this directory and open `http://localhost:8080`.

## Publish on GitHub Pages

Push these files to the `main` branch of `leolee416/leolee416.github.io`. In the repository's Settings → Pages, select **Deploy from a branch**, then **main** and **/ (root)**.

## Edit

- `index.html` and `index-zh.html` contain the English and Chinese homepages. Keep their section and item IDs in sync so `home.js` can carry the reading position across languages.
- `home.css` styles both homepages. Their navigation and project links are ordinary anchors. The mobile menu, reading position and expanded project details are enhanced by `home.js`.
- The homepages use local Instrument Sans and Newsreader files with their OFL licenses in `assets/fonts/`. The blue mountain drawing is an AI-generated illustration, not a geographical reference. It lives in `assets/profile/` alongside the responsive image previews. Photo and project links still open the originals in `assets/` and `assets/work/`.
- `cv.html` contains the current English CV, with print styling in `style.css`.
- `assets/avatar.jpg` is the public GitHub avatar.

The standalone trajectory page, `robot-tool-use.html`, uses `replays.js` and `replays.css` to synchronize the video, call cards and camera overlays. Short simulated calls have a brief still-frame hold in the presentation videos. Videos and their matching trace excerpts are in `assets/replays/`. Google Fonts are optional.
