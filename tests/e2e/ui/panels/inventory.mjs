/**
 * Panels 'inventory' and 'character': screenshot + audit run on the panel harness (real ProfileStore, seeded
 * through meta functions). Fails when the page logs a console error / throws, an interactive control offers a
 * touch target below 44 × 44 px, text is smaller than 12 px or a button leaves the viewport.
 *
 *   node tests/e2e/ui/panels/inventory.mjs                    # all viewports (starts its own Vite server)
 *   node tests/e2e/ui/panels/inventory.mjs --only=852x393     # one viewport
 *   node tests/e2e/ui/panels/inventory.mjs --scene=detail     # scenes whose name contains the text
 *   UI_BASE_URL=http://localhost:5471 node tests/e2e/ui/panels/inventory.mjs   # reuse a running server
 *
 * Screenshots: tests/e2e/artifacts/ui/panels/inventory/<name>.png (852×393, DPR 3) and …/<viewport>/<name>.png
 * for the other viewports.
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
const outDir = resolve(root, 'tests/e2e/artifacts/ui/panels/inventory');
const PORT = Number(process.env.UI_PORT ?? 5472);
const PAGE = 'harness-panels-inventory.html';

const VIEWPORTS = [
  { name: '852x393', width: 852, height: 393, safe: true, dir: '' }, // iPhone 15 Pro landscape (primary)
  { name: '667x375', width: 667, height: 375, safe: false, dir: '667x375' },
  { name: '932x430', width: 932, height: 430, safe: true, dir: '932x430' },
];

const CELL = '.rd-inv__grid .rd-inv-cell';
/**
 * `q` = harness query; `steps` = taps (selector) before the shot; `expect` = selectors that must be visible;
 * `absent` = selectors that must not exist; `check` = function evaluated in the page returning an error or ''.
 */
