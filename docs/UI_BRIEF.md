# Brief: refine the snow globe maker's interface

Written by Claude for Aaron on 2026-12-22, for Codex Astra 6.3 (high) or any other agent.

Refine the interface of the snow globe maker. A person uses it to pick a globe, build a scene from 3D objects made from Aaron's photos of time with his children, and change the snow, base, glass, and light. All of it works today. The job is layout, hierarchy, states, and feel, on desktop and phone. Do not add features.

### Start here

1. Run `git status --short`. If there are changes you did not make, stop and tell Aaron.
2. Create a branch from `patientlystudio/trusting-bell-zn63a2` named for yourself, such as `codex/globe-ui`. Until its pull request is merged, `main` does not hold this code.
3. Read `AGENTS.md`, then `docs/GLOBE.md`.
4. Run `npm install`, then `npm run dev`, and open http://localhost:5391/globe.html.
5. Take "before" screenshots of all five tabs at 1440 x 900, 390 x 844, and 320 x 640.

### Files

| File | What it holds |
|---|---|
| `web/globe.html` | The page |
| `web/globe/globe.css` | The styles. Most of your work is here |
| `web/globe/app.js` | Builds the tabs and panels, and handles undo and saving |
| `web/globe/kinds.js`, `pieces.js`, `snow.js`, `scenes.js` | The 3D globes, pieces, flakes, and scenes. Leave these alone, except for item 9 |
| `web/globe/drawings.js` | Sizes and sources. Leave alone |

### What to fix

Claude saw these in the published copy on 2026-12-22, in headless Chromium. Confirm each one before you change it.

1. **Everything looks the same.** Tabs, options, actions, and the list of placed pieces are all the same rounded chip. Make each of those four read as a different kind of control.
2. **Shake It looks selected.** It uses the same dark fill as the chosen tab and the chosen options. In Evening, Shake It and Put It Together are both filled, side by side. An action and a chosen state need different treatments.
3. **The Scene tab is too long.** With a piece chosen, the panel is about 2,570 px tall at 390 px wide. It stacks the piece editor, ready-made scenes, placed pieces, 11 objects (on Aaron's Mac and the phone page only), ten drawn pieces, photos, and ground. Choosing a piece also pushes everything else down. Give it a clear order and make adding a piece and editing a piece separate moments.
4. **The phone view is cramped.** The globe stays fixed over the top 52% of the screen, so the controls get less than half. At 390 px the four tool buttons run almost edge to edge. At 320 px Redo drops to a second row, the buttons cover the base, and All Objects wraps to two lines. Undo and Redo are candidates for icon buttons with accessible names.
5. **Two placed pieces can have the same name.** A scene can list "Pine tree" more than once. A person cannot tell which is which before choosing one.
6. **The globe pictures do not line up.** In Choose a Globe, the domed cylinder's two-line name pushes its drawing higher than the other two.
7. **Colour rows break awkwardly.** "Other colour" sits on its own line under the swatches as a different kind of control. Bring it into the row.
8. **States are missing.** The stylesheet has no hover or pressed style and no transitions. Add them, and turn motion off under `prefers-reduced-motion`. The Left and Right arrow keys did not move between tabs in Claude's test. Tabs marked `role="tab"` need that.
9. **Bright reflections cover the scene.** Two hard white squares sit in front of the scene. Soften or move them if you can do it through the lights or reflections alone. Do not change the shape of the glass. Claude's test used software rendering, so check this one on a computer with a graphics card first.
10. **Save has no main action.** Save This Globe and Save a Picture have equal weight, and the empty Your Globes list is two loose lines of text.

Smaller points: the Snow tab labels one slider twice ("Amount", then "How much"). On desktop, nothing separates the controls from the globe's area.

### Keep

- The globe is the largest thing on the page. The page colour follows the time of day, and every change must work in Day, Morning, Evening, and Night.
- The Rubik font, and the plain, warm, toy-like character. Do not turn it into a dashboard.
- Every control, every setting, and undo and redo.
- Element ids and accessible names that the tests use. If you must change one, update the test's selector and say so. Never loosen or remove a check.
- Only the chosen piece can be dragged. A swipe anywhere else turns the globe.
- Text fields commit without a redraw. A redraw as a field loses focus removes the button being pressed, and the press is lost.
- Globes already saved in the browser must still open. Do not change the saved format or the storage keys.
- The writing-flags block at the end of the page.
- Touch targets of at least 44 px, visible focus, and text contrast of at least 4.5 to 1.

### Do not

- Do not publish or deploy anything. Push only to your own branch in this private repo.
- Do not add family photos or 3D models to the repo.
- Do not add a package or a framework.
- Do not write new help text or taglines. If a label must change, list the old and new wording for Aaron.
- Do not draw a border on one side only of a rounded box. Do not use italics.
- Do not merge anything. Aaron merges.

### Check

Run `npm run check`, then the browser checks. Save to a new screenshots folder each time.

```
npm run check
node tests/globe.mjs screenshots/globe-ui
```

`AGENTS.md` lists the current results. Add checks for the tab arrow keys and for no overlap of the tools and base at 320 px. Look at every screenshot yourself, in all four times of day.

### Finish

1. Add a phase for this work to `docs/GLOBE.md`.
2. Commit, push your branch, and open a draft pull request.
3. Report the result first: what changed, before and after screenshots at 1440 and 390 px, check counts, wording changes, and anything you left undone. Use short, plain sentences.

Aaron reviews before anything is merged or the phone page is updated.
