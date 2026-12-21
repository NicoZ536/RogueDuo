/**
 * Render smoke test (Playwright + headless Chromium, WebGL2 through SwiftShader).
 *
 *   node tests/e2e/render/smoke.mjs            # starts its own Vite dev server on a free port
 *   RENDER_HARNESS_URL=http://localhost:5173 node tests/e2e/render/smoke.mjs
 *
 * Loads the render harness in several configurations, asserts: no page errors, no console errors, no WebGL errors,
 * frames keep advancing, budgets hold (draw calls / triangles / lights with 30 enemies on 'high'), the runtime
 * API survives a round of calls, a context loss is survived. Screenshots land in tests/e2e/artifacts/render/.
 * SwiftShader is slow — this checks correctness and looks, not frame rate.
 */
import { spawn } from 'node:child_process';
import { mkdirSync, statSync } from 'node:fs';
import { createRequire } from 'node:module';
import net from 'node:net';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const require = createRequire(import.meta.url);
const { chromium } = require('playwright');

const here = path.dirname(fileURLToPath(import.meta.url));
const root = path.resolve(here, '../../..');
const outDir = path.resolve(here, '../artifacts/render');
mkdirSync(outDir, { recursive: true });

const IGNORED = ['GPU stall due to ReadPixels', 'KHR_parallel_shader_compile', 'Context Lost', 'Context Restored', 'CONTEXT_LOST_WEBGL'];
const failures = [];
const fail = (scenario, msg) => {
  failures.push(`${scenario}: ${msg}`);
  console.log(`  ✗ ${msg}`);
};

function freePort() {
  return new Promise((resolve, reject) => {
    const srv = net.createServer();
    srv.unref();
    srv.on('error', reject);
    srv.listen(0, () => {
      const { port } = srv.address();
      srv.close(() => resolve(port));
    });
  });
}

async function startVite() {
  const port = await freePort();
  // run the Vite binary directly (not through npx) so the child can be stopped by pid
  const bin = path.join(root, 'node_modules/vite/bin/vite.js');
  const child = spawn(process.execPath, [bin, '--port', String(port), '--strictPort'], { cwd: root, stdio: ['ignore', 'pipe', 'pipe'] });
  const url = `http://localhost:${port}`;
  let output = '';
  await new Promise((resolve, reject) => {
    const timer = setTimeout(() => reject(new Error('vite did not start within 60 s\n' + output)), 60000);
    const onData = (d) => {
      output += String(d);
      if (output.includes('Local:') || output.includes('ready in')) {
        clearTimeout(timer);
        resolve();
      }
    };
    child.stdout.on('data', onData);
    child.stderr.on('data', onData);
    child.once('exit', (code) => {
      clearTimeout(timer);
      reject(new Error(`vite exited early with code ${code}\n${output}`));
    });
  });
  return { url, stop: () => child.kill('SIGTERM') };
}

async function openHarness(browser, base, query) {
  const page = await browser.newPage({ viewport: { width: 852, height: 393 }, deviceScaleFactor: 2 });
  const logs = [];
  page.on('console', (m) => {
    const text = m.text();
    if (m.type() === 'error' && !IGNORED.some((s) => text.includes(s))) logs.push(text);
  });
  page.on('pageerror', (e) => logs.push('pageerror: ' + e.message));
  await page.goto(`${base}/render-harness.html?${query}`, { waitUntil: 'load' });
  await page.waitForFunction(() => window.__harness && (window.__harness.frames >= 3 || window.__harness.errors.length > 0), null, { timeout: 120000 });
  return { page, logs };
}

async function snapshot(page) {
  return page.evaluate(() => {
    const h = window.__harness;
    const s = h.stats();
    return { frames: h.frames, errors: h.errors.slice(), gl: h.glError(), stats: s && { ...s } };
  });
}

