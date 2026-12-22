/**
 * Panels 'library', 'trophy' and 'training': screenshot + audit run on the codex panel harness (real
 * ProfileStore seeded through meta functions, real simulation for the training hall). Fails when the page logs a
 * console error / throws, an interactive control offers a touch target below 44 × 44 px, text is smaller than
 * 12 px, a button leaves the viewport or an expected element is missing.
 *
 *   node tests/e2e/ui/panels/codex.mjs                    # all viewports (starts its own Vite server)
 *   node tests/e2e/ui/panels/codex.mjs --only=852x393     # one viewport
 *   node tests/e2e/ui/panels/codex.mjs --scene=bestiary   # scenes whose name contains the text
 *   UI_BASE_URL=http://localhost:5461 node tests/e2e/ui/panels/codex.mjs   # reuse a running server
 *
 * Screenshots: tests/e2e/artifacts/ui/panels/codex/<name>.png (852×393, DPR 3) and …/<viewport>/<name>.png for
 * the other viewports.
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
const outDir = resolve(root, 'tests/e2e/artifacts/ui/panels/codex');
const PORT = Number(process.env.UI_PORT ?? 5463);
const PAGE = 'harness-panels-codex.html';

const VIEWPORTS = [
  { name: '852x393', width: 852, height: 393, safe: true, dir: '' }, // iPhone 15 Pro landscape (primary)
  { name: '667x375', width: 667, height: 375, safe: false, dir: '667x375' },
  { name: '932x430', width: 932, height: 430, safe: true, dir: '932x430' },
];

const ROW = '.rd-cx-split__list .rd-cx-row';
/**
 * `q` = harness query; `steps` = taps (selector) before the shot; `wait` = extra ms after the steps;
 * `expect` = selectors that must be visible; `absent` = selectors that must not exist; `check` = function
 * evaluated in the page returning an error text or ''.
 */
