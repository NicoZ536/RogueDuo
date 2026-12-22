/**
 * Game screen / HUD screenshot + interaction run. Starts its own Vite dev server for the UI harness, drives the
 * scripted mock game (src/ui/harness/hud) through every HUD state at four phone viewports and fails when
 *   - the page logs a console error / throws,
 *   - an interactive control (buttons, touch controls) offers a touch target smaller than 44 × 44 px,
 *   - text is smaller than 12 px,
 *   - a HUD group leaves the safe area, overlaps another one or reaches into the free middle of the picture,
 *   - a rotation / browser toolbar change leaves anything cut off or unscaled,
 *   - simultaneous joystick + button touches are not both recognised, a cancelled touch sticks, or an idle HUD
 *     keeps writing to the DOM.
 *
 *   node tests/e2e/ui/hud/hud.mjs                  # all viewports
 *   node tests/e2e/ui/hud/hud.mjs --only=852x393   # one viewport
 *   HUD_BASE_URL=http://localhost:5437 node tests/e2e/ui/hud/hud.mjs   # reuse a running server
 *
 * Screenshots: tests/e2e/artifacts/ui/hud/<viewport>/<name>.png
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
const outDir = resolve(root, 'tests/e2e/artifacts/ui/hud');
const PORT = Number(process.env.HUD_PORT ?? 5438);
const only = process.argv.find((a) => a.startsWith('--only='))?.slice(7);

const VIEWPORTS = [
  { name: '667x331', width: 667, height: 331, safe: '' }, // small phone, Safari with browser chrome
  { name: '734x343', width: 734, height: 343, safe: '' }, // iPhone 15 Pro, Safari with browser chrome
  { name: '852x393', width: 852, height: 393, safe: '59,59,21' }, // iPhone 15 Pro, installed (primary)
  { name: '932x430', width: 932, height: 430, safe: '62,62,21' }, // large phone, installed
].filter((v) => !only || v.name === only);

/** `q` = harness query, `wait` = ms before the shot, `until` = selector that must be visible first, `tap` = control to tap before the shot, `run` = page hook. */
const SCENES = [
  { name: 'fight', q: 'hud=fight&stage=loot', wait: 1400 },
  { name: 'fight-synergy-callout', q: 'hud=fight&stage=synergy,announce_region', until: '.rdh-callout:not([hidden])', wait: 350 },
  { name: 'fight-solo', q: 'hud=fight&role=solo', wait: 1200 },
  { name: 'fight-partner-offscreen', q: 'hud=fight&away=1', wait: 1200 },
  { name: 'boss', q: 'hud=boss', wait: 1200 },
  { name: 'boss-intro-announcement', q: 'hud=boss&stage=announce_boss', wait: 1100 },
  { name: 'challenge', q: 'hud=challenge', wait: 1200 },
  { name: 'downed', q: 'hud=downed', wait: 1200 },
  { name: 'partner-downed-revive', q: 'hud=partner_downed', wait: 1200 },
  { name: 'doors', q: 'hud=doors', wait: 1200 },
  { name: 'dialog-line', q: 'hud=dialog_line', wait: 2600 },
  { name: 'dialog-choices', q: 'hud=dialog', wait: 1200 },
  { name: 'cutscene-title', q: 'hud=cutscene', until: '.rdg-cut__title:not([hidden])', wait: 900 },
  { name: 'boon-choice', q: 'hud=boon', wait: 1200 },
  { name: 'shop', q: 'hud=shop&panel=shop', wait: 1400 },
  { name: 'event', q: 'hud=event', wait: 1200 },
  { name: 'event-result', q: 'hud=event_result', wait: 1200 },
  { name: 'results', q: 'hud=results', wait: 1200 },
  { name: 'failed', q: 'hud=failed', wait: 1200 },
  { name: 'reconnect-host', q: 'hud=reconnect', wait: 1500 },
  { name: 'pause', q: 'hud=fight&panel=pause', wait: 1300 },
  { name: 'pause-options', q: 'hud=fight&panel=hud_options', wait: 1300 },
  { name: 'hub', q: 'hud=hub&role=solo', wait: 1400 },
  { name: 'hub-hint-move', q: 'hud=hub&role=solo&hints=move', until: '.rdg-coach:not([hidden]) .rdg-coach__text', wait: 500 },
  { name: 'hint-attack', q: 'hud=fight&role=solo&hints=attack', until: '.rdg-coach:not([hidden]) .rdg-coach__text', wait: 500 },
  { name: 'hint-soul', q: 'hud=fight&hints=soul', until: '.rdg-coach:not([hidden]) .rdg-coach__text', wait: 500 },
  { name: 'ability-name', q: 'hud=fight&role=solo&names=1', until: '.rdh-act__label:not([hidden])', wait: 500 },
  { name: 'signals-floats', q: 'hud=fight&stage=floats', until: '.rdh-float:not([hidden]) .rdh-float__text', wait: 150 },
  { name: 'signals-denied', q: 'hud=fight&stage=denied_skill,denied_boon,denied_soul,partner', wait: 1000 },
  { name: 'signals-crowded', q: 'hud=fight&stage=crowd,denied_boon,cold,partner', wait: 3200 },
  { name: 'signals-elite-eclipse', q: 'hud=fight&stage=eclipse,elite', wait: 1300 },
  { name: 'signals-boss-gravity', q: 'hud=boss&stage=gravity,stagger', wait: 1300 },
  { name: 'signals-boss-open', q: 'hud=boss&stage=open', wait: 1000 },
  { name: 'signals-finds', q: 'hud=fight&stage=finds,storm', wait: 1500 },
  { name: 'signals-emotes', q: 'hud=fight&stage=emotes', wait: 900 },
  { name: 'signals-emote-menu', q: 'hud=fight', tap: '.rdh-buttons button[aria-label="Zurufen"]', wait: 900 },
  { name: 'signals-lesson', q: 'hud=fight&stage=denied_skill&lessons=1', wait: 1400 },
  { name: 'layout-editor', q: 'hud=fight&editor=1', wait: 1400 },
  { name: 'left-handed', q: 'hud=fight&left=1&stage=loot', wait: 1400 },
  { name: 'fixed-joystick-custom-layout', q: 'hud=fight&fixed=1&layout=custom', wait: 1200 },
];

