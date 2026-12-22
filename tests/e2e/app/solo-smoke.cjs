/**
 * Solo smoke test against a running dev/preview server: title → main → class select → hub → first room.
 * Usage: node tests/e2e/app/solo-smoke.cjs [baseUrl]
 */
const { chromium } = require('playwright');
const fs = require('fs');
const path = require('path');

const BASE = process.argv[2] || 'http://localhost:5300/';
const OUT = path.join(__dirname, '..', 'artifacts', 'app');
fs.mkdirSync(OUT, { recursive: true });

(async () => {
  const browser = await chromium.launch();
  const ctx = await browser.newContext({ viewport: { width: 852, height: 393 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true });
  const page = await ctx.newPage();
  const errors = [];
  let failed = false;
  page.on('console', (m) => {
    // render warnings mean that a room fell back to the plain stand-in environment: not good enough to ship
    if (m.type() === 'error' || (m.type() === 'warning' && m.text().startsWith('[render]'))) errors.push(m.text());
  });
  page.on('pageerror', (e) => errors.push('PAGEERROR ' + e.message + '\n' + (e.stack || '').split('\n').slice(0, 6).join('\n')));
  const shot = async (name) => page.screenshot({ path: path.join(OUT, name + '.png') });
  const step = async (label, fn) => {
    try {
      await fn();
      console.log('ok   ', label);
    } catch (e) {
      console.log('FAIL ', label, '-', String(e.message).split('\n')[0]);
      await shot('fail-' + label.replace(/\W+/g, '_'));
      throw e;
    }
  };
  try {
    await step('load', async () => {
      await page.goto(BASE, { waitUntil: 'load' });
      await page.waitForFunction(() => !!window.__rde, null, { timeout: 60000 });
    });
    await page.waitForTimeout(800);
    await shot('01-title');
    await step('title tap', async () => {
      await page.touchscreen.tap(426, 200);
      await page.waitForFunction(() => window.__rde.app.ui.current === 'main', null, { timeout: 30000 });
    });
    await page.waitForTimeout(500);
    await shot('02-main');
    await step('solo', async () => {
      await page.getByText('Allein aufbrechen', { exact: false }).first().tap();
      await page.waitForTimeout(1200);
    });
    await shot('03-after-solo');
    console.log('screen:', await page.evaluate(() => window.__rde.app.ui.current));
    await step('pick class', async () => {
      if ((await page.evaluate(() => window.__rde.app.ui.current)) !== 'game') {
        await page.getByText(/Allein aufbrechen/i).last().tap({ timeout: 30000 });
      }
      await page.waitForFunction(() => window.__rde.app.ui.current === 'game', null, { timeout: 45000 });
    });
    await page.waitForTimeout(4000);
    await shot('04-hub');
    const info = await page.evaluate(() => {
      const g = window.__rde.app.game;
      return { role: g.role, scene: g.run.scene, phase: g.run.phase, hp: g.hud.hp, maxHp: g.hud.maxHp, layout: g.layout && { w: g.layout.w, h: g.layout.h, scene: g.layout.scene }, stats: window.__rde.app.renderer.stats() };
    });
    console.log(JSON.stringify(info));
    await step('expedition room is drawn and runs', async () => {
      await page.evaluate(() => window.__rde.app.game.requestExpedition({ regionId: 'fluesterwald', expeditionId: 'fw_exp1', difficulty: 'wanderer', modifiers: [], seed: 7, ngPlus: false }));
      await page.waitForFunction(() => window.__rde.app.game.run.scene !== 'hub', null, { timeout: 15000 });
      await page.waitForFunction(() => !window.__rde.app.renderer.buildingRoom && window.__rde.app.renderer.stats().drawCalls > 12 && window.__rde.app.game.run.expedition.time > 0.2, null, { timeout: 45000 });
    });
    await page.waitForTimeout(1500);
    await shot('05-expedition');
  } catch (e) {
    console.log('ABORT', String(e.message).split('\n')[0]);
    failed = true;
  }
  console.log('errors:', errors.length);
  for (const e of errors.slice(0, 12)) console.log('  ', e.slice(0, 600));
  await browser.close();
  // non-zero exit lets the deploy workflow keep the previous playable version online
  if (failed || errors.length > 0) process.exit(1);
})();