const SCENES = [
  // inventory
  { name: 'inv-stash', q: 'panel=inventory&game=hub', expect: ['.rd-inv__slots .rd-inv-slot.is-filled', CELL, '.rd-window__head .rd-inv__cap'] },
  { name: 'inv-stash-scrolled', q: 'panel=inventory&game=hub', scroll: ['.rd-inv__scroll', 400], expect: [CELL] },
  { name: 'inv-filter-usable-new', q: 'panel=inventory&game=hub', steps: ['.rd-inv-chip:has-text("Für ")', '.rd-inv-chip:has-text("Neu")'], expect: ['.rd-inv-chip.is-active', '.rd-inv-chip:has-text("Filter löschen")'] },
  { name: 'inv-filter-kind-ring', q: 'panel=inventory&game=hub', scrollX: ['.rd-inv__chips', 520], steps: ['.rd-inv-chip:has-text("Ring")'], expect: [CELL] },
  { name: 'inv-filter-rarity', q: 'panel=inventory&game=hub', scrollX: ['.rd-inv__chips', 1400], steps: ['.rd-inv-chip:has-text("Legendär")'], expect: [`${CELL}.rd-inv-cell--legendary`], absent: [`${CELL}.rd-inv-cell--common`] },
  { name: 'inv-filter-empty', q: 'panel=inventory&game=hub', steps: ['.rd-inv-chip:has-text("Sets")', '.rd-inv-chip:has-text("Neu")'], expect: ['.rd-inv-empty'] },
  { name: 'inv-sort-sheet', q: 'panel=inventory&game=hub', steps: ['.rd-inv-chip--sort'], expect: ['.rd-sheet .rd-listrow'] },
  { name: 'inv-sort-power', q: 'panel=inventory&game=hub', steps: ['.rd-inv-chip--sort', '.rd-sheet .rd-listrow:has-text("Stärke")'], expect: ['.rd-inv-chip--sort:has-text("Stärke")'] },
  { name: 'inv-detail-legendary', q: 'panel=inventory&game=hub&open=legendary', expect: ['.rd-inv__detail .rd-inv-cmp', '.rd-inv-act[data-act="equip"]', '.rd-inv-act[data-act="salvage"]'] },
  { name: 'inv-detail-epic-weapon', q: 'panel=inventory&game=hub&open=weapon', expect: ['.rd-inv-cmp__delta'] },
  { name: 'inv-detail-ring-slots', q: 'panel=inventory&game=hub&open=ring', steps: ['.rd-inv-cmp .rd-seg__opt:has-text("Ring 2")'], expect: ['.rd-inv-slot.is-target[data-slot="ring2"]', '.rd-inv-act__sub:has-text("Ring 2")'] },
  { name: 'inv-detail-set', q: 'panel=inventory&game=hub&open=set', expect: ['.rd-inv-set__piece', '.rd-inv-set__bonus'] },
  { name: 'inv-detail-artifact', q: 'panel=inventory&game=hub&open=artifact', expect: ['.rd-inv-cmp .rd-seg'] },
  { name: 'inv-detail-unidentified', q: 'panel=inventory&game=hub&open=unidentified', expect: ['.rd-inv-d__note.is-bad'] },
  { name: 'inv-detail-mythic', q: 'panel=inventory&game=hub&open=mythic', expect: ['.rd-inv__detail .rd-rarity-mythic'] },
  { name: 'inv-detail-locked', q: 'panel=inventory&game=hub&open=locked', expect: ['.rd-inv-act[data-act="lock"]:has-text("Entsperren")', '.rd-inv-act[data-act="salvage"][disabled]'] },
  { name: 'inv-detail-equipped', q: 'panel=inventory&game=hub', steps: ['.rd-inv-slot[data-slot="weapon"]'], expect: ['.rd-inv-act[data-act="unequip"]', '.rd-inv-slot.is-active'] },
  { name: 'inv-equip-done', q: 'panel=inventory&game=hub&open=epic', steps: ['.rd-inv-act[data-act="equip"]'], expect: ['.rd-toast--good'], absent: ['.rd-inv__detail:not([hidden])'] },
  { name: 'inv-salvage-confirm', q: 'panel=inventory&game=hub&open=rare', steps: ['.rd-inv-act[data-act="salvage"]'], expect: ['.rd-modal'] },
  { name: 'inv-empty-slot-filter', q: 'panel=inventory&game=hub', steps: ['.rd-inv-slot.is-empty'], expect: ['.rd-inv-chip.is-active', '.rd-toast'] },
  { name: 'inv-multi-select', q: 'panel=inventory&game=hub', steps: ['.rd-inv__bar .rd-btn:has-text("Auswahl")', '.rd-inv-chip:has-text("Gewöhnlich")', '.rd-inv-chip:has-text("Ungewöhnlich")'], expect: ['.rd-inv-cell.is-checked', '.rd-inv__yield b'] },
  { name: 'inv-multi-confirm', q: 'panel=inventory&game=hub', steps: ['.rd-inv__bar .rd-btn:has-text("Auswahl")', '.rd-inv-chip:has-text("Gewöhnlich")', '.rd-inv__bar .rd-btn:has-text("Zerlegen")'], expect: ['.rd-modal'] },
  { name: 'inv-combat-locked', q: 'panel=inventory&game=combat&open=epic', expect: ['.rd-inv__notice:not([hidden])', '.rd-inv-act[data-act="equip"][disabled]'] },
  { name: 'inv-cleared-open', q: 'panel=inventory&game=cleared&open=epic', expect: ['.rd-inv-act[data-act="equip"]:not([disabled])'], absent: ['.rd-inv__notice:not([hidden])'] },
  { name: 'inv-supplies', q: 'panel=inventory&game=hub&tab=supplies', expect: ['.rd-inv-prep .rd-inv-tile', '.rd-inv-sup__grid .rd-inv-tile'] },
  { name: 'inv-supplies-materials', q: 'panel=inventory&game=hub&tab=supplies', scroll: ['.rd-inv__scroll:not([hidden])', 2000], expect: ['[data-material]'] },
  { name: 'inv-supplies-potion-sheet', q: 'panel=inventory&game=hub&tab=supplies', steps: ['.rd-inv-sup__grid [data-consumable^="potion"]:not(.is-active)'], expect: ['.rd-sheet .rd-btn:has-text("Als Trank wählen")'] },
  { name: 'inv-supplies-elixir-sheet', q: 'panel=inventory&game=hub&tab=supplies', steps: ['.rd-inv-sup__grid [data-consumable^="elixir"]:not(.is-active)'], expect: ['.rd-sheet .rd-btn:has-text("Vorbereiten")'] },
  { name: 'inv-supplies-elixir-queued', q: 'panel=inventory&game=hub&tab=supplies', steps: ['.rd-inv-sup__grid [data-consumable^="elixir"]:not(.is-active)', '.rd-sheet .rd-btn:has-text("Vorbereiten")'], expect: ['.rd-toast--good'], check: () => (document.querySelectorAll('.rd-inv-prep .rd-inv-tile').length === 3 ? '' : 'expected potion + 2 queued elixirs in the preparation row') },
  { name: 'inv-mailbox-stash-full', q: 'panel=inventory&game=hub&mailbox=1&tab=mailbox', expect: ['.rd-inv__mailhead .rd-btn[disabled]', CELL, '.rd-inv-tabs__count', '.rd-inv__cap.is-full'] },
  { name: 'inv-mailbox-partial', q: 'panel=inventory&game=hub&mailbox=partial&tab=mailbox', expect: ['.rd-inv__mailhead .rd-btn:not([disabled])', CELL] },
  { name: 'inv-mailbox-claimed', q: 'panel=inventory&game=hub&mailbox=partial&tab=mailbox', steps: ['.rd-inv__mailhead .rd-btn'], expect: ['.rd-toast', '.rd-inv__mailhead .rd-btn[disabled]'] },
  { name: 'inv-mailbox-item', q: 'panel=inventory&game=hub&mailbox=partial&tab=mailbox', steps: [CELL], expect: ['.rd-inv-act[data-act="claim"]'] },
  { name: 'inv-fresh-profile', q: 'panel=inventory&fresh=1', expect: ['.rd-inv-empty', '.rd-inv-slot.is-filled'] },
  { name: 'inv-fresh-supplies', q: 'panel=inventory&fresh=1&tab=supplies', expect: ['.rd-inv-sup__hint', '.rd-inv-empty'] },
  { name: 'inv-no-character', q: 'panel=inventory&nochar=1', expect: ['.rd-inv__nochar', '.rd-inv-empty'] },
  // character
  { name: 'char-overview', q: 'panel=character&game=hub', expect: ['.rd-char-id', '.rd-char-bar', '.rd-char-key'] },
  { name: 'char-overview-stat-sheet', q: 'panel=character&game=hub', steps: ['.rd-char-key'], expect: ['.rd-sheet .rd-sheet__body'] },
  { name: 'char-stats-offense', q: 'panel=character&game=hub&tab=stats', expect: ['.rd-char-stat'] },
  { name: 'char-stats-defense', q: 'panel=character&game=hub&tab=stats', steps: ['.rd-seg__opt:has-text("Defensive")'], expect: ['.rd-char-stat[data-stat="maxHp"]'] },
  { name: 'char-stats-utility', q: 'panel=character&game=hub&tab=stats', steps: ['.rd-seg__opt:has-text("Utility")'], expect: ['.rd-char-stat[data-stat="moveSpeed"]'] },
  { name: 'char-stats-coop', q: 'panel=character&game=hub&tab=stats', steps: ['.rd-seg__opt:has-text("Koop")'], expect: ['.rd-char-stat[data-stat="soulGain"]'] },
  { name: 'char-stats-explain', q: 'panel=character&game=hub&tab=stats', steps: ['.rd-char-stat[data-stat="critDamage"]'], expect: ['.rd-sheet .rd-sheet__stats'] },
  { name: 'char-abilities', q: 'panel=character&game=hub&tab=abilities', expect: ['.rd-char-passive', '.rd-char-abil[data-ability="basic"]', '.rd-char-abil[data-ability="soulAct"]'] },
  { name: 'char-ability-tooltip', q: 'panel=character&game=hub&tab=abilities', steps: ['.rd-char-abil[data-ability="skill1"]'], expect: ['.rd-sheet .rd-sheet__stats'] },
  { name: 'char-soulact-tooltip', q: 'panel=character&game=hub&tab=abilities', scroll: ['.rd-char__content', 600], steps: ['.rd-char-abil[data-ability="soulAct"]'], expect: ['.rd-sheet'] },
  { name: 'char-bonuses', q: 'panel=character&game=hub&tab=bonuses', expect: ['.rd-char-bonus .rd-inv-set__bonus.is-active', '.rd-char-res'] },
  { name: 'char-bonuses-expedition', q: 'panel=character&game=cleared&tab=bonuses', expect: ['.rd-section:has-text("Segen dieser Expedition")'] },
  { name: 'char-overview-expedition', q: 'panel=character&game=combat', expect: ['.rd-char-run'] },
  { name: 'char-statistics', q: 'panel=character&game=hub&tab=statistics', expect: ['.rd-char-statcols .rd-kv'] },
  { name: 'char-cosmetics', q: 'panel=character&game=hub&tab=cosmetics', expect: ['.rd-char-cosm.is-equipped', '.rd-char-cosm.is-locked'] },
  { name: 'char-cosmetics-toggle', q: 'panel=character&game=hub&tab=cosmetics', steps: ['button.rd-char-cosm:not(.is-equipped)'], expect: ['.rd-char-cosm.is-equipped'] },
  { name: 'char-cosmetics-end', q: 'panel=character&game=hub&tab=cosmetics', scroll: ['.rd-char__content', 5000], expect: ['.rd-char-cosm'] },
  { name: 'char-fresh', q: 'panel=character&fresh=1', expect: ['.rd-char-bar'] },
  { name: 'char-fresh-bonuses', q: 'panel=character&fresh=1&tab=bonuses', expect: ['.rd-char-hint'] },
  { name: 'char-no-character', q: 'panel=character&nochar=1', expect: ['.rd-inv-empty .rd-btn'] },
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
    server = spawn(process.execPath, [resolve(root, 'node_modules/vite/bin/vite.js'), '--config', 'src/ui/harness/vite.harness.config.ts', '--port', String(PORT), '--strictPort', '--bypass-lock'], {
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
        const errors = [];
        page.on('console', (m) => {
          if (m.type() === 'error') errors.push(m.text());
        });
        page.on('pageerror', (e) => errors.push(`pageerror: ${e.message}`));
        try {
          await page.goto(`${base}/${PAGE}?${scene.q}${vp.safe ? '&safe=1' : ''}`);
          await page.waitForSelector('html[data-ready] .rd-window', { timeout: 30000 });
          await page.evaluate(() => document.fonts.ready);
          await page.waitForTimeout(500);
          if (scene.scrollX) await page.evaluate(([sel, x]) => document.querySelector(sel)?.scrollTo(x, 0), scene.scrollX);
          for (const step of scene.steps ?? []) {
            const target = page.locator(step).first();
            await target.scrollIntoViewIfNeeded({ timeout: 5000 });
            await target.tap({ timeout: 5000 });
            await page.waitForTimeout(380);
          }
          if (scene.scroll) await page.evaluate(([sel, y]) => document.querySelector(sel)?.scrollTo(0, y), scene.scroll);
          await page.waitForTimeout(320);
          // under load the window / sheet entry animations can outlast the fixed waits: measure only settled layouts
          await page.evaluate(() =>
            Promise.race([
              Promise.all(document.getAnimations().filter((a) => a.effect?.getTiming().iterations !== Infinity).map((a) => a.finished.catch(() => undefined))),
              new Promise((r) => setTimeout(r, 3000)),
            ]),
          );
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
          // every panel state needs a visible close / back control and must not scroll sideways
          const extra = await page.evaluate(() => {
            const out = [];
            const close = document.querySelector('.rd-window__head [aria-label="Schließen"]');
            if (!close || close.getBoundingClientRect().width < 44) out.push('no close control in the window header');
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
        for (const e of errors) failures.push(`${id}: console error: ${e.split('\n')[0]}`);
        await context.close();
      }
    }
  } finally {
    await browser.close();
    server?.kill();
  }

  writeFileSync(resolve(outDir, 'report.json'), JSON.stringify({ shots, failures }, null, 2));
  console.log(`[panels/inventory] ${shots} screenshots → ${outDir}`);
  if (failures.length) {
    console.error(`[panels/inventory] ${failures.length} problem(s):`);
    for (const f of failures) console.error('  - ' + f);
    process.exit(1);
  }
  console.log('[panels/inventory] no console errors, all touch targets ≥ 44 px, no layout problems');
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
