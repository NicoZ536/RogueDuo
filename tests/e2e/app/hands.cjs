/**
 * Helper (not a test): eyes and thumbs of a player for the app scripts. Everything goes through what is visible –
 * touches on the joystick, the interact button and labelled buttons; the page is only read to know where things are.
 */
const { rolldown } = require('rolldown');
const path = require('path');

const PHONE = { viewport: { width: 852, height: 393 }, deviceScaleFactor: 1, isMobile: true, hasTouch: true };
const WAIT = Number(process.env.E2E_WAIT ?? 120000);

let helpers = null;
/** Adds the helpers of page-entry.ts to an opened page. */
async function inject(page) {
  helpers ??= rolldown({ input: path.join(__dirname, 'page-entry.ts'), logLevel: 'silent' }).then((b) => b.generate({ format: 'iife' })).then((r) => r.output[0].code);
  await page.evaluate(await helpers);
}

/** Opens the app and taps the title away. */
async function openApp(ctx, base, name, errors) {
  const page = await ctx.newPage();
  page.on('console', (m) => (m.type() === 'error' || m.text().startsWith('[render]')) && errors.push(`${name} console: ${m.text()}`));
  page.on('pageerror', (e) => errors.push(`${name} PAGEERROR ${e.message}\n${(e.stack || '').split('\n').slice(0, 5).join('\n')}`));
  await page.goto(base, { waitUntil: 'load' });
  await page.waitForFunction(() => !!window.__rde, null, { timeout: WAIT });
  await inject(page);
  await page.touchscreen.tap(426, 200);
  await screen(page, 'main');
  return page;
}
const screen = (page, id) => page.waitForFunction((s) => window.__rde.app.ui.current === s, id, { timeout: WAIT });
/** Taps the first visible button with this label. */
const tap = (page, label) => page.getByRole('button', { name: label }).filter({ visible: true }).first().tap({ timeout: WAIT });

/** Where the own hero is, and what the game waits for. */
const look = (page) =>
  page.evaluate(() => {
    const g = window.__rde.app.game;
    const f = window.__rde.app.lastFrame;
    const id = g.localPlayer;
    let me = null;
    if (f) for (let i = 0; i < f.count; i++) if (f.ents[i].kind === 0 && f.ents[i].extra === id) me = { x: f.ents[i].x, y: f.ents[i].y };
    const r = g.run;
    return { me, scene: r.scene, phase: r.phase, cutscene: r.cutscene ?? '', dialog: r.dialog ? r.dialog.id : '', room: r.expedition?.roomIndex ?? -1, layout: g.layout?.scene ?? '', building: window.__rde.app.renderer.buildingRoom };
  });

/** Reads on: taps the picture until no scene and no conversation is left. Decisions take the first answer. */
async function readOn(page, seconds = 240) {
  const end = Date.now() + seconds * 1000;
  const seen = new Set();
  for (let quiet = 0; quiet < 3; ) {
    if (Date.now() > end) throw new Error('the scene does not end: ' + JSON.stringify(await look(page)));
    const s = await look(page);
    if (s.cutscene) seen.add(s.cutscene);
    if (s.dialog) seen.add(s.dialog);
    if (!s.cutscene && !s.dialog) quiet++;
    else {
      quiet = 0;
      const choice = page.locator('.rdg-dialog__choices button, .rdg-choice').filter({ visible: true }).first();
      if (await choice.count()) await choice.tap({ timeout: 3000 }).catch(() => undefined);
      else await page.touchscreen.tap(426, 330);
    }
    await page.waitForTimeout(600);
  }
  return [...seen];
}

/** Thumb on the joystick until the hero stands within `reach` metres of the goal. */
async function walkTo(page, goal, reach = 1, seconds = 90) {
  const cdp = await page.context().newCDPSession(page);
  const base = { x: 150, y: 270 };
  const touch = (type, x, y) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: type === 'touchEnd' ? [] : [{ x, y, id: 1 }] });
  const end = Date.now() + seconds * 1000;
  let way = [];
  let planned = 0;
  await touch('touchStart', base.x, base.y);
  try {
    for (;;) {
      const s = await look(page);
      if (Math.hypot(goal.x - s.me.x, goal.y - s.me.y) <= reach) return;
      if (Date.now() > end) throw new Error(`cannot walk to ${JSON.stringify(goal)}: ${JSON.stringify(s)}`);
      if (!way.length || Date.now() - planned > 2500) {
        way = await page.evaluate(([from, to]) => window.__way(window.__rde.app.game.layout, from, to), [s.me, goal]);
        planned = Date.now();
      }
      while (way.length > 1 && Math.hypot(way[0].x - s.me.x, way[0].y - s.me.y) < 0.7) way.shift();
      const next = way.length > 1 ? way[0] : goal;
      const a = Math.atan2(next.y - s.me.y, next.x - s.me.x);
      await touch('touchMove', base.x + Math.cos(a) * 60, base.y + Math.sin(a) * 60);
      await page.waitForTimeout(80);
    }
  } finally {
    await touch('touchEnd');
    await cdp.detach();
  }
}

/** Presses the interact button that appears next to things (long enough for things that must be held). */
async function interact(page, ms = 120) {
  const b = page.locator('.rdi-btn[data-control=interact]');
  await b.waitFor({ state: 'visible', timeout: 20000 });
  const r = await b.boundingBox();
  const cdp = await page.context().newCDPSession(page);
  const at = { x: r.x + r.width / 2, y: r.y + r.height / 2, id: 2 };
  await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [at] });
  await page.waitForTimeout(ms);
  await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
  await cdp.detach();
}

/** Position of a mark of the room (layout tag). */
const mark = (page, tag) => page.evaluate((t) => ({ ...window.__rde.app.game.layout.tags[t] }), tag);

module.exports = { PHONE, WAIT, openApp, screen, tap, look, readOn, walkTo, interact, mark };
