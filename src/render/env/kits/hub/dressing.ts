/**
 * What the layout does not know: the keep around the refuge. A curtain wall with towers follows the outline of the
 * ward (north, west and east; the camera side stays low), every workshop gets contact, light and warmth on the ground,
 * and the quiet edges fill up with the household of two hundred people — wood stacks, laundry, a cat by the fire.
 * Nothing here collides: pieces only stand on the wall mass or in its last half metre.
 */
import { HUB_BUILDING_IDS } from '../../../../shared/ids';
import { Tile } from '../../../../sim/api';
import type { PropInst, RoomLayout } from '../../../../sim/api';
import { registerPropVisual } from '../../props';
import { Bank } from '../../ink/terrain';
import { hash } from '../fluesterwald/growth';
import { rampart, RAMPART_VARIANTS, rubblePile, tower } from './keep';
import { bench, catByFire, hayCart, hearthFire, herbBed, hovel, laundry, ravens, stores, toddlerToys, well, woodpile } from './life';

/** Facing of a piece whose front (+Z) should look along the sim direction (dx, dy). */
const face = (dx: number, dy: number): number => Math.atan2(dy, dx);
const FRONT = Math.PI / 2;

/** Copy of the layout with the dressing added (the original stays untouched: the simulation uses it). */
export function dressRefuge(layout: RoomLayout): RoomLayout {
  const centre = layout.tags.center ?? { x: layout.w / 2, y: layout.h / 2 };
  const stage = /bastion/.test(layout.theme) ? 2 : /hof/.test(layout.theme) ? 1 : 0;
  const props: PropInst[] = [];
  for (const p of layout.props) {
    const d = Math.hypot(p.x - centre.x, p.y - centre.y);
    if (p.def === 'banner' && d < 5.4) continue; // flags (no collision) must not stand in the way of the fire
    if (p.def === 'bones' && (stage > 0 || hash(p.x * 3.1 + p.y) > 0.3)) continue; // people live here: the dead are buried
    if (p.def === 'campfire') props.push({ ...p, def: 'hubk_campfire' });
    else if (p.def === 'fw_rock' && p.scale > 0.9) props.push({ ...p, scale: 0.9 });
    else props.push(p);
  }
  const out: RoomLayout = { ...layout, props };
  const add = (def: string, x: number, y: number, rot = FRONT, scale = 1, variant = 0): void => void props.push({ def, x, y, rot, scale, variant, ent: 0 });
  const bank = new Bank(layout);

  // ── light and contact of the workshops ──────────────────────────────────────────────────────────────────
  for (const b of HUB_BUILDING_IDS) {
    const t = layout.tags['hub_' + b];
    if (!t) continue;
    const lvl = layout.hubLevels?.[b] ?? 0;
    add('hubk_base', t.x, t.y);
    add('hubk_lit', t.x - 0.4, t.y + 0.7, FRONT, 0.9 + lvl * 0.06);
    if (b === 'portal') add('hubk_cool', t.x, t.y + 0.6, FRONT, 1);
    else add(b === 'smith' || lvl >= 3 ? 'hubk_hearth' : 'hubk_warm', t.x, t.y + 0.5);
  }
  for (const k of ['memorial', 'overlook']) if (layout.tags[k]) add('hubk_lit', layout.tags[k].x, layout.tags[k].y - 0.6, FRONT, 0.8);

  // ── curtain wall: the outline of the ward, seen from its centre ─────────────────────────────────────────
  const N = 240;
  const rad: number[] = [];
  for (let i = 0; i < N; i++) {
    const a = (i / N) * Math.PI * 2;
    let far = 4;
    for (let r = 4; r < 34; r += 0.25) {
      const x = centre.x + Math.cos(a) * r;
      const y = centre.y + Math.sin(a) * r;
      if (x < 0 || y < 0 || x >= layout.w || y >= layout.h) break;
      const tile = layout.tiles[Math.floor(y) * layout.w + Math.floor(x)];
      if (tile === Tile.Floor || tile === Tile.FloorAlt) far = r;
    }
    rad.push(far);
  }
  const at = (i: number): { x: number; y: number } => {
    // rounded envelope: the wall never dives into a recess of the outline
    let m = 0;
    let s = 0;
    for (let k = -7; k <= 7; k++) {
      const v = Math.max(rad[(i + k + N) % N] as number, 0.5 * ((rad[(i + k * 2 + N) % N] as number) + (rad[(i - k * 2 + N * 2) % N] as number)));
      const w = 8 - Math.abs(k);
      m += v * w;
      s += w;
    }
    const r = Math.max(m / s, rad[i % N] as number) + 2.1;
    const a = (i / N) * Math.PI * 2;
    return { x: centre.x + Math.cos(a) * r, y: centre.y + Math.sin(a) * r };
  };
  const STEP = 2.42;
  let last: { x: number; y: number } | null = null;
  let n = 0;
  // from the south-east over the north to the south-west
  for (let i = Math.round(N * 0.06); i >= -Math.round(N * 0.56); i--) {
    const p = at(((i % N) + N) % N);
    if (last && Math.hypot(p.x - last.x, p.y - last.y) < STEP) continue;
    if (last) {
      const dx = p.x - last.x;
      const dy = p.y - last.y;
      const mx = (p.x + last.x) / 2;
      const my = (p.y + last.y) / 2;
      // normal towards the ward
      let nx = -dy;
      let ny = dx;
      if (nx * (centre.x - mx) + ny * (centre.y - my) < 0) {
        nx = -nx;
        ny = -ny;
      }
      const low = bank.lowness(mx, my);
      const isTower = n % 6 === 3;
      if (low < 0.3 && bank.inside(mx, my) > 0.7) {
        const ruin = hash(n * 7 + 3);
        if (isTower) add('hubk_tower', mx, my, face(nx, ny), 1, (n + (stage > 0 ? 1 : 0)) % 3);
        else if (ruin > [0.3, 0.14, 0.03][stage]!) {
          const v = ruin < [0.62, 0.36, 0.12][stage]! ? 3 + (n % 2) : n % 3;
          add('hubk_rampart', mx, my, face(nx, ny), Math.hypot(dx, dy) / 2.42, v);
          if (hash(n * 13) > 0.78) add('hubk_ravens', mx, my, face(nx, ny), 1, n);
        } else add('hubk_rubble', mx, my, n, 1.4, n);
      }
      n++;
    }
    last = p;
  }

  // ── the people: cottages leaning on the inside of the wall ─────────────────────────────────────────────
  const homes = 5 + stage * 3;
  const placed: { x: number; y: number }[] = [];
  for (let i = 0; i < 900 && placed.length < homes; i++) {
    const x = 1.5 + hash(i * 5 + 71) * (layout.w - 3);
    const y = 1.2 + hash(i * 5 + 72) * (layout.h - 3);
    const e = bank.inside(x, y);
    if (e < 0.86 || bank.lowness(x, y) > 0.2 || y > centre.y + layout.h * 0.2) continue;
    if (bank.inside(x, y + 2.6) > 0.5 && bank.inside(x + (x < centre.x ? 2.6 : -2.6), y) > 0.5) continue;
    if (placed.some((p) => Math.hypot(p.x - x, p.y - y) < 4.2)) continue;
    if (props.some((p) => (/^hub_|tower|rampart|pillar|statue/.test(p.def) ? Math.hypot(p.x - x, p.y - y) < 2.0 : false))) continue;
    if (HUB_BUILDING_IDS.some((b) => layout.tags['hub_' + b] && Math.hypot(layout.tags['hub_' + b]!.x - x, layout.tags['hub_' + b]!.y - y) < 3.5)) continue;
    const side = bank.inside(x, y + 2.6) > 0.5 ? (x < centre.x ? 0 : Math.PI) : FRONT + (x < centre.x ? -0.25 : 0.25);
    placed.push({ x, y });
    add('hubk_hovel', x, y, side, 1, i % 4);
  }
  for (let i = props.length - 1; i >= 0; i--) if (/^fw_(rock|ruin|bush|tree)/.test(props[i]!.def) && bank.inside(props[i]!.x, props[i]!.y) > 0.7 && placed.some((p) => Math.hypot(p.x - props[i]!.x, p.y - props[i]!.y) < 1.7)) props.splice(i, 1);

  // ── household along the edges ───────────────────────────────────────────────────────────────────────────
  const blocked = (x: number, y: number, r: number): boolean => {
    for (const id of Object.keys(layout.tags)) {
      const t = layout.tags[id]!;
      if (Math.hypot(t.x - x, t.y - y) < (id.startsWith('hub_') ? 3 : 1.5) + r) return true;
    }
    for (const p of props) if (!/^hubk_(lit|warm|hearth|cool|base|rampart|tower|ravens|hovel)/.test(p.def) && Math.hypot(p.x - x, p.y - y) < 0.9 + r) return true;
    return false;
  };
  const kinds: [string, number][] = [['hubk_woodpile', 1], ['hubk_stores', 0.9], ['hubk_laundry', 1.6], ['hubk_herbbed', 1], ['hubk_bench', 0.9], ['hubk_well', 1.1], ['hubk_haycart', 1.4], ['hubk_stores', 0.9], ['hubk_toys', 0.6]];
  let k = 0;
  const want = 7 + stage * 4;
  for (let i = 0; i < 700 && k < want; i++) {
    const x = 1.5 + hash(i * 3 + 1) * (layout.w - 3);
    const y = 1.5 + hash(i * 3 + 2) * (layout.h - 3);
    const e = bank.inside(x, y);
    if (e < 0.4 || e > 0.6 || bank.lowness(x, y) > 0.3) continue;
    const [def, r] = kinds[k % kinds.length]!;
    if (blocked(x, y, r)) continue;
    // the back leans against the wall: look down the gradient
    const gx = bank.inside(x - 0.6, y) - bank.inside(x + 0.6, y);
    const gy = bank.inside(x, y - 0.6) - bank.inside(x, y + 0.6);
    const yaw = def === 'hubk_haycart' ? face(gx, gy) + 0.6 : face(gx, Math.max(gy, 0.1));
    add(def, x + gx * 0.3, y + gy * 0.3, yaw, 1, i);
    k++;
  }
  add('hubk_cat', centre.x + 1.5, centre.y - 0.35, FRONT - 0.7, 1, 0);
  const o = layout.tags.overlook;
  if (o) add('hubk_cat', o.x - 1.0, o.y - 0.9, FRONT, 1, 1);
  return out;
}