const FIT_SCENES = new Set(['fight', 'fight-solo', 'boss', 'challenge', 'hub', 'left-handed', 'signals-denied', 'signals-crowded', 'signals-elite-eclipse', 'signals-boss-gravity', 'signals-boss-open']);

/** Runs in the browser: every visible touch control answers on at least `min` px (its box plus the ::before slop). */
function auditControls(min) {
  const out = [];
  for (const el of document.querySelectorAll('.rdi-btn, .rdi-edit__ctl')) {
    const style = getComputedStyle(el);
    if (style.visibility === 'hidden' || style.display === 'none') continue;
    const r = el.getBoundingClientRect();
    const slop = Math.max(0, -parseFloat(getComputedStyle(el, el.classList.contains('rdi-btn') ? '::before' : '::after').left) || 0);
    if (r.width + 2 * slop + 0.5 < min || r.height + 2 * slop + 0.5 < min) out.push({ control: el.dataset.control, w: r.width, h: r.height, slop });
    if (r.left < -1 || r.top < -1 || r.right > innerWidth + 1 || r.bottom > innerHeight + 1) out.push({ control: el.dataset.control, offscreen: [r.left, r.top, r.right, r.bottom].map(Math.round) });
  }
  return out;
}

/**
 * Runs in the browser: every visible HUD group sits inside the safe area, no two groups overlap, and (while
 * fighting) none reaches into the middle 55 % × 55 % of the safe area.
 */
