/**
 * Short texts in the world ('Taumelt!', 'Schlüssel fehlt', 'Immun'): a fixed pool anchored to a place, or to the
 * local player when the text is about them. They rise for about a second; the same text at the same place keeps the
 * running one alive instead of stacking. When the pool is full, texts about the player win, then the nearer ones.
 */
import type { CameraControl, ViewEntity } from '@/render/api';
import type { SimEvent } from '@/sim/api';
import { h } from '../core/dom';
import { AttrCell, ClassCell, PosCell, ShowCell, TextCell } from './patch';

export type FloatStyle = Extract<SimEvent, { t: 'float' }>['style'] | 'muted';

export const FLOAT_POOL = 8;
export const FLOAT_SECONDS = 1.2;
/** Longer rules need a little longer to read. */
const SECONDS_PER_CHAR = 0.04;
const FREE_CHARS = 12;
const MAX_SECONDS = 2.2;
/** Metres around the local player in which a text counts as theirs / as near. */
const OWN_RANGE = 1.3;
const NEAR_RANGE = 9;
/** Metres in which the same text is merged, and in which different texts are stacked above each other. */
const MERGE_RANGE = 1.6;
const STACK_X = 3;
const STACK_Y = 1.2;
const HEAD = 2.9;
const RISE_PX = 20;
const LANE_PX = 16;
const FADE_SECONDS = 0.25;
/** 'Immun' & co: at most one per target in this time. */
export const MISS_INTERVAL = 0.6;
const MISS_SLOTS = 8;

const MISS_TEXT: Record<Extract<SimEvent, { t: 'miss' }>['reason'], string> = { dodge: 'Ausgewichen', immune: 'Immun', block: 'Geblockt' };

interface FloatView {
  readonly pos: PosCell;
  readonly show: ShowCell;
  readonly text: TextCell;
  readonly style: AttrCell;
  readonly out: ClassCell;
  readonly popA: ClassCell;
  readonly popB: ClassCell;
  /** Remaining seconds (0 = free) and age. */
  t: number;
  age: number;
  label: string;
  /** World position; for the player's own texts the offset from the player. */
  x: number;
  y: number;
  own: boolean;
  prio: number;
  lane: number;
  flip: boolean;
}

const pt = { x: 0, y: 0 };

export class FloatTexts {
  readonly el = h('div.rdh-floats');
  private readonly pool: FloatView[] = [];
  private active = 0;
  private clock = 0;
  private readonly missEnt = new Int32Array(MISS_SLOTS);
  private readonly missAt = new Float64Array(MISS_SLOTS).fill(-MISS_INTERVAL);
  private missNext = 0;

  constructor() {
    for (let i = 0; i < FLOAT_POOL; i++) {
      const text = h('span.rdh-float__text');
      const el = h('div.rdh-float', { hidden: true }, text);
      this.el.appendChild(el);
      this.pool.push({ pos: new PosCell(el), show: new ShowCell(el), text: new TextCell(text), style: new AttrCell(el, 'data-style'), out: new ClassCell(el, 'is-out'), popA: new ClassCell(el, 'is-a'), popB: new ClassCell(el, 'is-b'), t: 0, age: 0, label: '', x: 0, y: 0, own: false, prio: 0, lane: 0, flip: false });
    }
  }

  get count(): number {
    return this.active;
  }

  /** Something hit but did no damage. */
  miss(target: number, reason: keyof typeof MISS_TEXT, x: number, y: number, me: ViewEntity | null): void {
    let slot = -1;
    for (let i = 0; i < MISS_SLOTS; i++) if (this.missEnt[i] === target) slot = i;
    if (slot >= 0 && this.clock - (this.missAt[slot] as number) < MISS_INTERVAL) return;
    if (slot < 0) {
      slot = this.missNext;
      this.missNext = (slot + 1) % MISS_SLOTS;
      this.missEnt[slot] = target;
    }
    this.missAt[slot] = this.clock;
    this.push(MISS_TEXT[reason], 'muted', x, y, me, me !== null && target === me.id);
  }

