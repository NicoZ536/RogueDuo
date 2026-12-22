/**
 * The first chapter from an empty save, in the finished app: title, class, prologue, refuge, portal, the expeditions
 * of the Flüsterwald, the reports to Ilm – until the Aschelande stand open.
 *
 * With thumbs only (touches on what is visible): menus, joystick and interact button in the refuge, the whole portal,
 * the summary after an expedition, the walk to Ilm. Inside the rooms the bot of the unit tests presses the inputs.
 * SHORTENED through the developer handle window.__rde, and printed as such: inside expeditions the clock runs faster
 * (extra steps of the same session), enemies lose health over time, the hero is kept healthy, scenes are skipped. Rooms, doors, bosses, rewards and quests are the shipped game.
 *
 * Usage: node tests/e2e/app/first-campaign.cjs [baseUrl] [--expeditions 3] [--minutes 40]
 */
const { chromium } = require('playwright');
const { rolldown } = require('rolldown');
const fs = require('fs');
const path = require('path');
const { PHONE, WAIT, openApp, screen, tap, look, readOn, walkTo, interact, mark } = require('./hands.cjs');

const arg = (name, dflt) => (process.argv.includes('--' + name) ? process.argv[process.argv.indexOf('--' + name) + 1] : dflt);
const BASE = process.argv[2] && !process.argv[2].startsWith('--') ? process.argv[2] : 'http://localhost:5300/';
const EXPEDITIONS = Number(arg('expeditions', 3));
const END = Date.now() + Number(arg('minutes', 40)) * 60000;
const OUT = path.join(__dirname, '..', 'artifacts', 'campaign');
fs.mkdirSync(OUT, { recursive: true });

const t0 = Date.now();
const say = (...a) => console.log(String(Math.round((Date.now() - t0) / 1000)).padStart(4) + ' s', ...a);
const done = (page) => page.evaluate(() => ({ ...window.__rde.ctx.profile.profile.campaign.quests }));

/** Up to the portal and through its steps, with every button a player has to press. */
async function depart(page, shot, exp, region = 'fluesterwald') {
  await walkTo(page, await mark(page, 'hub_portal'), 2.4);
  await interact(page);
  await page.waitForFunction(() => window.__rde.app.ui.topPanel === 'portal', null, { timeout: 30000 });
  await page.waitForTimeout(500);
  await shot(`portal-${exp}`);
  await page.locator(`.rdx-region[data-id=${region}]`).tap();
  await tap(page, 'Weiter');
  await page.locator(`[data-id=${exp}]`).first().tap();
  await tap(page, 'Weiter');
  // difficulty and modifiers stay as offered
  for (let i = 0; i < 3 && !(await page.locator('[data-role=depart]').count()); i++) {
    await tap(page, 'Weiter');
    await page.waitForTimeout(400);
  }
  await shot(`portal-${exp}-aufbruch`);
  await page.locator('[data-role=depart]').tap();
  await page.waitForFunction(() => window.__rde.app.game.run.scene !== 'hub', null, { timeout: WAIT });
  await page.waitForFunction(() => !window.__rde.app.renderer.buildingRoom && window.__rde.app.game.run.expedition.time > 0.2, null, { timeout: WAIT });
}

/** The bot plays the expedition; the developer handle shortens the fights. */
async function play(page, shot, exp) {
  await page.evaluate(() => {
    const g = window.__rde.app.game;
    const bot = window.__playBot(g, false);
    // time lapse: a software renderer draws a few pictures per second, the session would crawl along with them
    const update = g.update.bind(g);
    const over = () => g.run.phase === 'results' || g.run.phase === 'failed';
    g.update = (dt) => {
      for (let i = 0; i < 10 && !window.__rde.app.renderer.buildingRoom && !over(); i++) {
        bot.bot.tickOnce();
        update(1 / 30);
      }
      const frame = update(dt);
      if (over()) bot.stop(); // the summary is confirmed by hand
      return frame;
    };
    const help = setInterval(() => {
      const w = g.sim.world;
      for (const a of w.actors) {
        if (a.team === 0) a.hp = a.downed ? a.hp : a.maxHp;
        else if (a.alive && !a.passive && g.run.phase !== 'boss_intro') a.hp = Math.max(1, Math.min(a.hp, a.hp - a.maxHp * (a.maxHp > 1500 ? 0.03 : 0.12)));
      }
    }, 250);
    window.__stopBot = () => (clearInterval(help), (g.update = update), bot.stop(), bot.bot.gaveUp);
  });
  let last = '';
  let moved = Date.now();
  for (;;) {
    const s = await page.evaluate(() => {
      const r = window.__rde.app.game.run;
      return { phase: r.phase, key: `${r.expedition?.roomIndex} ${r.expedition?.roomType} ${r.phase}${r.cutscene ? ' ' + r.cutscene : ''}${r.boss ? ' boss phase ' + r.boss.phase : ''}`, room: `${r.expedition?.roomIndex} ${r.expedition?.roomType}` };
    });
    if (s.phase === 'results' || s.phase === 'failed') break;
    if (s.key !== last) {
      if (!last.startsWith(s.room)) {
        say(`      room ${s.room}`);
        await page.waitForFunction(() => !window.__rde.app.renderer.buildingRoom, null, { timeout: WAIT });
        await page.waitForTimeout(300);
        await shot(`${exp}-room-${s.room.replace(' ', '-')}`);
      }
      last = s.key;
      moved = Date.now();
    }
    if (Date.now() - moved > 240000 || Date.now() > END) throw new Error('stands still in ' + s.key);
    await page.waitForTimeout(500);
  }
  const gaveUp = await page.evaluate(() => window.__stopBot());
  if (gaveUp.length) say('      out of reach for the bot: ' + gaveUp.join('; '));
  const failed = await page.evaluate(() => window.__rde.app.game.run.phase === 'failed');
  if (failed) throw new Error(`${exp} failed`);
  await page.locator('.rdg-res').waitFor({ state: 'visible', timeout: 60000 });
  await page.waitForTimeout(600);
  await shot(`${exp}-ergebnis`);
  await tap(page, 'Bereit');
  await page.waitForFunction(() => window.__rde.app.game.run.scene === 'hub' && window.__rde.app.game.layout?.scene === 'hub' && !window.__rde.app.renderer.buildingRoom, null, { timeout: WAIT });
}

