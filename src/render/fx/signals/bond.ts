/**
 * The bond of the two souls while a boss turns it against them: a cord from hero to hero that turns crimson, strains,
 * tangles or swells. Alone, it runs to the soul echo that stands in for the partner.
 */
import type { VisualContext } from '../../entities/registries';
import type { FrameView } from '../../api';
import { Cell } from '../atlas';
import { RibbonStyle } from '../ribbons';
import type { BondLook } from './data';

const PIECES = 16;
const KNOTTED = 52;

export class Bond {
  look: BondLook | null = null;
  private last: BondLook | null = null;
  private shown = 0;
  private t = 0;

  set(look: BondLook | null): void {
    if (look === this.look) return;
    this.look = look;
    if (look) this.last = look;
    this.t = 0;
  }
  clear(): void {
    this.look = this.last = null;
    this.shown = 0;
  }

  update(ctx: VisualContext, frame: FrameView, echo: { x: number; y: number } | null): void {
    this.shown += ((this.look ? 1 : 0) - this.shown) * (1 - Math.exp(-ctx.dt * 8));
    const k = ctx.fx;
    const b = this.last;
    if (!k || !b || this.shown < 0.02) return;
    this.t += ctx.dt;
    let ax = 0, ay = 0, bx = 0, by = 0;
    let n = 0;
    for (let i = 0; i < frame.count; i++) {
      const e = frame.ents[i]!;
      if (e.id === 0 || (e.id !== frame.localEnt && e.id !== frame.partnerEnt)) continue;
      if (n++ === 0) {
        ax = e.x;
        ay = e.y;
      } else {
        bx = e.x;
        by = e.y;
      }
    }
    if (n === 0) return;
    if (n === 1) {
      if (!echo) return;
      bx = echo.x;
      by = echo.y;
    }
    const dx = bx - ax;
    const dy = by - ay;
    const len = Math.hypot(dx, dy);
    if (len < 0.4) return;
    const px = -dy / len;
    const py = dx / len;
    const time = ctx.time;
    const blink = b.warn ? 0.62 + 0.38 * Math.sin(this.t * 15) : 1;
    const glow = (b.warn ? 1.6 : 1.25) * (0.85 + 0.15 * Math.sin(time * 6));
    const R = k.ribbons;
    // taut: a straight string that trembles; everything else hangs and sways
    const tremble = b.form === 'taut' ? 0.05 * Math.sin(time * 46) : 0;
    const sway = b.form === 'taut' ? 0 : 0.3;
    R.begin(b.form === 'taut' ? RibbonStyle.Beam : RibbonStyle.Tether, b.color, glow, 0.37);
    const knot = b.form === 'knot';
    const n2 = knot ? KNOTTED : PIECES;
    const size = Math.min(0.5, len * 0.22) * (1 + 0.08 * Math.sin(time * 5));
    for (let i = 0; i <= n2; i++) {
      const q = i / n2;
      // a knotted cord spends most of its length in three loops around the middle
      const inKnot = knot && q > 0.22 && q < 0.78;
      const f = !knot ? q : q <= 0.22 ? (q / 0.22) * 0.5 : q >= 0.78 ? 0.5 + ((q - 0.78) / 0.22) * 0.5 : 0.5;
      const mid = Math.sin(Math.PI * f);
      const off = mid * (sway * (knot ? 0.4 : 1) * Math.sin(time * 1.6 + f * 7) + tremble * Math.sin(f * 40));
      let x = ax + dx * f + px * off;
      let y = ay + dy * f + py * off;
      let z = 1 + (b.form === 'taut' ? 0 : -0.25 * mid);
      let ox = px;
      let oy = py;
      let oz = 0.5;
      if (inKnot) {
        const a = ((q - 0.22) / 0.56) * Math.PI * 6 + time * 0.5;
        const env = Math.sin(((q - 0.22) / 0.56) * Math.PI);
        const r = size * env * (0.75 + 0.25 * Math.cos(a * 1.5));
        const u = Math.cos(a) * r;
        const v = Math.sin(a) * r;
        x += k.right.x * u + k.up.x * v;
        y += k.right.y * u + k.up.y * v;
        z += k.right.z * u + k.up.z * v;
        ox = k.right.x * Math.cos(a) + k.up.x * Math.sin(a);
        oy = k.right.y * Math.cos(a) + k.up.y * Math.sin(a);
        oz = k.right.z * Math.cos(a) + k.up.z * Math.sin(a);
      }
      const swell = b.form === 'swell' ? 1 + 0.8 * Math.max(0, Math.sin(f * 18 - time * 5)) : 1;
      const w = b.half * swell * (inKnot ? 0.62 : b.form === 'taut' ? 0.55 + 0.45 * Math.abs(f - 0.5) * 2 : 1);
      R.section(x - ox * w, y - oy * w, z - oz * w, x + ox * w, y + oy * w, z + oz * w, inKnot ? len * 0.5 + (q - 0.5) * 12 : len * f, this.shown * blink);
    }
    const mx = ax + dx * 0.5;
    const my = ay + dy * 0.5;
    if (b.form === 'taut') {
      // fibres that spring off where it is about to tear
      for (let i = 0; i < 4; i++) {
        const f = 0.5 + (i - 1.5) * 0.06;
        const a = Math.atan2(dy, dx) + (i % 2 ? 0.7 : -0.7);
        const s = 0.16 + 0.05 * Math.sin(time * 21 + i * 2);
        k.cards.push(Cell.Needle, ax + dx * f + Math.cos(a) * s, ay + dy * f + Math.sin(a) * s, 1.05, Math.cos(a) * s, Math.sin(a) * s, 0.06, 0.03, b.color, 1.6, this.shown * blink);
      }
    } else if (b.form === 'swell') {
      const s = 0.3 + 0.12 * Math.sin(time * 9);
      k.face(Cell.Orb, mx, my, 0.85, s, 0, b.color, 1.5, this.shown, 1, 0, -0.2);
    }
  }
}
