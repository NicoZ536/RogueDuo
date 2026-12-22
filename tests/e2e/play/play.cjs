/**
 * Plays an expedition in the built app at iPhone 15 Pro size with the unit-test bot, takes a picture of every room
 * and phase, and reports console errors and frame statistics.
 * Usage: node tests/e2e/play/play.cjs [baseUrl] [--exp fw_exp1] [--region fluesterwald] [--class vernichter]
 *        [--seconds 240] [--out dir] [--quality low] [--power 1] [--patient]
 *        [--sharp] (full resolution, no dynamic quality) [--rooms 4] (stop after that room) [--dump] (props around the hero)
 */
const { chromium } = require('playwright');
const { rolldown } = require('rolldown');
const fs = require('fs');
const path = require('path');

const arg = (name, dflt) => {
  const i = process.argv.indexOf('--' + name);
  return i < 0 ? dflt : process.argv[i + 1];
};
const BASE = process.argv[2] && !process.argv[2].startsWith('--') ? process.argv[2] : 'http://localhost:5300/';
const EXP = arg('exp', 'fw_exp1');
const REGION = arg('region', 'fluesterwald');
const CLASS = arg('class', 'vernichter');
const SECONDS = Number(arg('seconds', 240));
const ROOMS = Number(arg('rooms', 99));
const POWER = Number(arg('power', 1));
const OUT = arg('out', path.join(__dirname, '..', 'artifacts', 'play'));
fs.mkdirSync(OUT, { recursive: true });

(async () => {
  const bundle = await rolldown({ input: path.join(__dirname, 'bot-entry.ts'), logLevel: 'silent' });
  const { output } = await bundle.generate({ format: 'iife' });
  const browser = await chromium.launch();
  const ctx = await browser.newContext({ viewport: { width: 852, height: 393 }, deviceScaleFactor: 1, isMobile: true, hasTouch: true });
  const page = await ctx.newPage();
  const errors = [];
  page.on('console', (m) => (m.type() === 'error' || m.text().startsWith('[render]')) && errors.push(m.text()));
  page.on('pageerror', (e) => errors.push('PAGEERROR ' + e.message + '\n' + (e.stack || '').split('\n').slice(0, 5).join('\n')));
  await page.goto(BASE, { waitUntil: 'load' });
  await page.waitForFunction(() => !!window.__rde, null, { timeout: 60000 });
  await page.evaluate(output[0].code);
  if (process.argv.includes('--sharp')) await page.evaluate(() => window.__rde.ctx.profile.updateSettings((st) => { st.graphics.preset = 'high'; st.graphics.dynamicResolution = false; }));
  await page.evaluate((c) => window.__rde.ctx.startSolo(c), CLASS);
  await page.waitForFunction(() => window.__rde.app.ui.current === 'game', null, { timeout: 60000 });
  await page.waitForTimeout(3000);
  await page.screenshot({ path: path.join(OUT, '00-hub.png') });
  await page.evaluate(
    ({ exp, region, power, patient }) => {
      const g = window.__rde.app.game;
      g.requestExpedition({ regionId: region, expeditionId: exp, difficulty: 'wanderer', modifiers: [], seed: 7, ngPlus: false });
      window.__bot = window.__playBot(g, patient);
      window.__log = [];
      const t0 = performance.now();
      g.on('event', (e) => {
        if (e.t === 'bossPhase' || e.t === 'announce' || e.t === 'cutscene') window.__log.push(((performance.now() - t0) / 1000).toFixed(0) + 's ' + JSON.stringify(e).slice(0, 140));
      });
      // optional: stronger hero, to see late rooms of regions above the level of a fresh profile
      if (power > 1) setInterval(() => { const a = g.sim.world.players[0]?.actor; if (a) { a.statMul[0] = a.statMul[0]; a.hp = a.maxHp; } }, 200);
    },
    { exp: EXP, region: REGION, power: POWER, patient: process.argv.includes('--patient') },
  );
  let last = '';
  let dumped = '';
  let n = 0;
  let fightShot = 0;
  const end = Date.now() + SECONDS * 1000;
  const fps = [];
  while (Date.now() < end) {
    await page.waitForTimeout(700);
    const s = await page.evaluate(() => {
      const g = window.__rde.app.game;
      if (!g) return null;
      const r = g.run;
      const st = window.__rde.app.renderer.stats();
      return { room: r.expedition?.roomIndex ?? 0, key: [r.scene, r.expedition?.roomIndex, r.expedition?.roomType, r.phase, r.dialog ? 'dialog' : '', r.cutscene ?? '', r.boss?.phase ?? ''].join('_'), phase: r.phase, scene: r.scene, hp: Math.round(g.hud.hp), left: r.enemiesLeft, st };
    });
    if (!s) break;
    fps.push(s.st.frameMs ?? s.st.fps ?? 0);
    const fight = s.phase === 'combat' && Date.now() - fightShot > 9000;
    if (s.key !== last || fight) {
      if (fight) fightShot = Date.now();
      last = s.key;
      n++;
      const name = String(n).padStart(2, '0') + '-' + s.key.replace(/[^\w-]+/g, '');
      if (n < 70) await page.screenshot({ path: path.join(OUT, name + '.png') });
      console.log(name, 'hp', s.hp, 'left', s.left, JSON.stringify(s.st).slice(0, 170));
    }
    if (process.argv.includes('--dump') && s.key !== dumped) {
      dumped = s.key;
      console.log('   props', await page.evaluate(() => {
        const g = window.__rde.app.game;
        const a = g.sim.world.players[0].actor;
        return `hero ${a.x.toFixed(1)},${a.y.toFixed(1)} theme ${g.layout.theme} ` + g.layout.props.filter((p) => Math.abs(p.x - a.x) < 9 && p.y - a.y > -3 && p.y - a.y < 9).map((p) => `${p.def}@${(p.x - a.x).toFixed(1)},${(p.y - a.y).toFixed(1)}*${(p.scale ?? 1).toFixed(1)}`).join(' ');
      }));
    }
    if (s.scene === 'hub' && n > 3) break;
    if (s.room > ROOMS) break;
  }
  console.log((await page.evaluate(() => window.__log)).join('\n'));
  console.log('gave up:', JSON.stringify(await page.evaluate(() => window.__bot.bot.gaveUp)));
  console.log('errors:', errors.length);
  for (const e of errors.slice(0, 10)) console.log('  ', e.slice(0, 500));
  await browser.close();
  process.exit(errors.length ? 1 : 0);
})();
