/**
 * Screenshots of the icon gallery / QA sheets (dev harness). Usage:
 *   npx vite --port 5391 --strictPort &
 *   node tests/e2e/ui/icons/shots.cjs [baseUrl] [mode]
 * mode: 'gallery' (default; phone viewports, sectioned) | 'sheets' (QA contact sheets per group)
 *       | 'sheets2' (second-pass sheets: centring grid + framed phone sizes) | 'names=a,b,c'
 * Output: tests/e2e/artifacts/ui/icons/*.png
 */
const path = require('node:path');
const fs = require('node:fs');
const { chromium } = require('playwright');

const base = process.argv[2] || 'http://localhost:5391';
const mode = process.argv[3] || 'gallery';
const outDir = path.resolve(__dirname, '../../artifacts/ui/icons');
fs.mkdirSync(outDir, { recursive: true });

const GROUPS = ['weapons', 'items', 'elements', 'nature', 'combat', 'status', 'places', 'ui'];

async function sheet(browser, query, file, cols = 8) {
  const ctx = await browser.newContext({ viewport: { width: 1280, height: 800 }, deviceScaleFactor: 1.5 });
  const page = await ctx.newPage();
  const errors = [];
  page.on('pageerror', (e) => errors.push(String(e)));
  page.on('console', (m) => m.type() === 'error' && errors.push(m.text()));
  await page.goto(`${base}/icons-harness.html?sheet=1&cols=${cols}&${query}`);
  await page.waitForFunction(() => window.__iconsReady === true);
  await page.evaluate(() => document.fonts.ready);
  const count = await page.evaluate(() => window.__qaCount);
  if (count > 0) await page.locator('.qa').screenshot({ path: path.join(outDir, file) });
  await ctx.close();
  if (errors.length) console.log('ERRORS', file, errors.slice(0, 5));
  return count;
}

async function gallery(browser, vp, tag, sections) {
  const ctx = await browser.newContext({ viewport: vp, deviceScaleFactor: 3, isMobile: true, hasTouch: true });
  const page = await ctx.newPage();
  const errors = [];
  page.on('pageerror', (e) => errors.push(String(e)));
  page.on('console', (m) => m.type() === 'error' && errors.push(m.text()));
  await page.goto(`${base}/icons-harness.html`);
  await page.waitForFunction(() => window.__iconsReady === true);
  await page.evaluate(() => document.fonts.ready);
  // Give the compositor a moment: ~3400 inline SVGs at DPR 3 are not rastered on the first frame.
  await page.evaluate(() => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r))));
  await page.waitForTimeout(400);
  await page.screenshot({ path: path.join(outDir, `gallery-${tag}-top.png`) });
  for (const g of sections) {
    await page.evaluate((id) => {
      const s = document.querySelector('.gh-scroll');
      const sec = document.getElementById('g-' + id);
      if (s && sec) s.scrollTop = sec.offsetTop - 4;
    }, g);
    await page.waitForTimeout(250);
    await page.screenshot({ path: path.join(outDir, `gallery-${tag}-${g}.png`) });
  }
  // Interaction check: the tint-mode chips re-render the gallery.
  if (sections.length) {
    await page.evaluate(() => (document.querySelector('.gh-scroll').scrollTop = 0));
    await page.locator('.gh-chip', { hasText: 'Gesperrt' }).tap();
    await page.waitForTimeout(400);
    await page.screenshot({ path: path.join(outDir, `gallery-${tag}-dim.png`) });
    await page.locator('.gh-chip', { hasText: 'Neutral' }).tap();
    await page.waitForTimeout(400);
    await page.screenshot({ path: path.join(outDir, `gallery-${tag}-neutral.png`) });
  }
  const stats = await page.evaluate(() => {
    const ids = [...document.querySelectorAll('[id]')].map((e) => e.id);
    return { svgs: document.querySelectorAll('svg').length, ids: ids.length, uniqueIds: new Set(ids).size, cards: document.querySelectorAll('.gh-card').length };
  });
  await ctx.close();
  console.log(tag, JSON.stringify(stats), errors.length ? 'ERRORS ' + errors.slice(0, 5).join(' | ') : 'no console errors');
}

(async () => {
  const browser = await chromium.launch();
  try {
    if (mode === 'sheets' || mode === 'sheets2') {
      const extra = mode === 'sheets2' ? '&v=2&grid=1' : '';
      const prefix = mode === 'sheets2' ? 'sheet2' : 'sheet';
      for (const g of GROUPS) {
        let from = 0;
        let part = 1;
        for (;;) {
          const n = await sheet(browser, `group=${g}&from=${from}&count=40${extra}`, `${prefix}-${g}-${part}.png`);
          if (n < 40) break;
          from += 40;
          part++;
        }
      }
    } else if (mode.startsWith('names=')) {
      const n = await sheet(browser, `${mode}&big=${process.argv[5] || 120}`, process.argv[4] || 'sheet-names.png', Number(process.argv[6] || 6));
      console.log('rendered', n);
    } else {
      await gallery(browser, { width: 852, height: 393 }, '852x393', GROUPS);
      await gallery(browser, { width: 667, height: 375 }, '667x375', ['weapons']);
      await gallery(browser, { width: 932, height: 430 }, '932x430', ['elements']);
    }
  } finally {
    await browser.close();
  }
})().catch((e) => {
  console.error(e);
  process.exit(1);
});
