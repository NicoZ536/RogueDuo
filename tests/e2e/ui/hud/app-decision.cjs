/**
 * Real app, real simulation: a decision inside a story cutscene (cs_boss_waldhueter_death → dlg_dec_wald) is shown,
 * can be taken with a tap, and the rest of the scene plays afterwards; a skipped cutscene still presents it.
 *
 *   node tests/e2e/ui/hud/app-decision.cjs [baseUrl]      (needs a running dev / preview server)
 */
const { chromium } = require('playwright');
const fs = require('fs');
const path = require('path');

const BASE = process.argv[2] || 'http://localhost:5437/';
const OUT = path.join(__dirname, '..', '..', 'artifacts', 'ui', 'hud', '734x343');
fs.mkdirSync(OUT, { recursive: true });

(async () => {
  const browser = await chromium.launch();
  const ctx = await browser.newContext({ viewport: { width: 734, height: 343 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true });
  const page = await ctx.newPage();
  const errors = [];
  page.on('pageerror', (e) => errors.push(e.message));
  const shot = (n) => page.screenshot({ path: path.join(OUT, `app-${n}.png`) });
  const choices = '.rdg-dialog.is-choice:not(.is-branch) .rdg-choice:not([hidden])';
  const play = () => page.evaluate(() => window.__rde.app.game.sim.scene.story.play([{ k: 'cutscene', id: 'cs_boss_waldhueter_death' }], () => (window.__storyDone = (window.__storyDone || 0) + 1)));
  let ok = false;
  try {
    await page.goto(BASE, { waitUntil: 'load' });
    await page.waitForFunction(() => !!window.__rde, null, { timeout: 90000 });
    await page.waitForTimeout(600);
    await page.touchscreen.tap(367, 170);
    await page.waitForTimeout(700);
    await page.evaluate(() => window.__rde.ctx.startSolo('vernichter'));
    await page.waitForTimeout(1500);
    await page.evaluate(() => window.__rde.app.game.requestExpedition({ regionId: 'fluesterwald', expeditionId: 'free', difficulty: 'wanderer', modifiers: [], seed: 1, ngPlus: false }));
    await page.waitForFunction(() => window.__rde.app.game.run.expedition && window.__rde.app.game.run.phase === 'choice', null, { timeout: 60000 });
    await play();
    await page.waitForSelector('.rdg-dialog:not([hidden]) .rdg-dialog__box', { timeout: 60000 });
    await page.waitForTimeout(1200);
    await shot('cutscene-dialog');
    // tap through the lines anywhere on the screen
    for (let i = 0; i < 60 && !(await page.$(choices)); i++) {
      await page.touchscreen.tap(367, 150);
      await page.waitForTimeout(250);
    }
    await page.waitForSelector(choices, { timeout: 30000 });
    await page.waitForTimeout(400);
    await shot('cutscene-decision');
    await page.locator(choices).nth(1).tap();
    await page.waitForFunction(() => window.__rde.app.game.sim.scene.hasFlag('decision_wald_bewahren'), null, { timeout: 30000 });
    console.log('ok    decision taken inside the cutscene');
    for (let i = 0; i < 160 && !(await page.evaluate(() => window.__storyDone === 1 && !window.__rde.app.gameUi.screen.cutscene.active)); i++) {
      await page.touchscreen.tap(367, 150);
      await page.waitForTimeout(400);
    }
    const st = await page.evaluate(() => ({ done: window.__storyDone, cut: window.__rde.app.gameUi.screen.cutscene.ctl.mode, input: window.__rde.app.gameUi.screen.input.enabled }));
    if (st.done !== 1 || st.cut !== 'idle') throw new Error(`the scene did not finish: ${JSON.stringify(st)}`);
    console.log('ok    follow-up, branch and remaining steps played', JSON.stringify(st));

    await play();
    await page.waitForSelector('.rdg-cut__skip:not([hidden])', { timeout: 30000 });
    const b = await page.locator('.rdg-cut__skip').boundingBox();
    const cdp = await ctx.newCDPSession(page);
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x: b.x + b.width / 2, y: b.y + b.height / 2 }] });
    await page.waitForSelector(choices, { timeout: 30000 });
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
    console.log('ok    a skipped cutscene still presents the decision');
    ok = true;
  } catch (e) {
    await shot('decision-failed');
    console.log('FAIL ', String(e.message).split('\n')[0]);
  }
  for (const e of errors.slice(0, 5)) console.log('  page error:', e.slice(0, 300));
  await browser.close();
  if (!ok || errors.length) process.exit(1);
})();
