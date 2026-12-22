/**
 * Effects on a player: the chip row of the own frame (harmful effects first, a '+n' chip for what found no room), the
 * chip of a boon struck out of the build, the cold meter, and the few marks on the partner frame.
 */
import type { PartnerHud } from '@/net/api';
import type { BuffHud } from '@/sim/api';
import { h } from '../core/dom';
import { icon } from '../core/icon';
import { boonInfo } from './content';
import { COLD_MARKS, COLD_MAX, COLD_METER, TOP_WEIGHT, debuffWeight } from './effects';
import { BarCell, ClassCell, IntCell, ShowCell, StyleVarCell, domStats } from './patch';

/** Effects shown at most; the rest is counted. */
export const MAX_BUFFS = 8;

export function buffTime(n: number): string {
  return n >= 60 ? `${Math.floor(n / 60)}m` : String(n);
}

class BuffChip {
  readonly el = h('div.rdh-buff', { hidden: true });
  private readonly iconHost = h('div.rdh-buff__icon');
  private readonly stacksEl = h('span.rdh-buff__stacks.rd-num', { hidden: true });
  private readonly timeEl = h('span.rdh-buff__time.rd-num');
  private readonly show = new ShowCell(this.el);
  private readonly debuff = new ClassCell(this.el, 'is-debuff');
  private readonly full = new ClassCell(this.el, 'is-full');
  private readonly stacksShow = new ShowCell(this.stacksEl);
  private readonly stacks = new IntCell(this.stacksEl, String);
  private readonly time = new IntCell(this.timeEl, buffTime);
  private readonly timeShow = new ShowCell(this.timeEl);
  private readonly expiring = new ClassCell(this.el, 'is-expiring');
  private readonly order = new StyleVarCell(this.el, 'order');
  key = '';
  /** Claimed in the current frame. */
  used = false;

  constructor() {
    this.el.append(this.iconHost, this.stacksEl, this.timeEl);
  }

  hide(): void {
    this.show.set(false);
    this.key = '';
  }

  set(b: BuffHud, rank: number): void {
    this.used = true;
    this.show.set(true);
    this.order.set(ORDER[rank] as string);
    if (b.id !== this.key) {
      this.key = b.id;
      this.iconHost.replaceChildren(icon(b.icon || 'rune1', 14));
      this.el.setAttribute('aria-label', b.name);
      domStats.writes++;
    }
    this.debuff.set(b.debuff);
    this.full.set(b.full === true);
    this.stacksShow.set(b.stacks > 1);
    if (b.stacks > 1) this.stacks.set(b.stacks);
    const timed = b.t >= 0;
    this.timeShow.set(timed);
    if (timed) this.time.set(Math.ceil(b.t));
    this.expiring.set(timed && b.t < 3);
  }
}
const ORDER = Array.from({ length: MAX_BUFFS + 2 }, (_, i) => String(i));

/** A boon an enemy struck out of the build: its symbol with a stroke through it and the seconds, if known. */
class StruckChip {
  private readonly iconHost = h('div.rdh-buff__icon');
  private readonly timeEl = h('span.rdh-buff__time.rd-num', { hidden: true });
  readonly el = h('div.rdh-buff.is-struck', { hidden: true }, this.iconHost, this.timeEl);
  private readonly show = new ShowCell(this.el);
  private readonly time = new IntCell(this.timeEl, buffTime);
  private readonly timeShow = new ShowCell(this.timeEl);
  private id = '';
  private t = 0;
  /** Last value received. */
  private left: number | undefined = undefined;

  constructor() {
    this.el.style.order = '-1';
  }

  /** `left` = seconds from the simulation; between two states of the host the chip counts on by itself. */
  set(id: string | undefined, left: number | undefined, dt: number): void {
    if (left !== undefined && left !== this.left) this.t = left;
    else if (this.t > 0) this.t -= dt;
    this.left = left;
    this.show.set(id !== undefined);
    if (id === undefined) return;
    if (id !== this.id) {
      this.id = id;
      const info = boonInfo(id);
      this.iconHost.replaceChildren(icon(info.icon, 14));
      this.el.setAttribute('aria-label', `Segen gestrichen: ${info.name}`);
      domStats.writes++;
    }
    this.timeShow.set(this.t > 0);
    if (this.t > 0) this.time.set(Math.ceil(this.t));
  }
}

