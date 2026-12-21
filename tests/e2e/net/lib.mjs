// Shared helpers for the networking e2e scripts (run with plain `node`).
// Everything runs against LOCAL services only: a Vite dev server started here, an in-process aedes MQTT broker
// and headless Chromium. No public broker, STUN or TURN server is contacted (iceServers = []).
import { spawn } from 'node:child_process';
import { createServer } from 'node:http';
import net from 'node:net';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
import path from 'node:path';

const require = createRequire(import.meta.url);
export const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../..');

export function freePort() {
  return new Promise((resolve, reject) => {
    const srv = net.createServer();
    srv.on('error', reject);
    srv.listen(0, '127.0.0.1', () => {
      const { port } = srv.address();
      srv.close(() => resolve(port));
    });
  });
}

export const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

/** Start `vite` on a free port; resolves with { url, stop }. Only the process started here is stopped (by pid). */
export async function startVite() {
  const port = await freePort();
  // Own config + --bypass-lock: other Vite dev servers of this project may be running at the same time (Vite's
  // command lock would otherwise refuse to start a second one).
  const args = [
    path.join(ROOT, 'node_modules/vite/bin/vite.js'),
    '--config',
    path.join(ROOT, 'tests/e2e/net/vite.config.mjs'),
    '--port',
    String(port),
    '--strictPort',
    '--host',
    '127.0.0.1',
    '--bypass-lock',
  ];
  const child = spawn(process.execPath, args, {
    cwd: ROOT,
    stdio: ['ignore', 'pipe', 'pipe'],
    env: { ...process.env, BROWSER: 'none' },
  });
  let output = '';
  child.stdout.on('data', (d) => (output += d));
  child.stderr.on('data', (d) => (output += d));
  const url = `http://127.0.0.1:${port}`;
  const started = Date.now();
  for (;;) {
    if (child.exitCode !== null) throw new Error(`vite exited early (${child.exitCode}):\n${output}`);
    try {
      const res = await fetch(`${url}/net-harness.html`);
      if (res.ok) break;
    } catch {
      // not up yet
    }
    if (Date.now() - started > 60000) {
      child.kill();
      throw new Error(`vite did not start within 60 s:\n${output}`);
    }
    await sleep(200);
  }
  return {
    url,
    pid: child.pid,
    stop: () =>
      new Promise((resolve) => {
        if (child.exitCode !== null) return resolve();
        child.once('exit', () => resolve());
        child.kill('SIGTERM');
        setTimeout(() => child.exitCode === null && child.kill('SIGKILL'), 3000);
      }),
  };
}

/** In-process MQTT broker (aedes) with a WebSocket listener on 127.0.0.1. */
export async function startBroker() {
  const { Aedes } = await import('aedes');
  const { WebSocketServer, createWebSocketStream } = await import('ws');
  const aedes = await Aedes.createBroker();
  const server = createServer();
  const wss = new WebSocketServer({ server });
  const published = [];
  wss.on('connection', (ws, req) => {
    const stream = createWebSocketStream(ws);
    stream.on('error', () => undefined);
    aedes.handle(stream, req);
  });
  aedes.on('publish', (packet, client) => {
    if (client) published.push({ topic: packet.topic, bytes: packet.payload.length, retain: !!packet.retain, text: Buffer.from(packet.payload).toString('latin1') });
  });
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
  const port = server.address().port;
  return {
    url: `ws://127.0.0.1:${port}/mqtt`,
    published,
    close: () =>
      new Promise((resolve) => {
        for (const ws of wss.clients) ws.terminate();
        aedes.close(() => wss.close(() => server.close(() => resolve())));
      }),
  };
}

/**
 * Launch headless Chromium.
 * By default Chromium's standard behaviour is kept: host candidates are obfuscated as mDNS names (like on real
 * phones). `mdns: false` adds --disable-features=WebRtcHideLocalIpsWithMdns so host candidates carry the real
 * address — use it where multicast DNS does not work between the two browser contexts.
 */
export async function launchBrowser({ mdns = true, extraArgs = [] } = {}) {
  const { chromium } = require('playwright');
  const args = ['--no-sandbox', ...extraArgs];
  if (!mdns) args.push('--disable-features=WebRtcHideLocalIpsWithMdns');
  return chromium.launch({ headless: true, args });
}

export async function openHarness(context, baseUrl, query = '') {
  const page = await context.newPage();
  page.on('pageerror', (err) => console.error('  [pageerror]', err.message));
  await page.goto(`${baseUrl}/net-harness.html?ice=none${query ? '&' + query : ''}`);
  await page.waitForFunction(() => !!window.__net, null, { timeout: 30000 });
  return page;
}

export function waitState(page, predicate, timeout = 20000, arg) {
  return page.waitForFunction(
    ([src, a]) => {
      const s = window.__net.state();
      // eslint-disable-next-line no-new-func
      return s ? new Function('s', 'r', 'a', `return (${src})(s, r, a)`)(s, window.__net.received(), a) : false;
    },
    [predicate.toString(), arg],
    { timeout, polling: 50 },
  );
}

/**
 * Wait until the link quality shown to the player settles at `min` bars or better (heartbeats every second or
 * faster keep refreshing it). A single sample would measure how busy this machine is at that very moment.
 */
export async function settledQuality(page, min = 3, timeout = 20000) {
  const t0 = Date.now();
  for (;;) {
    const stats = await page.evaluate(() => window.__net.testConnection());
    if (stats.quality >= min) return { ...stats, settledMs: Date.now() - t0 };
    if (Date.now() - t0 > timeout) throw new Error(`link quality did not settle within ${timeout} ms: ${JSON.stringify(stats)}`);
    await sleep(500);
  }
}

/** Tiny test runner: sequential steps, summary, exit code. */
export function createReport(title) {
  const results = [];
  return {
    async step(name, fn) {
      const t0 = Date.now();
      try {
        const info = await fn();
        results.push({ name, ok: true, ms: Date.now() - t0, info });
        console.log(`  PASS  ${name} (${Date.now() - t0} ms)${info ? ' — ' + info : ''}`);
      } catch (err) {
        results.push({ name, ok: false, ms: Date.now() - t0, info: String(err && err.message ? err.message : err) });
        console.log(`  FAIL  ${name} (${Date.now() - t0} ms)\n        ${String(err && err.stack ? err.stack : err).split('\n').slice(0, 6).join('\n        ')}`);
      }
    },
    summary() {
      const failed = results.filter((r) => !r.ok).length;
      console.log(`\n${title}: ${results.length - failed}/${results.length} passed${failed ? `, ${failed} FAILED` : ''}`);
      return { results, failed };
    },
  };
}

export function assert(cond, message) {
  if (!cond) throw new Error(`assertion failed: ${message}`);
}
