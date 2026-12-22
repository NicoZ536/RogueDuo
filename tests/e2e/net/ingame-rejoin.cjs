/**
 * A partner whose app is closed by the system comes back into the running game: with the typed code (the host confirms
 * inside the game), through the entry in the main menu, with the join link, and from a device without a class.
 * Real UI, real WebRTC, 'local' signaling (BroadcastChannel) in one browser context.
 * Usage: node tests/e2e/net/ingame-rejoin.cjs [baseUrl]
 */
const { chromium } = require('playwright');
const fs = require('fs');
const path = require('path');

const BASE = process.argv[2] || 'http://localhost:5300/';
const OUT = path.join(__dirname, '..', 'artifacts', 'net');
fs.mkdirSync(OUT, { recursive: true });
const WAIT = 90000;

async function open(ctx, name, errors, query = '') {
  const page = await ctx.newPage();
  page.on('pageerror', (e) => errors.push(name + ' PAGEERROR ' + e.message));
  await page.goto(BASE + query, { waitUntil: 'load' });
  await page.waitForFunction(() => !!window.__rde, null, { timeout: WAIT });
  await page.evaluate(() => {
    // the lobby screens ask for the public service; stay inside this browser
    const { net, profile } = window.__rde.ctx;
    for (const k of ['host', 'join']) {
      const real = net[k].bind(net);
      net[k] = (o) => real({ ...o, signaling: 'local' });
    }
    profile.update('campaign', (p) => void p.campaign.flags.push('story_prolog_seen'));
  });
  await page.touchscreen.tap(426, 200);
  return page;
}
const tap = (page, label) => page.getByRole('button', { name: label }).first().click({ timeout: WAIT });
const screen = (page, id) => page.waitForFunction((s) => window.__rde.app.ui.current === s, id, { timeout: WAIT });
const link = (page, state) => page.waitForFunction((s) => window.__rde.app.game?.session.state.link === s, state, { timeout: WAIT });
/** Both devices play: the guest has a room, the host simulates two connected heroes in the same scene. */
async function together(host, guest, scene) {
  await screen(guest, 'game');
  await guest.waitForFunction((s) => window.__rde.app.game.layout?.scene === s && window.__rde.app.game.run.scene === s, scene, { timeout: WAIT });
  await host.waitForFunction(() => window.__rde.app.game.run.players[1]?.connected && window.__rde.app.game.partnerHud !== null && !window.__rde.app.game.run.paused, null, { timeout: WAIT });
}
/** The system discards the page: no goodbye, the connection just dies. */
async function kill(page, host) {
  await page.evaluate(() => void (window.__rde.app.game.session.close = () => undefined));
  await page.close();
  await link(host, 'reconnecting');
}

