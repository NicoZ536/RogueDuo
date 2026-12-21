/**
 * Perf tooling end-to-end check (Playwright + headless Chromium, WebGL2 through SwiftShader).
 *
 *   node tests/e2e/perf/benchmark.mjs                 # starts its own Vite dev server on a free port
 *   PERF_HARNESS_URL=http://localhost:5173 node tests/e2e/perf/benchmark.mjs
 *   PERF_BENCH_SCALE=1 node tests/e2e/perf/benchmark.mjs   # full-length benchmark (default 0.5 = half-length stages)
 *
 * Asserts: the overlay renders in both modes (and is throttled, click-through, inside the viewport), the
 * benchmark completes with a well-formed report, the renderer state is restored afterwards, an abort and a
 * hidden tab are handled, the dynamic quality controller runs against the real renderer.
 * Artifacts → tests/e2e/artifacts/perf/ (overlay screenshots, benchmark_report.json / .txt).
 *
 * SwiftShader is a software rasteriser: every number this script prints is NOT a device number. It checks that
 * the tooling works, not how fast the game is.
 */
import { spawn } from 'node:child_process';
import { mkdirSync, statSync, writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import net from 'node:net';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const require = createRequire(import.meta.url);
const { chromium } = require('playwright');

const here = path.dirname(fileURLToPath(import.meta.url));
const root = path.resolve(here, '../../..');
const outDir = path.resolve(here, '../artifacts/perf');
mkdirSync(outDir, { recursive: true });

const SCALE = Number(process.env.PERF_BENCH_SCALE) || 0.5;
const IGNORED = ['GPU stall due to ReadPixels', 'KHR_parallel_shader_compile', 'Context Lost', 'Context Restored', 'CONTEXT_LOST_WEBGL'];
const STAGE_IDS = ['warmup', 'refresh', 'actors_10', 'actors_60', 'actors_30', 'shadows_off', 'post_off', 'scale_low', 'effects', 'preset_low', 'preset_medium', 'preset_high', 'preset_ultra'];
const failures = [];
let section = '';
const fail = (msg) => {
  failures.push(`${section}: ${msg}`);
  console.log(`  ✗ ${msg}`);
};
const ok = (msg) => console.log(`  ✓ ${msg}`);
const check = (cond, msg) => (cond ? ok(msg) : fail(msg));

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
  // own config + --bypass-lock: other Vite dev servers of this project may be running at the same time
  const args = [path.join(root, 'node_modules/vite/bin/vite.js'), '--config', path.join(here, 'vite.config.mjs'), '--port', String(port), '--strictPort', '--host', '127.0.0.1', '--bypass-lock'];
  const child = spawn(process.execPath, args, { cwd: root, stdio: ['ignore', 'pipe', 'pipe'], env: { ...process.env, BROWSER: 'none' } });
  let output = '';
  child.stdout.on('data', (d) => (output += d));
  child.stderr.on('data', (d) => (output += d));
  const url = `http://127.0.0.1:${port}`;
  const started = Date.now();
  for (;;) {
    if (child.exitCode !== null) throw new Error(`vite exited early (${child.exitCode}):\n${output}`);
    try {
      const res = await fetch(`${url}/perf-harness.html`);
      if (res.ok) break;
    } catch {
      // not up yet
    }
    if (Date.now() - started > 60000) {
      child.kill('SIGTERM');
      throw new Error('vite did not start within 60 s\n' + output);
    }
    await new Promise((r) => setTimeout(r, 150));
  }
  // only the process started here is stopped (by pid)
  return { url, stop: () => child.kill('SIGTERM') };
}

/** PHONE = iPhone 15 Pro landscape CSS size (DPR 2 keeps SwiftShader bearable); SMALL = enough fps for timing logic. */
const PHONE = { viewport: { width: 852, height: 393 }, deviceScaleFactor: 2 };
const SMALL = { viewport: { width: 426, height: 197 }, deviceScaleFactor: 1 };

