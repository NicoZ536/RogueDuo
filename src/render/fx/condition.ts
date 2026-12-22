/**
 * The state of an enemy, legible at a glance: what his armour does to a blow, which side of him is open, and up to
 * three signs for the conditions that change what to do. Immediate mode, all through the shared batches.
 */
import type { Color } from 'three';
import { statusBit } from '../../shared/ids';
import type { StatusId } from '../../shared/ids';
import { EntFlag } from '../../sim/api';
import { DecalShape } from '../entities/decalShader';
import type { VisualContext } from '../entities/registries';
import { Cell } from './cells';

const TAU = Math.PI * 2;

// ── armour ───────────────────────────────────────────────────────────────────────────────────────────────────

/** Three shields, three answers: soak it (break it), untouchable (wait), reflecting (stop hitting). */
export const SHIELD_NONE = 0;
export const SHIELD_SOAK = 1;
export const SHIELD_CLOSED = 2;
export const SHIELD_MIRROR = 3;

export function shieldLook(flags: number, shield: number, enemy: boolean): number {
  if (flags & EntFlag.Reflecting) return SHIELD_MIRROR;
  if (enemy && flags & EntFlag.Invulnerable) return SHIELD_CLOSED;
  if (flags & (EntFlag.Shielded | EntFlag.Invulnerable) || shield > 0) return SHIELD_SOAK;
  return SHIELD_NONE;
}
/** Colour of the contour (written into `out`), returns its strength. */
export function shieldTint(look: number, time: number, out: Color, enemy: boolean): number {
  if (look === SHIELD_MIRROR) {
    // glass: hard flicker between white and the red that says stop
    const f = Math.sin(time * 11) > 0.1;
    out.setHex(f ? 0xffffff : 0xff4a5a);
    return f ? 1.05 : 0.8;
  }
  if (look === SHIELD_CLOSED) {
    out.setHex(0xe8dcc0);
    return 0.62;
  }
  // the cyan of the souls belongs to the heroes: an enemy's shield is steel blue
  out.setHex(enemy ? 0x8fc4e8 : 0x6fe3e1);
  return enemy ? 0.55 : 0.42;
}

export function armourSigns(ctx: VisualContext, look: number, x: number, y: number, z: number, foot: number, height: number, id: number): void {
  const k = ctx.fx;
  if (!k) return;
  const t = ctx.time;
  if (look === SHIELD_MIRROR) {
    // shards that stand outwards and turn: whoever strikes them cuts himself
    const n = k.lite ? 4 : 7;
    const r = foot * 1.5 + 0.2;
    ctx.decals.push(DecalShape.Ring, x, y, r * 1.12, r * 1.12, 0, 0xff4a5a, 0.95, 0.95, 0, 0.9, 0.03, 0.036, 0.7, id);
    for (let i = 0; i < n; i++) {
      const a = (i / n) * TAU + t * 1.7;
      const c = Math.cos(a);
      const s = Math.sin(a);
      const l = 0.34 + 0.05 * Math.sin(t * 9 + i);
      k.cards.push(Cell.Glass, x + c * r, y + s * r, z + height * 0.45, c * l, s * l, 0.06, l * 0.42, i % 2 ? 0xffffff : 0xffc0d8, 1.5, 1, 1, 0, s < 0 ? 0.7 : -0.2);
    }
  } else if (look === SHIELD_CLOSED) {
    // closed plate: a still, double ring, nothing moves in it
    const r = foot * 1.55;
    ctx.decals.push(DecalShape.Ring, x, y, r, r, 0, 0xe8dcc0, 0.7, 0.95, 0, 0.84, 0.03, 0.036, 0.8, id);
  } else {
    // leaves of a shield that carries its own strength, circling
    const n = k.lite ? 2 : 3;
    const r = foot * 1.25 + 0.15;
    for (let i = 0; i < n; i++) {
      const a = (i / n) * TAU - t * 0.9;
      const s = Math.sin(a);
      const size = 0.28 + 0.05 * height;
      k.face(Cell.Shield, x + Math.cos(a) * r, y + s * r, z + height * 0.45, size, 0, 0x8fc4e8, 1.1, 0.85, 0.9, 0, s < 0 ? 0.6 : -0.2, 0.35 + 0.55 * Math.abs(s));
    }
  }
}

// ── the open side ────────────────────────────────────────────────────────────────────────────────────────────

