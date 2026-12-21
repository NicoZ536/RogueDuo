/**
 * Screenshot + audit run for the 'skilltree' panel.
 * Starts its own Vite dev server for harness-panels-skilltree.html (real profile store, real content), opens every
 * panel state and fails when
 *   - the page logs a console error / throws,
 *   - an interactive control offers a touch target smaller than 44 × 44 px,
 *   - text is smaller than 12 px, a button outside the tree canvas sticks out of the viewport or a label is clipped,
 *   - a scene's expectation (`expect` selector) is not met,
 *   - a tree node at the default zoom is smaller than 56 px.
 *
 *   node tests/e2e/ui/panels/skilltree.mjs                  # all scenes, 852×393 + reduced set at 667×375 / 932×430
 *   node tests/e2e/ui/panels/skilltree.mjs --scene=detail   # scenes whose name contains "detail"
 *   node tests/e2e/ui/panels/skilltree.mjs --only=852x393
 *   UI_BASE_URL=http://localhost:5483 node tests/e2e/ui/panels/skilltree.mjs   # reuse a running server
 *
 * Screenshots: tests/e2e/artifacts/ui/panels/skilltree/<name>.png (primary viewport) and …/<viewport>/<name>.png
 */
import { spawn } from 'node:child_process';
import { mkdirSync, writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { MIN_TARGET, auditTouchTargets } from '../audit.mjs';

const require = createRequire(import.meta.url);
let chromium;
try {
  ({ chromium } = require('playwright'));
} catch {
  ({ chromium } = createRequire('/opt/node-tools/node_modules/')('playwright'));
}

const root = resolve(dirname(fileURLToPath(import.meta.url)), '../../../..');
const outDir = resolve(root, 'tests/e2e/artifacts/ui/panels/skilltree');
const PORT = Number(process.env.UI_PORT ?? 5484);
const PAGE = 'harness-panels-skilltree.html';

const VIEWPORTS = [
  { name: '852x393', width: 852, height: 393, safe: true, primary: true }, // iPhone 15 Pro landscape
  { name: '667x375', width: 667, height: 375, safe: false },
  { name: '932x430', width: 932, height: 430, safe: true },
];

const P = 'classId=paladin';
const node = (id) => `.st-node[data-node="${id}"]`;
const click = (sel) => ({ click: sel });

/**
 * Scenes: `q` = harness query; `steps` = taps (selector) or { click: selector } (synthetic click, for canvas nodes
 * that may be outside the visible area) / { wait } / { eval: js } / { touch: frames } / { hold: selector, ms }; `expect` = selector that must exist
 * afterwards; `check` = [description, (view, rememberedView) => boolean]; `fits` = every node inside the canvas;
 * `all` = also run at the two secondary viewports; `nodeSize` = check the 56 px default node size.
 */
const SCENES = [
  // ── tree types ───────────────────────────────────────────────────────────
  { name: 'tree-class-default', q: 'game=hub', expect: '.st-tab.is-active', all: true, nodeSize: true },
  { name: 'tree-class-paladin', q: `${P}&game=hub`, expect: '.st-node[data-state="available"]', nodeSize: true },
  { name: 'tree-spec-licht', q: `${P}&tree=pa_licht&game=hub`, expect: '.st-node[data-state="excluded"]', all: true },
  { name: 'tree-spec-schutz', q: `${P}&tree=pa_schutz&game=hub`, expect: '.st-node' },
  { name: 'tree-spec-vergeltung', q: `${P}&tree=pa_vergeltung&game=hub`, expect: '.st-node' },
  { name: 'tree-mods', q: `${P}&tree=paladin_mods&game=hub`, expect: '.st-node[data-kind="branch"]' },
  { name: 'tree-passives', q: `${P}&tree=paladin_passives&game=hub`, expect: '.st-node' },
  { name: 'tree-character', q: `${P}&tree=character&game=hub`, expect: '.st-pooltab[data-pool="character"].is-active', all: true },
  { name: 'tree-permanent', q: `${P}&tree=permanent&game=hub`, expect: '.st-top__static:not([hidden])' },
  { name: 'tree-coop', q: `${P}&tree=coop&game=hub&role=host`, expect: '.st-pooltab[data-pool="coop"].is-active', all: true },
  { name: 'class-druidin', q: 'classId=druidin&game=hub', expect: '.st-node' },
  { name: 'class-nekromant', q: 'classId=nekromant&game=hub', expect: '.st-node' },
  { name: 'class-schatten', q: 'classId=schatten&game=hub', expect: '.st-node' },
  { name: 'class-arkanistin', q: 'classId=arkanistin&game=hub', expect: '.st-node' },
  { name: 'class-vernichter', q: 'classId=vernichter&game=hub', expect: '.st-node' },
  { name: 'class-vernichter-spec', q: 'classId=vernichter&tree=vn_seelenbrecher&game=hub', expect: '.st-node' },
  { name: 'rail-pool-switch', q: `${P}&game=hub`, steps: ['.st-pooltab[data-pool="permanent"]'], expect: '.st-pooltab[data-pool="permanent"].is-active' },
  // ── zoom / pan ───────────────────────────────────────────────────────────
  { name: 'zoom-fit', q: `${P}&tree=pa_licht&game=hub`, steps: ['[aria-label="Ganzen Baum zeigen"]', { wait: 400 }], expect: '.st-canvas.is-compact', all: true, fits: true },
  { name: 'zoom-fit-character', q: `${P}&tree=character&game=hub`, steps: ['[aria-label="Ganzen Baum zeigen"]', { wait: 400 }], expect: '.st-node', fits: true },
  { name: 'zoom-in-minimap', q: `${P}&tree=pa_licht&game=hub`, steps: ['[aria-label="Vergrößern"]', '[aria-label="Vergrößern"]', { wait: 400 }], expect: '.st-minimap:not([hidden])' },
  {
    name: 'pan-drag',
    q: `${P}&tree=character&game=hub`,
    steps: [{ remember: 1 }, { touch: [[[520, 300]], [[470, 250]], [[420, 210]], [[380, 180]]] }, { wait: 700 }],
    check: ['one-finger drag pans without zooming or selecting', '(v, o) => v.x < o.x - 60 && v.y < o.y - 40 && Math.abs(v.z - o.z) < 0.01 && !document.querySelector(".st-sheet.is-open")'],
  },
  {
    name: 'pinch-zoom',
    q: `${P}&tree=character&game=hub`,
    steps: [{ remember: 1 }, { touch: [[[440, 230], [480, 230]], [[420, 230], [500, 230]], [[400, 230], [520, 230]]] }, { wait: 400 }],
    check: ['pinching out zooms in without selecting', '(v, o) => v.z > o.z * 1.3 && !document.querySelector(".st-sheet.is-open")'],
  },
  {
    name: 'double-tap-fit',
    q: `${P}&tree=pa_licht&game=hub`,
    steps: [{ remember: 1 }, { eval: "(() => { const s = document.querySelector('.st-canvas__surface'); const r = s.getBoundingClientRect(); for (let i = 0; i < 2; i++) s.dispatchEvent(new MouseEvent('click', { bubbles: true, clientX: r.left + 30, clientY: r.top + 120 })); })()" }, { wait: 400 }],
    check: ['double tap on the background fits the tree', '(v, o) => v.z < o.z * 0.6'],
    fits: true,
  },
  {
    name: 'learn-hold-repeats',
    q: `${P}&tree=pa_licht&node=pal_sengendes_licht&game=hub`,
    steps: [{ hold: '.st-detail__learn', ms: 1300 }, { wait: 300 }],
    expect: '.st-detail__rank:has-text("Rang 2 von 2")',
  },
  // ── node details ─────────────────────────────────────────────────────────
  { name: 'detail-mod-preview', q: `${P}&tree=paladin_mods&node=pam_lanze_sonnenspeer&game=hub`, expect: '.st-preview .st-preview__table', all: true },
  {
    name: 'detail-mod-preview-card',
    q: `${P}&tree=paladin_mods&node=pam_lanze_sonnenspeer&game=hub`,
    steps: [{ eval: "document.querySelector('.st-sheet .st-preview')?.scrollIntoView({ block: 'start' })" }],
    expect: '.st-preview__after',
    all: true,
  },
  { name: 'detail-mod-allocated', q: `${P}&tree=paladin_mods&node=pam_lanze_fokus&game=hub`, expect: '.st-preview' },
  { name: 'detail-grant-ability', q: `${P}&tree=pa_licht&node=pal_weihe&game=hub`, expect: '.st-preview' },
  { name: 'detail-exclusive', q: `${P}&tree=pa_licht&node=pal_weihe_zuflucht&game=hub`, expect: '.st-alts .st-alt' },
  { name: 'detail-locked', q: `${P}&tree=pa_licht&node=pal_erloesung&game=hub`, expect: '.st-req.is-unmet' },
  { name: 'detail-locked-explain', q: `${P}&tree=pa_licht&node=pal_erloesung&game=hub`, steps: ['.st-detail__learn'], expect: '.rd-toast' },
  { name: 'detail-permanent', q: `${P}&tree=permanent&node=prm_rucksack_1&game=hub`, expect: '.st-detail__learn' },
  { name: 'detail-coop-shared', q: `${P}&tree=coop&node=coop_wiedervereinigung&game=hub&role=host`, expect: '.st-detail__note.is-soul' },
  { name: 'readonly-combat', q: `${P}&tree=pa_licht&game=combat`, expect: '.st-banner:visible', all: true },
  { name: 'detail-readonly-combat', q: `${P}&tree=pa_licht&node=pal_sengendes_licht&game=combat`, expect: '.st-detail__why:has-text("Zuflucht")', all: true },
  { name: 'learn-rank', q: `${P}&tree=pa_licht&node=pal_sengendes_licht&game=hub`, steps: ['.st-detail__learn'], expect: `${node('pal_sengendes_licht')}:not([data-state="available"])` },
  { name: 'unlearn-rank', q: `${P}&tree=paladin_mods&node=pam_lanze_fokus&game=hub`, steps: ['.st-detail__unlearn'], expect: '.st-detail__rank:has-text("Rang 1 von 3")' },
  { name: 'select-by-tap', q: `${P}&tree=paladin_mods&game=hub`, steps: [click(node('pam_schild_segen'))], expect: '.st-sheet.is-open[data-sheet="node"]' },
  // ── respec ───────────────────────────────────────────────────────────────
  { name: 'respec-dialog', q: `${P}&tree=pa_licht&game=hub`, steps: ['.st-top__reset'], expect: '.rd-modal', all: true },
  { name: 'respec-done', q: `${P}&tree=pa_licht&game=hub`, steps: ['.st-top__reset', '.rd-modal__actions .rd-btn:last-child'], expect: '.rd-toast--good' },
  // ── loadout ──────────────────────────────────────────────────────────────
  { name: 'picker-skill', q: `${P}&game=hub`, steps: ['.st-slot[data-slot="skill0"]'], expect: '.st-sheet.is-open .st-pick', all: true },
  { name: 'picker-skill-locked', q: `${P}&game=hub`, steps: ['.st-slot[data-slot="skill1"]', '.st-pick.is-locked'], expect: '.st-detail__why' },
  { name: 'picker-ultimate', q: `${P}&game=hub`, steps: ['.st-slot[data-slot="ultimate"]'], expect: '.st-sheet.is-open' },
  { name: 'picker-soulact', q: `${P}&game=hub`, steps: ['.st-slot[data-slot="soulAct"]'], expect: '.st-sheet.is-open .st-pick' },
  { name: 'picker-equip', q: `${P}&game=hub`, steps: ['.st-slot[data-slot="skill2"]', '.st-pick:not(.is-locked):not(.is-active)', '.st-pickd__equip'], expect: '.st-pick.is-active .rd-badge' },
  // ── builds ───────────────────────────────────────────────────────────────
  { name: 'builds-sheet', q: `${P}&game=hub`, steps: ['.st-top__builds'], expect: '.st-pick[data-build="0"]', all: true },
  { name: 'builds-apply-confirm', q: `${P}&game=hub`, steps: ['.st-top__builds', '.st-pick[data-build="0"]', '.st-builds__apply'], expect: '.rd-modal' },
  // ── filter ───────────────────────────────────────────────────────────────
  { name: 'filter-sheet', q: `${P}&tree=pa_licht&game=hub`, steps: ['[aria-label="Talente hervorheben"]'], expect: '.st-kindchip' },
  { name: 'filter-synergy', q: `${P}&tree=pa_licht&game=hub`, steps: ['[aria-label="Talente hervorheben"]', '.st-kindchip[data-kind="synergy"]', '.rd-sheet-close, .st-sheet [aria-label="Details schließen"]'], expect: '.st-filterchip:not([hidden])' },
  // ── empty states ─────────────────────────────────────────────────────────
  { name: 'fresh-character', q: 'fresh=1&classId=paladin', expect: '.st-node[data-state="locked"]' },
  { name: 'no-character', q: 'nochar=1', expect: '.st-treelist__note', all: true },
];

/** Runs in the browser: small text and controls that stick out of the viewport (tree nodes are clipped by design). */
function auditLayout() {
  const issues = [];
  const vw = window.innerWidth;
  const vh = window.innerHeight;
  const walker = document.createTreeWalker(document.querySelector('.rd-root') ?? document.body, NodeFilter.SHOW_TEXT);
  const seen = new Set();
  while (walker.nextNode()) {
    const n = walker.currentNode;
    const el = n.parentElement;
    if (!el || !n.textContent.trim() || seen.has(el)) continue;
    seen.add(el);
    const style = getComputedStyle(el);
    if (style.display === 'none' || style.visibility === 'hidden' || el.closest('[hidden], .is-leaving, .is-covered, svg, .st-world')) continue;
    const r = el.getBoundingClientRect();
    if (r.width === 0 || r.height === 0) continue;
    if (parseFloat(style.fontSize) < 12) issues.push({ kind: 'small-text', px: parseFloat(style.fontSize), text: n.textContent.trim().slice(0, 40) });
  }
  for (const el of document.querySelectorAll('.rd-panels button, .rd-modals button')) {
    if (el.closest('.rd-scroll, [hidden], .is-leaving, .is-covered, .st-world, .st-sheet:not(.is-open)')) continue;
    const r = el.getBoundingClientRect();
    if (r.width === 0) continue;
    if (r.left < -1 || r.right > vw + 1 || r.top < -1 || r.bottom > vh + 1) issues.push({ kind: 'offscreen', text: (el.textContent || el.getAttribute('aria-label') || '').trim().slice(0, 40), rect: [Math.round(r.left), Math.round(r.top), Math.round(r.right), Math.round(r.bottom)] });
  }
  for (const el of document.querySelectorAll('.rd-panels .rd-btn, .rd-modals .rd-btn')) {
    if (el.closest('[hidden], .is-leaving, .is-covered')) continue;
    const r = el.getBoundingClientRect();
    if (r.width === 0) continue;
    if (getComputedStyle(el).textOverflow !== 'ellipsis' && el.scrollWidth > el.clientWidth + 1) issues.push({ kind: 'clipped-label', text: (el.textContent || '').trim().slice(0, 40), need: el.scrollWidth, have: el.clientWidth });
  }
  return issues;
}

/** Runs in the browser: current pan / zoom of the tree. */
function readView() {
  const m = new DOMMatrix(document.querySelector('.st-world').style.transform);
  return { x: m.e, y: m.f, z: m.a };
}

/** Real multi-touch input: `frames` = finger positions over time; the last frame is held for `holdMs`. */
async function touch(page, frames, holdMs = 0) {
  const cdp = await page.context().newCDPSession(page);
  const points = (f) => f.map(([x, y], id) => ({ x, y, id }));
  await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: points(frames[0]) });
  for (const f of frames.slice(1)) {
    await page.waitForTimeout(30);
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: points(f) });
  }
  if (holdMs) await page.waitForTimeout(holdMs);
  await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
  await cdp.detach();
}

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
    server = spawn(process.execPath, [resolve(root, 'node_modules/vite/bin/vite.js'), '--config', 'src/ui/harness/panels/skilltree.vite.config.ts', '--port', String(PORT), '--strictPort'], {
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
          await page.waitForSelector('html[data-ready="1"] .st-root', { timeout: 30000 });
          await page.evaluate(() => document.fonts.ready);
          await page.waitForTimeout(600);
          let before = null;
          for (const step of scene.steps ?? []) {
            // force: greyed-out buttons use aria-disabled (they stay tappable and explain themselves)
            if (typeof step === 'string') await page.locator(step).first().tap({ timeout: 20000, force: true });
            else if (step.click) await page.locator(step.click).first().evaluate((el) => el.click());
            else if (step.wait) await page.waitForTimeout(step.wait);
            else if (step.remember) before = await page.evaluate(readView);
            else if (step.touch) await touch(page, step.touch);
            else if (step.hold) {
              const box = await page.locator(step.hold).boundingBox();
              const at = [[box.x + box.width / 2, box.y + box.height / 2]];
              await touch(page, [at], step.ms);
            } else if (step.eval) await page.evaluate(step.eval);
            await page.waitForTimeout(380);
          }
          if (scene.check) {
            const view = await page.evaluate(readView);
            const ok = await page.evaluate(`(${scene.check[1]})(${JSON.stringify(view)}, ${JSON.stringify(before)})`);
            if (!ok) failures.push(`${id}: ${scene.check[0]} – ${JSON.stringify(before)} → ${JSON.stringify(view)}`);
          }
          if (scene.expect && (await page.locator(scene.expect).count()) === 0) failures.push(`${id}: expected "${scene.expect}" on screen`);
          const file = resolve(dir, `${scene.name}.png`);
          await page.screenshot({ path: file, timeout: 20000 }).catch(() => page.screenshot({ path: file, timeout: 40000 }));
          shots++;
          const small = await page.evaluate(auditTouchTargets, MIN_TARGET);
          const layout = await page.evaluate(auditLayout);
          for (const s of small) failures.push(`${id}: touch target ${s.w}×${s.h} < ${MIN_TARGET}: <${s.tag} class="${s.cls}"> "${s.text}"`);
          for (const l of layout) failures.push(`${id}: ${l.kind} ${JSON.stringify(l)}`);
          if (scene.fits) {
            const cut = await page.evaluate(() => {
              const c = document.querySelector('.st-canvas').getBoundingClientRect();
              return [...document.querySelectorAll('.st-node[data-node] .st-node__shape')].filter((el) => {
                const r = el.getBoundingClientRect();
                return r.left < c.left || r.right > c.right || r.top < c.top || r.bottom > c.bottom;
              }).length;
            });
            if (cut) failures.push(`${id}: ${cut} node(s) outside the canvas although the whole tree should fit`);
          }
          if (scene.nodeSize) {
            const sizes = await page.evaluate(() => [...document.querySelectorAll('.st-node[data-node] .st-node__shape')].map((el) => el.getBoundingClientRect()).filter((r) => r.width > 0).map((r) => Math.min(r.width, r.height)));
            const tiny = sizes.filter((s) => s < 56);
            if (sizes.length === 0) failures.push(`${id}: no tree nodes rendered`);
            if (tiny.length) failures.push(`${id}: ${tiny.length} node(s) smaller than 56 px at the default zoom (${tiny[0]})`);
          }
          const back = await page.evaluate(() => {
            const el = document.querySelector('.rd-panelhost:not(.is-leaving) [aria-label="Talente schließen"]');
            const r = el?.getBoundingClientRect();
            return !!r && r.left < innerWidth / 3 && r.top < innerHeight / 3;
          });
          if (!back) failures.push(`${id}: no close/back control in the top-left corner`);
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
  console.log(`[skilltree-e2e] ${shots} screenshots → ${outDir}`);
  if (failures.length) {
    console.error(`[skilltree-e2e] ${failures.length} problem(s):`);
    for (const f of failures) console.error('  - ' + f);
    process.exit(1);
  }
  console.log('[skilltree-e2e] no console errors, all touch targets ≥ 44 px, nodes ≥ 56 px, no layout issues, all expectations met');
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