async function open(browser, base, query, size = PHONE) {
  const page = await browser.newPage(size);
  const logs = [];
  page.on('console', (m) => {
    const text = m.text();
    if (m.type() === 'error' && !IGNORED.some((s) => text.includes(s))) logs.push(text);
  });
  page.on('pageerror', (e) => logs.push('pageerror: ' + e.message));
  await page.goto(`${base}/perf-harness.html?${query}`, { waitUntil: 'load' });
  await page.waitForFunction(() => window.__perf && (window.__perf.frames >= 3 || window.__perf.errors.length > 0), null, { timeout: 180000 });
  return { page, logs };
}

async function closePage(page, logs) {
  const prev = section;
  section += ' (errors)';
  for (const e of await pageErrors(page)) fail('page error: ' + e.split('\n')[0]);
  for (const l of logs) fail('console error: ' + l.split('\n')[0].slice(0, 300));
  section = prev;
  await page.close();
}

const state = (page) => page.evaluate(() => window.__perf.state());
const pageErrors = (page) => page.evaluate(() => window.__perf.errors.slice());
const sameQuality = (a, b) => JSON.stringify(a, Object.keys(a).sort()) === JSON.stringify(b, Object.keys(b).sort());

async function overlayInfo(page) {
  return page.evaluate(() => {
    const el = document.querySelector('.rd-perf');
    if (!el) return null;
    const cs = getComputedStyle(el);
    const r = el.getBoundingClientRect();
    const text = el.querySelector('.rd-perf-text');
    const graph = el.querySelector('.rd-perf-graph');
    let painted = 0;
    if (graph && getComputedStyle(graph).display !== 'none') {
      const d = graph.getContext('2d').getImageData(0, 0, graph.width, graph.height).data;
      // opaque pixels = frame bars; the translucent guide lines do not count
      for (let i = 3; i < d.length; i += 4) if (d[i] === 255) painted++;
    }
    return {
      mode: el.dataset.mode,
      display: cs.display,
      pointerEvents: cs.pointerEvents,
      position: cs.position,
      rect: { x: r.x, y: r.y, w: r.width, h: r.height },
      fps: el.querySelector('.rd-perf-fps').textContent,
      text: text.textContent,
      textDisplay: getComputedStyle(text).display,
      graphDisplay: graph ? getComputedStyle(graph).display : 'missing',
      painted,
      viewport: { w: window.innerWidth, h: window.innerHeight },
    };
  });
}

