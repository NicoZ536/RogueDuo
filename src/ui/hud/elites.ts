/**
 * What the elite in front of the player can do: the names of all its affixes with a symbol each, at the top of the
 * screen. The elite hit last wins over the nearest one. The entity list is searched five times per second only.
 */
import { DB } from '@/data/registry';
import type { FrameView, ViewEntity } from '@/render/api';
import { EntFlag, EntKind } from '@/sim/api';
import { h } from '../core/dom';
import { icon } from '../core/icon';
import { affixIcon } from './content';
import { ShowCell, domStats } from './patch';

const SCAN_SECONDS = 0.2;
const RANGE = 8;
/** A hit elite stays named for this long, also from further away. */
const HIT_SECONDS = 3;
const HIT_RANGE = 16;
/** The label stays for a moment after the elite left or fell (no flicker at the edge of the range). */
const LINGER = 0.8;

export class EliteLabel {
  readonly el = h('div.rdh-elite', { hidden: true });
  /** First time an affix is met (EliteAffixDef id). */
  onAffix: ((id: string) => void) | null = null;
  private readonly cShow = new ShowCell(this.el);
  private mask = 0;
  private acc = SCAN_SECONDS;
  private linger = 0;
  private hitEnt = 0;
  private hitT = 0;

  get visible(): boolean {
    return this.cShow.visible;
  }

  /** The local player hit `ent`. */
  hit(ent: number): void {
    this.hitEnt = ent;
    this.hitT = HIT_SECONDS;
  }

  update(dt: number, frame: FrameView | null, me: ViewEntity | null): void {
    if (this.hitT > 0) this.hitT -= dt;
    this.acc += dt;
    if (this.acc < SCAN_SECONDS) return;
    const step = this.acc;
    this.acc = 0;
    let mask = 0;
    if (frame && me) {
      let best = RANGE * RANGE;
      for (let i = 0; i < frame.count; i++) {
        const e = frame.ents[i] as ViewEntity;
        if (e.kind !== EntKind.Enemy || e.extra === 0 || (e.flags & (EntFlag.Dead | EntFlag.Hidden | EntFlag.Boss)) !== 0) continue;
        const dx = e.x - me.x;
        const dy = e.y - me.y;
        const d = dx * dx + dy * dy;
        if (e.id === this.hitEnt && this.hitT > 0 && d < HIT_RANGE * HIT_RANGE) {
          mask = e.extra;
          break;
        }
        if (d < best) {
          best = d;
          mask = e.extra;
        }
      }
    }
    if (mask !== 0) {
      this.linger = LINGER;
      if (mask !== this.mask) this.build(mask);
    } else if (this.linger > 0) this.linger -= step;
    this.cShow.set(this.mask !== 0 && this.linger > 0);
  }

  private build(mask: number): void {
    this.mask = mask;
    this.el.replaceChildren(h('span.rdh-elite__head', icon('skull', 12)));
    for (let bit = 0; bit < 32; bit++) {
      if ((mask & (1 << bit)) === 0) continue;
      const def = DB.eliteAffixes.byIndex(bit);
      if (!def) continue;
      this.el.appendChild(h('span.rdh-elite__affix', { style: { '--rdh-accent': def.color } }, icon(affixIcon(def.id), 13), def.name));
      this.onAffix?.(def.id);
    }
    domStats.writes++;
  }
}
