/**
 * Real service-worker update: serves build A, opens the app, swaps in build B and checks that the page moves to
 * build B on its own. Usage: node tests/e2e/app/auto-update.cjs <distA> <distB> [revisit]
 * 'revisit' reloads once first, so the page is controlled by the service worker (every visit but the first).
 */
const { chromium } = require('playwright');
const http = require('http');
const fs = require('fs');
const path = require('path');
const [a, b, revisit] = process.argv.slice(2);
let root = a;
const types = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.webmanifest': 'application/manifest+json', '.png': 'image/png', '.svg': 'image/svg+xml', '.woff2': 'font/woff2', '.woff': 'font/woff' };
const server = http.createServer((req, res) => {
  const rel = decodeURIComponent(req.url.split('?')[0]).replace(/^\/RogueDuo\//, '') || 'index.html';
  const file = path.join(root, rel);
  if (!file.startsWith(root) || !fs.existsSync(file) || fs.statSync(file).isDirectory()) return res.writeHead(404).end();
  res.writeHead(200, { 'content-type': types[path.extname(file)] || 'application/octet-stream', 'cache-control': 'max-age=600' });
  fs.createReadStream(file).pipe(res);
});
(async () => {
  await new Promise((r) => server.listen(0, r));
  const url = `http://localhost:${server.address().port}/RogueDuo/`;
  const browser = await chromium.launch();
  const page = await (await browser.newContext({ viewport: { width: 852, height: 393 }, hasTouch: true, isMobile: true })).newPage();
  const version = () => page.evaluate(() => window.__rde?.ctx.version ?? '');
  let ok = false;
  try {
    await page.goto(url);
    await page.waitForFunction(() => !!window.__rde, null, { timeout: 60000 });
    await page.evaluate(() => navigator.serviceWorker.ready.then(() => true));
    if (revisit) {
      await page.reload();
      await page.waitForFunction(() => !!window.__rde && !!navigator.serviceWorker.controller, null, { timeout: 60000 });
    }
    const before = await version();
    root = b;
    // a running session must not be interrupted
    await page.evaluate(() => window.__rde.ctx.startSolo('vernichter'));
    await page.evaluate(() => navigator.serviceWorker.getRegistration().then((r) => r.update()));
    await page.waitForFunction(() => navigator.serviceWorker.getRegistration().then((r) => !!r.waiting), null, { timeout: 30000 });
    await page.waitForTimeout(2500);
    const during = await version();
    console.log('before', before, '| during session', during, '| still in game', await page.evaluate(() => window.__rde.app.ui.current));
    await page.evaluate(() => window.__rde.app.game.leave('left'));
    await page.waitForFunction((v) => window.__rde && window.__rde.ctx.version !== v, before, { timeout: 25000 });
    console.log('after', await version());
    ok = during === before;
  } catch (e) {
    console.log('FAIL', String(e.message).split('\n')[0], '| version', await version().catch(() => '?'));
  }
  await browser.close();
  server.close();
  process.exit(ok ? 0 : 1);
})();
