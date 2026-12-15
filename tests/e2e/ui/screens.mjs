/**
 * UI screenshot + audit run. Starts its own Vite dev server for the harness, visits every menu screen and the
 * important states at three phone viewports, and fails when
 *   - the page logs a console error / throws,
 *   - an interactive control offers a touch target smaller than 44 × 44 px,
 *   - text is smaller than 12 px or a button sticks out of the viewport.
 *
 *   node tests/e2e/ui/screens.mjs                 # all viewports
 *   node tests/e2e/ui/screens.mjs --only=852x393  # one viewport
 *   UI_BASE_URL=http://localhost:5397 node tests/e2e/ui/screens.mjs   # reuse a running server
 *
 * Screenshots: tests/e2e/artifacts/ui/<viewport>/<name>.png
 */
import { spawn } from 'node:child_process';
import { mkdirSync, writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { MIN_TARGET, auditLayout, auditTouchTargets } from './audit.mjs';

const require = createRequire(import.meta.url);
let chromium;
try {
  ({ chromium } = require('playwright'));
} catch {
  ({ chromium } = createRequire('/opt/node-tools/node_modules/')('playwright'));
}

const root = resolve(dirname(fileURLToPath(import.meta.url)), '../../..');
const outDir = resolve(root, 'tests/e2e/artifacts/ui');
const PORT = Number(process.env.UI_PORT ?? 5398);

const VIEWPORTS = [
  { name: '852x393', width: 852, height: 393, safe: true }, // iPhone 15 Pro landscape (primary)
  { name: '667x375', width: 667, height: 375, safe: false }, // small phone
  { name: '932x430', width: 932, height: 430, safe: true }, // large phone
];

/**
 * Scenes: `q` = harness query, `wait` = ms before the shot, `steps` = clicks (selector or text) before it,
 * `camera` = 'fake' (default, Chromium test pattern) | 'none'.
 */
const SCENES = [
  { name: 'boot', q: 'screen=boot&progress=0.45' },
  { name: 'title', q: 'screen=title' },
  { name: 'main', q: 'screen=main' },
  { name: 'main-fresh-profile', q: 'screen=main&fresh=1' },
  { name: 'main-ios-install-hint', q: 'screen=main', ua: 'ios', steps: ['text=Zum Home-Bildschirm'] },
  { name: 'lobby-host-waiting', q: 'screen=lobby_host', wait: 1700 },
  { name: 'lobby-host-pending-join', q: 'screen=lobby_host&net=pending', wait: 2600 },
  { name: 'lobby-host-error', q: 'screen=lobby_host&net=unreachable', wait: 1500 },
  { name: 'lobby-host-expired', q: 'screen=lobby_host&net=expired', wait: 6200 },
  { name: 'lobby-host-offline-offer', q: 'screen=lobby_host&offline=1', wait: 1600 },
  { name: 'lobby-host-offline-scan', q: 'screen=lobby_host&offline=1', wait: 1600, steps: ['text=Antwort scannen'], after: 1500 },
  { name: 'lobby-join-scanning', q: 'screen=lobby_join', wait: 2200 },
  { name: 'lobby-join-camera-denied', q: 'screen=lobby_join&camera=denied', wait: 1800, camera: 'none' },
  { name: 'lobby-join-no-camera', q: 'screen=lobby_join', wait: 1800, camera: 'none' },
  { name: 'lobby-join-code-typed', q: 'screen=lobby_join&net=slow', wait: 1500, camera: 'none', type: ['.rd-codeinput', 'k7m2qx'] },
  { name: 'lobby-join-connecting', q: 'screen=lobby_join&net=slow', wait: 1500, camera: 'none', type: ['.rd-codeinput', 'k7m2qx'], steps: ['text=Beitreten'], after: 1200 },
  { name: 'lobby-join-rejected', q: 'screen=lobby_join&net=rejected', wait: 1500, camera: 'none', type: ['.rd-codeinput', 'k7m2qx'], steps: ['text=Beitreten'], after: 3600 },
  { name: 'lobby-join-link', q: 'screen=lobby_join&net=slow&ticketText=' + encodeURIComponent('https://example.org/?j=K7M2QX.h4Jq0ZxW2mB7c9LkT1vN8A'), wait: 1500, camera: 'none' },
  { name: 'lobby-join-offline-scan', q: 'screen=lobby_join&offline=1', wait: 2200 },
  { name: 'lobby-room-host', q: 'screen=lobby_room&room=ready', wait: 2600 },
  { name: 'lobby-room-host-both-ready', q: 'screen=lobby_room&room=ready', wait: 2600, steps: ['.rd-room__actions >> text=Bereit'] },
  { name: 'lobby-room-client', q: 'screen=lobby_room&role=client', wait: 2600 },
  { name: 'lobby-room-reconnecting', q: 'screen=lobby_room&room=reconnecting', wait: 3200 },
  { name: 'lobby-room-partner-left', q: 'screen=lobby_room&room=left', wait: 3200 },
  { name: 'lobby-room-class-picker', q: 'screen=lobby_room', wait: 2400, steps: ['text=Klasse wählen'] },
  { name: 'lobby-room-leave-confirm', q: 'screen=lobby_room', wait: 2400, steps: ['[aria-label="Lobby verlassen"]'] },
  { name: 'class-select', q: 'screen=class_select', wait: 1200 },
  { name: 'class-select-vernichter', q: 'screen=class_select&classId=vernichter', wait: 1200 },
  { name: 'class-select-tooltip', q: 'screen=class_select', wait: 1200, steps: ['.rd-skill >> nth=0'] },
  { name: 'class-select-profile-mode', q: 'screen=class_select&mode=profile&classId=nekromant', wait: 1200 },
  { name: 'settings-controls', q: 'screen=settings&tab=controls' },
  { name: 'settings-graphics', q: 'screen=settings&tab=graphics' },
  { name: 'settings-graphics-benchmark-done', q: 'screen=settings&tab=graphics', steps: ['text=Leistungstest starten'], after: 3200 },
  { name: 'settings-audio', q: 'screen=settings&tab=audio' },
  { name: 'settings-game', q: 'screen=settings&tab=game' },
  { name: 'settings-network', q: 'screen=settings&tab=network' },
  { name: 'settings-save', q: 'screen=settings&tab=save' },
  { name: 'settings-save-reset-confirm', q: 'screen=settings&tab=save', scrollEnd: '.rd-settings__content', steps: ['text=Spielstand löschen'] },
  { name: 'credits', q: 'screen=credits' },
  { name: 'game-fallback', q: 'screen=game' },
  { name: 'game-settings-panel', q: 'screen=game&panel=settings&tab=audio' },
  { name: 'panel-class-overview', q: 'screen=game&panel=class_overview' },
  { name: 'overlays-toasts-sheet', q: 'screen=main&toast=1&sheet=1' },
  { name: 'overlay-confirm', q: 'screen=main&modal=1' },
  { name: 'kit', q: 'screen=kit' },
];

const IOS_UA = 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.0 Mobile/15E148 Safari/604.1';

async function waitForServer(url, ms) {
  const end = Date.now() + ms;
  while (Date.now() < end) {
    try {
      const res = await fetch(url);
      if (res.ok) return true;
    } catch {
      // not up yet
    }
    await new Promise((r) => setTimeout(r, 250));
  }
  return false;
}

async function main() {
  const only = process.argv.find((a) => a.startsWith('--only='))?.slice(7);
  const sceneFilter = process.argv.find((a) => a.startsWith('--scene='))?.slice(8);
  let base = process.env.UI_BASE_URL;
  let server = null;
  if (!base) {
    server = spawn(process.execPath, [resolve(root, 'node_modules/vite/bin/vite.js'), '--config', 'src/ui/harness/vite.harness.config.ts', '--port', String(PORT), '--strictPort', '--bypass-lock'], {
      cwd: root,
      stdio: 'ignore',
      env: { ...process.env, VITE_CONFIG_NATIVE_IGNORE_WARNING: 'true' },
    });
    base = `http://localhost:${PORT}`;
    if (!(await waitForServer(`${base}/ui-harness.html`, 30000))) {
      server.kill();
      throw new Error('Vite dev server did not start');
    }
  }

  // camera 'fake': Chromium's fake device with an auto-accepted prompt (a moving test pattern in the scanner);
  // 'none': no device at all. The "permission denied" state is forced by the harness (?camera=denied).
  const browsers = {
    fake: await chromium.launch({ args: ['--use-fake-device-for-media-stream', '--use-fake-ui-for-media-stream'] }),
    none: await chromium.launch(),
  };

  const failures = [];
  let shots = 0;
  try {
    for (const vp of VIEWPORTS) {
      if (only && only !== vp.name) continue;
      mkdirSync(resolve(outDir, vp.name), { recursive: true });
      for (const scene of SCENES) {
        if (sceneFilter && !scene.name.includes(sceneFilter)) continue;
        const camera = scene.camera ?? 'fake';
        const browser = camera === 'fake' ? browsers.fake : browsers.none;
        const context = await browser.newContext({
          viewport: { width: vp.width, height: vp.height },
          deviceScaleFactor: 3,
          isMobile: true,
          hasTouch: true,
          locale: 'de-DE',
          userAgent: scene.ua === 'ios' ? IOS_UA : undefined,
          permissions: ['camera'],
        });
        const page = await context.newPage();
        const errors = [];
        page.on('console', (m) => {
          if (m.type() === 'error') errors.push(m.text());
        });
        page.on('pageerror', (e) => errors.push(`pageerror: ${e.message}`));
        try {
          await page.goto(`${base}/ui-harness.html?${scene.q}${vp.safe ? '&safe=1' : ''}`);
          await page.waitForSelector('.rd-screen');
          await page.evaluate(() => document.fonts.ready);
          await page.waitForTimeout(scene.wait ?? 900);
          if (scene.type) {
            await page.fill(scene.type[0], '');
            await page.type(scene.type[0], scene.type[1], { delay: 20 });
            await page.evaluate(() => document.activeElement?.blur?.());
          }
          if (scene.scrollEnd) await page.evaluate((sel) => document.querySelector(sel)?.scrollTo(0, 99999), scene.scrollEnd);
          for (const step of scene.steps ?? []) {
            await page.locator(step).first().tap({ timeout: 5000 });
            await page.waitForTimeout(450);
          }
          if (scene.after) await page.waitForTimeout(scene.after);
          const file = resolve(outDir, vp.name, `${scene.name}.png`);
          // a loaded machine can miss the first capture of a continuously animating page: retry once
          await page.screenshot({ path: file, timeout: 20000 }).catch(() => page.screenshot({ path: file, timeout: 40000 }));
          shots++;
          const small = await page.evaluate(auditTouchTargets, MIN_TARGET);
          const layout = await page.evaluate(auditLayout);
          for (const s of small) failures.push(`${vp.name}/${scene.name}: touch target ${s.w}×${s.h} < ${MIN_TARGET}: <${s.tag} class="${s.cls}"> "${s.text}"`);
          for (const l of layout) failures.push(`${vp.name}/${scene.name}: ${l.kind} ${JSON.stringify(l)}`);
        } catch (err) {
          failures.push(`${vp.name}/${scene.name}: ${err.message.split('\n')[0]}`);
        }
        for (const e of errors) failures.push(`${vp.name}/${scene.name}: console error: ${e.split('\n')[0]}`);
        await context.close();
      }
    }
    // portrait guard: the "Gerät drehen" overlay must cover the app when the phone is held upright
    if (!only && !sceneFilter) {
      const context = await browsers.none.newContext({ viewport: { width: 393, height: 852 }, deviceScaleFactor: 3, isMobile: true, hasTouch: true, locale: 'de-DE' });
      const page = await context.newPage();
      const errors = [];
      page.on('console', (m) => m.type() === 'error' && errors.push(m.text()));
      page.on('pageerror', (e) => errors.push(`pageerror: ${e.message}`));
      await page.goto(`${base}/ui-harness.html?screen=main`);
      await page.waitForSelector('.rd-screen');
      await page.waitForTimeout(700);
      mkdirSync(resolve(outDir, 'portrait'), { recursive: true });
      await page.screenshot({ path: resolve(outDir, 'portrait', 'rotate-device.png') });
      shots++;
      const covered = await page.evaluate(() => {
        const el = document.querySelector('.rd-rotate');
        const top = document.elementFromPoint(innerWidth / 2, innerHeight / 2);
        return !!el && getComputedStyle(el).display !== 'none' && !!top && el.contains(top);
      });
      if (!covered) failures.push('portrait: the "Gerät drehen" overlay does not cover the screen');
      for (const e of errors) failures.push(`portrait: console error: ${e.split('\n')[0]}`);
      await context.close();
    }
  } finally {
    for (const b of Object.values(browsers)) await b.close();
    if (server) server.kill();
  }

  writeFileSync(resolve(outDir, 'report.json'), JSON.stringify({ shots, failures }, null, 2));
  console.log(`[ui-e2e] ${shots} screenshots → ${outDir}`);
  if (failures.length) {
    console.error(`[ui-e2e] ${failures.length} problem(s):`);
    for (const f of failures) console.error('  - ' + f);
    process.exit(1);
  }
  console.log('[ui-e2e] no console errors, all touch targets ≥ 44 px, no layout issues');
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
