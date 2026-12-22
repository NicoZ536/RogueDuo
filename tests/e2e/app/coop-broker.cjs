/**
 * Co-op of two devices in the finished app: two browser contexts (no shared storage), found through a real MQTT broker
 * on this machine and joined by a real RTCPeerConnection. Everything by touch: lobby, typed code, ready, class, prologue,
 * portal vote. Then the partner falls and is helped up: both screens must show the hero bent over the other.
 * SHORTENED through window.__rde, and printed as such: how the partner falls (an enemy is not needed for that).
 * Usage: node tests/e2e/app/coop-broker.cjs [baseUrl]
 */
const { chromium } = require('playwright');
const fs = require('fs');
const path = require('path');
const { PHONE, WAIT, openApp, screen, tap, look, readOn, walkTo, interact, mark } = require('./hands.cjs');

const BASE = process.argv[2] || 'http://localhost:5300/';
const OUT = path.join(__dirname, '..', 'artifacts', 'coop');
fs.mkdirSync(OUT, { recursive: true });
/** Pose of hero `index` in the picture of this phone. */
const animOf = (page, index) =>
  page.evaluate((i) => {
    const f = window.__rde.app.lastFrame;
    for (let k = 0; f && k < f.count; k++) if (f.ents[k].kind === 0 && f.ents[k].extra === i) return window.__anims[f.ents[k].anim];
    return '';
  }, index);

