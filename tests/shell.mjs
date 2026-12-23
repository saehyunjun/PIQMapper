import { readdirSync, existsSync } from 'node:fs';
import { homedir } from 'node:os';
export const GL = process.platform === 'darwin' ? ['--use-angle=metal'] : ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'];
// Use the newest headless browser already on this Mac, whatever Playwright version asks for.
export function cachedShell() {
  if (process.env.CHROMIUM_PATH || process.platform !== 'darwin') return process.env.CHROMIUM_PATH || undefined;
  const base = `${homedir()}/Library/Caches/ms-playwright`;
  for (const d of readdirSync(base).filter((n) => n.startsWith('chromium_headless_shell-')).sort().reverse())
    for (const sub of readdirSync(`${base}/${d}`)) for (const f of ['headless_shell', 'chrome-headless-shell']) if (existsSync(`${base}/${d}/${sub}/${f}`)) return `${base}/${d}/${sub}/${f}`;
}
