/** Hazard instances of a room (E-f1 … E-f9). Everything keeps a fair distance from spawns, doors and stations. */
import { Tile, type RoomLayout } from '../../../api';
import { addHazard, addLight, addProp, type Point } from '../../../world/grid';
import type { RoomBuilder } from '../../../world/roomgen';
import { hitsAny } from '../../../world/toolkit';
import { cellOf, propRadius, reach, walkMask } from '../../../world/validate';
import { MAGENTA } from './clusters';
import type { AbSite } from './site';
import { rimField } from './ways';

/** The rim of the void: one instance stands for the whole room. */
export function voidEdge(l: RoomLayout): void {
  addHazard(l, 'hz_void_edge', 'rect', l.w / 2, l.h / 2, 0, { h: 0 });
}
export function gravity(l: RoomLayout): void {
  addHazard(l, 'hz_gravity_shift', 'rect', l.w / 2, l.h / 2, 0, { h: 0 });
}
/** Nearest firm place around a point that keeps `rimMin` cells from the void and `r` from everything in use. */
export function firm(b: RoomBuilder, p: Point, r: number, rimMin: number, within = 5, span = 1, ok?: (x: number, y: number) => boolean): Point | null {
  const { l } = b;
  const rim = rimField(l);
  for (let d = 0; d <= within; d += 0.5) {
    const n = d === 0 ? 1 : 12;
    for (let k = 0; k < n; k++) {
      const x = Math.floor(p.x + Math.cos((k / n) * 6.283) * d) + 0.5;
      const y = Math.floor(p.y + Math.sin((k / n) * 6.283) * d) + 0.5;
      if (x < 2 || y < 2 || x > l.w - 2 || y > l.h - 2) continue;
      const i = cellOf(l, { x, y });
      const t = l.tiles[i];
      if (!b.mask[i] || rim[i] < rimMin || (t !== Tile.Floor && t !== Tile.FloorAlt) || hitsAny(b.keepOut, x, y, r) || hitsAny(b.fair, x, y, r * span)) continue;
      if (ok && !ok(x, y)) continue;
      return { x, y };
    }
  }
  return null;
}
/** One can walk round a circle here: it does not lie across the only way. */
function goesRound(b: RoomBuilder, x: number, y: number, r: number): boolean {
  const { l } = b;
  const cut = walkMask(l);
  let before = 0;
  for (let i = 0; i < cut.length; i++) {
    const inside = Math.hypot((i % l.w) + 0.5 - x, Math.floor(i / l.w) + 0.5 - y) < r;
    if (inside) cut[i] = 0;
    else if (cut[i]) before++;
  }
  const seen = reach(l, cut, l.spawns[0]);
  let after = 0;
  for (let i = 0; i < seen.length; i++) after += seen[i];
  return before - after <= SCRAPS;
}
/** Cells that may be cut off by such a circle (corners behind it). */
const SCRAPS = 6;
/** Pairs of teleport fields, glyph by glyph (the script pairs neighbours in the list). */
export function fields(b: RoomBuilder, s: AbSite, max: number): number {
  const { l, rng } = b;
  let glyph = 0;
  for (let i = 0; i + 1 < s.fields.length && glyph < max; i += 2) {
    const round = (x: number, y: number): boolean => goesRound(b, x, y, 2);
    const p = firm(b, s.fields[i], 1.1, 2, 5, 1, round);
    const q = firm(b, s.fields[i + 1], 1.1, 2, 5, 1, round);
    if (!p || !q || Math.hypot(p.x - q.x, p.y - q.y) < 9) continue;
    for (const f of [p, q]) {
      addHazard(l, 'hz_teleport_field', 'circle', f.x, f.y, 1.2, { phase: glyph });
      addLight(l, f.x, f.y, MAGENTA, 0.6, 3, 0.8, 0.1);
      addProp(l, 'ab_rift_tear', f.x, f.y - 1.3, { rot: Math.PI / 2, scale: 0.8, variant: rng.int(0, 255) });
      b.keepOut.push({ x: f.x, y: f.y, r: 2 });
    }
    glyph++;
  }
  return glyph;
}
export function bubbles(b: RoomBuilder, s: AbSite, count: number, slowShare: number): void {
  let n = 0;
  for (const c of s.bubbles) {
    if (n >= count) return;
    if (hitsAny(b.fair, c.x, c.y, c.r - 0.5)) continue;
    addHazard(b.l, 'hz_distortion', 'circle', c.x, c.y, Math.max(3, Math.min(5, c.r)), { phase: b.rng.chance(slowShare) ? 0 : 1 });
    n++;
  }
}
/** Echo zones hang under a bell; the bell is a prop in their middle. */
export function bells(b: RoomBuilder, s: AbSite, count: number): number {
  let n = 0;
  for (const c of s.bells) {
    if (n >= count) break;
    const p = firm(b, c, 1.4, 2, 4, 1.4);
    if (!p) continue;
    addProp(b.l, 'ab_echo_bell', p.x, p.y, { rot: 0 });
    addHazard(b.l, 'hz_echo_zone', 'circle', p.x, p.y, Math.max(3.5, Math.min(5, c.r)));
    b.keepOut.push({ x: p.x, y: p.y, r: 1.8 });
    n++;
  }
  return n;
}
export function pylons(b: RoomBuilder, s: AbSite, count: number): number {
  let n = 0;
  for (const c of s.pylons) {
    if (n >= count) break;
    const p = firm(b, c, 1, 2, 5);
    if (!p) continue;
    addProp(b.l, 'ab_gravity_pylon', p.x, p.y, { rot: 0 });
    addLight(b.l, p.x, p.y, MAGENTA, 0.8, 5, 1.6, 0.1);
    b.keepOut.push({ x: p.x, y: p.y, r: 1.8 });
    n++;
  }
  return n;
}
/** Floor that comes and goes. Never under echo zones, stations, spawns and doors. */
export function panels(b: RoomBuilder, s: AbSite): number {
  const { l, rng } = b;
  const zones = l.hazards.filter((h) => h.def === 'hz_echo_zone' || h.def === 'hz_teleport_field');
  let n = 0;
  for (const p of s.panels) {
    const r = Math.max(p.r, p.h);
    if (hitsAny(b.fair, p.x, p.y, r + 1) || zones.some((z) => Math.hypot(z.x - p.x, z.y - p.y) < (z.def === 'hz_echo_zone' ? r + 0.5 : r + z.r + 0.4))) continue;
    // nothing that stands on the floor may hang in the air: panels stay clear of it, later cover stays clear of them
    if (l.props.some((q) => { const k = propRadius(q.def) * q.scale; return k > 0 && Math.abs(q.x - p.x) < p.r + k && Math.abs(q.y - p.y) < p.h + k; })) continue;
    b.keepOut.push({ x: p.x, y: p.y, r: r + 0.3 });
    addHazard(l, 'hz_shifting_arena', 'rect', p.x, p.y, p.r, { h: p.h, phase: rng.int(0, 6) });
    n++;
  }
  return n;
}
/** Dressing that came later may have ended up on a panel: that floor stays where it is. */
export function steadyPanels(l: RoomLayout): void {
  for (let i = l.hazards.length - 1; i >= 0; i--) {
    const h = l.hazards[i];
    if (h.def !== 'hz_shifting_arena') continue;
    if (l.props.some((p) => propRadius(p.def) > 0 && Math.abs(p.x - h.x) < h.r && Math.abs(p.y - h.y) < (h.h ?? h.r))) l.hazards.splice(i, 1);
  }
}
