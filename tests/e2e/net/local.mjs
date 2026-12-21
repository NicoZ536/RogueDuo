// (a) LOCAL signaling (BroadcastChannel): one browser context, two pages, real RTCPeerConnection.
// Usage: node tests/e2e/net/local.mjs [--no-mdns]
import { assert, createReport, launchBrowser, openHarness, settledQuality, sleep, startVite, waitState } from './lib.mjs';

export async function runLocal({ baseUrl, browser }) {
  const report = createReport('local signaling');
  const context = await browser.newContext();
  const host = await openHarness(context, baseUrl);
  const guest = await openHarness(context, baseUrl);
  let lobby;

  await report.step('host creates a lobby (code, secret, join URL, QR svg)', async () => {
    lobby = await host.evaluate(() => window.__net.host({ name: 'Brannok', signaling: 'local' }));
    assert(lobby.ok, JSON.stringify(lobby));
    assert(/^[A-HJ-NP-Z2-9]{6}$/.test(lobby.code), 'code format ' + lobby.code);
    assert(lobby.joinUrl.includes(`net-harness.html?j=${lobby.code}.${lobby.secret}`), 'join url ' + lobby.joinUrl);
    const svg = await host.evaluate(() => document.querySelector('#qr svg')?.outerHTML ?? '');
    assert(svg.includes('viewBox'), 'QR rendered');
    return `code ${lobby.code}`;
  });

  await report.step('guest joins through the join URL; both reach "connected" over real WebRTC', async () => {
    const res = await guest.evaluate((url) => window.__net.join({ name: 'Mira', text: url, signaling: 'local' }), lobby.joinUrl);
    assert(res.ok, JSON.stringify(res));
    await Promise.all([waitState(host, (s) => s.link === 'connected'), waitState(guest, (s) => s.link === 'connected')]);
    const hs = await host.evaluate(() => window.__net.state());
    const gs = await guest.evaluate(() => window.__net.state());
    assert(hs.players[1]?.name === 'Mira' && hs.players[1].connected, 'host sees guest');
    await waitState(guest, (s) => s.players[0]?.name === 'Brannok');
    assert(gs.error === null && hs.error === null, 'no errors');
    return `host log lines: ${hs.log.length}`;
  });

  await report.step('reliable channel: ordered JSON both ways incl. a 200 kB message (fragmented)', async () => {
    await host.evaluate(() => {
      for (let i = 0; i < 20; i++) window.__net.sendChat('h' + i);
      window.__net.sendChat('GROSS:' + 'äöü€😀'.repeat(40000));
    });
    await guest.evaluate(() => {
      for (let i = 0; i < 20; i++) window.__net.sendChat('g' + i);
    });
    await waitState(guest, (_s, r) => r.messages.filter((m) => m.m === 'chat').length === 21);
    await waitState(host, (_s, r) => r.messages.filter((m) => m.m === 'chat').length === 20);
    const g = await guest.evaluate(() => window.__net.received().messages.filter((m) => m.m === 'chat').map((m) => m.text));
    const h = await host.evaluate(() => window.__net.received().messages.filter((m) => m.m === 'chat').map((m) => m.text));
    assert(g.slice(0, 20).join() === Array.from({ length: 20 }, (_, i) => 'h' + i).join(), 'order host→guest');
    assert(h.join() === Array.from({ length: 20 }, (_, i) => 'g' + i).join(), 'order guest→host');
    assert(g[20] === 'GROSS:' + 'äöü€😀'.repeat(40000), 'large message intact');
    return `large message ${g[20].length} chars`;
  });

  await report.step('unreliable channel: binary datagrams both ways (≤ 1100 bytes each)', async () => {
    let sentH = 0;
    let sentG = 0;
    for (let burst = 0; burst < 4; burst++) {
      sentH += await host.evaluate(() => window.__net.sendBinary(25, 1100));
      sentG += await guest.evaluate(() => window.__net.sendBinary(25, 24));
      await sleep(60);
    }
    assert(sentH === 100 && sentG === 100, `sent ${sentH}/${sentG}`);
    await waitState(guest, (_s, r) => r.binaryCount >= 95, 10000);
    await waitState(host, (_s, r) => r.binaryCount >= 95, 10000);
    const g = await guest.evaluate(() => window.__net.received());
    const h = await host.evaluate(() => window.__net.received());
    assert(g.lastBinary[0] === 9, 'payload tag');
    return `guest got ${g.binaryCount}/100 (${g.binaryBytes} B), host got ${h.binaryCount}/100`;
  });

  await report.step('back-pressure: canSendBinary turns false when the unreliable channel backs up', async () => {
    const sent = await host.evaluate(() => window.__net.sendBinary(2000, 1100));
    assert(sent > 20 && sent < 2000, `sent ${sent} of 2000 in one synchronous burst`);
    await sleep(500);
    assert(await host.evaluate(() => window.__net.canSendBinary()), 'recovers after the buffer drained');
    return `accepted ${sent} of 2000 datagrams (≈ ${Math.round((sent * 1100) / 1024)} kB) before pausing`;
  });

  await report.step('measured RTT, route and quality (testConnection + heartbeats)', async () => {
    const stats = await settledQuality(guest);
    assert(stats.rtt >= 0 && stats.rtt < 200, 'rtt ' + stats.rtt);
    assert(['host', 'prflx', 'srflx'].includes(stats.route), 'route ' + stats.route);
    assert(stats.bytesIn > 0 && stats.bytesOut > 0, 'byte counters');
    // the host never asked for a test: its display is fed by the heartbeats alone
    await waitState(host, (s) => s.stats && s.stats.rtt > 0 && s.stats.quality >= 3);
    const hs = await host.evaluate(() => window.__net.state());
    const log = await guest.evaluate(() => window.__net.state().log.join(' | '));
    assert(/Verbindungstest: zuverlässiger Kanal 5\/5, Echtzeitkanal 5\/5/.test(log), 'test log line');
    return `guest rtt ${stats.rtt} ms, route ${stats.route}, quality ${stats.quality}/4; host rtt ${hs.stats.rtt} ms`;
  });

  await report.step('a third page gets lobby_full', async () => {
    const third = await openHarness(context, baseUrl);
    const res = await third.evaluate((url) => window.__net.join({ name: 'Dritter', text: url, signaling: 'local' }), lobby.joinUrl);
    assert(res.ok, 'signaling join');
    await waitState(third, (s) => s.link === 'failed');
    const st = await third.evaluate(() => window.__net.state());
    assert(st.error === 'lobby_full', 'error ' + st.error);
    await third.close();
  });

  await report.step('guest leaves with bye → host lobby is open again', async () => {
    await guest.evaluate(() => window.__net.close());
    await waitState(host, (s, r) => s.link === 'signaling' && r.disconnected.some((d) => d.final && d.reason === 'bye'));
    const hs = await host.evaluate(() => window.__net.state());
    assert(hs.players[1] === null, 'slot free');
  });

  await report.step('guests that leave in the middle of the handshake never block the lobby for the next one', async () => {
    // closing a connection while its offer / answer is being created leaves WebRTC promises pending forever
    const g = await openHarness(context, baseUrl);
    const delays = [0, 5, 15, 40, 90];
    for (const ms of delays) {
      const r = await g.evaluate(
        async ([url, wait]) => {
          const joined = await window.__net.join({ name: 'Eilig', text: url, signaling: 'local' });
          await new Promise((res) => setTimeout(res, wait));
          window.__net.close();
          return joined;
        },
        [lobby.joinUrl, ms],
      );
      assert(r.ok, JSON.stringify(r));
      await waitState(host, (s) => s.link === 'signaling', 5000);
    }
    const res = await g.evaluate((url) => window.__net.join({ name: 'Bleibt', text: url, signaling: 'local' }), lobby.joinUrl);
    assert(res.ok, JSON.stringify(res));
    await Promise.all([waitState(g, (s) => s.link === 'connected'), waitState(host, (s) => s.link === 'connected' && s.players[1]?.name === 'Bleibt')]);
    await g.close();
    return `${delays.length} aborted handshakes, then connected`;
  });

  await report.step('unusable ICE server entries (TURN without credentials, typo) are ignored: connection still works', async () => {
    const h = await openHarness(context, baseUrl);
    const g = await openHarness(context, baseUrl);
    const bad = [{ urls: 'turn:relay.invalid:3478' }, { urls: 'turn:kein gültiger host:3478', username: 'u', credential: 'p' }];
    for (const p of [h, g]) await p.evaluate((servers) => window.__net.configure({ iceServers: servers }), bad);
    const l = await h.evaluate(() => window.__net.host({ name: 'H', signaling: 'local' }));
    assert(l.ok, JSON.stringify(l));
    const res = await g.evaluate((url) => window.__net.join({ name: 'G', text: url, signaling: 'local' }), l.joinUrl);
    assert(res.ok, JSON.stringify(res));
    await Promise.all([waitState(h, (s) => s.link === 'connected'), waitState(g, (s) => s.link === 'connected')]);
    const hl = await h.evaluate(() => window.__net.state().log);
    const gl = await g.evaluate(() => window.__net.state().log);
    const ignored = hl.filter((x) => x.includes('ungültig und wird ignoriert'));
    assert(ignored.length >= 1 && gl.some((x) => x.includes('ungültig und wird ignoriert')), 'log explains the ignored entries: ' + hl.join(' | '));
    await h.evaluate(() => window.__net.close());
    await h.close();
    await g.close();
    return `${ignored.length} entr${ignored.length === 1 ? 'y' : 'ies'} ignored on the host: ${ignored[0]}`;
  });

  await context.close();
  return report.summary();
}

if (import.meta.url === `file://${process.argv[1]}`) {
  const vite = await startVite();
  const browser = await launchBrowser({ mdns: !process.argv.includes('--no-mdns') });
  let failed = 1;
  try {
    ({ failed } = await runLocal({ baseUrl: vite.url, browser }));
  } finally {
    await browser.close();
    await vite.stop();
  }
  process.exit(failed ? 1 : 0);
}
