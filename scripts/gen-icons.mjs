/**
 * Generates the PWA icon set from the eclipse emblem (src/ui/core/emblem.ts):
 *   public/icons/icon.svg               favicon / scalable icon
 *   public/icons/icon-192.png           manifest "any"
 *   public/icons/icon-512.png           manifest "any"
 *   public/icons/icon-maskable-512.png  manifest "maskable" (emblem inside the 80 % safe zone)
 *   public/icons/apple-touch-icon.png   180 px, opaque
 *
 *   node scripts/gen-icons.mjs
 *
 * The emblem module is loaded through Vite (TypeScript), the PNGs are rendered with Playwright's Chromium.
 */
import { mkdirSync, writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { createServer } from 'vite';

const require = createRequire(import.meta.url);
let chromium;
try {
  ({ chromium } = require('playwright'));
} catch {
  ({ chromium } = createRequire('/opt/node-tools/node_modules/')('playwright'));
}

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const out = resolve(root, 'public/icons');

/** Square icon: night-violet ground with a faint corona wash, emblem scaled to `fill` of the box. */
function iconSvg(emblemInner, size, fill) {
  const s = (200 * fill) / 200;
  const offset = (200 - 200 * s) / 2;
  return (
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 200 200" width="${size}" height="${size}">` +
    `<defs><radialGradient id="bg" cx="50%" cy="46%" r="75%">` +
    `<stop offset="0" stop-color="#2a2238"/><stop offset=".45" stop-color="#16131f"/><stop offset="1" stop-color="#0b0a10"/></radialGradient></defs>` +
    `<rect width="200" height="200" fill="url(#bg)"/>` +
    `<g transform="translate(${offset} ${offset}) scale(${s})">${emblemInner}</g>` +
    `</svg>`
  );
}

async function main() {
  const vite = await createServer({ root, configFile: false, logLevel: 'error', server: { middlewareMode: true }, appType: 'custom', optimizeDeps: { noDiscovery: true } });
  let emblem;
  try {
    const mod = await vite.ssrLoadModule('/src/ui/core/emblem.ts');
    emblem = mod.emblemSvg({ size: 200, animated: false, idPrefix: 'ico', orbit: true });
  } finally {
    await vite.close();
  }
  // strip the outer <svg> so the emblem can be nested and scaled
  const inner = emblem.replace(/^<svg[^>]*>/, '').replace(/<\/svg>$/, '');

  mkdirSync(out, { recursive: true });
  writeFileSync(resolve(out, 'icon.svg'), iconSvg(inner, 512, 0.9) + '\n');

  const targets = [
    { file: 'icon-192.png', size: 192, fill: 0.9 },
    { file: 'icon-512.png', size: 512, fill: 0.9 },
    { file: 'icon-maskable-512.png', size: 512, fill: 0.66 },
    { file: 'apple-touch-icon.png', size: 180, fill: 0.82 },
  ];
  const browser = await chromium.launch();
  try {
    for (const t of targets) {
      const page = await browser.newPage({ viewport: { width: t.size, height: t.size }, deviceScaleFactor: 1 });
      await page.setContent(`<!doctype html><html><body style="margin:0;background:#0b0a10">${iconSvg(inner, t.size, t.fill)}</body></html>`);
      await page.screenshot({ path: resolve(out, t.file), clip: { x: 0, y: 0, width: t.size, height: t.size } });
      await page.close();
      console.log(`[icons] ${t.file} (${t.size}×${t.size})`);
    }
  } finally {
    await browser.close();
  }
  console.log(`[icons] icon.svg → ${out}`);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
