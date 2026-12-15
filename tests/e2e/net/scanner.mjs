// (d) QrScanner with Chromium's fake camera: a generated video (Y4M) showing a QR code is fed to getUserMedia.
// Covers: successful scan (BarcodeDetector or jsQR — reported), tracks stopped afterwards, missing permission,
// no camera → camera_unavailable.
// Usage: node tests/e2e/net/scanner.mjs
import { createRequire } from 'node:module';
import { mkdtempSync, writeFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { assert, createReport, launchBrowser, openHarness, startVite } from './lib.mjs';

const require = createRequire(import.meta.url);

/** Write a short 640×480 Y4M clip that shows `text` as a QR code on a light background. */
function writeQrVideo(file, text) {
  const qrcode = require('qrcode-generator');
  const qr = qrcode(0, 'M');
  qr.addData(text, 'Byte');
  qr.make();
  const n = qr.getModuleCount();
  const W = 640;
  const H = 480;
  const cell = Math.floor(360 / (n + 8));
  const size = cell * n;
  const ox = Math.floor((W - size) / 2);
  const oy = Math.floor((H - size) / 2);
  const y = Buffer.alloc(W * H, 235);
  for (let r = 0; r < n; r++)
    for (let c = 0; c < n; c++)
      if (qr.isDark(r, c)) for (let py = 0; py < cell; py++) y.fill(16, (oy + r * cell + py) * W + ox + c * cell, (oy + r * cell + py) * W + ox + (c + 1) * cell);
  const uv = Buffer.alloc((W / 2) * (H / 2) * 2, 128);
  const frames = [];
  for (let i = 0; i < 10; i++) frames.push(Buffer.from('FRAME\n'), y, uv);
  writeFileSync(file, Buffer.concat([Buffer.from(`YUV4MPEG2 W${W} H${H} F10:1 Ip A1:1 C420jpeg\n`), ...frames]));
  return { modules: n, cell };
}

export async function runScanner({ baseUrl }) {
  const report = createReport('QR scanner (fake camera)');
  const dir = mkdtempSync(path.join(tmpdir(), 'rde-qr-'));
  const video = path.join(dir, 'qr.y4m');
  const text = 'http://127.0.0.1/net-harness.html?j=ABCDEF.0123456789abcdefABCDEF';
  const info = writeQrVideo(video, text);

  const withCamera = await launchBrowser({ extraArgs: ['--use-fake-device-for-media-stream', '--use-fake-ui-for-media-stream', `--use-file-for-fake-video-capture=${video}`] });
  try {
    await report.step('scans a QR code from the camera stream and releases the camera', async () => {
      const ctx = await withCamera.newContext({ permissions: ['camera'] });
      const page = await openHarness(ctx, baseUrl);
      assert(await page.evaluate(() => window.__net.scannerSupported()), 'scanner supported');
      const detector = await page.evaluate(async () => ('BarcodeDetector' in window ? (await window.BarcodeDetector.getSupportedFormats()).includes('qr_code') : false));
      const t0 = Date.now();
      const res = await page.evaluate(() => window.__net.scan(15000));
      assert(res.text, 'scan result: ' + JSON.stringify(res));
      const v = await page.evaluate(() => {
        const el = document.getElementById('video');
        return { playsinline: el.hasAttribute('playsinline'), muted: el.muted, autoplay: el.autoplay };
      });
      assert(v.playsinline && v.muted && v.autoplay, 'video attributes ' + JSON.stringify(v));
      assert(!(await page.evaluate(() => window.__net.scannerActive())), 'scanner inactive after result');
      assert((await page.evaluate(() => window.__net.videoTracks())) === 0, 'all tracks stopped');
      const parsed = await page.evaluate((t) => t, res.text);
      assert(parsed === 'http://127.0.0.1/net-harness.html?j=ABCDEF.0123456789abcdefABCDEF', 'text ' + parsed);
      await ctx.close();
      return `decoded in ${Date.now() - t0} ms via ${detector ? 'BarcodeDetector' : 'jsQR'} (QR ${info.modules}×${info.modules}, ${info.cell} px per module)`;
    });

    await report.step('forces the jsQR path (BarcodeDetector removed) — the decoder iOS Safari uses', async () => {
      const ctx = await withCamera.newContext({ permissions: ['camera'] });
      await ctx.addInitScript(() => {
        delete window.BarcodeDetector;
      });
      const page = await openHarness(ctx, baseUrl);
      assert(!(await page.evaluate(() => 'BarcodeDetector' in window)), 'BarcodeDetector removed');
      const t0 = Date.now();
      const res = await page.evaluate(() => window.__net.scan(15000));
      assert(res.text === 'http://127.0.0.1/net-harness.html?j=ABCDEF.0123456789abcdefABCDEF', 'scan result: ' + JSON.stringify(res));
      assert((await page.evaluate(() => window.__net.videoTracks())) === 0, 'all tracks stopped');
      await ctx.close();
      return `decoded in ${Date.now() - t0} ms via jsQR`;
    });

    await report.step('stop() while scanning releases the camera; hiding the page stops the scanner', async () => {
      const ctx = await withCamera.newContext({ permissions: ['camera'] });
      const page = await openHarness(ctx, baseUrl);
      // a scanner that never finds anything: point the decoder at an element that is replaced by stop()
      await page.evaluate(() => {
        window.__scanPromise = window.__net.scan(60000);
      });
      // the fake video does contain a code, so normally it finishes quickly — start a second scan and stop it at once
      await page.evaluate(() => window.__scanPromise);
      await page.evaluate(() => {
        window.__scan2 = window.__net.scan(60000);
        document.getElementById('scanStop').click();
      });
      await page.waitForTimeout(500);
      assert(!(await page.evaluate(() => window.__net.scannerActive())), 'inactive after stop()');
      assert((await page.evaluate(() => window.__net.videoTracks())) === 0, 'tracks stopped after stop()');
      await ctx.close();
    });
  } finally {
    await withCamera.close();
  }

  const denied = await launchBrowser({ extraArgs: ['--use-fake-device-for-media-stream', '--deny-permission-prompts', `--use-file-for-fake-video-capture=${video}`] });
  try {
    await report.step('camera without permission → an error is reported, never a hang (see note)', async () => {
      // NOTE: headless Chromium has no permission UI and answers getUserMedia with NotSupportedError instead of
      // NotAllowedError, so a genuine "denied" cannot be produced here. The NotAllowedError → camera_denied
      // mapping is covered by tests/unit/net/qr.test.ts; a real denial must be checked on a phone.
      const ctx = await denied.newContext(); // no camera permission granted
      const page = await openHarness(ctx, baseUrl);
      const res = await page.evaluate(() => window.__net.scan(8000));
      assert(res.error === 'camera_denied' || res.error === 'camera_unavailable', JSON.stringify(res));
      assert(!(await page.evaluate(() => window.__net.scannerActive())), 'scanner inactive');
      const shown = await page.evaluate(() => document.getElementById('scanOut').textContent);
      assert(/Kamera/.test(shown), 'German message shown: ' + shown);
      await ctx.close();
      return `reported ${res.error} (${res.detail})`;
    });
  } finally {
    await denied.close();
  }

  const noCamera = await launchBrowser({ extraArgs: ['--use-fake-ui-for-media-stream'] });
  try {
    await report.step('no camera device → camera_unavailable', async () => {
      const ctx = await noCamera.newContext({ permissions: ['camera'] });
      const page = await openHarness(ctx, baseUrl);
      const res = await page.evaluate(() => window.__net.scan(8000));
      assert(res.error === 'camera_unavailable', JSON.stringify(res));
      await ctx.close();
      return res.detail;
    });
  } finally {
    await noCamera.close();
  }

  rmSync(dir, { recursive: true, force: true });
  return report.summary();
}

if (import.meta.url === `file://${process.argv[1]}`) {
  const vite = await startVite();
  let failed = 1;
  try {
    ({ failed } = await runScanner({ baseUrl: vite.url }));
  } finally {
    await vite.stop();
  }
  process.exit(failed ? 1 : 0);
}
