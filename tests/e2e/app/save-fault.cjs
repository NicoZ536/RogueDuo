/**
 * Save safety in a real browser: a launch whose IndexedDB throws or never answers must not cost the save.
 * Usage: node tests/e2e/app/save-fault.cjs [baseUrl]
 */
const { chromium } = require('playwright');
(async () => {
  const b = await chromium.launch(); const ctx = await b.newContext({ viewport: { width: 852, height: 393 } });
  const url = process.argv[2] || 'http://localhost:5300/'; let lost = 0;
  const start = async (broken) => {
    const p = await ctx.newPage();
    if (broken) await p.addInitScript((mode) => { IDBFactory.prototype.open = function (...a) { if (mode === 'throw') throw new DOMException('kaputt', 'UnknownError'); return new EventTarget(); }; }, broken);
    await p.goto(url, { waitUntil: 'load' }); await p.waitForFunction(() => !!window.__rde, null, { timeout: 60000 }); return p;
  };
  const name = (p) => p.evaluate(() => window.__rde.ctx.profile.profile.gold);
  let p = await start(); await p.evaluate(async () => { const s = window.__rde.ctx.profile; s.update('test', (x) => { x.gold = 4242; }); await s.flush?.(); }); await p.waitForTimeout(1500); await p.close();
  for (const mode of ['throw', 'hang']) {
    p = await start(mode); console.log(mode, 'gold im Notbetrieb', await name(p)); await p.waitForTimeout(1500);
    console.log('  Hinweis:', (await p.evaluate(() => document.body.innerText)).split('\n').filter((l) => /speicher|gesichert|Fortschritt/i.test(l)).slice(0, 3)); await p.close();
    p = await start(); const g = await name(p); if (g !== 4242) lost++; console.log(mode, 'danach', g, g === 4242 ? 'OK' : 'VERLOREN'); await p.close();
  }
  await b.close();
  process.exit(lost ? 1 : 0);
})().catch((e) => { console.error(e.message); process.exit(1); });
