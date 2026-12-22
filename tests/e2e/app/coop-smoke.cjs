/**
 * Co-op smoke test: two pages (host + client) in one browser context connect through 'local' signaling
 * (BroadcastChannel) and a real RTCPeerConnection, start a session, enter an expedition and fight.
 * Usage: node tests/e2e/app/coop-smoke.cjs [baseUrl]
 */
const { chromium } = require('playwright');
const fs = require('fs');
const path = require('path');

const BASE = process.argv[2] || 'http://localhost:5300/';
const OUT = path.join(__dirname, '..', 'artifacts', 'app');
fs.mkdirSync(OUT, { recursive: true });

async function open(ctx, name, errors) {
  const page = await ctx.newPage();
  page.on('console', (m) => {
    if (m.type() === 'error') errors.push(name + ' console: ' + m.text());
  });
  page.on('pageerror', (e) => errors.push(name + ' PAGEERROR ' + e.message + '\n' + (e.stack || '').split('\n').slice(0, 5).join('\n')));
  await page.goto(BASE, { waitUntil: 'load' });
  await page.waitForFunction(() => !!window.__rde, null, { timeout: 60000 });
  await page.touchscreen.tap(426, 200);
  await page.waitForFunction(() => window.__rde.app.ui.current === 'main');
  return page;
}

(async () => {
  const browser = await chromium.launch();
  const ctx = await browser.newContext({ viewport: { width: 852, height: 393 }, deviceScaleFactor: 1, isMobile: true, hasTouch: true });
  const errors = [];
  const results = {};
  try {
    const host = await open(ctx, 'host', errors);
    const client = await open(ctx, 'client', errors);

    // lobby: host creates, client joins with the ticket
    const ticket = await host.evaluate(async () => {
      const s = await window.__rde.ctx.net.host({ name: 'Hostin', signaling: 'local' });
      window.__session = s;
      return s.state.ticket;
    });
    console.log('ticket', ticket.code);
    await client.evaluate(async (t) => {
      const s = await window.__rde.ctx.net.join({ name: 'Gast', ticket: t, signaling: 'local' });
      window.__session = s;
      // the lobby screen normally does this: start the client game on the host's first 'scene' message
      s.on('message', (m) => {
        if (m.m === 'scene' && !window.__rde.app.game) void window.__rde.ctx.startClient(s, 'arkanistin');
      });
    }, ticket);
    await host.waitForFunction(() => window.__session.state.link === 'connected', null, { timeout: 30000 });
    await client.waitForFunction(() => window.__session.state.link === 'connected', null, { timeout: 30000 });
    results.linkStats = await host.evaluate(() => window.__session.state.stats);
    console.log('ok    connected', JSON.stringify(results.linkStats));

    // the prologue has its own test and would hold both players still here
    await host.evaluate(() => window.__rde.ctx.profile.update('campaign', (p) => void p.campaign.flags.push('story_prolog_seen')));
    await host.evaluate(() => window.__rde.ctx.startHost(window.__session, 'vernichter'));
    await host.waitForFunction(() => window.__rde.app.ui.current === 'game');
    await client.waitForFunction(() => window.__rde.app.ui.current === 'game', null, { timeout: 45000 });
    await client.waitForFunction(() => window.__rde.app.game.layout !== null, null, { timeout: 45000 });
    await host.waitForTimeout(3000);
    const state = async (p) =>
      p.evaluate(() => {
        const g = window.__rde.app.game;
        const f = window.__rde.app.lastFrame;
        const players = [];
        if (f) for (let i = 0; i < f.count; i++) if (f.ents[i].kind === 0) players.push({ id: f.ents[i].id, x: +f.ents[i].x.toFixed(2), y: +f.ents[i].y.toFixed(2) });
        return { role: g.role, scene: g.run.scene, phase: g.run.phase, players: g.run.players.map((x) => x && x.classId), hp: g.hud.hp, ents: f ? f.count : -1, playerEnts: players, partner: g.partnerHud && g.partnerHud.maxHp };
      });
    console.log('host  ', JSON.stringify(await state(host)));
    console.log('client', JSON.stringify(await state(client)));
    await host.screenshot({ path: path.join(OUT, '20-coop-host-hub.png') });
    await client.screenshot({ path: path.join(OUT, '21-coop-client-hub.png') });

    // client walks right for a second: the host must see the partner move
    const before = (await state(host)).playerEnts;
    await client.bringToFront();
    await client.keyboard.down('d');
    // hold until the host has seen a clear movement: the distance per second depends on the machine's load
    for (let i = 0; i < 40; i++) {
      await client.waitForTimeout(400);
      const now = (await state(host)).playerEnts;
      if (Math.abs((now[1]?.x ?? 0) - (before[1]?.x ?? 0)) > 1.2) break;
    }
    await client.keyboard.up('d');
    await client.waitForTimeout(400);
    const after = (await state(host)).playerEnts;
    console.log('partner moved on host:', JSON.stringify(before), '->', JSON.stringify(after));
    const clientSelf = (await state(client)).playerEnts;
    console.log('client view          :', JSON.stringify(clientSelf));
    const moved = Math.abs((after[1]?.x ?? 0) - (before[1]?.x ?? 0));
    if (moved < 1) throw new Error('the host does not see the partner move');

    // expedition proposal from the host, client readies up
    await host.evaluate(() => window.__rde.app.game.requestExpedition({ regionId: 'fluesterwald', expeditionId: 'free', difficulty: 'wanderer', modifiers: [], seed: 4242, ngPlus: false }));
    await client.waitForFunction(() => window.__rde.app.game.proposal !== null, null, { timeout: 40000 });
    console.log('ok    client sees proposal');
    await client.evaluate(() => window.__rde.app.game.command({ c: 'ready', ready: true }));
    await host.waitForFunction(() => window.__rde.app.game.run.scene === 'fluesterwald', null, { timeout: 40000 });
    await client.waitForFunction(() => window.__rde.app.game.run.scene === 'fluesterwald' && window.__rde.app.game.layout.scene === 'fluesterwald', null, { timeout: 40000 });
    console.log('ok    both in expedition');
    // the room starts once both screens show it: the partner sees both heroes and the clock runs on both devices
    const started = () => !window.__rde.app.renderer.buildingRoom && window.__rde.app.game.run.expedition.time > 0.3 && window.__rde.app.game.run.phase !== 'intro';
    await host.waitForFunction(started, null, { timeout: 40000 });
    await client.waitForFunction(started, null, { timeout: 40000 });
    console.log('ok    room runs on both devices');
    await host.bringToFront();
    await host.keyboard.down('j');
    await host.waitForTimeout(5000);
    await host.keyboard.up('j');
    console.log('host  ', JSON.stringify(await state(host)));
    console.log('client', JSON.stringify(await state(client)));
    await host.screenshot({ path: path.join(OUT, '22-coop-host-arena.png') });
    await client.bringToFront();
    await client.waitForTimeout(1500);
    await client.screenshot({ path: path.join(OUT, '23-coop-client-arena.png') });
    console.log('RESULT ok');
  } catch (e) {
    console.log('ABORT', String(e.message).split('\n')[0]);
    process.exitCode = 1;
  }
  console.log('errors:', errors.length);
  for (const e of errors.slice(0, 12)) console.log('  ', e.slice(0, 500));
  await browser.close();
})();