export class BuffRow {
  private readonly struck = new StruckChip();
  private readonly moreEl = h('span.rdh-buff__more.rd-num', { hidden: true, aria: { label: 'Weitere Effekte' } });
  readonly el = h('div.rdh-buffs');
  private readonly chips: BuffChip[] = [];
  private readonly picked: BuffHud[] = [];
  private readonly more = new IntCell(this.moreEl, (n) => `+${n}`);
  private readonly moreShow = new ShowCell(this.moreEl);

  constructor() {
    for (let i = 0; i < MAX_BUFFS; i++) {
      const chip = new BuffChip();
      this.chips.push(chip);
      this.el.appendChild(chip.el);
    }
    this.moreEl.style.order = '99';
    this.el.append(this.struck.el, this.moreEl); // placed by CSS order
  }

  update(buffs: readonly BuffHud[], struck: string | undefined, struckT: number | undefined, dt: number): void {
    this.struck.set(struck, struckT, dt);
    const pick = this.picked;
    let n = 0;
    let total = 0;
    // harmful effects by importance, then the helpful ones in the order of the simulation
    for (let w = TOP_WEIGHT; w >= -1; w--) {
      for (let i = 0; i < buffs.length; i++) {
        const b = buffs[i] as BuffHud;
        if (b.id === COLD_METER || (b.debuff ? debuffWeight(b.id) : -1) !== w) continue;
        total++;
        if (n < MAX_BUFFS) pick[n++] = b;
      }
    }
    pick.length = n;
    // an effect keeps its chip while it lasts (only the order changes): no symbol is ever redrawn for a neighbour
    for (let i = 0; i < MAX_BUFFS; i++) (this.chips[i] as BuffChip).used = false;
    for (let i = 0; i < n; i++) {
      const b = pick[i] as BuffHud;
      this.chip(b.id)?.set(b, i);
    }
    for (let i = 0; i < n; i++) {
      const b = pick[i] as BuffHud;
      if (this.chip(b.id)) continue;
      for (let k = 0; k < MAX_BUFFS; k++) {
        const c = this.chips[k] as BuffChip;
        if (c.used || this.wanted(c.key, n)) continue;
        c.set(b, i);
        break;
      }
    }
    for (let i = 0; i < MAX_BUFFS; i++) {
      const c = this.chips[i] as BuffChip;
      if (!c.used) c.hide();
    }
    this.moreShow.set(total > n);
    if (total > n) this.more.set(total - n);
  }

  private chip(id: string): BuffChip | null {
    for (let k = 0; k < MAX_BUFFS; k++) {
      const c = this.chips[k] as BuffChip;
      if (c.key === id) return c;
    }
    return null;
  }

  private wanted(key: string, n: number): boolean {
    if (key === '') return false;
    for (let i = 0; i < n; i++) if ((this.picked[i] as BuffHud).id === key) return true;
    return false;
  }
}

/** Seconds a change of the reading counts as "rising" / "falling". */
const TREND_SECONDS = 4;

/** The cold of Frostkrone: 0..100 with marks where it starts to bite, an arrow for its direction, a pulse near freezing. */
export class ColdMeter {
  private readonly fill = h('div.rdh-bar__fill');
  private readonly numEl = h('span.rdh-cold__num.rd-num');
  private readonly arrow = h('i.rdh-cold__arrow');
  readonly el: HTMLElement;
  /** The meter showed up. */
  onShow: (() => void) | null = null;
  private readonly cShow: ShowCell;
  private readonly cFill = new BarCell(this.fill);
  private readonly cNum = new IntCell(this.numEl, String);
  private readonly cRising: ClassCell;
  private readonly cFalling: ClassCell;
  private readonly cHot: ClassCell;
  private value = 0;
  private trend = 0;
  private trendT = 0;

  constructor() {
    const bar = h('div.rdh-bar.rdh-bar--cold', this.fill);
    for (const m of COLD_MARKS) bar.appendChild(h('i.rdh-cold__mark', { style: { left: `${(m / COLD_MAX) * 100}%` } }));
    this.el = h('div.rdh-cold', { hidden: true, role: 'img', aria: { label: 'Kälte' } }, icon('snowflake', 13), bar, this.numEl, this.arrow);
    this.cShow = new ShowCell(this.el);
    this.cRising = new ClassCell(this.el, 'is-rising');
    this.cFalling = new ClassCell(this.el, 'is-falling');
    this.cHot = new ClassCell(this.el, 'is-critical');
  }