const SCENES = [
  // ── library ──
  { name: 'lib-chronik', q: 'panel=library&tab=chronik', expect: ['.rd-cx-reader__title', `${ROW}.is-active`, '.rd-cx-acc__head.is-open'] },
  { name: 'lib-chronik-locked', q: 'panel=library&tab=chronik', steps: [`${ROW}.is-dim`], expect: ['.rd-cx-locked'] },
  { name: 'lib-chronik-reading', q: 'panel=library&tab=chronik', steps: ['.rd-cx-reader__actions [aria-label="Lesemodus"]'], expect: ['.rd-cx--focus .rd-cx-reader', '.rd-cx-reader__actions [aria-label="Zurück zur Liste"]'] },
  { name: 'lib-chronik-next', q: 'panel=library&tab=chronik', steps: ['.rd-cx-reader__nav .rd-btn:has-text("Weiter")'], expect: ['.rd-cx-reader__nav .rd-btn:has-text("Zurück")'] },
  { name: 'lib-chronik-world', q: 'panel=library&tab=chronik', steps: ['.rd-cx-acc__head[data-group="welt"]'], expect: ['.rd-cx-acc__head[data-group="welt"].is-open'] },
  { name: 'lib-chronik-ngplus', q: 'panel=library&tab=chronik&state=ngplus', steps: ['.rd-cx-acc__head[data-group="welt"]'], expect: ['.rd-cx-row .rd-badge:has-text("NG+")'] },
  { name: 'lib-bestiary', q: 'panel=library&tab=bestiarium', expect: ['.rd-cx-beast__head', '.rd-cx-attack', '.rd-cx-portrait'] },
  { name: 'lib-bestiary-unknown', q: 'panel=library&tab=bestiarium&state=mid', group: '*dim', steps: [`${ROW}.is-dim`], expect: ['.rd-cx-locked .rd-h2:has-text("???")'] },
  { name: 'lib-bestiary-boss', group: 'aschelande', q: 'panel=library&tab=bestiarium', steps: [`${ROW}[data-row="boss_malgrath"]`], expect: ['.rd-cx-beast__title'] },
  { name: 'lib-bestiary-boss-gated', group: 'aschelande', q: 'panel=library&tab=bestiarium', steps: [`${ROW}[data-row="boss_malgrath"]`], scroll: ['.rd-cx-split__detail', 99999], expect: ['.rd-cx-beast__gate'] },
  { name: 'lib-bestiary-boss-files', group: 'aschelande', q: 'panel=library&tab=bestiarium&state=ngplus', steps: [`${ROW}[data-row="boss_malgrath"]`], scroll: ['.rd-cx-split__detail', 99999], expect: ['.rd-cx-phase'] },
  { name: 'lib-bestiary-mid-gated', q: 'panel=library&tab=bestiarium&state=mid', expect: ['.rd-cx-beast__gate'] },
  { name: 'lib-states', q: 'panel=library&tab=zustaende', expect: ['.rd-cx-state__head', '.rd-cx-state__facts', '.rd-cx-attack', `${ROW}.is-active`] },
  { name: 'lib-states-cc', group: 'cc', q: 'panel=library&tab=zustaende', steps: [`${ROW}[data-row="freeze"]`], expect: ['[data-status="freeze"]', '[data-reaction="freeze_shatter"]'] },
  { name: 'lib-states-synergies', group: 'debuff', q: 'panel=library&tab=zustaende', steps: [`${ROW}[data-row="chill"]`], scroll: ['.rd-cx-split__detail', 99999], expect: ['[data-synergy="kettenblitz"]'] },
  { name: 'lib-regions', q: 'panel=library&tab=gebiete', expect: ['.rd-cx-split__detail .rd-cx-reader__title'] },
  { name: 'lib-regions-scrolled', q: 'panel=library&tab=gebiete', scroll: ['.rd-cx-split__detail', 500], expect: ['.rd-cx-split__detail'] },
  { name: 'lib-regions-locked', q: 'panel=library&tab=gebiete&state=mid', steps: [`${ROW}.is-dim`], expect: ['.rd-cx-split__detail'] },
  { name: 'lib-cutscenes', q: 'panel=library&tab=sequenzen', expect: ['.rd-cx-transcript'] },
  { name: 'lib-cutscenes-replay', q: 'panel=library&tab=sequenzen&hooks=1', steps: ['.rd-btn:has-text("Ansehen")'], expect: ['.rd-toast'], check: () => (window.__calls.some((c) => c.startsWith('replay:')) ? '' : 'replay hook was not called') },
  { name: 'lib-stats', q: 'panel=library&tab=statistik', expect: ['.rd-cx-progress'] },
  { name: 'lib-build', q: 'panel=library&tab=ausbau', expect: ['.rd-cx-build__btn', '.rd-cx-level.is-next'] },
  { name: 'lib-build-confirm', q: 'panel=library&tab=ausbau', steps: ['.rd-cx-build__btn'], expect: ['.rd-modal'] },
  { name: 'lib-build-done', q: 'panel=library&tab=ausbau', steps: ['.rd-cx-build__btn', '.rd-modal .rd-btn--primary'], expect: ['.rd-toast--good'], check: () => (window.__game.calls.includes('reportHubUpgrade:library:4') ? '' : `reportHubUpgrade missing: ${window.__game.calls.join(',')}`) },
  { name: 'lib-fresh', q: 'panel=library&state=fresh', expect: ['.rd-cx-empty'] },
  { name: 'lib-fresh-build', q: 'panel=library&state=fresh&tab=ausbau', expect: ['.rd-cx-build__btn'] },
  { name: 'lib-fresh-chronik', q: 'panel=library&state=fresh&tab=chronik', expect: ['.rd-cx-empty'] },
  { name: 'lib-mid-chronik', q: 'panel=library&state=mid&tab=chronik', expect: ['.rd-cx-reader__title'] },
  // ── trophy hall ──
  { name: 'trophy-wall', q: 'panel=trophy&tab=trophaeen', expect: ['.rd-cx-plaque.is-owned', '.rd-cx-plaque.is-empty'] },
  { name: 'trophy-wall-sheet', q: 'panel=trophy&tab=trophaeen', steps: ['.rd-cx-plaque.is-owned'], expect: ['.rd-sheet'] },
  { name: 'trophy-wall-empty-sheet', q: 'panel=trophy&tab=trophaeen', steps: ['.rd-cx-plaque.is-empty'], expect: ['.rd-sheet'] },
  { name: 'trophy-wall-ngplus', q: 'panel=trophy&tab=trophaeen&state=ngplus', expect: ['.rd-cx-wallhead__ng', '.rd-cx-plaque__ng'] },
  { name: 'trophy-banners', q: 'panel=trophy&tab=trophaeen&state=ngplus', expect: ['.rd-cx-hung [data-banner="banner_ewiger_pakt"] svg'] },
  { name: 'trophy-collection', q: 'panel=trophy&tab=sammlung', expect: ['.rd-cx-colitem.is-owned', '.rd-cx-colitem.is-empty'] },
  { name: 'trophy-collection-found', q: 'panel=trophy&tab=sammlung', steps: ['.rd-cx-colitem.is-owned'], expect: ['.rd-sheet'] },
  { name: 'trophy-collection-missing', q: 'panel=trophy&tab=sammlung', steps: ['.rd-cx-colitem.is-empty'], expect: ['.rd-sheet'] },
  { name: 'trophy-collection-sets', q: 'panel=trophy&tab=sammlung', steps: ['.rd-seg__opt:has-text("Sets")'], expect: ['.rd-cx-colitem'] },
  { name: 'trophy-collection-artifacts', q: 'panel=trophy&tab=sammlung', steps: ['.rd-seg__opt:has-text("Artefakte")'], expect: ['.rd-cx-colitem.is-owned'] },
  { name: 'trophy-achievements', q: 'panel=trophy&tab=erfolge', expect: ['.rd-cx-ach', '.rd-cx-statshead'] },
  { name: 'trophy-achievements-claim', q: 'panel=trophy&tab=erfolge', steps: ['.rd-cx-ach [data-claim]'], expect: ['.rd-toast--loot'] },
  { name: 'trophy-achievements-end', q: 'panel=trophy&tab=erfolge', scroll: ['.rd-cx-page', 99999], expect: ['.rd-cx-ach'] },
  { name: 'trophy-cosmetics', q: 'panel=trophy&tab=zierwerk', expect: ['.rd-cx-cosmetic', '[data-action="equip"]'] },
  { name: 'trophy-cosmetics-locked', q: 'panel=trophy&tab=zierwerk', steps: [`${ROW}.is-dim`], expect: ['.rd-cx-cosmetic__unlock'], absent: ['[data-action="equip"]'] },
  { name: 'trophy-cosmetics-equip', q: 'panel=trophy&tab=zierwerk', steps: [`${ROW}:not(.is-dim):not(.is-active)`, '[data-action="equip"]'], expect: ['.rd-toast--good'], check: () => (window.__game.calls.some((c) => c.startsWith('updateLoadout:')) ? '' : 'updateLoadout was not called') },
  { name: 'trophy-cosmetics-banner', q: 'panel=trophy&tab=zierwerk&state=ngplus', steps: [`${ROW}[data-row="cos_banner_zuflucht"]`], expect: ['.rd-cx-cosmetic__preview [data-banner] svg'] },
  { name: 'trophy-cosmetics-title', q: 'panel=trophy&tab=zierwerk', steps: [`${ROW}[data-row="cos_title_lueckenlos"]`], expect: ['.rd-cx-cosmetic__titlepreview'] },
  { name: 'trophy-bounties', q: 'panel=trophy&tab=kopfgelder', expect: ['.rd-cx-bounty'] },
  { name: 'trophy-bounties-end', q: 'panel=trophy&tab=kopfgelder', scroll: ['.rd-cx-page', 99999], expect: ['.rd-cx-bounty'] },
  { name: 'trophy-stats', q: 'panel=trophy&tab=chronik', expect: ['.rd-cx-char'] },
  { name: 'trophy-stats-end', q: 'panel=trophy&tab=chronik', scroll: ['.rd-cx-page', 99999], expect: ['.rd-cx-ngplus'] },
  { name: 'trophy-stats-ngplus', q: 'panel=trophy&tab=chronik&state=ngplus', scroll: ['.rd-cx-page', 99999], expect: ['.rd-cx-ngplus'] },
  { name: 'trophy-build', q: 'panel=trophy&tab=ausbau', expect: ['.rd-cx-build__btn'] },
  { name: 'trophy-fresh', q: 'panel=trophy&state=fresh', expect: ['.rd-cx-window, .rd-window'] },
  { name: 'trophy-fresh-wall', q: 'panel=trophy&state=fresh&tab=trophaeen', expect: ['.rd-cx-empty'] },
  { name: 'trophy-mid-bounties', q: 'panel=trophy&state=mid&tab=kopfgelder', expect: ['.rd-cx-empty'] },
  // ── training hall ──
  { name: 'train-arena', q: 'panel=training&tab=halle&attack=1', wait: 3200, expect: ['.rd-cx-meter__dps', '[data-action="toggleAi"]', '[data-action="leave"]'], check: () => (window.__game.run.training && window.__game.run.training.total > 0 ? '' : `no damage measured (training: ${JSON.stringify(window.__game.run.training)}, kind ${window.__game.kind})`) },
  { name: 'train-arena-links', q: 'panel=training&tab=halle&panels=1', expect: ['[data-link="skilltree"]', '[data-link="inventory"]'] },
  { name: 'train-arena-spawn-dummy', q: 'panel=training&tab=halle', steps: ['[data-action="spawn"]'], expect: ['.rd-toast'], check: () => (window.__game.calls.includes('command:training:spawn:dummy') ? '' : 'spawn command missing') },
  { name: 'train-arena-god', q: 'panel=training&tab=halle', steps: ['[data-action="godmode"]'], check: () => (window.__game.run.training?.god === true ? '' : 'god mode not on') },
  { name: 'train-arena-reset', q: 'panel=training&tab=halle', steps: ['[data-action="reset"]'], expect: ['.rd-toast'] },
  { name: 'train-hub', q: 'panel=training&tab=halle&scene=hub', expect: ['[data-action="enter"]'] },
  { name: 'train-hub-enter', q: 'panel=training&tab=halle&scene=hub', steps: ['[data-action="enter"]'], expect: ['.rd-cx-meter__dps'], check: () => (window.__game.run.scene === 'training' ? '' : 'scene did not change') },
  { name: 'train-hub-refused', q: 'panel=training&tab=halle&scene=hub&refuse=1', steps: ['[data-action="enter"]'], wait: 2800, expect: ['.rd-toast--bad', '[data-action="enter"]:not([disabled])'] },
  { name: 'train-elsewhere', q: 'panel=training&tab=halle&scene=expedition', expect: ['.rd-cx-train__place'] },
  { name: 'train-nogame', q: 'panel=training&tab=halle&scene=none', expect: ['.rd-cx-train__place'] },
  { name: 'train-spawn', q: 'panel=training&tab=gegner', expect: ['[data-action="summon"]'] },
  { name: 'train-spawn-do', q: 'panel=training&tab=gegner', steps: ['[data-action="summon"]'], expect: ['.rd-toast'], check: () => (window.__game.calls.some((c) => c.startsWith('command:training:spawn:') && !c.endsWith(':dummy')) ? '' : 'spawn command missing') },
  { name: 'train-spawn-locked', q: 'panel=training&tab=gegner&state=mid', group: '*dim', steps: [`${ROW}.is-dim`], expect: ['.rd-cx-beast__gate'] },
  { name: 'train-spawn-hub', q: 'panel=training&tab=gegner&scene=hub', expect: ['.rd-cx-beast__gate'] },
  { name: 'train-spawn-elite', q: 'panel=training&tab=gegner&state=ngplus', steps: ['[data-affix="brennend"]', '[data-affix="gepanzert"]', '[data-action="summon"]'], expect: ['.rd-cx-affix__opt.is-on', '.rd-toast', '[data-action="summon"]'], check: () => (window.__game.calls.some((c) => c.startsWith('command:training:spawn:')) ? '' : 'spawn command missing') },
  { name: 'train-build', q: 'panel=training&tab=ausbau', expect: ['.rd-cx-build__btn'] },
  { name: 'train-fresh', q: 'panel=training&state=fresh&tab=ausbau', expect: ['.rd-cx-build__btn'] },
  { name: 'train-fresh-arena', q: 'panel=training&state=fresh&tab=halle', expect: ['.rd-cx-meter__locked'] },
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
    server = spawn(process.execPath, [resolve(root, 'node_modules/vite/bin/vite.js'), '--config', 'src/ui/harness/panels/codex.vite.config.ts', '--port', String(PORT), '--strictPort'], {
      cwd: root,
      stdio: 'ignore',
      env: { ...process.env, VITE_CONFIG_NATIVE_IGNORE_WARNING: 'true' },
    });
    base = `http://localhost:${PORT}`;
    if (!(await waitForServer(`${base}/${PAGE}`, 30000))) {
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
      const dir = resolve(outDir, vp.dir);
      mkdirSync(dir, { recursive: true });
      for (const scene of SCENES) {
        if (sceneFilter && !scene.name.includes(sceneFilter)) continue;
        const id = `${vp.name}/${scene.name}`;
        const context = await browser.newContext({ viewport: { width: vp.width, height: vp.height }, deviceScaleFactor: 3, isMobile: true, hasTouch: true, locale: 'de-DE' });
        const page = await context.newPage();
        page.setDefaultTimeout(30000);
        // a hung page (overloaded machine, crashed renderer) must not stall the whole run
        const watchdog = setTimeout(() => void context.close().catch(() => undefined), 120000);
        const errors = [];
        page.on('console', (m) => {
          if (m.type() === 'error') errors.push(m.text());
        });
        page.on('pageerror', (e) => errors.push(`pageerror: ${e.message}`));
        try {
          await page.goto(`${base}/${PAGE}?${scene.q}${vp.safe ? '&safe=1' : ''}`);
          await page.waitForSelector('html[data-ready="1"] .rd-window', { timeout: 45000 });
          await page.evaluate(() => document.fonts.ready);
          await page.waitForTimeout(500);
          if (scene.group) {
            // open the region group in the page (no-op when it is already open) so the steps do not depend on content order
            await page.evaluate((g) => {
              const head = document.querySelector(g === '*dim' ? '.rd-cx-acc__head' : `.rd-cx-acc__head[data-group="${g}"]`);
              if (g !== '*dim') return void (head && !head.classList.contains('is-open') && head.click());
              for (const h of document.querySelectorAll('.rd-cx-acc__head')) {
                if (document.querySelector('.rd-cx-split__list .rd-cx-row.is-dim')) return;
                const key = h.dataset.group;
                const cur = document.querySelector(`.rd-cx-acc__head[data-group="${key}"]`);
                if (cur && !cur.classList.contains('is-open')) cur.click();
              }
            }, scene.group);
            await page.waitForTimeout(300);
          }
          for (const step of scene.steps ?? []) {
            const target = page.locator(step).first();
            await target.scrollIntoViewIfNeeded({ timeout: 5000 });
            await target.tap({ timeout: 5000 });
            await page.waitForTimeout(400);
          }
          if (scene.wait) await page.waitForTimeout(scene.wait);
          if (scene.scroll) await page.evaluate(([sel, y]) => document.querySelector(sel)?.scrollTo(0, y), scene.scroll);
          await page.waitForTimeout(320);
          for (const sel of scene.expect ?? []) {
            const ok = await page.locator(sel).first().isVisible().catch(() => false);
            if (!ok) failures.push(`${id}: expected "${sel}" to be visible`);
          }
          for (const sel of scene.absent ?? []) {
            if ((await page.locator(sel).count()) > 0) failures.push(`${id}: "${sel}" must not be present`);
          }
          if (scene.check) {
            const err = await page.evaluate(scene.check);
            if (err) failures.push(`${id}: ${err}`);
          }
          const file = resolve(dir, `${scene.name}.png`);
          await page.screenshot({ path: file, timeout: 20000 }).catch(() => page.screenshot({ path: file, timeout: 40000 }));
          shots++;
          const small = await page.evaluate(auditTouchTargets, MIN_TARGET);
          const layout = await page.evaluate(auditLayout);
          for (const s of small) failures.push(`${id}: touch target ${s.w}×${s.h} < ${MIN_TARGET}: <${s.tag} class="${s.cls}"> "${s.text}"`);
          for (const l of layout) failures.push(`${id}: ${l.kind} ${JSON.stringify(l)}`);
          // every panel state needs a back control (top-left) and a close control, and must not scroll sideways
          const extra = await page.evaluate(() => {
            const out = [];
            const head = document.querySelector('.rd-window__head');
            const close = head?.querySelector('[aria-label="Schließen"]');
            if (!close || close.getBoundingClientRect().width < 44) out.push('no close control in the window header');
            const back = head?.querySelector('[aria-label="Zurück"]');
            if (!back) out.push('no back control in the window header');
            else if (back.getBoundingClientRect().left > head.getBoundingClientRect().left + 80) out.push('back control is not at the top-left');
            const win = document.querySelector('.rd-window');
            if (win && win.scrollWidth > win.clientWidth + 1) out.push(`window overflows horizontally (${win.scrollWidth} > ${win.clientWidth})`);
            const body = document.querySelector('.rd-window__body');
            if (body && body.scrollHeight > body.clientHeight + 1) out.push(`window body overflows vertically (${body.scrollHeight} > ${body.clientHeight})`);
            return out;
          });
          for (const e of extra) failures.push(`${id}: ${e}`);
        } catch (err) {
          failures.push(`${id}: ${err.message.split('\n')[0]}`);
        }
        clearTimeout(watchdog);
        for (const e of errors) failures.push(`${id}: console error: ${e.split('\n')[0]}`);
        await context.close().catch(() => undefined);
      }
    }
  } finally {
    await browser.close();
    server?.kill();
  }

  writeFileSync(resolve(outDir, only || sceneFilter ? 'report.partial.json' : 'report.json'), JSON.stringify({ shots, failures }, null, 2));
  console.log(`[panels/codex] ${shots} screenshots → ${outDir}`);
  if (failures.length) {
    console.error(`[panels/codex] ${failures.length} problem(s):`);
    for (const f of failures) console.error('  - ' + f);
    process.exit(1);
  }
  console.log('[panels/codex] no console errors, all touch targets ≥ 44 px, no layout problems');
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