(async () => {
  const browser = await chromium.launch();
  const ctx = await browser.newContext({ viewport: { width: 852, height: 393 }, isMobile: true, hasTouch: true });
  const errors = [];
  const shot = (page, name) => page.screenshot({ path: path.join(OUT, `rejoin-${name}.png`) });
  let host, guest;
  try {
    host = await open(ctx, 'host', errors);
    await screen(host, 'main');
    guest = await open(ctx, 'guest', errors);
    await screen(guest, 'main');

    await tap(host, /^Lobby erstellen/);
    await host.waitForFunction(() => !!document.querySelector('.rd-lobby__code')?.textContent, null, { timeout: WAIT });
    const { code, url } = await host.evaluate(() => ({ code: window.__rde.ctx.lobby.ticket.code, url: window.__rde.ctx.lobby.joinUrl }));

    // a guest who changes its mind does not take the lobby with it
    await guest.evaluate((u) => window.__rde.ctx.navigate('lobby_join', { ticketText: u }), url);
    await host.waitForFunction(() => window.__rde.ctx.lobby.link === 'connecting' || window.__rde.app.ui.current === 'lobby_room', null, { timeout: WAIT, polling: 10 });
    if (await guest.evaluate(() => window.__rde.app.ui.current === 'lobby_join' && !!document.querySelector('.rd-lobby__busy button') && (document.querySelector('.rd-lobby__busy button').click(), true))) {
      await host.waitForFunction(() => window.__rde.ctx.lobby?.link === 'signaling', null, { timeout: WAIT });
      if ((await host.evaluate(() => window.__rde.app.ui.current)) !== 'lobby_host') throw new Error('the cancelled join closed the lobby');
      await shot(host, '01-lobby-stays-open');
      console.log('ok    cancelled join leaves the lobby open');
    }

    const byCode = async (page) => {
      await page.evaluate(() => window.__rde.app.ui.current !== 'lobby_join' && window.__rde.ctx.navigate('lobby_join'));
      await page.locator('.rd-codeinput').fill(code);
      await tap(page, 'Beitreten');
    };
    await byCode(guest);
    await tap(host, 'Annehmen');
    await Promise.all([screen(host, 'lobby_room'), screen(guest, 'lobby_room')]);
    for (const p of [guest, host]) {
      await tap(p, 'Bereit');
      const pick = p.getByRole('button', { name: 'Diese Klasse wählen' });
      if (await pick.waitFor({ timeout: 4000 }).then(() => true, () => false)) {
        await pick.click();
        await tap(p, 'Bereit');
      }
    }
    await tap(host, /aufbrechen$/);
    await screen(host, 'game');
    await together(host, guest, 'hub');
    await host.evaluate(() => window.__rde.app.game.requestExpedition({ regionId: 'fluesterwald', expeditionId: 'free', difficulty: 'wanderer', modifiers: [], seed: 4242, ngPlus: false }));
    await guest.waitForFunction(() => window.__rde.app.game.proposal !== null, null, { timeout: WAIT });
    await guest.evaluate(() => window.__rde.app.game.command({ c: 'ready', ready: true }));
    await together(host, guest, 'fluesterwald');
    console.log('ok    expedition running');

    // 1. typed code, confirmed inside the game
    await kill(guest, host);
    await host.locator('.rd-joinassist__offer').waitFor({ timeout: WAIT });
    await shot(host, '02-host-waits');
    await host.locator('.rd-joinassist__offer').click();
    await host.locator('.rd-joinassist__invite').waitFor({ timeout: WAIT });
    await shot(host, '03-host-code');
    guest = await open(ctx, 'guest2', errors);
    await screen(guest, 'main');
    await shot(guest, '04-guest-menu');
    await byCode(guest);
    await host.locator('.rd-joinassist__request').waitFor({ timeout: WAIT });
    await shot(host, '05-host-request');
    await tap(host, 'Annehmen');
    await together(host, guest, 'fluesterwald');
    if (await host.locator('.rd-joinassist__invite, .rd-joinassist__request').first().isVisible()) throw new Error('the join assist is still open');
    console.log('ok    back by typed code, confirmed in the game');

    // 2. main menu entry; the host goes on alone meanwhile and is asked in the middle of the fight
    await kill(guest, host);
    await tap(host, 'Allein fortsetzen');
    await host.waitForFunction(() => !window.__rde.app.game.run.paused, null, { timeout: WAIT });
    if (await host.locator('.rd-joinassist__offer').isVisible()) throw new Error('the button covers the controls during a fight');
    guest = await open(ctx, 'guest3', errors);
    await screen(guest, 'main');
    await tap(guest, /^Zurück zu deinem Partner/);
    await host.locator('.rd-joinassist__request').waitFor({ timeout: WAIT });
    await shot(host, '06-host-request-fighting');
    if (await host.locator('.rd-joinassist__request.is-center').count()) throw new Error('the request covers a running fight');
    await tap(host, 'Annehmen');
    await together(host, guest, 'fluesterwald');
    console.log('ok    back through the main menu');

    // 3. the link proves itself: no question; the pause menu shows the code
    await kill(guest, host);
    await tap(host, 'Allein fortsetzen');
    await host.waitForFunction(() => !window.__rde.app.game.run.paused, null, { timeout: WAIT });
    await host.evaluate(() => void window.__rde.app.ui.openPanel('pause'));
    await host.locator('.rd-joinassist__offer').waitFor({ timeout: WAIT });
    await shot(host, '07-host-pause');
    await host.evaluate(() => window.__rde.app.ui.closeAllPanels());
    guest = await open(ctx, 'guest4', errors, '?j=' + url.split('?j=')[1]);
    await together(host, guest, 'fluesterwald');
    console.log('ok    back by link');

    // 4. a device without a class
    await kill(guest, host);
    guest = await open(ctx, 'guest5', errors);
    await screen(guest, 'main');
    await guest.evaluate((u) => {
      const p = window.__rde.ctx.profile;
      p.update('character', (x) => void (x.activeClass = null));
      p.updateSettings((s) => void (s.gameplay.lastClass = null));
      window.__rde.ctx.navigate('lobby_join', { ticketText: u });
    }, url);
    await screen(guest, 'lobby_room');
    await guest.getByText('Das Spiel läuft bereits').waitFor({ timeout: WAIT });
    await shot(guest, '08-guest-without-class');
    await guest.locator('.rd-room__banner').getByRole('button', { name: 'Klasse wählen' }).click();
    await tap(guest, 'Diese Klasse wählen');
    await together(host, guest, 'fluesterwald');
    await shot(host, '09-together');
    console.log('ok    in by link without a class');
    console.log('RESULT ok');
  } catch (e) {
    console.log('ABORT', String(e.message).split('\n').slice(0, 8).join(' | '));
    if (host) await shot(host, '99-host-abort').catch(() => undefined);
    if (guest) await shot(guest, '99-guest-abort').catch(() => undefined);
    process.exitCode = 1;
  }
  for (const e of errors) console.log(e);
  if (errors.length) process.exitCode = 1;
  await browser.close();
})();