const server = process.env.PERF_HARNESS_URL ? { url: process.env.PERF_HARNESS_URL, stop: () => {} } : await startVite();
const browser = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--enable-webgl'] });
try {
  let { page, logs } = await open(browser, server.url, 'overlay=fps&preset=high');
  const content = await page.evaluate(() => ({ source: window.__perf.contentSource, error: window.__perf.contentError }));
  console.log(`content source: ${content.source}`);
  if (content.source !== 'real') console.log(`  ! WARNING: real content failed to load, numbers below use fixtures:\n    ${content.error.split('\n').slice(0, 3).join('\n    ')}`);

  // ── overlay ─────────────────────────────────────────────────────────────────────────────────────────
  section = 'overlay';
  console.log('• overlay: fps mode');
  // wait for real samples, not for a fixed time: SwiftShader may need over a second per frame at this size
  await page.waitForFunction(() => window.__perf.monitor.frames >= 6, null, { timeout: 120000 });
  await page.waitForTimeout(500);
  let o = await overlayInfo(page);
  if (!o) fail('overlay element missing in fps mode');
  else {
    check(o.mode === 'fps' && o.display !== 'none', `fps counter visible (mode ${o.mode})`);
    check(/^\d+(\.\d)? fps$/.test(o.fps), `fps headline reads "${o.fps}"`);
    check(o.textDisplay === 'none' && o.graphDisplay === 'none', 'detail text and graph hidden in fps mode');
    check(o.pointerEvents === 'none', 'overlay ignores pointer input');
    check(o.rect.w > 20 && o.rect.w < 120 && o.rect.h < 30, `fps counter is compact (${o.rect.w.toFixed(0)}×${o.rect.h.toFixed(0)} px)`);
  }

  console.log('• overlay: detail mode');
  await page.evaluate(() => window.__perf.monitor.setOverlay('detail'));
  await page.waitForFunction((n) => window.__perf.monitor.frames >= n, (await state(page)).snapshot.frames + 4, { timeout: 120000 });
  o = await overlayInfo(page);
  if (!o) fail('overlay element missing in detail mode');
  else {
    check(o.mode === 'detail', 'detail mode active');
    for (const word of ['p95', 'p99', '1%-Low', 'Ruckler', 'CPU', 'GPU', 'Draws', 'Dreiecke', 'Lichter', '@'])
      if (!o.text.includes(word)) fail(`detail text lacks "${word}"`);
    check(o.text.split('\n').length >= 6, `detail panel has ${o.text.split('\n').length} lines`);
    check(o.graphDisplay !== 'none' && o.painted > 50, `frame-time graph shows bars (${o.painted} px)`);
    check(o.rect.x >= 0 && o.rect.y >= 0 && o.rect.x + o.rect.w <= o.viewport.w && o.rect.y + o.rect.h <= o.viewport.h, `panel inside the viewport (${o.rect.w.toFixed(0)}×${o.rect.h.toFixed(0)} px)`);
    check(o.position === 'fixed', 'panel is position: fixed');
    console.log('    ' + o.fps + '\n    ' + o.text.split('\n').join('\n    '));
  }
  check(!o || !/Ø 0\.0 /.test(o.text), 'detail panel shows measured frame times');
  const u0 = (await state(page)).overlayUpdates;
  await page.waitForTimeout(2000);
  const u1 = (await state(page)).overlayUpdates;
  check(u1 - u0 >= 1 && u1 - u0 <= 9, `overlay refreshed ${u1 - u0}× in 2 s (limit 4×/s)`);
  const shot = path.join(outDir, 'overlay_detail.png');
  await page.screenshot({ path: shot });
  check(statSync(shot).size > 20000, `screenshot ${path.relative(root, shot)} (${statSync(shot).size} bytes)`);
  await page.locator('.rd-perf').screenshot({ path: path.join(outDir, 'overlay_detail_crop.png') });

  await page.evaluate(() => window.__perf.monitor.setOverlay('off'));
  o = await overlayInfo(page);
  check(o && o.display === 'none', 'overlay hidden in off mode');
  await closePage(page, logs);

  // the timing logic needs a usable frame rate: a quarter-size viewport gives SwiftShader a chance
  ({ page, logs } = await open(browser, server.url, 'overlay=fps&preset=high', SMALL));

  // ── benchmark ───────────────────────────────────────────────────────────────────────────────────────
  section = 'benchmark';
  console.log(`• benchmark (stage time scale ${SCALE})`);
  const before = await state(page);
  const t0 = Date.now();
  const progress = [];
  await page.exposeFunction('__progress', (label) => progress.push(label));
  await page.evaluate(() => {
    const el = document.getElementById('progress-label');
    new MutationObserver(() => window.__progress(el.textContent)).observe(el, { childList: true, characterData: true, subtree: true });
  });
  const report = await page.evaluate((scale) => window.__perf.run({ timeScale: scale }), SCALE);
  const wall = (Date.now() - t0) / 1000;
  writeFileSync(path.join(outDir, 'benchmark_report.json'), JSON.stringify(report, null, 2));
  const text = await page.evaluate(() => document.getElementById('report').textContent);
  writeFileSync(path.join(outDir, 'benchmark_report.txt'), text);
  console.log(text.split('\n').map((l) => '    ' + l).join('\n'));
  await page.screenshot({ path: path.join(outDir, 'benchmark_report.png') });

  check(report.version === 1, 'report version 1');
  check(JSON.stringify(report.stages.map((s) => s.id)) === JSON.stringify(STAGE_IDS), `all ${STAGE_IDS.length} stages ran in order`);
  for (const s of report.stages) {
    const finite = [s.avgMs, s.p95Ms, s.p99Ms, s.maxMs, s.fps, s.fpsP95, s.cpuMs, s.durationMs].every((v) => Number.isFinite(v) && v > 0);
    if (!finite || s.frames < 1) fail(`stage ${s.id} has no usable timings (${s.frames} frames)`);
    if (s.p95Ms + 1e-6 < s.avgMs * 0.5 || s.maxMs + 1e-6 < s.p95Ms) fail(`stage ${s.id} statistics are inconsistent`);
    if (!(s.drawCalls > 0) || !(s.triangles > 0)) fail(`stage ${s.id} did not draw anything`);
  }
  check(report.valid === true, `report valid (reason "${report.invalidReason}")`);
  check(Number.isInteger(report.score) && report.score >= 0 && report.score <= 100, `score ${report.score} in 0..100`);
  check(['low', 'medium', 'high', 'ultra'].includes(report.preset), `recommended preset "${report.preset}"`);
  check(['low', 'medium', 'high', 'ultra'].every((p) => report.presets[p] && report.presets[p].id === 'preset_' + p), 'one measurement per preset');
  check(report.refreshHz > 0, `refresh estimate ${report.refreshHz} Hz (snapped: ${report.refreshSnapped})`);
  check(report.device.webglRenderer.length > 0 && report.device.canvasWidth === SMALL.viewport.width && report.device.canvasHeight === SMALL.viewport.height, `device info: ${report.device.webglRenderer} · ${report.device.canvasWidth}×${report.device.canvasHeight}`);
  check(report.device.softwareRenderer === true, 'software renderer detected and flagged (numbers are not device numbers)');
  const byId = Object.fromEntries(report.stages.map((s) => [s.id, s]));
  check(byId.actors_60.triangles > byId.actors_10.triangles, `object ladder scales the load (${byId.actors_10.triangles} → ${byId.actors_60.triangles} triangles)`);
  check(byId.shadows_off.drawCalls < byId.actors_30.drawCalls, `shadows off removes draw calls (${byId.actors_30.drawCalls} → ${byId.shadows_off.drawCalls})`);
  check(byId.scale_low.width < byId.actors_30.width, `render scale stage renders fewer pixels (${byId.actors_30.width} → ${byId.scale_low.width} px wide)`);
  check(byId.preset_low.scale < byId.preset_high.scale, 'preset stages apply their presets');
  check(progress.length >= STAGE_IDS.length && progress.some((p) => p.includes('Effektgewitter')), `progress reported (${progress.length} updates)`);
  console.log(`    wall time ${wall.toFixed(1)} s, report.durationMs ${(report.durationMs / 1000).toFixed(1)} s`);

  section = 'restore';
  await page.waitForTimeout(1200);
  const after = await state(page);
  check(sameQuality(before.quality, after.quality), 'quality settings restored');
  check(after.snapshot.renderScale === before.quality.renderScale, `render scale back at ${after.snapshot.renderScale} (dynamic resolution off)`);
  check(after.snapshot.totalEnts >= 30 && after.snapshot.drawCalls > 0, `previous layout and scene are back (${after.snapshot.totalEnts} entity visuals, ${after.snapshot.drawCalls} draws)`);
  check(after.frames > before.frames && after.running === false, 'harness loop resumed');
  check(after.overlayMode === 'fps', 'overlay mode untouched');

  // ── abort ───────────────────────────────────────────────────────────────────────────────────────────
  section = 'abort';
  console.log('• benchmark abort');
  const aborted = await page.evaluate(async () => {
    const p = window.__perf.run({ timeScale: 1 }).then(
      () => 'resolved',
      (e) => e.name,
    );
    await new Promise((r) => setTimeout(r, 2500));
    window.__perf.abort();
    return p;
  });
  check(aborted === 'AbortError', `abort rejects with ${aborted}`);
  await page.waitForTimeout(800);
  const afterAbort = await state(page);
  check(sameQuality(before.quality, afterAbort.quality) && afterAbort.running === false, 'state restored after abort');

  // ── hidden tab ──────────────────────────────────────────────────────────────────────────────────────
  section = 'hidden';
  console.log('• benchmark in a tab that becomes hidden');
  const hiddenReport = await page.evaluate(async () => {
    const p = window.__perf.run({ timeScale: 1 });
    await new Promise((r) => setTimeout(r, 5000));
    Object.defineProperty(document, 'visibilityState', { configurable: true, get: () => 'hidden' });
    document.dispatchEvent(new Event('visibilitychange'));
    const r = await p;
    delete document.visibilityState;
    return { valid: r.valid, reason: r.invalidReason, score: r.score, stages: r.stages.length };
  });
  check(hiddenReport.valid === false && hiddenReport.reason === 'hidden' && hiddenReport.score === 0, `hidden tab → invalid report (${hiddenReport.reason}, ${hiddenReport.stages} stages kept)`);
  await page.waitForTimeout(800);
  const afterHidden = await state(page);
  check(sameQuality(before.quality, afterHidden.quality), 'state restored after the hidden run');

  await closePage(page, logs);

  // ── dynamic quality against the real renderer ───────────────────────────────────────────────────────
  section = 'dynamic quality';
  console.log('• dynamic quality (target 120 fps — unreachable on SwiftShader, so the ladder must move)');
  const dqRun = await open(browser, server.url, 'overlay=detail&preset=high&dq=1&target=120', SMALL);
  const levels = [];
  for (let i = 0; i < 16; i++) {
    await dqRun.page.waitForTimeout(1500);
    const s = await dqRun.page.evaluate(() => {
      const p = window.__perf;
      return { level: p.dq.level, max: p.dq.maxLevel, capped: p.dq.capped, target: p.dq.effectiveTargetFps, steps: p.dq.steps.slice(), fps: p.monitor.snapshot().fps, scale: p.monitor.snapshot().renderScale };
    });
    levels.push(s);
  }
  console.log('    ' + levels.map((l) => `${l.level}${l.capped ? 'c' : ''}@${l.fps.toFixed(0)}fps/${l.scale.toFixed(2)}`).join('  '));
  const lastDq = levels[levels.length - 1];
  check(lastDq.max === 6 && lastDq.steps.join(',') === 'scale,particles,shadows,bloom,envDetail,fog', `ladder for "high": ${lastDq.steps.join(' → ')}`);
  check(lastDq.level <= 4, `no room rebuild while the room is alive (level ${lastDq.level})`);
  const room = await dqRun.page.evaluate(() => {
    const p = window.__perf;
    p.dq.roomChanged();
    return { level: p.dq.level, detail: p.renderer.getQuality().envDetail };
  });
  if (lastDq.level === 4 && levels.filter((l) => l.level === 4).length > 4) check(room.level === 5 && room.detail < 1, `a room change gives up details (level ${room.level}, envDetail ${room.detail})`);
  else console.log(`    (room step not reached: level ${room.level})`);
  check(levels.some((l) => l.level > 0), 'controller stepped down under sustained misses');
  const dqOverlay = await overlayInfo(dqRun.page);
  check(dqOverlay && dqOverlay.text.includes('Dyn. Qualität'), 'overlay shows the dynamic quality level');
  await dqRun.page.screenshot({ path: path.join(outDir, 'overlay_detail_dq.png') });
  const restored = await dqRun.page.evaluate(() => {
    const p = window.__perf;
    const base = JSON.stringify(p.renderer.getQuality());
    document.querySelectorAll('#bar button')[3].click(); // "Dyn. Qualität" toggle → dispose
    return { dq: p.dq === null, changed: base !== JSON.stringify(p.renderer.getQuality()), quality: p.renderer.getQuality() };
  });
  check(restored.dq && restored.quality.shadows === 'high' && restored.quality.bloom === true && restored.quality.particles === 1, 'disposing the controller restores the base preset');
  await closePage(dqRun.page, dqRun.logs);
} catch (err) {
  section = 'script';
  fail('crashed: ' + (err?.stack ?? err));
} finally {
  await browser.close();
  server.stop();
}

console.log('');
if (failures.length > 0) {
  console.log(`FAILED (${failures.length})`);
  for (const f of failures) console.log('  - ' + f);
  process.exit(1);
}
console.log('perf e2e OK  (SwiftShader software rendering — tooling check only, not device performance)');
