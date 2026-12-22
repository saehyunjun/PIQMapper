# Snow globe maker: notes for coding agents

A page where a person picks one of three snow globes, builds a scene inside it, and changes the snow, base, glass, and light. Plain JavaScript modules and three.js 0.180. There is no framework and no build step.

- The current task: `docs/UI_BRIEF.md`.
- Sizes, sources, decisions, and limits: `docs/GLOBE.md`.

## Where this code came from

This is a copy of the globe maker from `~/memory-objects` on Aaron's Mac (commit `4693924`, 2026-12-22). Claude rebuilt it from that session's history because the Mac was offline. Bundled the same way, it gives a `globe.js` byte-for-byte equal to the published one, and `globe.css` is the same too. The page, styles, and modules in `web/globe/` keep their original paths, so changes can be copied back.

Written for this repo, and not in the original: `server.mjs`, `package.json`, `tests/ball.jpg`, this file, and the first lines of `tests/globe.mjs` (how it starts the server and the browser, and running one size at a time).

Not here: the rest of that project, the scripts that build the phone page, and Aaron's 11 object models. The models are family media. Never add them, or family photos, to this repo.

## Commands

| Task | Command |
|---|---|
| Install | `npm install`, then `npx playwright install chromium` if Playwright has no browser |
| Run | `npm run dev`, then open http://localhost:5391/globe.html |
| Syntax check | `npm run check` |
| Browser checks | `node tests/globe.mjs screenshots/<folder>`. Add `desktop` or `phone` to run one size. Set `CHROMIUM_PATH` to use another Chromium |

The original passed 214 of 214 on Aaron's Mac. Results for this copy are being added.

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

- Without the models, the page opens on Snow day. The scenes that use Aaron's objects leave those pieces out.
- Keep these four lines of `web/globe.html` as they are. The script on Aaron's Mac finds and replaces them to build the phone page: the `<html lang="en">` tag, the `globe.css` link, the `importmap` script, and the `app.js` script. Keep the text of the `#home` link too.
- A text field must commit without a redraw. A redraw while the field loses focus removes the button being pressed, and the press is lost.
- three.js ignores the camera's angle when it sizes points, so a flake's size in `web/globe/snow.js` is about four times its size on screen.
- `server.mjs` adds the Rubik font to the page as it serves it. `web/globe.html` does not name the font file.
- The lantern's outline follows a design patent that is active until 2035.