function auditFit([l, r, b, centre]) {
  const groups = ['.rdh-frame--self', '.rdh-frame--partner', '.rdh-boss', '.rdh-info', '.rdh-buttons', '.rdh-conn', '.rdh-chips', '.rdh-soul', '.rdh-prompt', ...Array.from(document.querySelectorAll('.rdi-btn')).map((e) => `.rdi-btn[data-control="${e.dataset.control}"]`)];
  const out = [];
  const boxes = [];
  const visible = (e) => {
    for (let n = e; n && n !== document.body; n = n.parentElement) {
      const s = getComputedStyle(n);
      if (s.display === 'none' || s.visibility === 'hidden' || Number(s.opacity) < 0.05) return false;
    }
    return true;
  };
  for (const sel of groups) {
    const el = document.querySelector(sel);
    if (!el || !visible(el)) continue;
    // union of what is actually drawn: leaves (text, icons, bars), not stretched containers
    const leaves = sel.startsWith('.rdi') ? [el] : Array.from(el.querySelectorAll('svg, .rdh-bar, .rd-num, span, .rdh-objective, .rdh-crest, .rdh-soul__disc')).filter((e) => visible(e) && e.getBoundingClientRect().width > 0);
    if (!leaves.length) continue;
    const rs = leaves.map((e) => e.getBoundingClientRect());
    const box = { sel, l: Math.min(...rs.map((q) => q.left)), t: Math.min(...rs.map((q) => q.top)), r: Math.max(...rs.map((q) => q.right)), b: Math.max(...rs.map((q) => q.bottom)) };
    boxes.push(box);
    const rect = [box.l, box.t, box.r, box.b].map(Math.round);
    if (box.l < l - 0.5 || box.r > innerWidth - r + 0.5 || box.t < -0.5 || box.b > innerHeight - b + 0.5) out.push({ sel, outsideSafeArea: rect });
    if (centre) {
      const cx = l + (innerWidth - l - r) / 2;
      const cy = (innerHeight - b) / 2;
      const hw = (innerWidth - l - r) * 0.275;
      const hh = (innerHeight - b) * 0.275;
      // round buttons: corner distance, everything else: each drawn part (rows of a group differ in length)
      const mx = (box.l + box.r) / 2;
      const my = (box.t + box.b) / 2;
      const inside = sel.startsWith('.rdi') ? Math.hypot(Math.max(0, Math.abs(mx - cx) - hw), Math.max(0, Math.abs(my - cy) - hh)) < (box.r - box.l) / 2 - 0.5 : rs.some((q) => q.right > cx - hw && q.left < cx + hw && q.bottom > cy - hh && q.top < cy + hh);
      if (inside && !sel.includes('interact')) out.push({ sel, reachesIntoCentre: rect });
    }
  }
  for (let i = 0; i < boxes.length; i++)
    for (let j = i + 1; j < boxes.length; j++) {
      const p = boxes[i];
      const q = boxes[j];
      if (p.sel.startsWith('.rdi') && q.sel.startsWith('.rdi')) continue; // see auditOverlap (round)
      if (p.l < q.r - 1 && q.l < p.r - 1 && p.t < q.b - 1 && q.t < p.b - 1) out.push({ overlap: [p.sel, q.sel], a: [p.l, p.t, p.r, p.b].map(Math.round), b: [q.l, q.t, q.r, q.b].map(Math.round) });
    }
  return out;
}

/** Runs in the browser: touch controls of the default layout must not overlap each other. */
function auditOverlap() {
  const els = Array.from(document.querySelectorAll('.rdi-btn')).filter((el) => getComputedStyle(el).visibility !== 'hidden');
  const out = [];
  for (let i = 0; i < els.length; i++) {
    for (let j = i + 1; j < els.length; j++) {
      const a = els[i].getBoundingClientRect();
      const b = els[j].getBoundingClientRect();
      const d = Math.hypot(a.left + a.width / 2 - b.left - b.width / 2, a.top + a.height / 2 - b.top - b.height / 2) - (a.width + b.width) / 2;
      if (d < 6) out.push({ a: els[i].dataset.control, b: els[j].dataset.control, gap: Math.round(d * 10) / 10 });
    }
  }
  return out;
}

async function startServer() {
  if (process.env.HUD_BASE_URL) return { url: process.env.HUD_BASE_URL, stop: () => undefined };
  const proc = spawn('npx', ['vite', '--config', 'src/ui/harness/hud/vite.hud.config.ts', '--port', String(PORT), '--strictPort'], { cwd: root, stdio: ['ignore', 'pipe', 'pipe'], env: { ...process.env, HUD_E2E: '1' } });
  let log = '';
  proc.stdout.on('data', (d) => (log += d));
  proc.stderr.on('data', (d) => (log += d));
  const url = `http://localhost:${PORT}`;
  for (let i = 0; i < 80; i++) {
    await new Promise((r) => setTimeout(r, 250));
    if (proc.exitCode !== null) throw new Error(`vite exited early:\n${log}`);
    try {
      const res = await fetch(`${url}/ui-harness.html`);
      if (res.ok) return { url, stop: () => proc.kill('SIGTERM') };
    } catch {
      // not up yet
    }
  }
  proc.kill('SIGTERM');
  throw new Error(`vite did not start:\n${log}`);
}

