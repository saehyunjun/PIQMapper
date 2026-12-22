// Ready-made scenes. x and z run from -1 to 1 across the ground; y is height above it; `o:` pieces are Aaron's objects.
const p = (src, x, z, size = 1, turn = 0, y = 0, color) => ({ src, x, z, size, turn, y, ...(color && { color }) });
export const GROUNDS = { '#f7fbff': 'Snow', '#6aa84f': 'Grass', '#e8cf9a': 'Sand', '#2f86b5': 'Water', '#8a8f98': 'Stone' };
export const SCENES = {
  bay: { name: 'Sea lion by the bridge', ground: '#2f86b5', pieces: [p('o:12b1b25fcb3f', -0.3, -0.35, 1.5, 18), p('rock', 0.3, 0.42, 1.3, 20, -0.02), p('o:0dec96df3039', 0.28, 0.4, 0.75, 0, 0.055), p('pine', 0.62, -0.42, 0.85), p('pine', -0.72, 0.2, 0.55)] },
  pier: { name: 'Day at the pier', ground: '#2f86b5', pieces: [p('o:0bd889cf5672', 0, -0.5, 1.45, 0), p('pier', 0, 0.35, 1.1), p('o:f344123ffd87', -0.32, 0.42, 0.33, 0, 0.09), p('person', 0.1, 0.4, 0.85, 0, 0.09, '#d8344c'), p('person', 0.34, 0.4, 0.62, 0, 0.09, '#ffc928'), p('lamp', 0.55, 0.2, 0.7, 0, 0.09)] },
  treats: { name: 'Treats', ground: '#f7b6c8', pieces: [p('o:2e756a66dc0b', -0.05, -0.3, 1.25, 0), p('o:52f5b7da0905', 0.05, 0.6, 0.85, 0), p('star', -0.68, 0.2, 0.9, 15), p('star', 0.7, 0.15, 0.8, -15)] },
  snow: { name: 'Snow day', ground: '#f7fbff', pieces: [p('house', -0.18, -0.3, 1.15, 14), p('pine', 0.55, -0.4, 1.1), p('pine', -0.78, -0.12, 0.7), p('snowman', 0.42, 0.32, 0.8, -12), p('person', 0.05, 0.5, 0.75, 20, 0, '#3a78d6'), p('person', -0.18, 0.58, 0.58, 0, 0, '#ffc928'), p('lamp', -0.55, 0.42, 0.75)] },
  empty: { name: 'Empty', ground: '#f7fbff', pieces: [] },
};
export const starter = (scene) => ({ v: 1, name: 'My snow globe', kind: 'round', room: null, glass: 'clear', light: false, ground: SCENES[scene].ground, pieces: pieces(scene),
  snow: { color: '#ffffff', shape: 'flake', amount: 600, swirl: false },
  base: { shape: 'flared', finish: 'wood', color: '#8a4b2a', pattern: 'flake', accent: '#e0b54f', edge: 'beads', plate: '' } });
let n = 0;
export const newId = () => `p${Date.now().toString(36)}${(n++).toString(36)}`;
export const pieces = (scene) => SCENES[scene].pieces.map((q) => ({ id: newId(), fit: true, ...q }));