  update(buffs: readonly BuffHud[], dt: number): void {
    let v = 0;
    for (let i = 0; i < buffs.length; i++) if ((buffs[i] as BuffHud).id === COLD_METER) v = (buffs[i] as BuffHud).stacks;
    if (v !== this.value) {
      this.trend = v > this.value ? 1 : -1;
      this.trendT = TREND_SECONDS;
      if (this.value === 0) this.onShow?.();
      this.value = v;
    } else if (this.trendT > 0) this.trendT -= dt;
    this.cShow.set(v > 0);
    if (v <= 0) return;
    this.cFill.set(v / COLD_MAX);
    this.cNum.set(v);
    this.cRising.set(this.trendT > 0 && this.trend > 0);
    this.cFalling.set(this.trendT > 0 && this.trend < 0);
    this.cHot.set(v >= COLD_MARKS[1]);
  }
}

/** Marks on the partner frame. */
export const MAX_MARKS = 3;

class PartnerMark {
  private readonly iconHost = h('span.rdh-pmark__icon');
  private readonly numEl = h('span.rdh-pmark__num.rd-num', { hidden: true });
  readonly el = h('span.rdh-pmark', { hidden: true }, this.iconHost, this.numEl);
  private readonly cShow = new ShowCell(this.el);
  private readonly cNum = new IntCell(this.numEl, String); // seconds, stacks or the reading of a meter
  private readonly cNumShow = new ShowCell(this.numEl);
  private readonly cDenied = new ClassCell(this.el, 'is-denied');
  private readonly cStruck = new ClassCell(this.el, 'is-struck');
  private readonly cUrgent = new ClassCell(this.el, 'is-urgent');
  private key = '';

  hide(): void {
    this.cShow.set(false);
  }

  /** `n` < 0 = no number. */
  set(key: string, iconId: string, label: string, n: number, denied: boolean, urgent: boolean): void {
    this.cShow.set(true);
    if (key !== this.key) {
      this.key = key;
      this.iconHost.replaceChildren(icon(iconId, 13));
      this.el.setAttribute('aria-label', label);
      domStats.writes++;
    }
    this.cNumShow.set(n >= 0);
    if (n >= 0) this.cNum.set(n);
    this.cDenied.set(denied);
    this.cStruck.set(denied && iconId !== 'lock'); // a lock says it already
    this.cUrgent.set(urgent);
  }
}

/** What the partner suffers from: helpless states first, then what was taken away, then the rest. */
export class PartnerMarks {
  readonly el = h('div.rdh-pmarks');
  private readonly marks: PartnerMark[] = [];
  private n = 0;

  constructor() {
    for (let i = 0; i < MAX_MARKS; i++) {
      const m = new PartnerMark();
      this.marks.push(m);
      this.el.appendChild(m.el);
    }
  }

  private add(key: string, iconId: string, label: string, n: number, denied: boolean, urgent: boolean): void {
    if (this.n < MAX_MARKS) (this.marks[this.n++] as PartnerMark).set(key, iconId, label, n, denied, urgent);
  }

  private effects(list: readonly BuffHud[], helpless: boolean): void {
    for (let i = 0; i < list.length; i++) {
      const b = list[i] as BuffHud;
      const cold = b.id === COLD_METER;
      const top = debuffWeight(b.id) === TOP_WEIGHT || (cold && b.stacks >= COLD_MARKS[1]);
      if (top !== helpless) continue;
      this.add(b.id, b.icon || 'rune1', b.name, cold ? b.stacks : b.t >= 0 ? Math.ceil(b.t) : b.stacks > 1 ? b.stacks : -1, false, top);
    }
  }

  /** `p` null = nothing to show (downed: the countdown is all that matters). */
  update(p: PartnerHud | null): void {
    this.n = 0;
    if (p) {
      const list = p.debuffs;
      if (list) this.effects(list, true);
      if (p.locked !== undefined && p.locked > 0) this.add('#skill', 'lock', 'Fähigkeit vergessen', Math.ceil(p.locked), true, false);
      if (p.soulActLock !== undefined && p.soulActLock > 0) this.add('#soul', 'eclipse', 'Seelenakt gesperrt', Math.ceil(p.soulActLock), true, false);
      if (p.boonStruck !== undefined) this.add(p.boonStruck, boonInfo(p.boonStruck).icon, 'Segen gestrichen', p.boonStruckT !== undefined ? Math.ceil(p.boonStruckT) : -1, true, false);
      if (list) this.effects(list, false);
    }
    for (let i = this.n; i < MAX_MARKS; i++) (this.marks[i] as PartnerMark).hide();
  }
}
