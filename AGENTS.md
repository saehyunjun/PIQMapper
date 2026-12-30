# Snow globe maker: notes for coding agents

The snow globe maker is a page where a person picks one of three snow globes, builds a scene inside it, and changes the snow, base, glass, and light. Plain JavaScript modules and three.js 0.180. There is no framework, and the page runs without a build.

The photo-to-3D maker (the 3D engine) turns a photo of an object into a 3D model. It runs only on a Mac with Apple silicon, never on the public site.

- The current task: `docs/UI_BRIEF.md`.
- Sizes, sources, decisions, and limits: `docs/GLOBE.md`.
- How to build an object from measurements: `docs/GUIDES.md`.
- The live site: https://saehyunjun.github.io/PIQMapper/

This repo and the site are public. Do not commit anything private.

## Status

**Keep these notes current.** Aaron's rule: update this file in the same piece of work, before you report it done. Record status, decisions, problems worth knowing, and what is open. Each time, also edit for length: merge repeats, replace outdated lines, and cut finished work to one line. Never cut an open question, a risk, or a decision that still holds.

**Questions.** Ask Aaron a question only if the work stops without the answer, and say what it holds up. If it holds nothing up, mark it "Not critical" and carry on. (Aaron, 2026-12-27)

- Done 2026-12-22: the globe maker, live on GitHub Pages. Not tried on a physical phone.
- Done 2026-12-23: all 11 of Aaron's object models (his yes, 2026-12-23), and the photo-to-3D maker's code.
- Not started: the 10 fixes in `docs/UI_BRIEF.md`.
- Not tested: `scripts/setup-engine.sh` on a Mac. Its steps come from the commands that worked on Aaron's Mac, but the script has not been run there.
- Risk: the pier scene loads about 8 MB of models, so it is slow on a phone connection.

## Publishing

- `.github/workflows/pages.yml` runs on every push to `main`, so only Aaron merges. The repo's Pages source must stay set to GitHub Actions.
- Keep the repo public: the publish job could not run while it was private (2026-12-22).
- `scripts/build-site.mjs` makes the addresses relative, because the site sits in a subfolder. It leaves out the photo-to-3D page, which needs its engine, and the link to it. It asks search engines not to list the page. It stops if a line it replaces has changed.

## Where this code came from

Copied from `~/memory-objects` on Aaron's Mac (commit `4693924`, 2026-12-22). Claude rebuilt it from that session's history, because the Mac was offline. The globe maker's bundle equalled the published `globe.js` byte for byte. The photo-to-3D maker matches every edit recorded in that history, and passes its own tests. Files keep their original paths, so changes can be copied back.

The models are the compressed copies from Aaron's phone page, not the originals.

Written for this repo: `server.mjs`, `package.json`, `web/objects/state.json`, `scripts/build-site.mjs`, `scripts/setup-engine.sh`, `tests/objects.mjs`, `tests/ball.jpg`, `.github/workflows/pages.yml`, this file, and small changes so the tests run on any computer.

Not here: family photos, the selections and guides made from them, and the scripts that build the phone page. Never commit photos. Ask Aaron before adding a new model.

## Commands

| Task | Command |
|---|---|
| Install | `npm install`, then `npx playwright install chromium` if Playwright has no browser |
| Run | `npm run dev`, then open http://localhost:5391/globe.html |
| Syntax check | `npm run check` |
| Build the public site | `npm run build` writes `dist/` |
| Object checks | `npm run build && node tests/objects.mjs` |
| Set up the 3D engine (Mac) | `scripts/setup-engine.sh`. Downloads about 11 GB |
| Run the photo-to-3D maker | `npm run maker`, then open http://localhost:5391/ |
| Photo-to-3D checks | `npm run test:maker`, then `node tests/browser.mjs`. They use a stand-in engine. Set `PYTHON` to use another Python |
| Globe checks | `node tests/globe.mjs screenshots/<folder>`. Add `desktop` or `phone` to run one size. Set `CHROMIUM_PATH` to use another Chromium |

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
| `web/globe/objects.js`, `web/model.js` | Loading Aaron's objects |
| `web/objects/` | The 11 models, their pictures, and the list `state.json` |
| `server.py`, `web/index.html`, `web/app.js`, `web/style.css` | The photo-to-3D maker's server and page |
| `maker/` | Photos and objects on disk, click-to-select, the engine's job queue, and building from measurements |
| `scripts/get_models.py`, `convert_dino.py` | Fetch and prepare the engine's weights |
| `scripts/look.mjs`, `try_select.py` | Look at a model from seven sides, and time a selection |
| `web/vendor/` | three.js (MIT). Do not edit |

## Things to know

- `tests/globe.mjs` runs without Aaron's objects (`node server.mjs <port> drawn`), so it opens on Snow day.
- The engine is TRELLIS.2 through `suvadityamuk/trellis2-metal` (Apache 2.0) at `dc47062`. It takes one photo and nothing else. `--mode fast` lost colour, so the maker uses `parity`.
- The engine picks its own front for some objects, such as animals. Give the object a guide with one `photo` part, and set `turn`.
- Restart `server.py` after changing Python files.
- Keep these four lines of `web/globe.html` as they are. The script on Aaron's Mac finds and replaces them to build the phone page: the `<html lang="en">` tag, the `globe.css` link, the `importmap` script, and the `app.js` script. Keep the text of the `#home` link too.
- A text field must commit without a redraw. A redraw while the field loses focus removes the button being pressed, and the press is lost.
- three.js ignores the camera's angle when it sizes points, so a flake's size in `web/globe/snow.js` is about four times its size on screen.
- `server.mjs` adds the Rubik font to the page as it serves it. `web/globe.html` does not name the font file.
- The lantern's outline follows a design patent that is active until 2035.

## Project notes

Notes live in this file and `docs/GLOBE.md`. Every project and workflow keeps a memory file (rule of 2026-12-30). Read these notes before you start. Keep these notes current: update them before reporting work done, and edit them each time so they stay short. Never cut open questions, risks, or decisions that still hold. This covers all work, from the phone, iPad, Mac, or cloud. This repo is public, so leave private details out of them. Record what lasts: measurements, decisions and their reasons, what failed, and corrections. Give each its date and how it was found. If a piece of work has no notes file, make one and name it here. Write no secrets or private details.
