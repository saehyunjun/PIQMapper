# Snow globe maker

Aaron asked for this on 2026-12-22: find technical drawings for three kinds of snow globe, and let a person build or recreate a scene in one, choose the globe, and change the snow, the ornament, and so on.

## Phases

| Phase | Goal | Done means | Status |
|---|---|---|---|
| 1. Maker | Three globes from drawings, a scene builder, and settings for snow, base, glass, and light | Every control works at desktop and phone sizes, all 11 objects fit in a globe, checks pass | Done 2026-12-22 |
| 2. Aaron's review | Changes from what he sees | He says which globe, ornaments, and pieces to keep | Not started |

## The three globes

In the code, one unit is 100 mm.

| Globe | Drawing | Published sizes | Measured from the drawing | Guessed |
|---|---|---|---|---|
| Round globe | [US 6,061,937](https://patents.google.com/patent/US6061937A/en) (exploded view and section), [US 6,564,483](https://patents.google.com/patent/US6564483B1/en) (side view with the base) | 108 mm wide, 120 mm high, 62 mm neck, stopper 60 mm by 13.5 mm inside ([Adafruit kit 4011](https://mm.digikey.com/Volume0/opasdata/d220001/medias/docus/693/4011_Web.pdf)) | Base 58 mm high, 75 mm wide at the top, 97 mm at the foot | That the patent's base suits this kit |
| Domed cylinder | [US 6,027,774](https://patents.google.com/patent/US6027774A/en), a photo display globe | None | Height with the base is 1.83 times the width of the dome. The base is 0.31 times the width | 90 mm wide |
| Lantern | [US D899,652](https://patents.google.com/patent/USD899652S1/en) for the shape, [US 7,065,908](https://patents.google.com/patent/US7065908B1/en) and [US 5,711,099](https://patents.google.com/patent/US5711099A/en) for the motor, the fan, and the water | None | Body 76 mm, base 97 mm wide and 49 mm high, all at the scale of the height | 280 mm high |

The ground is higher and wider than the stopper in the drawings, so a scene has room. A made globe has to pass its figure through the neck. The maker does not check that.

The design patent US D899,652 is active until 2035. The ornament here is our own, but the outline follows the drawing, so get advice before selling a lantern made from it. The other patents are listed as expired.

## Decisions

| Decision | Why |
|---|---|
| Only the chosen piece can be dragged | A swipe anywhere else has to turn the globe, on a phone above all |
| A new piece is made smaller until it fits | The largest models would go through the glass. Aaron can still make it larger, and the page says so when it does |
| "Copy a Scene From a Photo" lays the photo faintly over the globe | It lets a person match a real day by eye. Reading the scene from the photo by itself is not built |
| Globes and photos are kept in the browser only | Family media does not leave the device |
| The lantern starts with its motor on | Its drawings show a motor and fan. The others settle after each shake |

## Limits

- Globes saved on the Mac do not show on the phone.
- A new object made in the tool shows in the maker on the Mac at once. It is not on the phone page until Aaron agrees to add it.
