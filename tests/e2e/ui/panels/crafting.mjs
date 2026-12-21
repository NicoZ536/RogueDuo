/**
 * Screenshot + audit run for the hub building panels 'smith', 'alchemist' and 'artifact'.
 * Starts its own Vite dev server for harness-panels-crafting.html (real profile store, real content), opens every
 * panel state and fails when
 *   - the page logs a console error / throws,
 *   - an interactive control offers a touch target smaller than 44 × 44 px,
 *   - text is smaller than 12 px, a button sticks out of the viewport or a label is clipped,
 *   - a scene's expectation (`expect` selector) is not met.
 *
 *   node tests/e2e/ui/panels/crafting.mjs                  # all scenes, 852×393 + reduced set at 667×375 / 932×430
 *   node tests/e2e/ui/panels/crafting.mjs --scene=smith    # scenes whose name contains "smith"
 *   node tests/e2e/ui/panels/crafting.mjs --only=852x393
 *   UI_BASE_URL=http://localhost:5493 node tests/e2e/ui/panels/crafting.mjs   # reuse a running server
 *
 * Screenshots: tests/e2e/artifacts/ui/panels/crafting/<name>.png (primary viewport) and …/<viewport>/<name>.png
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
const outDir = resolve(root, 'tests/e2e/artifacts/ui/panels/crafting');
const PORT = Number(process.env.UI_PORT ?? 5494);
const PAGE = 'harness-panels-crafting.html';

const VIEWPORTS = [
  { name: '852x393', width: 852, height: 393, safe: true, primary: true }, // iPhone 15 Pro landscape
  { name: '667x375', width: 667, height: 375, safe: false },
  { name: '932x430', width: 932, height: 430, safe: true },
];

const tab = (id) => `.cr-tab[data-tab="${id}"]`;
const action = (id) => `[data-action="${id}"]`;

/**
 * Scenes: `q` = harness query; `steps` = taps (selector) or { wait } / { scroll: selector } / { press: key } /
 * { eval: js }; `expect` = selector that must exist afterwards; `all` = also run at the two secondary viewports.
 */
