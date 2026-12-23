// Where the maker gets Aaron's objects on this Mac. The phone page swaps this file for share/globe-objects.js.
import { loadObject } from '/model.js';
let files = {};
export async function listObjects() {
  const r = await fetch('/api/state');
  if (!r.ok) throw new Error(`The server answered ${r.status}`);
  const done = (await r.json()).objects.filter((o) => o.versions?.length);
  files = Object.fromEntries(done.map((o) => [o.id, { url: `/objects/${o.id}/${o.versions.at(-1).file}`, built: o.versions.at(-1).mode === 'guide' }]));
  return done.map((o) => ({ id: o.id, name: o.name, pic: o.pic ?? `/objects/${o.id}/cutout.png` }));
}
export const loadModel = (id) => loadObject(files[id].url, files[id].built);
export async function saveFile(blob, name) {
  const a = Object.assign(document.createElement('a'), { href: URL.createObjectURL(blob), download: name });
  a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 5000);
  return 'The picture is in your downloads.';
}