const problems = [];
const note = (vp, scene, kind, detail) => problems.push({ viewport: vp, scene, kind, detail });

async function open(browser, base, vp, query) {
  const context = await browser.newContext({ viewport: { width: vp.width, height: vp.height }, deviceScaleFactor: 3, isMobile: true, hasTouch: true });
  const page = await context.newPage();
  const errors = [];
  page.on('console', (m) => {
    if (m.type() === 'error') errors.push(m.text());
  });
  page.on('pageerror', (e) => errors.push(`pageerror: ${e.message}`));
  await page.goto(`${base}/ui-harness.html?${query}${vp.safe ? `&safe=${vp.safe}` : ''}`, { waitUntil: 'load' });
  await page.waitForFunction(() => !!window.__hud && !!document.querySelector('.rdh'), null, { timeout: 20000 });
  return { context, page, errors };
}

async function shots(browser, base, vp) {
  mkdirSync(resolve(outDir, vp.name), { recursive: true });
  for (const scene of SCENES) {
    const { context, page, errors } = await open(browser, base, vp, scene.q);
    try {
      if (scene.until) await page.waitForSelector(scene.until, { state: 'visible', timeout: 25000 });
      await page.waitForTimeout(scene.wait ?? 1200);
      if (scene.tap) {
        await page.tap(scene.tap);
        await page.waitForTimeout(300);
      }
      await page.screenshot({ path: resolve(outDir, vp.name, `${scene.name}.png`) });
      for (const t of await page.evaluate(auditTouchTargets, MIN_TARGET)) note(vp.name, scene.name, 'touch-target', t);
      for (const t of await page.evaluate(auditControls, MIN_TARGET)) note(vp.name, scene.name, 'control', t);
      for (const t of await page.evaluate(auditLayout)) note(vp.name, scene.name, t.kind, t);
      if (scene.name === 'fight') for (const t of await page.evaluate(auditOverlap)) note(vp.name, scene.name, 'overlap', t);
      if (FIT_SCENES.has(scene.name)) {
        const [l = 0, r = 0, b = 0] = vp.safe.split(',').map(Number);
        for (const t of await page.evaluate(auditFit, [l, r, b, scene.name !== 'hub'])) note(vp.name, scene.name, 'fit', t);
      }
    } catch (err) {
      note(vp.name, scene.name, 'exception', String(err));
    }
    for (const e of errors) note(vp.name, scene.name, 'console', e);
    await context.close();
  }
}

/** Rotation, browser toolbar and notch side: after every change the HUD must fit again without a reload. */
async function rotation(browser, base) {
  const vp = { name: 'rotation', width: 852, height: 393, safe: '59,0,21' };
  const { context, page, errors } = await open(browser, base, vp, 'hud=fight');
  const check = async (label, w, h, safe) => {
    await page.setViewportSize({ width: w, height: h });
    await page.evaluate(([l, r, b]) => {
      const s = document.documentElement.style;
      s.setProperty('--rd-safe-l', `${l}px`);
      s.setProperty('--rd-safe-r', `${r}px`);
      s.setProperty('--rd-safe-b', `${b}px`);
      window.dispatchEvent(new Event('orientationchange'));
    }, safe);
    await page.waitForTimeout(900);
    for (const t of await page.evaluate(auditFit, [...safe, true])) note('rotation', label, 'fit', t);
    const m = await page.evaluate(() => {
      const c = document.querySelector('.rdg-canvas__el').getBoundingClientRect();
      return { scale: Number(document.querySelector('.rdg-game').style.getPropertyValue('--rd-hud')), canvas: [c.left, c.top, c.width, c.height], scroll: [scrollX, scrollY, document.documentElement.scrollHeight] };
    });
    const want = Math.max(0.72, Math.min(1.15, h / 393, w / 760));
    if (Math.abs(m.scale - want) > 0.002) note('rotation', label, 'scale', `${m.scale}, expected ${want}`);
    if (Math.abs(m.canvas[2] - w) > 1 || Math.abs(m.canvas[3] - h) > 1 || m.canvas[0] !== 0 || m.canvas[1] !== 0) note('rotation', label, 'canvas', m.canvas);
    if (m.scroll[0] !== 0 || m.scroll[1] !== 0 || m.scroll[2] > h) note('rotation', label, 'scroll', m.scroll);
  };
  try {
    await page.waitForTimeout(600);
    await check('notch left', 852, 393, [59, 0, 21]);
    await check('notch right', 852, 393, [0, 59, 21]);
    await page.setViewportSize({ width: 393, height: 852 }); // portrait in between
    await page.waitForTimeout(300);
    await check('back to landscape', 852, 393, [59, 59, 21]);
    await check('toolbar shown', 734, 343, [0, 0, 0]);
    await check('toolbar hidden', 734, 376, [0, 0, 0]);
    await check('smallest', 667, 331, [0, 0, 0]);
  } catch (err) {
    note('rotation', '-', 'exception', String(err));
  }
  for (const e of errors) note('rotation', '-', 'console', e);
  await context.close();
}