const SCENES = [
  // ── Schmied ────────────────────────────────────────────────────────────────
  { name: 'smith-aufwerten', q: 'panel=smith&tab=aufwerten', expect: action('upgrade-item'), all: true },
  { name: 'smith-aufwerten-filter', q: 'panel=smith&tab=aufwerten', steps: ['.cr-picker__filter'], expect: '.cr-filter' },
  { name: 'smith-aufwerten-item-sheet', q: 'panel=smith&tab=aufwerten', steps: ['[aria-label="Alle Eigenschaften anzeigen"]'], expect: '.rd-sheet' },
  { name: 'smith-aufwerten-done', q: 'panel=smith&tab=aufwerten', steps: [action('upgrade-item')], expect: '.rd-toast--good' },
  { name: 'smith-aufwerten-stash-item', q: 'panel=smith&tab=aufwerten', steps: ['.cr-tile:not(.is-equipped)'], expect: '.cr-tile.is-selected:not(.is-equipped)' },
  { name: 'smith-herstellen', q: 'panel=smith&tab=herstellen', expect: action('craft'), all: true },
  { name: 'smith-herstellen-meisterstuecke', q: 'panel=smith&tab=herstellen', steps: ['.cr-chip[data-chip="master"]'], expect: '.cr-row.is-dim' },
  { name: 'smith-herstellen-reveal', q: 'panel=smith&tab=herstellen', steps: ['.cr-chip[data-chip="rare"]', action('craft')], expect: '.cr-reveal' },
  { name: 'smith-verzaubern', q: 'panel=smith&tab=verzaubern', expect: action('enchant'), all: true },
  { name: 'smith-verzaubern-replace-confirm', q: 'panel=smith&tab=verzaubern', steps: [action('enchant')], expect: '.rd-modal' },
  { name: 'smith-mods', q: 'panel=smith&tab=mods', expect: action('remove-mod'), all: true },
  { name: 'smith-mods-two-slots', q: 'panel=smith&tab=mods&state=max', expect: action('apply-mod') },
  { name: 'smith-zerlegen', q: 'panel=smith&tab=zerlegen', expect: action('salvage'), all: true },
  { name: 'smith-zerlegen-auswahl', q: 'panel=smith&tab=zerlegen', steps: ['[data-quick="uncommon"]'], expect: '[data-yield]' },
  { name: 'smith-zerlegen-confirm', q: 'panel=smith&tab=zerlegen', steps: ['[data-quick="rare"]', action('salvage')], expect: '.rd-modal' },
  { name: 'smith-zerlegen-done', q: 'panel=smith&tab=zerlegen', steps: ['[data-quick="common"]', action('salvage'), '.rd-modal .rd-btn--danger'], expect: '.rd-toast--good' },
  { name: 'smith-material-verarbeiten', q: 'panel=smith&tab=material', expect: action('craft') },
  { name: 'smith-material-vorrat', q: 'panel=smith&tab=material', steps: ['.cr-chip[data-chip="stock"]'], expect: '.cr-tile.is-selected' },
  { name: 'smith-ausbau', q: 'panel=smith&tab=ausbau', expect: action('upgrade-building'), all: true },
  { name: 'smith-ausbau-done', q: 'panel=smith&tab=ausbau&state=max', expect: '.cr-maxed' },
  { name: 'smith-ausbau-poor', q: 'panel=smith&tab=ausbau&state=poor', expect: '.cr-cost__row.is-missing' },
  { name: 'smith-early-aufwerten', q: 'panel=smith&tab=aufwerten&state=early', expect: action('upgrade-item'), all: true },
  { name: 'smith-early-verzaubern-locked', q: 'panel=smith&tab=verzaubern&state=early', expect: '.cr-empty--locked' },
  { name: 'smith-empty-aufwerten', q: 'panel=smith&tab=aufwerten&state=empty', expect: action('upgrade-item') },
  { name: 'smith-empty-zerlegen', q: 'panel=smith&tab=zerlegen&state=empty', expect: '.cr-empty' },
  { name: 'smith-many-paging', q: 'panel=smith&tab=zerlegen&state=many', steps: [{ scroll: '.cr-picker__scroll' }], expect: '.cr-picker__more' },
  // ── Alchemistin ────────────────────────────────────────────────────────────
  { name: 'alchemist-traenke', q: 'panel=alchemist&tab=traenke', expect: action('equip-potion'), all: true },
  { name: 'alchemist-traenke-brauen', q: 'panel=alchemist&tab=traenke', steps: [action('craft')], expect: '.rd-toast--good' },
  { name: 'alchemist-elixiere', q: 'panel=alchemist&tab=elixiere', expect: '.cr-slot.is-filled', all: true },
  { name: 'alchemist-elixiere-queue', q: 'panel=alchemist&tab=elixiere', steps: ['.cr-row:not(.is-active):not(.is-dim)', action('queue-elixir')], expect: '.cr-slot.is-filled ~ .cr-slot.is-filled' },
  { name: 'alchemist-schriftrollen', q: 'panel=alchemist&tab=schriftrollen', expect: action('craft'), all: true },
  { name: 'alchemist-schriftrollen-ziel', q: 'panel=alchemist&tab=schriftrollen&state=max', steps: ['.cr-row[data-row="scroll_neuschmiedung"]', action('use-scroll')], expect: action('use-scroll-item') },
  { name: 'alchemist-material-locked', q: 'panel=alchemist&tab=material', expect: '.cr-empty--locked' },
  { name: 'alchemist-material-vorrat', q: 'panel=alchemist&tab=material', steps: ['.cr-chip[data-chip="stock"]'], expect: '.cr-tile.is-selected' },
  { name: 'alchemist-material-umwandeln', q: 'panel=alchemist&tab=material&state=max', expect: action('craft') },
  { name: 'alchemist-ausbau', q: 'panel=alchemist&tab=ausbau', expect: action('upgrade-building') },
  { name: 'alchemist-early-ausbau', q: 'panel=alchemist&state=early', expect: action('upgrade-building'), all: true },
  { name: 'alchemist-early-built', q: 'panel=alchemist&state=early', steps: [action('upgrade-building')], expect: '.rd-toast--good' },
  { name: 'alchemist-early-traenke-locked', q: 'panel=alchemist&state=early', steps: [tab('traenke')], expect: '.cr-empty--locked' },
  // ── Artefaktmeister ────────────────────────────────────────────────────────
  { name: 'artifact-identifizieren', q: 'panel=artifact&tab=identifizieren', expect: action('identify'), all: true },
  { name: 'artifact-identifizieren-reveal', q: 'panel=artifact&tab=identifizieren', steps: [action('identify')], expect: '.cr-reveal' },
  { name: 'artifact-verbessern', q: 'panel=artifact&tab=verbessern', expect: action('upgrade-artifact'), all: true },
  { name: 'artifact-verbessern-done', q: 'panel=artifact&tab=verbessern', steps: [action('upgrade-artifact')], expect: '.rd-toast--good' },
  { name: 'artifact-resonanzen', q: 'panel=artifact&tab=resonanzen', expect: '.cr-pair', all: true },
  { name: 'artifact-resonanzen-hinweis', q: 'panel=artifact&tab=resonanzen', steps: ['.cr-row.is-dim'], expect: '.cr-pairitem.is-missing' },
  { name: 'artifact-fuegen', q: 'panel=artifact&tab=fuegen', expect: action('craft') },
  { name: 'artifact-ausbau', q: 'panel=artifact&tab=ausbau', expect: action('upgrade-building'), all: true },
  { name: 'artifact-early-locked', q: 'panel=artifact&state=early', steps: [tab('identifizieren')], expect: '.cr-empty--locked' },
  { name: 'artifact-early-ausbau', q: 'panel=artifact&state=early', expect: '.cr-note--bad' },
  { name: 'artifact-empty-identifizieren', q: 'panel=artifact&tab=identifizieren&state=empty', expect: '.cr-empty' },
  { name: 'artifact-empty-resonanzen', q: 'panel=artifact&tab=resonanzen&state=empty', expect: '.cr-empty' },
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
    server = spawn(process.execPath, [resolve(root, 'node_modules/vite/bin/vite.js'), '--config', 'src/ui/harness/panels/crafting.vite.config.ts', '--port', String(PORT), '--strictPort'], {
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
          await page.waitForSelector('html[data-ready="1"] .rd-window', { timeout: 30000 });
          await page.evaluate(() => document.fonts.ready);
          await page.waitForTimeout(500);
          for (const step of scene.steps ?? []) {
            if (typeof step === 'string') await page.locator(step).first().tap({ timeout: 5000 });
            else if (step.wait) await page.waitForTimeout(step.wait);
            else if (step.scroll) await page.evaluate((sel) => document.querySelector(sel)?.scrollTo(0, 999999), step.scroll);
            else if (step.press) await page.keyboard.press(step.press);
            await page.waitForTimeout(380);
          }
          if (scene.expect && (await page.locator(scene.expect).count()) === 0) failures.push(`${id}: expected "${scene.expect}" on screen`);
          const file = resolve(dir, `${scene.name}.png`);
          await page.screenshot({ path: file, timeout: 20000 }).catch(() => page.screenshot({ path: file, timeout: 40000 }));
          shots++;
          const small = await page.evaluate(auditTouchTargets, MIN_TARGET);
          const layout = await page.evaluate(auditLayout);
          for (const s of small) failures.push(`${id}: touch target ${s.w}×${s.h} < ${MIN_TARGET}: <${s.tag} class="${s.cls}"> "${s.text}"`);
          for (const l of layout) failures.push(`${id}: ${l.kind} ${JSON.stringify(l)}`);
          // every panel state keeps a back control in the top-left corner and a close control
          const controls = await page.evaluate(() => {
            const back = document.querySelector('.rd-panelhost:not(.is-leaving) .cr-head [aria-label="Zurück"]');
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
  console.log(`[crafting-e2e] ${shots} screenshots → ${outDir}`);
  if (failures.length) {
    console.error(`[crafting-e2e] ${failures.length} problem(s):`);
    for (const f of failures) console.error('  - ' + f);
    process.exit(1);
  }
  console.log('[crafting-e2e] no console errors, all touch targets ≥ 44 px, no layout issues, all expectations met');
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
