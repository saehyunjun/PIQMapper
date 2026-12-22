// The drawing behind each globe, what was read from it, and what was guessed.
const patent = (n) => `https://patents.google.com/patent/${n}/en`;
export const DRAWINGS = {
  round: { pic: 'round.webp', alt: 'Patent drawing of a round globe taken apart: glass, figure on a rubber stopper, and spring ring',
    text: 'A glass ball with an open neck. The scene stands on a rubber stopper that is pushed into the neck, and the neck sits inside the base.',
    sizes: [['Globe width', '108 mm'], ['Globe height', '120 mm'], ['Neck opening', '62 mm'], ['Base height', '58 mm'], ['Base width at the foot', '97 mm']],
    guesses: 'The globe sizes are from a kit you can buy. The base has no published size, so it was measured from the second drawing at the scale of that globe.',
    links: [['Patent US 6,061,937, the drawing shown here', patent('US6061937A')], ['Patent US 6,564,483, side view with the base', patent('US6564483B1')], ['Sizes of a 108 mm globe kit (PDF)', 'https://mm.digikey.com/Volume0/opasdata/d220001/medias/docus/693/4011_Web.pdf']] },
  dome: { pic: 'dome.webp', alt: 'Patent drawing of a domed cylinder globe with a flat picture standing inside it',
    text: 'A clear cylinder with a round top. It was drawn to hold a flat photo in the middle with the snow around it, so it suits a photo of your own.',
    sizes: [['Dome width', '90 mm'], ['Height with the base', '164 mm'], ['Base height', '28 mm'], ['Base width at the foot', '108 mm']],
    guesses: 'The patent gives no sizes. The shape was measured from the drawing, and the 90 mm width is a guess.',
    links: [['Patent US 6,027,774, the drawing shown here', patent('US6027774A')]] },
  lantern: { pic: 'lantern.webp', alt: 'Patent drawing of a square snow globe lantern with pointed windows and a ring on top',
    text: 'A square lantern with a window on each side. A motor in the base turns a fan, which lifts the snow up the middle and lets it fall down the sides.',
    sizes: [['Height with the ring', '280 mm'], ['Body width', '76 mm'], ['Base width', '97 mm'], ['Base height', '49 mm']],
    guesses: 'The patent gives no sizes. The shape was measured from the drawing, and the 280 mm height is a guess. The patterns on the base are our own.',
    links: [['Design patent US D899,652, the drawing shown here', patent('USD899652S1')], ['Patent US 7,065,908, motor and fan in the base', patent('US7065908B1')], ['Patent US 5,711,099, how the water moves', patent('US5711099A')]] },
};