let registered = false;
export function registerHubProps(): void {
  if (registered) return;
  registered = true;
  const st = { castShadow: false };
  for (const id of ['hubk_base', 'hubk_lit', 'hubk_warm', 'hubk_hearth', 'hubk_cool']) registerPropVisual(id, { hidden: true });
  registerPropVisual('hubk_rampart', { parts: rampart, variants: RAMPART_VARIANTS, height: 3, ...st });
  registerPropVisual('hubk_tower', { parts: tower, variants: 3, height: 6, ...st });
  registerPropVisual('hubk_hovel', { parts: hovel, variants: 4, height: 3, ...st });
  registerPropVisual('hubk_campfire', { parts: hearthFire, height: 1.4, light: { color: 0xff8a3c, intensity: 1.6, radius: 10, z: 1.1, flicker: 0.3 }, ...st });
  registerPropVisual('hubk_rubble', { parts: rubblePile, variants: 4, height: 0.7, ...st });
  registerPropVisual('hubk_woodpile', { parts: woodpile, variants: 2, height: 1, ...st });
  registerPropVisual('hubk_stores', { parts: stores, variants: 3, height: 1.1, ...st });
  registerPropVisual('hubk_laundry', { parts: laundry, variants: 2, height: 2, ...st });
  registerPropVisual('hubk_herbbed', { parts: herbBed, variants: 2, height: 0.6, ...st });
  registerPropVisual('hubk_bench', { parts: bench, variants: 2, height: 0.9, ...st });
  registerPropVisual('hubk_well', { parts: well, height: 2.2, ...st });
  registerPropVisual('hubk_haycart', { parts: hayCart, height: 1.4, ...st });
  registerPropVisual('hubk_toys', { parts: toddlerToys, height: 0.4, ...st });
  registerPropVisual('hubk_ravens', { parts: ravens, variants: 2, height: 3.4, ...st });
  registerPropVisual('hubk_cat', { parts: catByFire, variants: 2, height: 0.3, ...st });
}