async function scenario(browser, base, name, query, waitMs, check) {
  console.log(`• ${name}  (${query})`);
  let page;
  try {
    const opened = await openHarness(browser, base, query);
    page = opened.page;
    await page.waitForTimeout(waitMs);
    const before = await snapshot(page);
    if (check) await check(page, before, name);
    await page.waitForTimeout(600);
    const after = await snapshot(page);
    for (const e of after.errors) fail(name, 'page error: ' + e.split('\n')[0]);
    for (const l of opened.logs) fail(name, 'console error: ' + l.split('\n')[0].slice(0, 300));
    if (after.gl !== 0) fail(name, 'WebGL error ' + after.gl);
    if (after.frames <= before.frames) fail(name, `frames stopped advancing (${before.frames} → ${after.frames})`);
    const file = path.join(outDir, `smoke_${name}.png`);
    await page.screenshot({ path: file });
    if (statSync(file).size < 20000) fail(name, 'screenshot looks blank (' + statSync(file).size + ' bytes)');
    const s = after.stats;
    console.log(`  frames ${after.frames}, draws ${s?.drawCalls}, tris ${s?.triangles}, programs ${s?.programs}, lights ${s?.lights}, ${s?.width}x${s?.height} @ ${s?.scale}`);
    return after;
  } catch (err) {
    fail(name, 'scenario crashed: ' + (err?.message ?? err));
    return null;
  } finally {
    await page?.close();
  }
}

