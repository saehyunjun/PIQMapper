// Serves web/ for the snow globe maker on this computer only. Usage: node server.mjs [port] [drawn]
// `drawn` leaves out Aaron's objects, which is what tests/globe.mjs checks.
import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { extname, resolve, sep } from 'node:path';
import { fileURLToPath } from 'node:url';
const WEB = fileURLToPath(new URL('./web', import.meta.url)), port = Number(process.argv[2] ?? 5391), drawn = process.argv[3] === 'drawn';
// The page expects Rubik to be installed, as it is on Aaron's Mac. This server adds it, so text is the same width everywhere.
const FONT = fileURLToPath(new URL('./node_modules/@fontsource/rubik/files/', import.meta.url));
const FACES = `<style>${[400, 500, 700].map((w) => `@font-face{font-family:Rubik;font-weight:${w};src:url(/font/${w}.woff2) format('woff2')}`).join('')}</style>`;
const TYPES = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8', '.webp': 'image/webp', '.glb': 'model/gltf-binary' };
createServer(async (q, r) => {
  const send = (code, type, body) => r.writeHead(code, { 'content-type': type, 'cache-control': 'no-store' }).end(body);
  try {
    const path = decodeURIComponent(new URL(q.url, 'http://localhost').pathname);
    if (path === '/') return r.writeHead(302, { location: '/globe.html' }).end();
    if (path === '/api/state') return send(200, 'application/json', drawn ? '{"objects":[]}' : await readFile(resolve(WEB, 'objects/state.json')));
    const face = path.match(/^\/font\/(400|500|700)\.woff2$/);
    if (face) return send(200, 'font/woff2', await readFile(`${FONT}rubik-latin-${face[1]}-normal.woff2`));
    if (path === '/globe.html') return send(200, TYPES['.html'], (await readFile(resolve(WEB, 'globe.html'), 'utf8')).replace('</head>', `${FACES}\n</head>`));
    const file = resolve(WEB, `.${path}`);
    if (!file.startsWith(WEB + sep)) return send(404, 'text/plain', 'not found');
    send(200, TYPES[extname(file)] ?? 'application/octet-stream', await readFile(file));
  } catch { send(404, 'text/plain', 'not found'); }
}).listen(port, '127.0.0.1', () => console.log(`http://localhost:${port}/globe.html`));
