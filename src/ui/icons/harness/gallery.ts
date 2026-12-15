/**
 * Dev-only gallery for the icon glyph library (entry: /icons-harness.html).
 *
 *   /icons-harness.html                          every glyph, all frames, 20/32/48 px
 *   /icons-harness.html?sheet=1&group=weapons    QA contact sheet (large glyph + small sizes), optional &grid=1
 *   /icons-harness.html?sheet=1&names=sword,axe  QA sheet for selected glyphs
 */
import '@fontsource/cinzel/600.css';
import '@fontsource/alegreya-sans/400.css';
import '@fontsource/alegreya-sans/500.css';
import '@fontsource/alegreya-sans/700.css';
import './gallery.css';
import { ICON_GLYPHS, ICON_TINTS } from '../../../shared/icons';
import { RARITIES } from '../../../shared/ids';
import { GLYPH_GROUPS, GLYPHS, type GlyphGroup } from '../glyphs';
import { iconSvg, type IconFrame } from '../index';
import { analyzeGlyph } from '../pathdata';

const GROUP_LABELS: Record<GlyphGroup, string> = {
  weapons: 'Waffen',
  items: 'Ausrüstung & Material',
  elements: 'Elemente & Mächte',
  nature: 'Natur & Kreaturen',
  combat: 'Kampf & Bewegung',
  status: 'Zustände & Werte',
  places: 'Orte & Chronik',
  ui: 'Bedienung',
};
const FRAME_LABELS: [IconFrame, string][] = [
  ['none', 'Glyphe'],
  ['ability', 'Fähigkeit'],
  ['talent', 'Talent'],
  ['item', 'Gegenstand'],
  ['round', 'Rund'],
];
const SIZES = [20, 32, 48];
const ELEMENT_TINTS = ['fire', 'frost', 'lightning', 'poison', 'shadow', 'holy', 'soul', 'arcane', 'nature', 'blood', 'void', 'gold', 'bone', 'physical'];

const params = new URLSearchParams(location.search);
const root = document.getElementById('icons-harness')!;

function groupNames(group: GlyphGroup): string[] {
  return Object.keys(GLYPH_GROUPS[group]);
}

function el<K extends keyof HTMLElementTagNameMap>(tag: K, cls?: string, text?: string): HTMLElementTagNameMap[K] {
  const e = document.createElement(tag);
  if (cls) e.className = cls;
  if (text !== undefined) e.textContent = text;
  return e;
}

// ---------------------------------------------------------------------------------------------------------------
// Gallery
// ---------------------------------------------------------------------------------------------------------------

type TintMode = 'bunt' | 'neutral' | 'gesperrt';
let tintMode: TintMode = 'bunt';

function card(name: string, index: number, withLegend: boolean): HTMLElement {
  const c = el('div', 'gh-card');
  c.dataset.glyph = name;
  const tint = ELEMENT_TINTS[index % ELEMENT_TINTS.length]!;
  const rarity = RARITIES[index % RARITIES.length]!;
  const head = el('div', 'gh-name', name);
  head.appendChild(el('small', undefined, tintMode === 'bunt' ? tint : tintMode));
  c.appendChild(head);
  if (withLegend) {
    const legend = el('div', 'gh-legend');
    for (const [, label] of FRAME_LABELS) legend.appendChild(el('span', undefined, label));
    c.appendChild(legend);
  }
  const frames = el('div', 'gh-frames');
  let html = '';
  for (const size of SIZES) {
    for (const [frame] of FRAME_LABELS) {
      const id = tintMode === 'bunt' && frame !== 'none' ? `${name}:${tint}` : name;
      html += iconSvg(id, { frame, size, rarity: frame === 'item' ? rarity : undefined, dim: tintMode === 'gesperrt' });
    }
  }
  frames.innerHTML = html;
  c.appendChild(frames);
  return c;
}

