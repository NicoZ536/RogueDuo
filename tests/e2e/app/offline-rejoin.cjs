/**
 * Offline mode end to end through the real UI: connect two pages with the two-way code exchange, start a session, kill
 * the connection for good and bring the running session back by repeating the exchange – also when the exchange starts
 * after the normal reconnect window, and for a partner who had to restart the app.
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
    await client.waitForFunction(() => !!window.__rde.app.game?.layout, null, { timeout: 40000 });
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
    console.log('ok    resumed', JSON.stringify(after));

    const playing = () =>
      Promise.all([
        link(host, 'connected'),
        link(client, 'connected'),
        host.waitForFunction(() => window.__rde.app.game.run.players[1]?.connected && window.__rde.app.game.partnerHud !== null, null, { timeout: 40000 }),
        client.waitForFunction(() => !!window.__rde.app.game?.layout, null, { timeout: 40000 }),
      ]);
    /** The host starts a new exchange from the pause menu (it plays alone, the reconnect overlay is gone). */
    const offerFromPause = async () => {
      await host.evaluate(() => void window.__rde.app.ui.openPanel('pause'));
      await tap(host, 'Partner per QR zurückholen');
      await tap(host, 'Code kopieren');
    };
    const takeAnswer = async () => {
      await tap(host, 'Antwort scannen');
      await tap(host, 'Code einfügen');
    };

    // the guest looks for the new code in time, the host only shows it after its own window has elapsed
    for (const p of [host, client]) await p.evaluate(() => window.__rde.app.game.session.debugAbortLink());
    await Promise.all([link(host, 'reconnecting'), link(client, 'reconnecting')]);
    await tap(client, 'Per QR neu verbinden');
    // a page that freezes under load gets half of its window back each time: allow for more than the 60 s
    const lost = Date.now();
    while ((await host.evaluate(() => window.__rde.app.game.session.state.link)) !== 'idle') {
      const w = await host.evaluate(() => { const s = window.__rde.app.game.session; return { sinceLoss: Math.round((performance.now() - s.lossAt) / 1000), hold: Math.round((s.exchangeUntil - performance.now()) / 1000), freezes: s.state.log.filter((l) => l.includes('angehalten')).length }; });
      if (Date.now() - lost > 170000) throw new Error('the host window does not end ' + JSON.stringify(w));
      console.log('      window', Math.round((Date.now() - lost) / 1000), JSON.stringify(w));
      await host.waitForTimeout(10000);
    }
    await host.waitForTimeout(3000);
    if ((await client.evaluate(() => window.__rde.app.game?.session.state.link)) !== 'reconnecting') throw new Error('the guest was thrown out while scanning');
    await offerFromPause();
    await tap(client, 'Code einfügen');
    await tap(client, 'Code kopieren');
    await takeAnswer();
    await playing();
    await host.evaluate(() => window.__rde.app.ui.closeAllPanels());
    console.log('ok    late exchange resumes the session');

    // the guest's app was closed by the system and starts again
    await client.evaluate(() => void (window.__rde.app.game.session.close = () => undefined));
    await client.close();
    await link(host, 'reconnecting');
    await tap(host, 'Per QR neu verbinden');
    await tap(host, 'Code kopieren');
    client = await open(ctx, 'client2', errors);
    await client.evaluate(() => window.__rde.ctx.navigate('lobby_join', { offline: true }));
    await tap(client, 'Angebot einfügen');
    await tap(client, 'Code kopieren');
    await takeAnswer();
    await playing();
    await host.screenshot({ path: path.join(OUT, '33-offline-restarted.png') });
    console.log('RESULT ok');
  } catch (e) {
    for (const [n, p] of [['host', host], ['client', client]]) {
      const st = await p?.evaluate(() => { const s = window.__rde.app.game?.session; return s && { link: s.state.link, error: s.state.error, phase: s.phase, log: s.state.log.slice(-8) }; }).catch((x) => String(x));
      console.log(n, JSON.stringify(st));
    }
    console.log('ABORT', String(e.message).split('\n').slice(0, 3).join(' | '));
    if (host) await host.screenshot({ path: path.join(OUT, '39-host-abort.png') }).catch(() => undefined);
    if (client) await client.screenshot({ path: path.join(OUT, '39-client-abort.png') }).catch(() => undefined);
    process.exitCode = 1;
  }
  for (const e of errors) console.log(e);
  if (errors.length) process.exitCode = 1;
  await browser.close();
})();