(async () => {
  const { startBroker } = await import('../net/lib.mjs');
  const broker = await startBroker();
  const browser = await chromium.launch();
  const errors = [];
  let host, guest;
  const shot = (page, name) => page.screenshot({ path: path.join(OUT, name + '.png') }).catch(() => undefined);
  /** One phone: own storage; the network settings of the app name the local broker (the service worker would hide them). */
  const phone = async (name) => {
    const ctx = await browser.newContext({ ...PHONE, serviceWorkers: 'block' });
    await ctx.route('**/config/network.json', (r) => r.fulfill({ json: { mqttBrokers: [broker.url], iceServers: [] } }));
    return openApp(ctx, BASE, name, errors);
  };
  try {
    host = await phone('host');
    guest = await phone('guest');
    await tap(host, /^Lobby erstellen/);
    await host.waitForFunction(() => /\w{3}-\w{3}/.test(document.querySelector('.rd-lobby__code')?.textContent ?? ''), null, { timeout: WAIT });
    const code = await host.evaluate(() => window.__rde.ctx.lobby.ticket.code);
    await shot(host, '01-lobby');
    await tap(guest, /^Lobby beitreten/);
    await screen(guest, 'lobby_join');
    await guest.locator('.rd-codeinput').fill(code);
    await tap(guest, 'Beitreten');
    await tap(host, 'Annehmen');
    await Promise.all([screen(host, 'lobby_room'), screen(guest, 'lobby_room')]);
    if (!broker.published.length) throw new Error('nothing went through the broker');
    if (broker.published.some((m) => m.text.includes(code))) throw new Error('the code travels in the clear');
    console.log(`ok    two devices met through the local broker (${broker.published.length} messages, code never in the clear)`);

    for (const p of [guest, host]) {
      await tap(p, 'Bereit');
      const pick = p.getByRole('button', { name: 'Diese Klasse wählen' });
      if (await pick.waitFor({ timeout: 8000 }).then(() => true, () => false)) {
        if (p === guest) await p.getByText('Arkanistin').first().tap();
        await pick.tap();
        await screen(p, 'lobby_room');
        await tap(p, 'Bereit');
      }
    }
    await shot(host, '02-raum');
    await tap(host, /aufbrechen$/i);
    await Promise.all([screen(host, 'game'), screen(guest, 'game')]);
    await Promise.all([host, guest].map((p) => p.waitForFunction(() => window.__rde.app.game.run.cutscene !== null, null, { timeout: WAIT })));
    console.log('ok    both play, both see the prologue');
    await Promise.all([readOn(host), readOn(guest)]);
    await Promise.all([host, guest].map((p) => p.waitForFunction(() => window.__rde.app.game.layout?.scene === 'hub' && !window.__rde.app.renderer.buildingRoom, null, { timeout: WAIT })));
    await shot(host, '03-zuflucht-host');
    await shot(guest, '03-zuflucht-gast');

    const before = await guest.evaluate(() => { const f = window.__rde.app.lastFrame; for (let i = 0; i < f.count; i++) if (f.ents[i].kind === 0 && f.ents[i].extra === 0) return { x: f.ents[i].x, y: f.ents[i].y }; });
    await walkTo(host, await mark(host, 'hub_portal'), 2.4);
    await guest.waitForFunction((b) => { const f = window.__rde.app.lastFrame; for (let i = 0; i < f.count; i++) if (f.ents[i].kind === 0 && f.ents[i].extra === 0) return Math.hypot(f.ents[i].x - b.x, f.ents[i].y - b.y) > 2; }, before, { timeout: 30000 });
    console.log('ok    the guest sees the host walk to the portal');
    await interact(host);
    await host.waitForFunction(() => window.__rde.app.ui.topPanel === 'portal', null, { timeout: 30000 });
    for (let i = 0; i < 5 && !(await host.locator('[data-role=depart]').count()); i++) {
      if (i === 1) await host.locator('[data-id=fw_exp1]').first().tap();
      await tap(host, 'Weiter');
      await host.waitForTimeout(400);
    }
    await host.locator('[data-role=depart]').tap();
    await tap(guest, 'Öffnen'); // the note about the partner's proposal
    await shot(guest, '04-vorschlag-gast');
    await guest.locator('[data-role=confirm]').tap({ timeout: WAIT });
    const inRoom = () => window.__rde.app.game.run.scene === 'fluesterwald' && window.__rde.app.game.layout?.scene === 'fluesterwald' && !window.__rde.app.renderer.buildingRoom && window.__rde.app.game.run.expedition.time > 0.2;
    await Promise.all([host, guest].map((p) => p.waitForFunction(inRoom, null, { timeout: WAIT })));
    console.log('ok    proposal confirmed on the other phone, both stand in the first room');
    await Promise.all([readOn(host), readOn(guest)]);
    await host.waitForTimeout(1500);

    // the partner falls, the host helps
    console.log("note  the partner's fall is staged through window.__rde");
    await host.evaluate(() => {
      const sim = window.__rde.app.game.sim;
      const [a, b] = sim.world.players.map((p) => p.actor);
      b.x = a.x + 1;
      b.y = a.y;
      window.__fall(sim, 1);
    });
    const button = host.locator('.rdi-btn[data-control=interact]');
    await button.waitFor({ state: 'visible', timeout: 20000 });
    const holding = interact(host, 9000);
    const helps = (pose) => guest.waitForFunction((want) => { const f = window.__rde.app.lastFrame; for (let k = 0; f && k < f.count; k++) if (f.ents[k].kind === 0 && f.ents[k].extra === 0) return (window.__anims[f.ents[k].anim] === 'interact') === want; }, pose, { timeout: 20000 });
    await helps(true);
    await guest.waitForTimeout(500);
    const pose = [await animOf(host, 0), await animOf(guest, 0), await animOf(guest, 1)];
    await Promise.all([shot(host, '05-wiederbeleben-host'), shot(guest, '05-wiederbeleben-gast')]);
    await host.waitForFunction(() => !window.__rde.app.game.sim.world.players[1].actor.downed, null, { timeout: 30000 });
    await holding;
    console.log(`ok    helped up by holding the button; helper on both screens: ${pose[0]} / ${pose[1]}, partner: ${pose[2]}`);
    if (pose[0] !== 'interact' || pose[1] !== 'interact') throw new Error('the helper is not shown at work');
    await helps(false);
    console.log('ok    the pose ends with the revive');
    console.log('RESULT ok');
  } catch (e) {
    console.log('ABORT', String(e.message).split('\n').slice(0, 4).join(' | '));
    for (const [n, p] of [['host', host], ['guest', guest]]) {
      if (!p) continue;
      console.log(n, JSON.stringify(await look(p).catch(() => p.evaluate(() => window.__rde.app.ui.current).catch(() => null))));
      await shot(p, `99-${n}-abbruch`);
    }
    process.exitCode = 1;
  }
  console.log('errors:', errors.length);
  for (const e of errors.slice(0, 10)) console.log('  ', e.slice(0, 500));
  if (errors.length) process.exitCode = 1;
  await browser.close();
  await broker.close();
})();