/** `facing` = sim angle the body shows. `loud`: elites and bosses; the crowd gets a thin arc. */
export function weakSide(ctx: VisualContext, flags: number, x: number, y: number, foot: number, height: number, facing: number, id: number, loud: boolean): void {
  const gold = 0xffc23c;
  const D = ctx.decals;
  if (flags & EntFlag.Exposed) {
    // the ground under him is cracked, sparks of plate fall off: now
    const beat = 0.75 + 0.25 * Math.sin(ctx.time * 13 + id);
    D.push(DecalShape.Crack, x, y, foot * 2, foot * 2, id, gold, 1.4 * beat, 1, 1, 0, 0.05, 0.035, 0.9, id * 0.7);
    const k = ctx.fx;
    if (k) k.face(Cell.CrackStar, x, y, height * 0.62, 0.2 + 0.06 * height, 0.3 * Math.sin(ctx.time * 3 + id), gold, 1.5 * beat, 0.92, 1, 0, -0.6);
    return;
  }
  const a = flags & EntFlag.WeakFront ? facing : facing + Math.PI;
  const r = foot * (loud ? 1.75 : 1.6);
  const breath = 0.8 + 0.2 * Math.sin(ctx.time * 2.6 + id);
  D.push(DecalShape.Bracket, x, y, r, r, a, gold, (loud ? 1.35 : 0.95) * breath, loud ? 0.95 : 0.7, 1, 0.72, 0.05, 0.036, 0.75, id);
}

/** The second face of a twin body: threads of glyphs wind around it. */
export function altSign(ctx: VisualContext, x: number, y: number, foot: number, height: number, k01: number, id: number): void {
  const k = ctx.fx;
  if (!k) return;
  const c = 0xd06bff;
  ctx.decals.push(DecalShape.Vortex, x, y, foot * 2, foot * 2, 0, c, 0.8, 0.8 * k01, 1, 0.22, 0.05, 0.03, 0.5, id);
  const n = k.lite ? 3 : 6;
  for (let i = 0; i < n; i++) {
    const u = (ctx.time * 0.16 + i / n) % 1;
    const a = u * TAU * 1.5 + i;
    const s = Math.sin(a);
    k.face(Cell.Glyph + (i % 4), x + Math.cos(a) * foot * 1.5, y + s * foot * 1.5, 0.3 + u * height, 0.2, 0, c, 1.4, k01 * Math.sin(Math.PI * u), 1, 0, s < 0 ? 0.6 : -0.2);
  }
}

// ── conditions ───────────────────────────────────────────────────────────────────────────────────────────────

/** Signs in order of importance: what the players can use first, then what they have to fear, then the rest. */
export const SIGNS: readonly (readonly [StatusId, number, number])[] = [
  ['mark', Cell.IcoMark, 0xffb040],
  ['vulnerable', Cell.IcoVulnerable, 0xffc23c],
  ['root', Cell.IcoRoot, 0x9ce06a],
  ['silence', Cell.IcoSilence, 0xb58cff],
  ['thorns', Cell.IcoThorns, 0xff5a4a],
  ['barrier', Cell.IcoBarrier, 0x8fc4e8],
  ['unstoppable', Cell.IcoUnstoppable, 0xff8a4a],
  ['blind', Cell.IcoBlind, 0xd8cfe8],
  ['might', Cell.IcoMight, 0xff6a5a],
  ['haste', Cell.IcoHaste, 0xffd86a],
  ['slow', Cell.IcoSlow, 0x7fb0ff],
  ['sanded', Cell.IcoSanded, 0xe8c888],
];
const BITS = SIGNS.map((s) => statusBit(s[0]));
let ANY = 0;
for (const b of BITS) ANY |= b;
export const MAX_SIGNS = 3;

/** Up to three medals in a row, centred over (x, y) at height z. Returns how many were drawn. */
export function statusSigns(ctx: VisualContext, status: number, x: number, y: number, z: number): number {
  const k = ctx.fx;
  if (!k || (status & ANY) === 0) return 0;
  let n = 0;
  for (let i = 0; i < BITS.length && n < MAX_SIGNS; i++) if (status & (BITS[i] as number)) n++;
  const step = 0.5;
  let at = -((n - 1) / 2) * step;
  let left = n;
  for (let i = 0; i < BITS.length && left > 0; i++) {
    if (!(status & (BITS[i] as number))) continue;
    const s = SIGNS[i] as (typeof SIGNS)[number];
    k.face(s[1], x + k.right.x * at, y + k.right.y * at, z, 0.235, 0, s[2], 1.25, 1, 1, 0, -2.5);
    at += step;
    left--;
  }
  return n;
}