/** Real multi-touch through the DevTools protocol: joystick + attack + dash at the same time, cancel, idle writes. */
async function interaction(browser, base, vp) {
  const { context, page, errors } = await open(browser, base, vp, 'hud=fight');
  const fail = (kind, detail) => note(vp.name, 'interaction', kind, detail);
  try {
    await page.waitForTimeout(700);
    const cdp = await context.newCDPSession(page);
    const centre = async (sel) => {
      const b = await page.locator(sel).boundingBox();
      return { x: b.x + b.width / 2, y: b.y + b.height / 2 };
    };
    const attack = await centre('.rdi-btn[data-control="attack"]');
    const dash = await centre('.rdi-btn[data-control="dash"]');
    const skill = await centre('.rdi-btn[data-control="skill1"]');
    const stick = { x: vp.width * 0.2, y: vp.height * 0.6 };
    const touch = (type, points) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: points.map((p, i) => ({ x: p.x, y: p.y, id: p.id ?? i, radiusX: 8, radiusY: 8, force: 1 })) });
    const state = () => page.evaluate(() => ({ ...window.__hud.game.seen, input: { ...window.__hud.game.input }, commands: window.__hud.game.commands.map((c) => ({ ...c })), stickActive: document.querySelector('.rdi-stick').classList.contains('is-active'), attackDown: document.querySelector('.rdi-btn[data-control="attack"]').classList.contains('is-down') }));

    // 1. thumb on the left: the floating joystick appears where it lands
    await touch('touchStart', [{ ...stick, id: 1 }]);
    await page.waitForTimeout(120);
    let s = await state();
    if (!s.stickActive) fail('joystick', 'floating joystick did not activate where the thumb landed');
    // 2. drag right past the rim while a second finger holds attack
    await touch('touchMove', [{ x: stick.x + 90, y: stick.y, id: 1 }]);
    await touch('touchStart', [{ x: stick.x + 90, y: stick.y, id: 1 }, { ...attack, id: 2 }]);
    await page.waitForTimeout(250);
    s = await state();
    if (!(s.input.mx > 0.9)) fail('joystick', `expected full deflection to the right, got mx=${s.input.mx}`);
    if (!(s.input.buttons & 1)) fail('multi-touch', 'attack not held while the joystick is active');
    if (!s.moveWhileAttack) fail('multi-touch', 'movement and attack were never sampled in the same frame');
    if (!s.attackDown) fail('multi-touch', 'attack button shows no pressed state');
    await page.screenshot({ path: resolve(outDir, vp.name, 'touch-joystick-and-attack.png') });
    // 3. third finger taps dash: exactly one cast command, the other two stay held
    await touch('touchStart', [{ x: stick.x + 90, y: stick.y, id: 1 }, { ...attack, id: 2 }, { ...dash, id: 3 }]);
    await page.waitForTimeout(60);
    // (CDP: a point missing from the next touchMove list is lifted; touchEnd itself takes no points)
    await touch('touchMove', [{ x: stick.x + 90, y: stick.y, id: 1 }, { ...attack, id: 2 }]);
    await page.waitForTimeout(200);
    s = await state();
    const casts = s.commands.filter((c) => c.c === 'cast' && c.slot === 4);
    if (casts.length !== 1) fail('multi-touch', `expected exactly one dash cast, got ${casts.length}`);
    if (!(s.input.mx > 0.9) || !(s.input.buttons & 1)) fail('multi-touch', 'releasing the third finger released the others');
    // 4. reverse direction: the base followed the thumb, so a short way back is enough
    await touch('touchMove', [{ x: stick.x + 30, y: stick.y, id: 1 }, { ...attack, id: 2 }]);
    // (polled: a loaded machine renders few frames per second)
    await page.waitForFunction(() => window.__hud.game.input.mx < -0.2, null, { timeout: 5000 }).catch(() => undefined);
    s = await state();
    if (!(s.input.mx < -0.2)) fail('joystick', `follow mode: expected movement to the left after reversing, got mx=${s.input.mx}`);
    // 5. the system cancels the touches: nothing may stick
    await touch('touchCancel', []);
    await page.waitForFunction(() => window.__hud.game.input.buttons === 0 && window.__hud.game.input.mx === 0, null, { timeout: 5000 }).catch(() => undefined);
    s = await state();
    if (s.input.mx !== 0 || s.input.my !== 0 || s.input.buttons !== 0) fail('cancel', `input stuck after touchcancel: ${JSON.stringify(s.input)}`);
    if (s.stickActive || s.attackDown) fail('cancel', 'pressed visuals stuck after touchcancel');
    // 6. drag on a skill button = manual aim (aim arrow), cast with a direction on release
    await touch('touchStart', [{ ...skill, id: 5 }]);
    await touch('touchMove', [{ x: skill.x - 50, y: skill.y - 50, id: 5 }]);
    await page.waitForTimeout(200);
    const aimVisible = await page.evaluate(() => !document.querySelector('.rdh-aim').hidden);
    if (!aimVisible) fail('aim', 'no aim indicator while dragging a skill button');
    await page.screenshot({ path: resolve(outDir, vp.name, 'touch-manual-aim.png') });
    await touch('touchEnd', []);
    await page.waitForTimeout(150);
    s = await state();
    const aimed = s.commands.find((c) => c.c === 'cast' && c.slot === 1);
    if (!aimed || !(aimed.ax < -0.5) || !(aimed.ay < -0.5)) fail('aim', `expected an aimed cast up-left, got ${JSON.stringify(aimed)}`);
    // 7. a touch in the right half never starts the joystick
    await touch('touchStart', [{ x: vp.width * 0.6, y: vp.height * 0.5, id: 6 }]);
    await page.waitForTimeout(100);
    s = await state();
    if (s.stickActive) fail('joystick', 'a touch outside the left 45 % started the joystick');
    await touch('touchEnd', []);
    // 8. pause button opens the pause menu, input is blocked, resume works
    await page.tap('.rdh-buttons button[aria-label="Pause"]');
    await page.waitForTimeout(450);
    const paused = await page.evaluate(() => ({ panel: window.__hud.ui.topPanel, paused: window.__hud.game.paused, enabled: window.__hud.gameUi.screen.input.enabled }));
    if (paused.panel !== 'pause' || !paused.paused || paused.enabled) fail('pause', JSON.stringify(paused));
    await page.tap('.rdg-pause button:has-text("Fortsetzen")');
    await page.waitForTimeout(450);
    const resumed = await page.evaluate(() => ({ panel: window.__hud.ui.topPanel, paused: window.__hud.game.paused, enabled: window.__hud.gameUi.screen.input.enabled }));
    if (resumed.panel !== null || resumed.paused || !resumed.enabled) fail('pause', `resume: ${JSON.stringify(resumed)}`);
  } catch (err) {
    fail('exception', String(err));
  }
  for (const e of errors) note(vp.name, 'interaction', 'console', e);
  await context.close();

  // idle HUD: with the world frozen the per-frame path must not write to the DOM
  const idle = await open(browser, base, vp, 'hud=doors&freeze=1&role=solo');
  try {
    // the world stands still and every line that fades after a while has faded
    await idle.page.waitForSelector('.rdh-objective.is-faded', { state: 'attached', timeout: 60000 });
    await idle.page.waitForTimeout(800);
    const writes = await idle.page.evaluate(async () => {
      const before = window.__hud.domStats.writes;
      let mutations = 0;
      const mo = new MutationObserver((l) => (mutations += l.length));
      mo.observe(document.querySelector('.rdg-game'), { subtree: true, childList: true, attributes: true, characterData: true });
      await new Promise((r) => setTimeout(r, 1500));
      mo.disconnect();
      return { cells: window.__hud.domStats.writes - before, mutations };
    });
    if (writes.cells > 0 || writes.mutations > 0) note(vp.name, 'idle', 'dom-writes', writes);
  } catch (err) {
    note(vp.name, 'idle', 'exception', String(err));
  }
  for (const e of idle.errors) note(vp.name, 'idle', 'console', e);
  await idle.context.close();

  // layout editor: drag a control with a real touch, the stored layout changes and the game applies it live
  const ed = await open(browser, base, vp, 'hud=fight&editor=1');
  try {
    await ed.page.waitForSelector('.rdi-edit', { state: 'visible', timeout: 10000 });
    await ed.page.waitForTimeout(400);
    const cdp = await ed.context.newCDPSession(ed.page);
    const b = await ed.page.locator('.rdi-edit__ctl[data-control="ultimate"]').boundingBox();
    const from = { x: b.x + b.width / 2, y: b.y + b.height / 2 };
    const to = { x: vp.width * 0.5, y: vp.height * 0.55 };
    const touch = (type, points) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: points.map((p) => ({ x: p.x, y: p.y, id: 1, radiusX: 8, radiusY: 8, force: 1 })) });
    await touch('touchStart', [from]);
    await touch('touchMove', [{ x: (from.x + to.x) / 2, y: (from.y + to.y) / 2 }]);
    await touch('touchMove', [to]);
    await touch('touchEnd', []);
    await ed.page.waitForTimeout(300);
    await ed.page.screenshot({ path: resolve(outDir, vp.name, 'layout-editor-dragged.png') });
    const stored = await ed.page.evaluate(() => window.__hud.ctx.profile.profile.settings.controls.layout.ultimate ?? null);
    if (!stored || Math.abs(stored.x - 0.5) > 0.12) note(vp.name, 'editor', 'drag', `stored entry ${JSON.stringify(stored)}`);
    await ed.page.tap('.rdi-edit__btn--primary');
    await ed.page.waitForTimeout(400);
    const live = await ed.page.evaluate(() => {
      const r = document.querySelector('.rdi-btn[data-control="ultimate"]').getBoundingClientRect();
      return { open: !!document.querySelector('.rdi-edit'), x: r.left + r.width / 2, y: r.top + r.height / 2 };
    });
    if (live.open) note(vp.name, 'editor', 'close', 'editor still open after "Fertig"');
    if (Math.abs(live.x - to.x) > 12 || Math.abs(live.y - to.y) > 12) note(vp.name, 'editor', 'live-apply', `control at ${JSON.stringify(live)}, expected ${JSON.stringify(to)}`);
  } catch (err) {
    note(vp.name, 'editor', 'exception', String(err));
  }
  for (const e of ed.errors) note(vp.name, 'editor', 'console', e);
  await ed.context.close();
}

const server = await startServer();
const browser = await chromium.launch();
try {
  await rotation(browser, server.url);
  for (const vp of VIEWPORTS) {
    await shots(browser, server.url, vp);
    await interaction(browser, server.url, vp);
    console.log(`[hud-e2e] ${vp.name}: ${SCENES.length} scenes + interaction run`);
  }
} finally {
  await browser.close();
  server.stop();
}
mkdirSync(outDir, { recursive: true });
writeFileSync(resolve(outDir, 'report.json'), JSON.stringify({ viewports: VIEWPORTS.map((v) => v.name), scenes: SCENES.map((s) => s.name), problems }, null, 2));
if (problems.length) {
  console.error(`[hud-e2e] ${problems.length} problem(s):`);
  for (const p of problems.slice(0, 60)) console.error(`  ${p.viewport} · ${p.scene} · ${p.kind}: ${typeof p.detail === 'string' ? p.detail : JSON.stringify(p.detail)}`);
  process.exit(1);
}
console.log(`[hud-e2e] OK – ${VIEWPORTS.length * (SCENES.length + 3)} screenshots in ${outDir}`);
