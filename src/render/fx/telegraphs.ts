/**
 * Attack warnings on the ground. Hostile = red with an ink bed, a hatched field and a bright edge (readable on snow,
 * lava and dark moss alike); allied = colour of the element, thin and mostly transparent. The fill runs towards the
 * moment of the impact, the last fifth pulses, the impact itself is one hard flash.
 */
import type { SimEvent, TelegraphShape } from '../../sim/api';
import type { FrameView } from '../api';
import { DecalShape } from '../entities/decalShader';
import type { DecalBatch } from '../entities/batches';

interface Telegraph {
  active: boolean;
  id: number;
  shape: TelegraphShape;
  x: number;
  y: number;
  dir: number;
  dur: number;
  t: number;
  follow: number;
  style: string;
  hostile: boolean;
  ending: number;
}

const MAX_TELEGRAPHS = 64;
const FLASH = 0.14;

const COLORS: Record<string, readonly [color: number, intensity: number]> = {
  danger: [0xff2f14, 1.35],
  boss: [0xff2010, 1.6],
  hazard: [0xff6a14, 1.3],
  heal: [0x8be05a, 1.0],
  soul: [0x44e6cf, 1.0],
};

export class Telegraphs {
  private readonly pool: Telegraph[] = [];

  constructor() {
    for (let i = 0; i < MAX_TELEGRAPHS; i++) {
      this.pool.push({ active: false, id: 0, shape: { k: 'circle', r: 1 }, x: 0, y: 0, dir: 0, dur: 1, t: 0, follow: 0, style: 'danger', hostile: true, ending: -1 });
    }
  }

  add(e: Extract<SimEvent, { t: 'telegraph' }>): void {
    let slot: Telegraph | null = null;
    for (let i = 0; i < MAX_TELEGRAPHS; i++) {
      const t = this.pool[i] as Telegraph;
      if (t.active && t.id === e.id) {
        slot = t;
        break;
      }
      if (!t.active && !slot) slot = t;
    }
    if (!slot) return;
    slot.active = true;
    slot.id = e.id;
    slot.shape = e.shape;
    slot.x = e.x;
    slot.y = e.y;
    slot.dir = e.dir;
    slot.dur = Math.max(0.05, e.dur);
    slot.t = 0;
    slot.follow = e.follow ?? 0;
    slot.hostile = e.hostile;
    slot.style = e.style ?? (e.hostile ? 'danger' : 'soul');
    slot.ending = -1;
  }

  end(id: number): void {
    for (let i = 0; i < MAX_TELEGRAPHS; i++) {
      const t = this.pool[i] as Telegraph;
      if (t.active && t.id === id && t.ending < 0) t.ending = 0;
    }
  }

  update(dt: number, frame: FrameView, decals: DecalBatch): void {
    for (let i = 0; i < MAX_TELEGRAPHS; i++) {
      const t = this.pool[i] as Telegraph;
      if (!t.active) continue;
      t.t += dt;
      if (t.ending < 0 && t.t >= t.dur) t.ending = 0;
      if (t.ending >= 0) {
        t.ending += dt;
        if (t.ending > FLASH) {
          t.active = false;
          continue;
        }
      }
      if (t.follow) {
        for (let k = 0; k < frame.count; k++) {
          const en = frame.ents[k]!;
          if (en.id === t.follow) {
            t.x = en.x;
            t.y = en.y;
            break;
          }
        }
      }
      const style = COLORS[t.style] ?? COLORS.danger!;
      const fill = Math.min(1, t.t / t.dur);
      let alpha = Math.min(1, t.t * 12);
      let boost = 0.85 + fill * 0.3;
      const left = t.dur - t.t;
      if (left < Math.min(0.25, t.dur * 0.22)) boost += 0.35 * (0.5 + 0.5 * Math.sin(t.t * 48));
      if (t.ending >= 0) {
        alpha = 1 - t.ending / FLASH;
        boost = 1.9;
      }
      const hostile = t.hostile;
      const edge = hostile ? 0.08 : 0.035;
      const cover = hostile ? 0.92 : 0.32;
      const glow = style[1] * boost * (hostile ? 1 : 0.75);
      const sh = t.shape;
      switch (sh.k) {
        case 'circle':
          decals.push(DecalShape.Circle, t.x, t.y, sh.r, sh.r, 0, style[0], glow, alpha, fill, 0, edge / Math.max(0.6, sh.r * 0.5), 0.05, cover);
          break;
        case 'ring':
          decals.push(DecalShape.Ring, t.x, t.y, sh.r, sh.r, 0, style[0], glow, alpha, fill, Math.min(0.95, sh.inner / Math.max(1e-3, sh.r)), edge / Math.max(0.6, sh.r * 0.5), 0.05, cover);
          break;
        case 'cone':
          decals.push(DecalShape.Cone, t.x, t.y, sh.r, sh.r, t.dir, style[0], glow, alpha, fill, sh.half, edge / Math.max(0.6, sh.r * 0.5), 0.05, cover);
          break;
        case 'rect': {
          const hl = sh.len * 0.5;
          decals.push(DecalShape.Rect, t.x + Math.cos(t.dir) * hl, t.y + Math.sin(t.dir) * hl, sh.width * 0.5, hl, t.dir, style[0], glow, alpha, fill, 0, edge / Math.max(0.4, sh.width * 0.5), 0.05, cover);
          break;
        }
        default:
          break;
      }
    }
  }

  clear(): void {
    for (const t of this.pool) t.active = false;
  }
}
