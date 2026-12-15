// (c) Serverless handshake ("two-way QR" without camera: the blobs are passed between two browser contexts as
// text, exactly what the QR codes would carry). No signaling service at all.
// Usage: node tests/e2e/net/manual.mjs [--no-mdns]
import { createRequire } from 'node:module';
import { assert, createReport, launchBrowser, openHarness, sleep, startVite, waitState } from './lib.mjs';

const require = createRequire(import.meta.url);

export async function runManual({ baseUrl, browser }) {
  const report = createReport('manual (serverless) handshake');
  const ctxA = await browser.newContext();
  const ctxB = await browser.newContext();
  const host = await openHarness(ctxA, baseUrl);
  const guest = await openHarness(ctxB, baseUrl);
  let offer;
  let answer;

  await report.step('step 1: host creates the offer blob (QR sized)', async () => {
    await host.evaluate(() => window.__net.manualStart('host', 'Host'));
    const t0 = Date.now();
    offer = await host.evaluate(() => window.__net.manualCreateOffer());
    assert(/^RDO1\.[A-Za-z0-9_-]+$/.test(offer), 'offer format');
    assert(offer.length < 400, `offer length ${offer.length}`);
    const modules = await host.evaluate((b) => Number(/viewBox="0 0 (\d+)/.exec(window.__net.qrSvg(b, { margin: 0 }))[1]), offer);
    assert(modules <= 73, `QR modules ${modules}`);
    const st = await host.evaluate(() => window.__net.state());
    assert(st.signaling === 'manual' && st.ticket === null, 'manual session');
    return `${offer.length} chars → QR ${modules}×${modules} modules, gathered in ${Date.now() - t0} ms`;
  });

  await report.step('step 2: guest consumes the offer and creates the answer blob', async () => {
    await guest.evaluate(() => window.__net.manualStart('client', 'Gast'));
    answer = await guest.evaluate((b) => window.__net.manualAcceptOffer(b), offer);
    assert(/^RDA1\.[A-Za-z0-9_-]+$/.test(answer), 'answer format');
    const modules = await guest.evaluate((b) => Number(/viewBox="0 0 (\d+)/.exec(window.__net.qrSvg(b, { margin: 0 }))[1]), answer);
    return `${answer.length} chars → QR ${modules}×${modules} modules`;
  });

  await report.step('the blob survives a real QR round trip (render → rasterise → jsQR decode)', async () => {
    const jsQR = require('jsqr');
    const decode = jsQR.default ?? jsQR;
    for (const blob of [offer, answer]) {
      const svg = await host.evaluate((b) => window.__net.qrSvg(b), blob);
      const n = Number(/viewBox="0 0 (\d+)/.exec(svg)[1]);
      const scale = 4;
      const size = n * scale;
      const data = new Uint8ClampedArray(size * size * 4).fill(255);
      const re = /<rect x="(\d+)" y="(\d+)" width="(\d+)" height="1"\/>/g;
      let m;
      while ((m = re.exec(svg.slice(svg.indexOf('<g'))))) {
        for (let py = m[2] * scale; py < (Number(m[2]) + 1) * scale; py++)
          for (let px = m[1] * scale; px < (Number(m[1]) + Number(m[3])) * scale; px++) data[(py * size + px) * 4] = data[(py * size + px) * 4 + 1] = data[(py * size + px) * 4 + 2] = 0;
      }
      const res = decode(data, size, size);
      assert(res && res.data === blob, 'QR decodes to the same blob');
    }
  });

  await report.step('step 3: host consumes the answer; link connects without any signaling service', async () => {
    await host.evaluate((b) => window.__net.manualAcceptAnswer(b), answer);
    await Promise.all([waitState(host, (s) => s.link === 'connected'), waitState(guest, (s) => s.link === 'connected')]);
    const hs = await host.evaluate(() => window.__net.state());
    assert(hs.players[1]?.name === 'Gast', 'hello/welcome done: host knows the guest');
    await waitState(guest, (s) => s.players[0]?.name === 'Host');
  });

  await report.step('data flows on both channels; RTT measured', async () => {
    await host.evaluate(() => window.__net.sendChat('offline hallo'));
    await guest.evaluate(() => window.__net.sendChat('offline zurück'));
    await host.evaluate(() => window.__net.sendBinary(30, 1100));
    await guest.evaluate(() => window.__net.sendBinary(30, 24));
    await waitState(guest, (_s, r) => r.messages.some((m) => m.text === 'offline hallo') && r.binaryCount >= 28);
    await waitState(host, (_s, r) => r.messages.some((m) => m.text === 'offline zurück') && r.binaryCount >= 28);
    const stats = await guest.evaluate(() => window.__net.testConnection());
    assert(stats.quality >= 3 && stats.rtt < 200, JSON.stringify(stats));
    return `rtt ${stats.rtt} ms, route ${stats.route}`;
  });

  await report.step('wrong blob kinds and garbage are refused with invalid_code', async () => {
    const ctx = await browser.newContext();
    const p = await openHarness(ctx, baseUrl);
    await p.evaluate(() => window.__net.manualStart('client', 'X'));
    const errors = await p.evaluate(async (blobs) => {
      const out = [];
      for (const b of blobs) {
        try {
          await window.__net.manualAcceptOffer(b);
          out.push('accepted');
        } catch (e) {
          out.push(e.code ?? String(e));
        }
      }
      return out;
    }, [answer, 'https://example.org/?j=ABCDEF', 'RDO1.AAAAAAAA', offer.slice(0, 40)]);
    assert(errors.every((e) => e === 'invalid_code'), errors.join());
    await ctx.close();
  });

  await report.step('after a hard disconnect the same sessions resume with a second code exchange', async () => {
    await guest.evaluate(() => window.__net.abortLink());
    await waitState(host, (s) => s.link === 'reconnecting', 10000);
    await host.evaluate(() => window.__net.sendChat('während-getrennt'));
    const offer2 = await host.evaluate(() => window.__net.manualCreateOffer());
    await waitState(guest, (s) => s.link === 'reconnecting', 10000);
    const answer2 = await guest.evaluate((b) => window.__net.manualAcceptOffer(b), offer2);
    await host.evaluate((b) => window.__net.manualAcceptAnswer(b), answer2);
    await Promise.all([
      waitState(host, (s, r) => s.link === 'connected' && r.connected.includes(true), 15000),
      waitState(guest, (s, r) => s.link === 'connected' && r.connected.includes(true), 15000),
    ]);
    await waitState(guest, (_s, r) => r.messages.some((m) => m.text === 'während-getrennt'));
    await sleep(300);
    const n = await guest.evaluate(() => window.__net.received().messages.filter((m) => m.text === 'während-getrennt').length);
    assert(n === 1, 'queued message delivered exactly once');
  });

  await ctxA.close();
  await ctxB.close();
  return report.summary();
}

if (import.meta.url === `file://${process.argv[1]}`) {
  const vite = await startVite();
  const browser = await launchBrowser({ mdns: !process.argv.includes('--no-mdns') });
  let failed = 1;
  try {
    ({ failed } = await runManual({ baseUrl: vite.url, browser }));
  } finally {
    await browser.close();
    await vite.stop();
  }
  process.exit(failed ? 1 : 0);
}
