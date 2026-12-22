/**
 * Offline mode end to end through the real UI: connect two pages with the two-way code exchange, start a session, kill
 * the connection for good and bring the running session back by repeating the exchange.
 * The codes travel through copy / paste (the clipboard is shared by the test; everything else is the real app).
 * Usage: node tests/e2e/app/offline-rejoin.cjs [baseUrl]
 */
const { chromium } = require('playwright');
const fs = require('fs');
const path = require('path');

const BASE = process.argv[2] || 'http://localhost:5300/';
const OUT = path.join(__dirname, '..', 'artifacts', 'app');
fs.mkdirSync(OUT, { recursive: true });

let clipboard = '';
async function open(ctx, name, errors) {
  const page = await ctx.newPage();
  page.on('pageerror', (e) => errors.push(name + ' PAGEERROR ' + e.message));
  await page.goto(BASE, { waitUntil: 'load' });
  await page.waitForFunction(() => !!window.__rde, null, { timeout: 60000 });
  await page.touchscreen.tap(426, 200);
  await page.waitForFunction(() => window.__rde.app.ui.current === 'main', null, { timeout: 30000 });
  await page.evaluate(() => window.__rde.ctx.profile.update('campaign', (p) => void p.campaign.flags.push('story_prolog_seen')));
  return page;
}
const tap = (page, label) => page.getByRole('button', { name: label, exact: true }).first().click({ timeout: 40000 });
const link = (page, state) => page.waitForFunction((s) => window.__rde.app.game && window.__rde.app.game.session.state.link === s, state, { timeout: 40000 });

(async () => {
  const browser = await chromium.launch();
  const ctx = await browser.newContext({ viewport: { width: 852, height: 393 }, isMobile: true, hasTouch: true });
  await ctx.exposeFunction('__clipWrite', (t) => void (clipboard = t));
  await ctx.exposeFunction('__clipRead', () => clipboard);
  await ctx.addInitScript(() => Object.defineProperty(navigator, 'clipboard', { value: { writeText: (t) => window.__clipWrite(t), readText: () => window.__clipRead() } }));
  const errors = [];
  let host, client;
  try {
    [host, client] = await Promise.all([open(ctx, 'host', errors), open(ctx, 'client', errors)]);
    await host.evaluate(() => window.__rde.ctx.navigate('lobby_host', { offline: true }));
    await tap(host, 'Code kopieren');
    await client.evaluate(() => window.__rde.ctx.navigate('lobby_join', { offline: true }));
    await tap(client, 'Angebot einfügen');
    await tap(client, 'Code kopieren');
    await tap(host, 'Antwort scannen');
    await tap(host, 'Antwort einfügen');
    await Promise.all([host, client].map((p) => p.waitForFunction(() => window.__rde.app.ui.current === 'lobby_room', null, { timeout: 40000 })));
    console.log('ok    connected by code exchange');

    for (const p of [client, host]) {
      await tap(p, 'Bereit');
      await tap(p, 'Diese Klasse wählen'); // the first start asks for the class
    }
    await host.screenshot({ path: path.join(OUT, '29-offline-room.png') });
    for (const p of [client, host]) if (await p.getByRole('button', { name: 'Bereit', exact: true }).count()) await tap(p, 'Bereit');
    await host.getByRole('button', { name: /aufbrechen/i }).first().click({ timeout: 40000 });
    await Promise.all([host, client].map((p) => p.waitForFunction(() => window.__rde.app.ui.current === 'game', null, { timeout: 40000 })));
    await Promise.all([link(host, 'connected'), link(client, 'connected')]);
    await client.waitForFunction(() => window.__rde.app.game.layout !== null, null, { timeout: 40000 });
    console.log('ok    session running');

    // gone for good: both transports die, there is no signaling that could bring them back
    for (const p of [host, client]) await p.evaluate(() => window.__rde.app.game.session.debugAbortLink());
    await Promise.all([link(host, 'reconnecting'), link(client, 'reconnecting')]);
    const before = await host.evaluate(() => window.__rde.app.game.run.scene);
    await client.screenshot({ path: path.join(OUT, '30-offline-lost.png') });
    await tap(host, 'Per QR neu verbinden');
    await tap(host, 'Code kopieren');
    await host.screenshot({ path: path.join(OUT, '31-offline-offer.png') });
    await tap(client, 'Per QR neu verbinden');
    await tap(client, 'Code einfügen');
    await tap(client, 'Code kopieren');
    await client.screenshot({ path: path.join(OUT, '32-offline-answer.png') });
    await tap(host, 'Antwort scannen');
    await tap(host, 'Code einfügen');
    await Promise.all([link(host, 'connected'), link(client, 'connected')]);
    await Promise.all([host, client].map((p) => p.waitForFunction(() => !document.querySelector('.rdg-requr') && document.querySelector('.rdh-reconnect').hidden, null, { timeout: 20000 })));
    const after = await client.evaluate(() => ({ scene: window.__rde.app.game.run.scene, paused: window.__rde.app.game.run.paused }));
    if (after.scene !== before) throw new Error('the session did not continue: ' + JSON.stringify(after));
    console.log('RESULT ok', JSON.stringify(after));
  } catch (e) {
    console.log('ABORT', String(e.message).split('\n').slice(0, 3).join(' | '));
    if (host) await host.screenshot({ path: path.join(OUT, '39-host-abort.png') }).catch(() => undefined);
    if (client) await client.screenshot({ path: path.join(OUT, '39-client-abort.png') }).catch(() => undefined);
    process.exitCode = 1;
  }
  for (const e of errors) console.log(e);
  if (errors.length) process.exitCode = 1;
  await browser.close();
})();
