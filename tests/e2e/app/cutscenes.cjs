/**
 * Figures act in cutscenes (finished app): plays six scenes, reads from the renderer's stage who holds which pose and
 * who walks, takes a picture of every pose, and checks that nothing of it is left when the scene is over.
 * The rooms are reached through the developer handle window.__rde (straight to the finale, the enemy is felled there);
 * the scenes themselves run as in the game and are read on by tapping.
 * Usage: node tests/e2e/app/cutscenes.cjs [baseUrl] [--only prolog,vr_exp1]
 */
const { chromium } = require('playwright');
const fs = require('fs');
const path = require('path');
const { PHONE, WAIT, openApp, screen, look } = require('./hands.cjs');

const BASE = process.argv[2] && !process.argv[2].startsWith('--') ? process.argv[2] : 'http://localhost:5300/';
const ONLY = process.argv.includes('--only') ? process.argv[process.argv.indexOf('--only') + 1] : '';
const OUT = path.join(__dirname, '..', 'artifacts', 'cutscenes');
fs.mkdirSync(OUT, { recursive: true });

/** `poses`: what must be seen, in this order. '*' = played by a stand-in, '>' = the figure really walks. */
const SCENES = [
  { id: 'cs_prolog', poses: ['p1:downed', 'p1:revive'] },
  { id: 'cs_boss_waldhueter_intro', region: 'fluesterwald', exp: 'fw_exp3', poses: ['boss:spawn'] },
  { id: 'cs_boss_waldhueter_death', region: 'fluesterwald', exp: 'fw_exp3', fell: true, poses: ['boss*:downed'] },
  { id: 'cs_fw_exp3_outro', region: 'fluesterwald', exp: 'fw_exp3', poses: ['p1:channel', 'p1:downed'] },
  { id: 'cs_boss_malgrath_intro', region: 'aschelande', exp: 'al_exp3', poses: ['boss>', 'boss:special1'] },
  { id: 'cs_vr_exp1_outro', region: 'versunkenes_reich', exp: 'vr_exp1', fell: true, play: true, poses: ['boss*:death', 'npc*>'] },
];

/** In the page: notes every change on the stage. */
function watch() {
  const stage = window.__rde.app.renderer.stage;
  window.__acts = [];
  const last = {};
  clearInterval(window.__watch);
  window.__watch = setInterval(() => {
    const scene = window.__rde.app.game?.run.cutscene;
    if (!scene) return;
    for (const p of stage.parts) {
      const on = p.walking || p.anim >= 0;
      const now = on ? `${p.tag}${p.standIn ? '*' : ''}${p.walking ? '>' : ':' + window.__anims[p.anim]}` : '';
      if (now && now !== last[p.tag]) window.__acts.push({ scene, now });
      last[p.tag] = now;
    }
  }, 50);
}