  /**
   * `me` = the local player's entity in the current frame (null while unknown). `mine` = the text may be about the
   * player when it starts close to them (false: it belongs to somebody else, however close they stand).
   */
  push(text: string, style: FloatStyle, x: number, y: number, me: ViewEntity | null, mine = true): void {
    if (text === '') return;
    const dx = me ? x - me.x : 1e3;
    const dy = me ? y - me.y : 1e3;
    const d2 = dx * dx + dy * dy;
    const own = mine && d2 <= OWN_RANGE * OWN_RANGE;
    // what the world does for free ("Immun") never pushes out a rule
    const prio = own && style !== 'muted' ? 3 : (style === 'muted' ? 0 : 1) + (d2 <= NEAR_RANGE * NEAR_RANGE ? 1 : 0);
    const life = Math.min(MAX_SECONDS, FLOAT_SECONDS + Math.max(0, text.length - FREE_CHARS) * SECONDS_PER_CHAR);
    const px = own ? dx : x;
    const py = own ? dy : y;

    let free: FloatView | null = null;
    let weakest: FloatView | null = null;
    let lanes = 0;
    for (let i = 0; i < FLOAT_POOL; i++) {
      const f = this.pool[i] as FloatView;
      if (f.t <= 0) {
        free ??= f;
        continue;
      }
      if (f.own === own) {
        const ex = Math.abs(f.x - px);
        const ey = Math.abs(f.y - py);
        if (f.label === text && ex < MERGE_RANGE && ey < MERGE_RANGE) {
          f.t = life;
          f.x = px;
          f.y = py;
          return;
        }
        if (own || (ex < STACK_X && ey < STACK_Y)) lanes |= 1 << f.lane;
      }
      if (weakest === null || f.prio < weakest.prio || (f.prio === weakest.prio && f.t < weakest.t)) weakest = f;
    }
    let f = free;
    if (f === null) {
      if (weakest === null || weakest.prio > prio) return;
      f = weakest;
    } else this.active++;
    let lane = 0;
    while (lane < 3 && lanes & (1 << lane)) lane++;
    f.t = life;
    f.age = 0;
    f.label = text;
    f.x = px;
    f.y = py;
    f.own = own;
    f.prio = prio;
    f.lane = lane;
    f.text.set(text);
    f.style.set(style);
    f.flip = !f.flip;
    f.popA.set(f.flip);
    f.popB.set(!f.flip);
  }

  clear(): void {
    for (let i = 0; i < FLOAT_POOL; i++) {
      const f = this.pool[i] as FloatView;
      f.t = 0;
      f.show.set(false);
    }
    this.active = 0;
  }

  update(dt: number, me: ViewEntity | null, camera: CameraControl, vw: number, vh: number, scale = 1): void {
    this.clock += dt;
    if (this.active === 0) return;
    const side = 60 * scale;
    const top = 74 * scale;
    for (let i = 0; i < FLOAT_POOL; i++) {
      const f = this.pool[i] as FloatView;
      if (f.t <= 0) continue;
      f.t -= dt;
      f.age += dt;
      if (f.t <= 0 || (f.own && !me)) {
        f.t = 0;
        this.active--;
        f.show.set(false);
        continue;
      }
      const wx = f.own && me ? me.x + f.x : f.x;
      const wy = f.own && me ? me.y + f.y : f.y;
      const front = camera.worldToScreen(wx, wy, HEAD, pt);
      const seen = front && pt.x > -side && pt.x < vw + side && pt.y > -top && pt.y < vh + 20;
      f.show.set(seen);
      f.out.set(f.t < FADE_SECONDS);
      if (!seen) continue;
      const k = f.age < FLOAT_SECONDS ? f.age / FLOAT_SECONDS : 1;
      const x = pt.x < side ? side : pt.x > vw - side ? vw - side : pt.x;
      const y = pt.y < top ? top : pt.y;
      f.pos.set(x, y - (k * (2 - k) * RISE_PX + f.lane * LANE_PX) * scale);
    }
  }
}