function renderGallery(): void {
  root.textContent = '';
  const top = el('header', 'gh-top');
  const title = el('div', 'gh-title');
  title.innerHTML = iconSvg('eclipse:gold', { size: 24 });
  title.appendChild(el('span', undefined, 'Glyphen'));
  title.appendChild(el('span', 'gh-count', `${ICON_GLYPHS.length} Zeichen`));
  top.appendChild(title);
  const chips = el('nav', 'gh-chips');
  top.appendChild(chips);
  root.appendChild(top);
  const scroll = el('main', 'gh-scroll');
  root.appendChild(scroll);

  const modes: [TintMode, string, string][] = [
    ['bunt', 'Getönt', 'flame:fire'],
    ['neutral', 'Neutral', 'rune1'],
    ['gesperrt', 'Gesperrt', 'lock'],
  ];
  for (const [mode, label, icon] of modes) {
    const b = el('button', 'gh-chip');
    b.type = 'button';
    b.innerHTML = iconSvg(icon, { size: 20 });
    b.appendChild(el('span', undefined, label));
    b.setAttribute('aria-pressed', String(tintMode === mode));
    b.addEventListener('click', () => {
      tintMode = mode;
      const y = scroll.scrollTop;
      renderGallery();
      (root.querySelector('.gh-scroll') as HTMLElement).scrollTop = y;
    });
    chips.appendChild(b);
  }

  let index = 0;
  for (const group of Object.keys(GLYPH_GROUPS) as GlyphGroup[]) {
    const names = groupNames(group);
    if (names.length === 0) continue;
    const section = el('section', 'gh-section');
    section.id = `g-${group}`;
    section.appendChild(el('h2', undefined, `${GROUP_LABELS[group]} · ${names.length}`));
    const grid = el('div', 'gh-grid');
    names.forEach((name, i) => grid.appendChild(card(name, index++, i === 0)));
    section.appendChild(grid);
    scroll.appendChild(section);

    const jump = el('button', 'gh-chip', GROUP_LABELS[group]);
    jump.type = 'button';
    jump.addEventListener('click', () => scroll.scrollTo({ top: section.offsetTop - 4, behavior: 'smooth' }));
    chips.appendChild(jump);
  }
}

// ---------------------------------------------------------------------------------------------------------------
// QA contact sheet
// ---------------------------------------------------------------------------------------------------------------

function renderSheet(): void {
  document.documentElement.style.overflow = 'auto';
  document.body.style.overflow = 'auto';
  root.style.position = 'static';
  root.style.height = 'auto';
  const group = params.get('group') as GlyphGroup | null;
  const namesParam = params.get('names');
  let names: string[] = namesParam ? namesParam.split(',') : group && group in GLYPH_GROUPS ? groupNames(group) : Object.keys(GLYPHS);
  const from = Number(params.get('from') ?? 0);
  const count = Number(params.get('count') ?? names.length);
  names = names.slice(from, from + count);
  const big = Number(params.get('big') ?? 72);
  const showGrid = params.get('grid') === '1';
  const variant = params.get('v') ?? '1';
  const sheet = el('div', 'qa');
  sheet.style.setProperty('--cols', params.get('cols') ?? '8');
  names.forEach((name, i) => {
    const cell = el('div', 'qa-cell');
    const b = el('div', 'qa-big' + (showGrid ? ' grid' : ''));
    b.innerHTML = iconSvg(name, { size: big });
    cell.appendChild(b);
    const tint = ELEMENT_TINTS[i % ELEMENT_TINTS.length]!;
    const s1 = el('div', 'qa-small');
    const s2 = el('div', 'qa-small');
    if (variant === '2') {
      // Second-pass sheet: phone sizes in the frames the game uses most.
      s1.innerHTML = iconSvg(name, { size: 20 }) + iconSvg(`${name}:${tint}`, { size: 24, frame: 'round' });
      s2.innerHTML = iconSvg(name, { size: 32, frame: 'item', rarity: RARITIES[i % RARITIES.length] }) + iconSvg(`${name}:${tint}`, { size: 32, frame: 'talent', dim: i % 3 === 0 });
    } else {
      s1.innerHTML = iconSvg(name, { size: 20 }) + iconSvg(name, { size: 16 });
      s2.innerHTML = iconSvg(`${name}:${tint}`, { size: 32, frame: 'ability' });
    }
    cell.appendChild(s1);
    cell.appendChild(s2);
    const data = (GLYPHS as Record<string, string>)[name];
    const info = data ? analyzeGlyph(data) : undefined;
    const label = el('div', 'qa-name', name);
    if (info) {
      const w = info.maxX - info.minX;
      const h = info.maxY - info.minY;
      const dx = (info.minX + info.maxX) / 2 - 12;
      const dy = (info.minY + info.maxY) / 2 - 12;
      if (Math.max(w, h) < 17 || Math.abs(dx) > 1 || Math.abs(dy) > 1 || !info.ok) {
        label.appendChild(el('span', 'qa-flag', ` ${w.toFixed(0)}×${h.toFixed(0)} ${dx.toFixed(1)},${dy.toFixed(1)}`));
      }
    }
    cell.appendChild(label);
    sheet.appendChild(cell);
  });
  root.appendChild(sheet);
  (window as unknown as { __qaCount: number }).__qaCount = names.length;
}

if (params.get('sheet') === '1') renderSheet();
else renderGallery();
(window as unknown as { __iconsReady: boolean }).__iconsReady = true;
// Tint table is referenced so the harness fails loudly if the vocabulary import breaks.
if (Object.keys(ICON_TINTS).length === 0) throw new Error('ICON_TINTS missing');