(async () => {
  const browser = await chromium.launch();
  const errors = [];
  let page;
  let failed = 0;
  let room = '';
  const run = () => page.evaluate(() => window.__rde.app.game.run.cutscene ?? '');
  const awaitScene = (id) => page.waitForFunction((want) => window.__rde.app.game.run.cutscene === want, id, { timeout: WAIT });
  const skip = () => page.evaluate(() => { const g = window.__rde.app.game; const r = g.run; if (r.cutscene) g.command({ c: 'cutsceneDone', id: r.cutscene }); else if (r.dialog) g.command({ c: 'dialogNext' }); });

  const played = (id) => page.evaluate((x) => window.__acts.filter((a) => a.scene === x).map((a) => a.now), id);
  /** Taps on and takes a picture of every new pose until the scene is over. */
  const film = async (s) => {
    let n = 0;
    const end = Date.now() + 240000;
    for (let quiet = 0; quiet < 3; ) {
      if (Date.now() > end) throw new Error('the scene does not end');
      const acts = await played(s.id);
      if (acts.length > n) {
        n = acts.length;
        await page.waitForTimeout(700);
        await page.screenshot({ path: path.join(OUT, `${s.id}-${n}-${acts[n - 1].replace('*', '-stellvertreter').replace('>', '-geht').replace(':', '-')}.png`) });
        continue;
      }
      const l = await look(page);
      quiet = l.cutscene === s.id || l.dialog ? 0 : quiet + 1;
      const choice = page.locator('.rdg-dialog__choices button').filter({ visible: true }).first();
      if (await choice.count()) await choice.tap({ timeout: 3000 }).catch(() => undefined);
      else await page.touchscreen.tap(426, 330); // reads on; without a conversation a tap does nothing
      await page.waitForTimeout(400);
    }
    return played(s.id);
  };
  /** Straight into the last room of an expedition; the scenes on the way there are skipped. */
  const finale = async (s) => {
    if (await page.evaluate(() => window.__rde.app.ui.current !== 'main')) {
      await page.evaluate(() => window.__rde.app.game?.leave('left'));
      await screen(page, 'main');
    }
    await page.evaluate(() => window.__rde.ctx.startSolo('vernichter'));
    await page.waitForFunction(() => window.__rde.app.ui.current === 'game' && window.__rde.app.game.layout?.scene === 'hub', null, { timeout: WAIT });
    await page.evaluate((x) => window.__rde.app.game.requestExpedition({ regionId: x.region, expeditionId: x.exp, difficulty: 'wanderer', modifiers: [], seed: 7, ngPlus: false }), s);
    await page.waitForFunction((r) => window.__rde.app.game.run.scene === r, s.region, { timeout: WAIT });
    for (let i = 0; i < 240 && !(await page.evaluate(() => { const r = window.__rde.app.game.run; return !r.cutscene && !r.dialog && r.phase === 'choice'; })); i++) {
      await skip();
      await page.waitForTimeout(300);
    }
    await page.evaluate(watch);
    // no graphics card: a boss arena can take longer to build than the game would ever wait for it (roomGate.ts)
    await page.evaluate(() => { const g = window.__rde.app.game; const update = g.update.bind(g); g.update = (dt) => update(window.__rde.app.renderer.buildingRoom ? 0 : dt); });
    await page.evaluate(() => { const g = window.__rde.app.game; const nodes = g.run.expedition.map.nodes; g.sim.scene.enterRoom(nodes.reduce((a, b) => (b.layer > a.layer ? b : a)).id); });
    room = s.exp;
  };

  try {
    page = await openApp(await browser.newContext(PHONE), BASE, 'app', errors);
    for (const s of SCENES) {
      if (ONLY && !ONLY.split(',').some((w) => s.id.includes(w))) continue;
      try {
        if (!s.region) {
          await page.evaluate(() => window.__rde.ctx.startSolo('vernichter'));
          await page.waitForFunction(() => !!window.__rde.app.game, null, { timeout: WAIT });
          await page.evaluate(watch);
        } else if (room !== s.exp) {
          await finale(s);
          if (s.fell) {
            for (let i = 0; i < 300 && !(await page.evaluate(() => window.__rde.app.game.run.phase === 'combat')); i++) {
              await skip();
              await page.waitForTimeout(300);
            }
          }
        }
        if (s.fell) {
          await page.evaluate(() => (window.__acts = []));
          // it has to be on the screen before it can fall there
          await page.waitForFunction(() => window.__rde.app.lastFrame && !window.__rde.app.renderer.buildingRoom && window.__rde.app.renderer.stage.find('boss', { x: 0, y: 0 }), null, { timeout: WAIT });
          await page.waitForTimeout(1000);
          await page.evaluate(() => window.__fell(window.__rde.app.game.sim));
        }
        if (s.play) {
          await page.waitForFunction(() => !window.__rde.app.game.sim.world.actors.some((a) => a.alive && a.team === 1), null, { timeout: WAIT });
          await page.waitForTimeout(6000); // the body has dissolved by the time the outro starts
          await page.evaluate((id) => { window.__acts = []; window.__rde.app.game.sim.scene.story.play([{ k: 'cutscene', id }], () => undefined); }, s.id);
        }
        await awaitScene(s.id);
        const acts = await film(s);
        let at = -1;
        for (const p of s.poses) {
          const i = acts.indexOf(p, at + 1);
          if (i < 0) throw new Error(`'${p}' was not played; seen: ${acts.join(' ')}`);
          at = i;
        }
        await page.waitForTimeout(1500);
        // the next scene may follow at once; nobody of this one may stay for it
        const left = await page.evaluate((id) => { const st = window.__rde.app.renderer.stage; const next = window.__rde.app.game.run.cutscene; return { active: st.active && (!next || next === id), standIns: st.parts.filter((p) => p.standIn).map((p) => p.tag) }; }, s.id);
        if (left.active || left.standIns.length) throw new Error('left on the stage: ' + JSON.stringify(left));
        await page.screenshot({ path: path.join(OUT, `${s.id}-z-danach.png`) });
        console.log('ok   ', s.id, '-', acts.join(' '), '- stage empty afterwards');
      } catch (e) {
        failed++;
        console.log('FAIL ', s.id, '-', String(e.message).split('\n')[0], '-', JSON.stringify(await look(page).catch(() => null)), await run().catch(() => ''));
        await page.screenshot({ path: path.join(OUT, `${s.id}-fehler.png`) }).catch(() => undefined);
        room = '';
      }
    }
  } catch (e) {
    failed++;
    console.log('ABORT', String(e.message).split('\n')[0]);
  }
  console.log('errors:', errors.length);
  for (const e of errors.slice(0, 10)) console.log('  ', e.slice(0, 400));
  await browser.close();
  process.exit(failed || errors.length ? 1 : 0);
})();
