// Runs all networking e2e scenarios against one Vite dev server (started and stopped here).
// Usage: node tests/e2e/net/run.mjs [--no-mdns]
//   --no-mdns  launch Chromium with --disable-features=WebRtcHideLocalIpsWithMdns (real host addresses instead
//              of mDNS names) — only needed where mDNS does not resolve between browser contexts.
import { launchBrowser, startVite } from './lib.mjs';
import { runLocal } from './local.mjs';
import { runMqtt } from './mqtt.mjs';
import { runManual } from './manual.mjs';
import { runScanner } from './scanner.mjs';

const mdns = !process.argv.includes('--no-mdns');
const vite = await startVite();
console.log(`vite dev server: ${vite.url} (pid ${vite.pid}); Chromium mDNS candidates: ${mdns ? 'on (default)' : 'off'}`);
let failed = 0;
let total = 0;
try {
  const browser = await launchBrowser({ mdns });
  console.log(`Chromium ${browser.version()}`);
  try {
    for (const [name, run] of [
      ['(a) local signaling', runLocal],
      ['(b) MQTT signaling, local aedes broker', runMqtt],
      ['(c) manual handshake', runManual],
    ]) {
      console.log(`\n== ${name} ==`);
      const r = await run({ baseUrl: vite.url, browser });
      failed += r.failed;
      total += r.results.length;
    }
  } finally {
    await browser.close();
  }
  console.log('\n== (d) QR scanner, fake camera ==');
  const r = await runScanner({ baseUrl: vite.url });
  failed += r.failed;
  total += r.results.length;
} finally {
  await vite.stop();
}
console.log(`\nNET E2E TOTAL: ${total - failed}/${total} passed${failed ? `, ${failed} FAILED` : ''}`);
process.exit(failed ? 1 : 0);
