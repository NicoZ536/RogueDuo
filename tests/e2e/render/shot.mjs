/**
 * Dev helper: screenshot the render harness (one browser, several shots).
 *   node tests/e2e/render/shot.mjs <baseUrl> "<name>|<query>|<waitMs>" ["<name>|<query>|<waitMs>" ...]
 * Optional env: SHOT_W / SHOT_H (CSS px, default 852x393), SHOT_DPR (default 2).
 * Writes tests/e2e/artifacts/render/<name>.png and prints console errors + stats per shot.
 */
import { createRequire } from 'node:module';
import { mkdirSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import path from 'node:path';

const require = createRequire(import.meta.url);
const { chromium } = require('playwright');

const [base, ...shots] = process.argv.slice(2);
const outDir = process.env.SHOT_OUT ? path.resolve(process.env.SHOT_OUT) : path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../artifacts/render");
mkdirSync(outDir, { recursive: true });
const width = Number(process.env.SHOT_W ?? 852);
const height = Number(process.env.SHOT_H ?? 393);
const dpr = Number(process.env.SHOT_DPR ?? 2);

const browser = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--enable-webgl'] });
for (const spec of shots) {
  const [name, query = '', waitMs = '2500'] = spec.split('|');
  const page = await browser.newPage({ viewport: { width, height }, deviceScaleFactor: dpr });
  const logs = [];
  page.on('console', (m) => {
    const t = m.text();
    if ((m.type() === 'error' || m.type() === 'warning') && !t.includes('GPU stall due to ReadPixels') && !t.includes('KHR_parallel_shader_compile')) logs.push(`[${m.type()}] ${t}`);
  });
  page.on('pageerror', (e) => logs.push('[pageerror] ' + e.message));
  await page.goto(`${base}/render-harness.html?${query}`, { waitUntil: 'load' });
  try {
    await page.waitForFunction(() => window.__harness && window.__harness.frames >= 3, null, { timeout: 90000 });
  } catch {
    logs.push('[timeout] harness did not present frames');
  }
  await page.waitForTimeout(Number(waitMs));
  const info = await page.evaluate(() => ({ errors: window.__harness?.errors ?? ['no harness'], stats: window.__harness?.stats?.() ?? null, frames: window.__harness?.frames ?? 0, gl: window.__harness?.glError?.() ?? -1 }));
  const clip = process.env.SHOT_CLIP ? process.env.SHOT_CLIP.split(',').map(Number) : null;
  await page.screenshot({ path: path.join(outDir, name + '.png'), ...(clip ? { clip: { x: clip[0], y: clip[1], width: clip[2], height: clip[3] } } : {}) });
  await page.close();
  const s = info.stats;
  console.log(JSON.stringify({ name, frames: info.frames, gl: info.gl, errors: info.errors.map((e) => e.slice(0, 600)), logs: logs.slice(0, 6).map((l) => l.slice(0, 900)), stats: s && { draws: s.drawCalls, tris: s.triangles, programs: s.programs, w: s.width, h: s.height, fps: Math.round(s.fps), lights: s.lights, ents: s.totalEnts } }));
}
await browser.close();
