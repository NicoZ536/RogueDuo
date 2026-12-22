/**
 * Opens every screen and every panel of the built app at iPhone 15 Pro size, takes a picture of each and measures:
 * touch targets below 44 px, text below 11 px, content outside the safe viewport.
 * Usage: node tests/e2e/ui/tour.cjs [baseUrl] [outDir]
 */
const { chromium } = require('playwright');
const fs = require('fs');
const path = require('path');

const BASE = process.argv[2] || 'http://localhost:5300/';
const OUT = process.argv[3] || path.join(__dirname, '..', 'artifacts', 'tour');
fs.mkdirSync(OUT, { recursive: true });

/** Runs in the page: what a thumb or an eye would trip over. */
function measure() {
  const W = innerWidth;
  const H = innerHeight;
  const small = [];
  const tiny = [];
  const outside = [];
  const visible = (el, r) => {
    if (r.width < 1 || r.height < 1 || r.bottom < 0 || r.top > H || r.right < 0 || r.left > W) return false;
    const c = document.elementFromPoint(Math.min(W - 1, Math.max(0, r.left + r.width / 2)), Math.min(H - 1, Math.max(0, r.top + r.height / 2)));
    return !!c && (el.contains(c) || c.contains(el));
  };
  const label = (el) => (el.getAttribute('aria-label') || el.textContent || el.className || '').trim().replace(/\s+/g, ' ').slice(0, 30);
  for (const el of document.querySelectorAll('button, [role=button], [role=tab], input, select, a[href]')) {
    const r = el.getBoundingClientRect();
    if (!visible(el, r)) continue;
    if (Math.min(r.width, r.height) < 43) small.push(`${label(el)} ${Math.round(r.width)}x${Math.round(r.height)}`);
    if (r.right > W + 1 || r.left < -1) outside.push(label(el));
  }
  const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
  const seen = new Set();
  while (walker.nextNode()) {
    const t = walker.currentNode.textContent.trim();
    const el = walker.currentNode.parentElement;
    if (!t || !el || seen.has(el)) continue;
    seen.add(el);
    const size = parseFloat(getComputedStyle(el).fontSize);
    if (size < 11 && visible(el, el.getBoundingClientRect())) tiny.push(`${t.slice(0, 24)} ${size.toFixed(1)}`);
  }
  return { small: [...new Set(small)].slice(0, 14), tiny: [...new Set(tiny)].slice(0, 10), outside: [...new Set(outside)].slice(0, 8), scrollX: document.documentElement.scrollWidth > W + 1 };
}

(async () => {
  const browser = await chromium.launch();
  const ctx = await browser.newContext({ viewport: { width: 852, height: 393 }, deviceScaleFactor: 1, isMobile: true, hasTouch: true });
  const page = await ctx.newPage();
  const errors = [];
  page.on('console', (m) => m.type() === 'error' && errors.push(m.text()));
  page.on('pageerror', (e) => errors.push('PAGEERROR ' + e.message));
  let n = 0;
  const look = async (name) => {
    await page.waitForTimeout(450);
    const file = String(++n).padStart(2, '0') + '-' + name + '.png';
    await page.screenshot({ path: path.join(OUT, file) });
    const m = await page.evaluate(measure);
    console.log(file, m.scrollX ? 'SCROLLS SIDEWAYS' : '', m.small.length ? 'small: ' + m.small.join(' | ') : '', m.tiny.length ? 'tiny: ' + m.tiny.join(' | ') : '', m.outside.length ? 'outside: ' + m.outside.join(' | ') : '');
  };
  await page.goto(BASE, { waitUntil: 'load' });
  await page.waitForFunction(() => !!window.__rde, null, { timeout: 60000 });
  await look('title');
  for (const s of ['main', 'class_select', 'lobby_host', 'lobby_join', 'settings', 'credits']) {
    await page.evaluate((id) => window.__rde.ctx.navigate(id), s);
    await look('screen-' + s);
  }
  await page.evaluate(() => window.__rde.ctx.startSolo('vernichter'));
  await page.waitForFunction(() => window.__rde.app.ui.current === 'game', null, { timeout: 60000 });
  await page.waitForTimeout(1500);
  const panels = await page.evaluate(() => window.__rde.app.ui.panelIds?.() ?? window.__panelIds ?? []);
  for (const id of panels.length ? panels : (process.env.PANELS || 'pause character inventory skilltree map crafting smith alchemist artifact library training trophy portal quests codex').split(' ')) {
    const ok = await page.evaluate((p) => {
      try {
        window.__rde.app.ui.openPanel(p);
        return window.__rde.app.ui.topPanel === p;
      } catch {
        return false;
      }
    }, id);
    if (!ok) {
      console.log('--', id, 'not available');
      continue;
    }
    await look('panel-' + id);
    await page.evaluate(() => window.__rde.app.ui.closePanel?.());
  }
  console.log('errors:', errors.length);
  for (const e of errors.slice(0, 8)) console.log('  ', e.slice(0, 400));
  await browser.close();
  process.exit(errors.length ? 1 : 0);
})();