const server = process.env.RENDER_HARNESS_URL ? { url: process.env.RENDER_HARNESS_URL, stop: () => {} } : await startVite();
const browser = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--enable-webgl'] });
try {
  const base = server.url;

  // budget check: 30 enemies on the high preset
  await scenario(browser, base, 'arena_high_30', 'scene=arena&quality=high&count=30&ui=0', 3500, async (_page, snap, name) => {
    const s = snap.stats;
    if (!s) return fail(name, 'no stats');
    if (s.drawCalls > 150) fail(name, `draw calls ${s.drawCalls} > 150`);
    if (s.triangles > 250000) fail(name, `triangles ${s.triangles} > 250000`);
    if (s.lights > 4) fail(name, `point lights ${s.lights} > 4`);
    if (s.width !== 1704 || s.height !== 786) fail(name, `unexpected internal resolution ${s.width}x${s.height}`);
    if (s.totalEnts < 30) fail(name, `expected at least 30 entity visuals, got ${s.totalEnts}`);
  });

  for (const q of ['low', 'medium', 'ultra']) {
    await scenario(browser, base, 'arena_' + q, `scene=arena&quality=${q}&ui=0`, 2500, async (_page, snap, name) => {
      const s = snap.stats;
      if (!s) return fail(name, 'no stats');
      const expected = { low: 0.6, medium: 0.8, ultra: 1 }[q];
      if (Math.abs(s.scale - expected) > 1e-6) fail(name, `render scale ${s.scale}, expected ${expected}`);
      if (q === 'low' && s.lights > 2) fail(name, `low preset shades ${s.lights} lights`);
    });
  }

  await scenario(browser, base, 'arena_default', 'scene=arena&ui=0', 3500);
  await scenario(browser, base, 'arena_eclipse', 'scene=arena&ui=0&env=eclipse', 4500);
  await scenario(browser, base, 'gallery_idle', 'scene=gallery&ui=0&facing=60', 2000);
  await scenario(browser, base, 'gallery_run', 'scene=gallery&anim=run&ui=0&facing=20', 2500);
  await scenario(browser, base, 'gallery_attack', 'scene=gallery&anim=attack1&phase=0.4&ui=0&facing=40', 1500);
  await scenario(browser, base, 'gallery_death', 'scene=gallery&anim=death&phase=1&ui=0&facing=40', 1500);

  await scenario(browser, base, 'portraits', 'scene=portraits&ui=0', 2500, async (page, _snap, name) => {
    const filled = await page.evaluate(() =>
      Array.from(document.querySelectorAll('#portraits canvas')).map((c) => {
        const d = c.getContext('2d').getImageData(0, 0, c.width, c.height).data;
        let opaque = 0;
        for (let i = 3; i < d.length; i += 4) if (d[i] > 200) opaque++;
        return opaque / (d.length / 4);
      }),
    );
    if (filled.length < 8) fail(name, `expected 8 portraits, found ${filled.length}`);
    filled.forEach((f, i) => {
      if (f < 0.03 || f > 0.9) fail(name, `portrait ${i} coverage ${f.toFixed(3)} is implausible`);
    });
  });

  // runtime API round trip on a live renderer
  await scenario(browser, base, 'api_roundtrip', 'scene=arena&ui=0&count=6', 2000, async (page, _snap, name) => {
    const result = await page.evaluate(async () => {
      const r = window.__harness.renderer;
      const out = [];
      const wait = (ms) => new Promise((res) => setTimeout(res, ms));
      const q = r.getQuality();
      for (const preset of ['low', 'ultra', 'medium']) {
        r.setQuality({ ...q, preset, renderScale: preset === 'low' ? 0.6 : 1, shadows: preset === 'low' ? 'blob' : 'high', bloom: preset !== 'low', maxLights: preset === 'low' ? 2 : 4, antialias: preset === 'ultra' ? 'msaa' : 'none' });
        await wait(700);
      }
      r.setQuality(q);
      r.setDynamicResolution(true, 60);
      r.resize(640, 360, 2);
      await wait(400);
      r.resize(window.innerWidth, window.innerHeight, window.devicePixelRatio);
      r.setOptions({ damageNumbers: false, screenShake: 0.5, reducedEffects: true, showHealthBars: false });
      // unknown ids must never throw
      r.handleEvent({ t: 'vfx', fx: 'totally_unknown_fx', x: 17, y: 11 });
      r.handleEvent({ t: 'vfx', fx: '', x: 17, y: 11 });
      r.handleEvent({ t: 'telegraph', id: 9001, shape: { k: 'rect', len: 6, width: 1.5 }, x: 15, y: 11, dir: 0.4, dur: 0.6, hostile: true, style: 'boss' });
      r.handleEvent({ t: 'telegraph', id: 9002, shape: { k: 'ring', r: 4, inner: 2 }, x: 17, y: 11, dir: 0, dur: 0.6, hostile: false, style: 'heal' });
      r.handleEvent({ t: 'telegraphEnd', id: 9002 });
      r.handleEvent({ t: 'tile', index: 11 * 34 + 17, tile: 2 });
      r.handleEvent({ t: 'env', change: 'no_such_change' });
      r.handleEvent({ t: 'damage', target: 99999, source: 88888, amount: 12, dtype: 'fire', crit: true, kill: false, x: 17, y: 11 });
      r.handleEvent({ t: 'death', ent: 99999, kind: 1, def: 0, x: 0, y: 0, elite: false, boss: false });
      r.handleEvent({ t: 'shake', amount: 0.8, dur: 0.3 });
      r.setPlayerAppearance(0, { weapon: 'doppelaxt', tint: '#33ccff' });
      r.setPlayerAppearance(1, { weapon: 'runenbuch' });
      await wait(600);
      // camera contract
      const p = { x: 0, y: 0 };
      const g = { x: 0, y: 0 };
      const okProject = r.camera.worldToScreen(17, 11, 0, p);
      const okGround = r.camera.screenToGround(p.x, p.y, g);
      out.push(['project', okProject && okGround && Math.abs(g.x - 17) < 0.05 && Math.abs(g.y - 11) < 0.05]);
      out.push(['yaw', r.camera.yaw === 0]);
      r.camera.setZoom(1.3);
      const moved = r.camera.moveTo(10, 8, 1.5, 0.3, 'out');
      await Promise.race([moved, wait(5000)]);
      r.camera.release(0.2);
      r.setActive(false);
      await wait(200);
      const paused = window.__harness.stats().drawCalls;
      r.setActive(true);
      out.push(['setActive', paused >= 0]);
      const c = document.createElement('canvas');
      const portrait = r.createPortrait('enemy', 'id_that_does_not_exist', c, { size: 64 });
      portrait.update(0.016);
      portrait.dispose();
      out.push(['portrait', c.width > 0]);
      await r.preload('fluesterwald');
      await wait(400);
      return out;
    });
    for (const [what, ok] of result) if (!ok) fail(name, `API check failed: ${what}`);
  });

  // context loss + restore
  await scenario(browser, base, 'context_loss', 'scene=arena&ui=0&count=6&lose=1', 1200, async (page, snap, name) => {
    await page.waitForTimeout(3800);
    const later = await snapshot(page);
    if (later.frames <= snap.frames) fail(name, 'no frames after the context was restored');
    const lost = await page.evaluate(() => window.__harness.renderer.debug.three.getContext().isContextLost());
    if (lost) fail(name, 'context is still lost');
  });
} finally {
  await browser.close();
  server.stop();
}

if (failures.length > 0) {
  console.log(`\nFAILED (${failures.length}):\n` + failures.map((f) => '  - ' + f).join('\n'));
  process.exit(1);
}
console.log('\nrender smoke: all scenarios passed — screenshots in tests/e2e/artifacts/render/');
