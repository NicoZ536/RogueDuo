/**
 * Screenshot + audit run for the expedition panels 'portal', 'map', 'quests' and 'coop'.
 * Starts its own Vite dev server for harness-panels-expedition.html (real profile store seeded through the meta
 * layer, real content, scripted GameClient stand-in), opens every panel state and fails when
 *   - the page logs a console error / throws,
 *   - an interactive control offers a touch target smaller than 44 × 44 px,
 *   - text is smaller than 12 px, a button sticks out of the viewport or a label is clipped,
 *   - a scene's expectation (`expect` selector) is not met,
 *   - the back control is not in the top-left corner or the close control is missing.
 *
 *   node tests/e2e/ui/panels/expedition.mjs                  # all scenes, 852×393 + reduced set at 667×375 / 932×430
 *   node tests/e2e/ui/panels/expedition.mjs --scene=portal   # scenes whose name contains "portal"
 *   node tests/e2e/ui/panels/expedition.mjs --only=852x393
 *   UI_BASE_URL=http://localhost:5471 node tests/e2e/ui/panels/expedition.mjs   # reuse a running server
 *
 * Screenshots: tests/e2e/artifacts/ui/panels/expedition/<name>.png (primary viewport) and …/<viewport>/<name>.png
 */
import { spawn } from 'node:child_process';
import { mkdirSync, writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { MIN_TARGET, auditLayout, auditTouchTargets } from '../audit.mjs';

const require = createRequire(import.meta.url);
let chromium;
try {
  ({ chromium } = require('playwright'));
} catch {
  ({ chromium } = createRequire('/opt/node-tools/node_modules/')('playwright'));
}

const root = resolve(dirname(fileURLToPath(import.meta.url)), '../../../..');
const outDir = resolve(root, 'tests/e2e/artifacts/ui/panels/expedition');
const PORT = Number(process.env.UI_PORT ?? 5471);
const PAGE = 'harness-panels-expedition.html';

const VIEWPORTS = [
  { name: '852x393', width: 852, height: 393, safe: true, primary: true }, // iPhone 15 Pro landscape
  { name: '667x375', width: 667, height: 375, safe: false },
  { name: '932x430', width: 932, height: 430, safe: true },
];

const role = (id) => `[data-role="${id}"]`;
const step = (id) => `.rdx-step[data-step="${id}"]`;
const tab = (id) => `.rd-tab[data-tab="${id}"]`;

/**
 * Scenes: `q` = harness query; `steps` = taps (selector) or { wait } / { scroll: selector } / { press: key } /
 * { eval: js }; `expect` = selector that must exist afterwards; `all` = also run at the two secondary viewports.
 */
const SCENES = [
  // ── Portal ─────────────────────────────────────────────────────────────────
  { name: 'portal-1-gebiet', q: 'panel=portal&step=region', expect: '.rdx-region.is-active', all: true },
  { name: 'portal-1-gebiet-versiegelt', q: 'panel=portal&step=region', steps: ['.rdx-region.is-locked'], expect: '.rdx-locknote' },
  { name: 'portal-2-expedition', q: 'panel=portal&step=region', steps: [role('next')], expect: '.rdx-exp.is-active', all: true },
  { name: 'portal-2-expedition-frei', q: 'panel=portal&step=expedition', steps: ['.rdx-exp[data-id="free"]'], expect: '.rdx-exp[data-id="free"].is-active' },
  { name: 'portal-3-schwierigkeit', q: 'panel=portal&step=difficulty', expect: '.rdx-diff.is-active', all: true },
  { name: 'portal-3-schwierigkeit-gesperrt', q: 'panel=portal&step=difficulty', steps: ['.rdx-diff.is-locked'], expect: '.rdx-locknote' },
  { name: 'portal-4-modifikatoren', q: 'panel=portal&step=modifiers', steps: ['.rdx-mod'], expect: '.rdx-mod.is-active', all: true },
  { name: 'portal-5-aufbruch', q: 'panel=portal&step=summary', expect: role('depart'), all: true },
  { name: 'portal-5-aufbruch-solo', q: 'panel=portal&step=summary&role=solo', expect: role('depart') },
  { name: 'portal-5-vorschlag-wartet', q: 'panel=portal&step=summary&partner=idle', steps: [role('depart')], expect: role('withdraw'), all: true },
  { name: 'portal-5-vorschlag-abgelehnt', q: 'panel=portal&step=summary&partner=decline&delay=300', steps: [role('depart'), { wait: 700 }], expect: '.rd-toast' },
  { name: 'portal-5-partner-schlaegt-vor', q: 'panel=portal&proposal=theirs', expect: role('confirm'), all: true },
  // both ready → the expedition starts and the portal closes itself
  { name: 'portal-5-partner-bestaetigt-start', q: 'panel=portal&proposal=theirs', steps: [role('confirm'), { wait: 1200 }], gone: '.rdx-portal', check: "window.__game.run.scene !== 'hub' && window.__game.calls.includes('cmd:ready:true')" },
  { name: 'portal-5-solo-start', q: 'panel=portal&step=summary&role=solo&delay=200', steps: [role('depart'), { wait: 900 }], gone: '.rdx-portal', check: "window.__game.run.scene !== 'hub' && window.__game.calls.includes('requestExpedition')" },
  { name: 'portal-5-client-schlaegt-vor', q: 'panel=portal&step=summary&role=client&partner=idle', steps: [role('depart')], expect: role('withdraw') },
  { name: 'portal-5-partner-offline', q: 'panel=portal&step=summary&link=offline', expect: role('depart') },
  { name: 'portal-ausbau', q: 'panel=portal&view=upgrade', expect: '.rdx-upgrade, .rdx-main--upgrade', all: true },
  { name: 'portal-neues-profil', q: 'panel=portal&state=fresh', expect: '.rdx-region', all: true },
  { name: 'portal-ohne-sitzung', q: 'panel=portal&step=summary&role=none', expect: '.rdx-startstate' },
  // ── Karte ──────────────────────────────────────────────────────────────────
  { name: 'map-expedition', q: 'panel=map&scene=expedition', expect: '.rdx-node', all: true },
  { name: 'map-expedition-raum', q: 'panel=map&scene=expedition', steps: ['.rdx-node.is-choice'], expect: '.rd-sheet' },
  { name: 'map-expedition-spaet', q: 'panel=map&scene=expedition&rooms=8', expect: '.rdx-node' },
  { name: 'map-hub', q: 'panel=map', expect: '.rdx-empty', all: true },
  // ── Journal ────────────────────────────────────────────────────────────────
  { name: 'quests-hauptquest', q: 'panel=quests&tab=main', expect: '.rdx-side', all: true },
  { name: 'quests-nebenquests', q: 'panel=quests&tab=side', expect: '.rdx-main', all: true },
  { name: 'quests-koop', q: 'panel=quests&tab=coop', expect: '.rdx-main' },
  { name: 'quests-kopfgelder', q: 'panel=quests&tab=bounty', expect: '.rdx-main' },
  { name: 'quests-erfolge', q: 'panel=quests&tab=achievements', expect: '.rdx-main', all: true },
  { name: 'quests-abholen', q: 'panel=quests&tab=main', steps: ['.rdx-quest.is-claim', role('claim')], expect: '.rd-toast' },
  { name: 'quests-archiv', q: 'panel=quests&tab=side', steps: [role('archive')], expect: '.rdx-main' },
  { name: 'quests-unterwegs', q: 'panel=quests&tab=main&scene=expedition', expect: '.rdx-main' },
  { name: 'quests-neues-profil', q: 'panel=quests&tab=side&state=fresh', expect: '.rdx-main', all: true },
  // ── Koop ───────────────────────────────────────────────────────────────────
  { name: 'coop-bund', q: 'panel=coop&tab=bond', expect: '.rdx-main--coop', all: true },
  { name: 'coop-bund-schlechte-verbindung', q: 'panel=coop&tab=bond&link=poor', expect: '.rdx-main--coop' },
  { name: 'coop-bund-solo', q: 'panel=coop&tab=bond&role=solo', expect: '.rdx-main--coop' },
  { name: 'coop-seelenakte', q: 'panel=coop&tab=acts', expect: '.rdx-main--coop', all: true },
  { name: 'coop-synergien', q: 'panel=coop&tab=synergies', expect: '.rdx-main--coop', all: true },
  { name: 'coop-synergien-alle', q: 'panel=coop&tab=synergies', steps: ['.rd-seg__opt:last-child'], expect: '.rdx-main--coop' },
  // opens the skill-tree panel of another agent: only check that it opened (its layout is not audited here)
  { name: 'coop-talente', q: 'panel=coop&tab=bond', steps: [role('open-tree')], foreign: true, check: "window.__ui.topPanel === 'skilltree'" },
];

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
    server = spawn(process.execPath, [resolve(root, 'node_modules/vite/bin/vite.js'), '--config', 'src/ui/harness/panels/expedition.vite.config.ts', '--port', String(PORT), '--strictPort'], {
      cwd: root,
      stdio: 'ignore',
      env: { ...process.env, VITE_CONFIG_NATIVE_IGNORE_WARNING: 'true' },
    });
    base = `http://localhost:${PORT}`;
    if (!(await waitForServer(`${base}/${PAGE}`, 40000))) {
      server.kill();
      throw new Error('Vite dev server did not start');
    }
  }

  const browser = await chromium.launch();
  const failures = [];
  {
    // warm-up: the first visit lets Vite optimise dependencies (which reloads the page once)
    const warm = await browser.newPage();
    for (const q of ['panel=portal', 'panel=quests', 'panel=coop', 'panel=map&scene=expedition']) {
      await warm.goto(`${base}/${PAGE}?${q}`).catch(() => undefined);
      await warm.waitForSelector('html[data-ready="1"] .rd-window', { timeout: 60000 }).catch(() => undefined);
      await warm.waitForTimeout(1500);
    }
    await warm.close();
  }
  let shots = 0;
  try {
    for (const vp of VIEWPORTS) {
      if (only && only !== vp.name) continue;
      const dir = vp.primary ? outDir : resolve(outDir, vp.name);
      mkdirSync(dir, { recursive: true });
      for (const scene of SCENES) {
        if (sceneFilter && !scene.name.includes(sceneFilter)) continue;
        if (!vp.primary && !scene.all) continue;
        const context = await browser.newContext({ viewport: { width: vp.width, height: vp.height }, deviceScaleFactor: 3, isMobile: true, hasTouch: true, locale: 'de-DE' });
        const page = await context.newPage();
        const errors = [];
        page.on('console', (m) => {
          if (m.type() === 'error') errors.push(m.text());
        });
        page.on('pageerror', (e) => errors.push(`pageerror: ${e.message}`));
        const id = `${vp.name}/${scene.name}`;
        try {
          await page.goto(`${base}/${PAGE}?${scene.q}${vp.safe ? '&safe=1' : ''}`);
          await page.waitForSelector('html[data-ready="1"] .rd-window', { timeout: 45000 });
          await page.evaluate(() => document.fonts.ready);
          await page.waitForTimeout(500);
          for (const step of scene.steps ?? []) {
            if (typeof step === 'string') await page.locator(step).first().tap({ timeout: 5000 });
            else if (step.wait) await page.waitForTimeout(step.wait);
            else if (step.scroll) await page.evaluate((sel) => document.querySelector(sel)?.scrollTo(0, 999999), step.scroll);
            else if (step.press) await page.keyboard.press(step.press);
            else if (step.eval) await page.evaluate(step.eval);
            await page.waitForTimeout(380);
          }
          if (scene.expect && (await page.locator(scene.expect).count()) === 0) failures.push(`${id}: expected "${scene.expect}" on screen`);
          if (scene.gone && (await page.locator(`.rd-panelhost:not(.is-leaving) ${scene.gone}`).count()) > 0) failures.push(`${id}: expected "${scene.gone}" to be closed`);
          if (scene.check && !(await page.evaluate(scene.check))) failures.push(`${id}: check failed: ${scene.check}`);
          const file = resolve(dir, `${scene.name}.png`);
          await page.screenshot({ path: file, timeout: 20000 }).catch(() => page.screenshot({ path: file, timeout: 40000 }));
          shots++;
          if (scene.gone || scene.foreign) {
            await context.close();
            for (const e of errors) failures.push(`${id}: console error: ${e.split('\n')[0]}`);
            continue;
          }
          const small = await page.evaluate(auditTouchTargets, MIN_TARGET);
          const layout = await page.evaluate(auditLayout);
          for (const s of small) failures.push(`${id}: touch target ${s.w}×${s.h} < ${MIN_TARGET}: <${s.tag} class="${s.cls}"> "${s.text}"`);
          for (const l of layout) failures.push(`${id}: ${l.kind} ${JSON.stringify(l)}`);
          // every panel state keeps a back control in the top-left corner and a close control
          const controls = await page.evaluate(() => {
            const back = document.querySelector('.rd-panelhost:not(.is-leaving) .rdx-head [data-role="back"]');
            const close = document.querySelector('.rd-panelhost:not(.is-leaving) [aria-label="Schließen"]');
            const r = back?.getBoundingClientRect();
            return { back: !!back && !!r && r.left < innerWidth / 3 && r.top < innerHeight / 3, close: !!close };
          });
          if (!controls.back) failures.push(`${id}: no back control in the top-left corner`);
          if (!controls.close) failures.push(`${id}: no close control`);
        } catch (err) {
          failures.push(`${id}: ${err.message.split('\n')[0]}`);
        }
        for (const e of errors) failures.push(`${id}: console error: ${e.split('\n')[0]}`);
        await context.close();
      }
    }
  } finally {
    await browser.close();
    if (server) server.kill();
  }

  mkdirSync(outDir, { recursive: true });
  writeFileSync(resolve(outDir, 'report.json'), JSON.stringify({ shots, failures }, null, 2));
  console.log(`[expedition-e2e] ${shots} screenshots → ${outDir}`);
  if (failures.length) {
    console.error(`[expedition-e2e] ${failures.length} problem(s):`);
    for (const f of failures) console.error('  - ' + f);
    process.exit(1);
  }
  console.log('[expedition-e2e] no console errors, all touch targets ≥ 44 px, no layout issues, all expectations met');
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
