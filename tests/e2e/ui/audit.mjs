/**
 * Touch-target audit, evaluated inside the page: every visible interactive control must offer a hit area of at
 * least 44 × 44 CSS px. The hit area is the element's box, extended by a ::after pseudo element when the
 * component uses one to enlarge a visually smaller control (see .rd-seg__opt).
 */
export const MIN_TARGET = 44;

/** Runs in the browser. Returns the offending controls. */
export function auditTouchTargets(min) {
  const selector = 'button, a[href], input, select, textarea, [role="button"], [role="tab"], [role="switch"], [role="radio"], [tabindex]:not([tabindex="-1"])';
  const out = [];
  const vw = window.innerWidth;
  const vh = window.innerHeight;
  for (const el of document.querySelectorAll(selector)) {
    if (el.disabled || el.hidden || el.type === 'hidden' || el.type === 'file') continue;
    const style = getComputedStyle(el);
    if (style.display === 'none' || style.visibility === 'hidden' || style.pointerEvents === 'none') continue;
    // skip anything inside a hidden / leaving / covered container
    if (el.closest('[hidden], .is-leaving, .is-covered')) continue;
    const r = el.getBoundingClientRect();
    if (r.width === 0 || r.height === 0) continue;
    if (r.right <= 0 || r.bottom <= 0 || r.left >= vw || r.top >= vh) continue;
    let w = r.width;
    let h = r.height;
    const after = getComputedStyle(el, '::after');
    if (after.content !== 'none' && after.position === 'absolute') {
      const grow = (v) => (v.startsWith('-') ? -parseFloat(v) : 0);
      w += grow(after.left) + grow(after.right);
      h += grow(after.top) + grow(after.bottom);
    }
    if (w + 0.5 < min || h + 0.5 < min) {
      out.push({ tag: el.tagName.toLowerCase(), cls: String(el.className).slice(0, 60), text: (el.textContent || el.getAttribute('aria-label') || '').trim().slice(0, 40), w: Math.round(w * 10) / 10, h: Math.round(h * 10) / 10 });
    }
  }
  return out;
}

/** Runs in the browser. Text smaller than 12 px (secondary minimum) or elements overflowing the viewport. */
export function auditLayout() {
  const issues = [];
  const vw = window.innerWidth;
  const vh = window.innerHeight;
  const walker = document.createTreeWalker(document.querySelector('.rd-root') ?? document.body, NodeFilter.SHOW_TEXT);
  const seen = new Set();
  while (walker.nextNode()) {
    const node = walker.currentNode;
    const el = node.parentElement;
    if (!el || !node.textContent.trim() || seen.has(el)) continue;
    seen.add(el);
    const style = getComputedStyle(el);
    if (style.display === 'none' || style.visibility === 'hidden' || el.closest('[hidden], .is-leaving, .is-covered, svg')) continue;
    const r = el.getBoundingClientRect();
    if (r.width === 0 || r.height === 0) continue;
    const size = parseFloat(style.fontSize);
    if (size < 12 && !el.closest('.rd-stepper__n, .rd-lobby__log')) issues.push({ kind: 'small-text', px: size, text: node.textContent.trim().slice(0, 40) });
  }
  // buttons must not stick out of the viewport horizontally
  for (const el of document.querySelectorAll('.rd-screens button, .rd-panels button, .rd-modals button')) {
    if (el.closest('.rd-scroll, [hidden], .is-leaving, .is-covered')) continue;
    const r = el.getBoundingClientRect();
    if (r.width === 0) continue;
    if (r.left < -1 || r.right > vw + 1 || r.top < -1 || r.bottom > vh + 1) issues.push({ kind: 'offscreen', text: (el.textContent || '').trim().slice(0, 40), rect: [Math.round(r.left), Math.round(r.top), Math.round(r.right), Math.round(r.bottom)] });
  }
  // labels must not spill out of their control (in scroll areas too)
  for (const el of document.querySelectorAll('.rd-btn, .rd-tab, .rd-seg__opt, .rd-classtile, .rd-classes__name, .rd-link__line, .rd-pcard__name, .rd-topbar')) {
    if (el.closest('[hidden], .is-leaving, .is-covered')) continue;
    const r = el.getBoundingClientRect();
    if (r.width === 0) continue;
    const ellipsis = getComputedStyle(el).textOverflow === 'ellipsis';
    if (!ellipsis && el.scrollWidth > el.clientWidth + 1) issues.push({ kind: 'clipped-label', text: (el.textContent || '').trim().slice(0, 40), need: el.scrollWidth, have: el.clientWidth });
  }
  return issues;
}
