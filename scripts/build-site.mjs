// Builds the public site into dist/: web/ plus what server.mjs adds locally. Usage: node scripts/build-site.mjs
import { cpSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
rmSync('dist', { recursive: true, force: true });
cpSync('web', 'dist', { recursive: true });
mkdirSync('dist/font'); mkdirSync('dist/api');
const weights = [400, 500, 700];
for (const w of weights) cpSync(`node_modules/@fontsource/rubik/files/rubik-latin-${w}-normal.woff2`, `dist/font/${w}.woff2`);
cpSync('node_modules/@fontsource/rubik/LICENSE', 'dist/font/LICENSE');
writeFileSync('dist/api/state', readFileSync('web/objects/state.json', 'utf8').replaceAll('"/objects/', '"objects/')); rmSync('dist/objects/state.json');
let html = readFileSync('web/globe.html', 'utf8');
const swap = (from, to) => { if (!html.includes(from)) throw new Error(`web/globe.html changed: ${from}`); html = html.replace(from, () => to); };
swap('</head>', `<meta name="robots" content="noindex, nofollow">\n<style>${weights.map((w) => `@font-face{font-family:Rubik;font-weight:${w};src:url(font/${w}.woff2) format('woff2')}`).join('')}</style>\n</head>`);
swap('  <a class="button" id="home" href="/">Memory Objects</a>\n', ''); // that page exists only on Aaron's Mac
// Addresses without a leading slash, so the site also works in a subfolder, as on GitHub Pages.
swap('href="/globe/globe.css"', 'href="globe/globe.css"'); swap('"/vendor/three.module.js"', '"./vendor/three.module.js"'); swap('"/vendor/"', '"./vendor/"'); swap('src="/globe/app.js"', 'src="globe/app.js"');
for (const [file, from, to] of [['app.js', '/globe/drawings/', 'globe/drawings/'], ['objects.js', "'/model.js'", "'../model.js'"], ['objects.js', "'/api/state'", "'api/state'"], ['objects.js', '`/objects/${o.id}/${', '`objects/${o.id}/${']]) {
  const code = readFileSync(`dist/globe/${file}`, 'utf8');
  if (!code.includes(from)) throw new Error(`web/globe/${file} changed: ${from}`);
  writeFileSync(`dist/globe/${file}`, code.replaceAll(from, to));
}
for (const f of ['app.js', 'style.css']) rmSync(`dist/${f}`); // the photo-to-3D page needs its engine, so it is not on the public site
rmSync('dist/globe.html'); writeFileSync('dist/index.html', html);
writeFileSync('dist/robots.txt', 'User-agent: *\nDisallow: /\n');
