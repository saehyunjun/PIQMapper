# Snow globe maker: notes for coding agents

A page where a person picks one of three snow globes, builds a scene inside it, and changes the snow, base, glass, and light. Plain JavaScript modules and three.js 0.180. There is no framework, and the page runs without a build.

- The current task: `docs/UI_BRIEF.md`.
- Sizes, sources, decisions, and limits: `docs/GLOBE.md`.
- The live site: https://saehyunjun.github.io/PIQMapper/

This repo and the site are public. Do not commit anything private.

## Status

**Keep these notes current.** Aaron's rule: update this file in the same piece of work, before you report it done. Record status, decisions, problems worth knowing, and what is open. Each time, also edit for length: merge repeats, replace outdated lines, and cut finished work to one line. Never cut an open question, a risk, or a decision that still holds.

- Done 2026-12-22: copied here, and live on GitHub Pages. Loads without errors at 1440 x 900 and 390 x 844. Not tried on a physical phone.
- Not started: the 10 fixes in `docs/UI_BRIEF.md`.
- Waiting for Aaron: whether any of his object models go on the public site. Until he says yes, none do.

## Publishing

- `.github/workflows/pages.yml` runs on every push to `main`, so only Aaron merges. The repo's Pages source must stay set to GitHub Actions.
- The repo is public because GitHub would not run the job for it as a private repo on Aaron's account (billing, 2026-12-22).
- `scripts/build-site.mjs` makes the addresses relative, because the site sits in a subfolder. It also leaves out the Memory Objects link and asks search engines not to list the page. It stops if a line it replaces has changed.

## Where this code came from

Copied from `~/memory-objects` on Aaron's Mac (commit `4693924`, 2026-12-22). Claude rebuilt it from that session's history. Its bundle equalled the published `globe.js` byte for byte, and `globe.css` matched. Files in `web/globe/` keep their original paths, so changes can be copied back.

Written for this repo: `server.mjs`, `package.json`, `tests/ball.jpg`, `scripts/build-site.mjs`, `.github/workflows/pages.yml`, this file, and the start-up lines of `tests/globe.mjs`.

Not here: the rest of that project, the scripts that build the phone page, and Aaron's 11 object models. The models are family media. Never add them, or family photos, unless Aaron has said yes to that model.

## Commands

| Task | Command |
|---|---|
| Install | `npm install`, then `npx playwright install chromium` if Playwright has no browser |
| Run | `npm run dev`, then open http://localhost:5391/globe.html |
| Syntax check | `npm run check` |
| Build the public site | `npm run build` writes `dist/` |
| Browser checks | `node tests/globe.mjs screenshots/<folder>`. Add `desktop` or `phone` to run one size. Set `CHROMIUM_PATH` to use another Chromium |

The original passed 214 of 214 on Aaron's Mac. This copy passed 210 of 214 on 2026-12-22 without a graphics card, and has not been run with one. Without one, expect these two failures at each size, and no others:

- `a frame with 1,200 flakes takes under 34 ms`: 67 ms on phone, 133 ms on desktop.
- `no errors`: only "GPU stall due to ReadPixels" warnings. Read the text, because a new error would show here too.

A run takes several minutes, so run `desktop` and `phone` at the same time.

## Files

| File | What it holds |
|---|---|
| `web/globe.html` | The page |
| `web/globe/globe.css` | The styles |
| `web/globe/app.js` | Tabs, panels, dragging, undo, and saving |
| `web/globe/kinds.js` | The three globes and the base |
| `web/globe/pieces.js` | The ten drawn pieces |
| `web/globe/snow.js` | The flakes and the motor |
| `web/globe/scenes.js` | Ready-made scenes |
| `web/globe/drawings.js`, `drawings/` | The patent drawings, sizes, and sources |
| `web/globe/objects.js`, `web/model.js` | Loading Aaron's objects. The list is empty here |
| `web/vendor/` | three.js (MIT). Do not edit |

## Things to know

- Without the models, the page opens on Snow day. The scenes that use Aaron's objects are not offered.
- Keep these four lines of `web/globe.html` as they are. The script on Aaron's Mac finds and replaces them to build the phone page: the `<html lang="en">` tag, the `globe.css` link, the `importmap` script, and the `app.js` script. Keep the text of the `#home` link too.
- A text field must commit without a redraw. A redraw while the field loses focus removes the button being pressed, and the press is lost.
- three.js ignores the camera's angle when it sizes points, so a flake's size in `web/globe/snow.js` is about four times its size on screen.
- `server.mjs` adds the Rubik font to the page as it serves it. `web/globe.html` does not name the font file.
- The lantern's outline follows a design patent that is active until 2035.
