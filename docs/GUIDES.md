# Build guides

A guide says what an object is, how big it is, and what the model must show. It lives in `library/objects/<id>/guide/guide.json`, with its pictures beside it, and the object's page shows it. Claude writes it. Aaron corrects it.

## Which way to build

| Object | Build it from | Why |
|---|---|---|
| Manufactured, simple shape (bottle, tablet, cup, box, ball) | Measurements, with `parts` in the guide | A drawing or size listing exists, and the photo model warps flat faces, darkens colours, and garbles print |
| Landmark (bridge, big wheel, picture frame) | Measurements, read against one published size | The photo is too small or too far away for the photo model, and the big sizes are published |
| Natural, soft, or handmade (ice cream, shell, crab, plush toy) | The photo, with TRELLIS.2 | No drawing describes this one, and its odd shape is the point |
| Both (ice cream in a bowl) | The photo for the soft part, measurements for the rest | Make the soft part alone from a cut-out that leaves everything else out, save it in the guide folder, and add it as a `photo` part |

The 3D engine takes one photo and nothing else. A drawing cannot be fed into it.

## Steps

1. Look at the whole photo, not only the cut-out. List every part of the object, including parts the cut-out lost.
2. Find sizes. Use the exact product first, then a similar one. Good sources are design patents (Google Patents has every view), maker specification sheets, and shop listings. Search with product words only, never with family names, places, or photos.
3. Measure the rest from the photo. A flat rectangle and the lens data in the photo give its true proportions. For everything else, use a part of known size as the ruler.
4. Write each measurement with its `basis`: `published`, `drawing`, `photo`, or `guess`. The first two must name a source. Say when the source is a similar product and not the same one. When nothing gives a size, guess it and mark it as a guess. Aaron does not measure objects (2026-12-22).
5. Mark each part as seen or not seen in the photo. A side the photo does not show stays plain unless a drawing shows it. Never invent print, and never redraw what a child drew. Take it from the photo.
6. Build with `.venv/bin/python -m maker.guide <id>`, then look at all sides with `node scripts/look.mjs <id>` and check every line of the list.

## Format

`what`, `build`, `sources` (`key`, `title`, `url`), `measures` (`what`, `value`, `basis`, `source`, `note`), `checklist` (`part`, `seen`, `note`), and `parts`. The part shapes (lathe, slab, tube, coil, cut, photo) are described at the top of `maker/build.py`. Sizes are in millimetres, y is up, and +z is the side seen in the photo.