(async () => {
  const bundle = await rolldown({ input: path.join(__dirname, '..', 'play', 'bot-entry.ts'), logLevel: 'silent' });
  const bot = (await bundle.generate({ format: 'iife' })).output[0].code;
  const browser = await chromium.launch();
  const errors = [];
  let page;
  let n = 0;
  const shot = (name) => page.screenshot({ path: path.join(OUT, `${String(++n).padStart(2, '0')}-${name}.png`) }).catch(() => undefined);
  try {
    page = await openApp(await browser.newContext(PHONE), BASE, 'app', errors);
    if (Object.values(await done(page)).some((q) => q.state === 'done') || (await page.evaluate(() => window.__rde.ctx.profile.profile.campaign.flags.some((f) => /^(story_|exp_)/.test(f))))) throw new Error('this is not a new save');
    await shot('hauptmenue');
    await tap(page, /Allein aufbrechen/);
    await screen(page, 'class_select');
    await page.waitForTimeout(500);
    await shot('klassenwahl');
    await tap(page, 'Allein aufbrechen');
    await screen(page, 'game');
    await page.waitForFunction(() => window.__rde.app.game.run.cutscene !== null, null, { timeout: WAIT });
    await page.waitForTimeout(2500);
    await shot('prolog');
    say('ok    new save, class chosen, prologue plays');
    const seen = await readOn(page);
    await shot('zuflucht');
    say('ok    refuge after ' + seen.join(', '));

    await page.evaluate(bot);
    // no graphics card here: the lowest preset keeps the software renderer from slowing the clock down
    await page.evaluate(() => window.__rde.ctx.profile.updateSettings((st) => void (st.graphics.preset = 'low')));
    say('note  from here on expeditions are shortened through window.__rde (clock runs faster, enemies lose health, hero stays healthy, scenes skipped; lowest graphics preset)');
    for (let i = 1; i <= EXPEDITIONS; i++) {
      const exp = `fw_exp${i}`;
      const quest = `mq_fw_${i}`;
      if (await page.evaluate(() => window.__rde.ctx.profile.profile.campaign.flags.includes('region_aschelande_unlocked'))) throw new Error('the Aschelande are open too early');
      await depart(page, shot, exp);
      say(`ok    ${exp}: through the portal into the first room`);
      await play(page, shot, exp);
      say(`ok    ${exp}: finished, summary confirmed, back in the refuge`);
      await readOn(page);
      if ((await done(page))[quest]?.state !== 'done') {
        // on his far side: right between the two the portal is the nearer thing to touch
        const ilm = await mark(page, 'npc_ilm');
        await walkTo(page, { x: ilm.x + 1.1, y: ilm.y + 0.6 }, 0.5);
        const offer = await page.evaluate(() => window.__rde.app.game.hud.interact?.prompt ?? '');
        if (!offer.includes('Ilm')) throw new Error(`next to Ilm the button offers '${offer}'`);
        await shot(`${quest}-ilm`);
        await interact(page);
        await page.waitForTimeout(1200);
        await shot(`${quest}-gespraech`);
        await readOn(page);
      }
      const q = (await done(page))[quest];
      if (q?.state !== 'done') throw new Error(`${quest} is not handed in: ${JSON.stringify(q)}`);
      const level = await page.evaluate(() => window.__rde.app.game.run.players[0].level);
      say(`ok    ${quest}: handed in, hero level ${level}`);
      if (Date.now() > END) throw new Error('out of time');
    }
    if (EXPEDITIONS >= 3) {
      await walkTo(page, await mark(page, 'hub_portal'), 2.4);
      await interact(page);
      const card = page.locator('.rdx-region[data-id=aschelande]');
      await card.waitFor({ timeout: 30000 });
      await card.tap();
      await page.waitForTimeout(500);
      await shot('aschelande-offen');
      if ((await card.getAttribute('class')).includes('locked')) throw new Error('the Aschelande are still sealed');
      await tap(page, 'Weiter');
      await page.locator('[data-id=al_exp1]').waitFor({ timeout: 10000 });
      say('ok    the Aschelande stand open in the portal, first expedition on offer');
    }
    console.log('RESULT ok');
  } catch (e) {
    console.log('ABORT', String(e.message).split('\n').slice(0, 3).join(' | '));
    if (page) {
      console.log(JSON.stringify(await look(page).catch(() => null)));
      await shot('abbruch');
    }
    process.exitCode = 1;
  }
  console.log('errors:', errors.length);
  for (const e of errors.slice(0, 10)) console.log('  ', e.slice(0, 500));
  if (errors.length) process.exitCode = 1;
  await browser.close();
})();
