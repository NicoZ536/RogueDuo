/**
 * Event driven HUD feedback: announcements (boss intro, phase, region title cards, warnings), synergy call-outs,
 * loot toasts and pickup counters. DOM is only touched when an event arrives or an entry expires.
 */
import type { ItemInstance } from '@/data/types';
import type { Rarity } from '@/shared/ids';
import { PickupKind, type SimEvent } from '@/sim/api';
import { h } from '../core/dom';
import { fmtInt } from '../core/format';
import { icon } from '../core/icon';
import { consumableInfo, itemIcon, itemName, materialInfo, rarityColor, synergyInfo } from './content';
import { domStats } from './patch';

type AnnounceStyle = Extract<SimEvent, { t: 'announce' }>['style'];

interface Announcement {
  text: string;
  sub: string;
  style: AnnounceStyle;
}

const ANNOUNCE_SECONDS: Record<AnnounceStyle, number> = { boss: 3.6, region: 3.8, phase: 2.8, objective: 2.4, warning: 2.6, success: 3 };
const MAX_QUEUE = 3;

export class Announcer {
  readonly el: HTMLElement;
  private readonly textEl = h('div.rdh-announce__text');
  private readonly subEl = h('div.rdh-announce__sub');
  private readonly queue: Announcement[] = [];
  private remaining = 0;
  private flip = false;

  constructor() {
    this.el = h('div.rdh-announce', { hidden: true, role: 'status' }, h('div.rdh-announce__rule'), this.textEl, this.subEl, h('div.rdh-announce__rule.rdh-announce__rule--low'));
  }

  get busy(): boolean {
    return this.remaining > 0;
  }

  push(text: string, sub: string | undefined, style: AnnounceStyle): void {
    if (!text) return;
    const a: Announcement = { text, sub: sub ?? '', style };
    // important cards interrupt, the rest waits its turn
    if (this.remaining <= 0 || style === 'boss' || style === 'warning') {
      if (this.remaining > 0 && style !== 'boss') this.queue.length = 0;
      this.show(a);
      return;
    }
    if (this.queue.length >= MAX_QUEUE) this.queue.shift();
    this.queue.push(a);
  }

  private show(a: Announcement): void {
    const el = this.el;
    this.textEl.textContent = a.text;
    this.subEl.textContent = a.sub;
    this.subEl.hidden = a.sub === '';
    el.dataset.style = a.style;
    el.hidden = false;
    this.remaining = ANNOUNCE_SECONDS[a.style] ?? 2.6;
    el.style.setProperty('--dur', `${this.remaining}s`);
    // alternate between two identical animations to restart without forcing a reflow
    this.flip = !this.flip;
    el.classList.toggle('is-a', this.flip);
    el.classList.toggle('is-b', !this.flip);
    domStats.writes++;
  }

  clear(): void {
    this.queue.length = 0;
    if (this.remaining > 0) {
      this.remaining = 0;
      this.el.hidden = true;
      domStats.writes++;
    }
  }

  update(dt: number): void {
    if (this.remaining <= 0) return;
    this.remaining -= dt;
    if (this.remaining > 0) return;
    const next = this.queue.shift();
    if (next) this.show(next);
    else {
      this.el.hidden = true;
      domStats.writes++;
    }
  }
}

const CALLOUT_SECONDS = 1.5;
/** More lines above the figure than this hide the fight and are not read anyway. */
export const MAX_CALLOUTS = 2;

/** Combo / synergy call-outs: 'Feuersturm!' in the synergy colour, slightly above the centre. A third one takes the place of the oldest. */
export class Callouts {
  readonly el = h('div.rdh-callouts');
  private readonly pool: { el: HTMLElement; text: HTMLElement; sub: HTMLElement; t: number; since: number; flip: boolean }[] = [];
  private count = 0;

  constructor() {
    for (let i = 0; i < MAX_CALLOUTS; i++) {
      const text = h('span.rdh-callout__text');
      const sub = h('span.rdh-callout__sub');
      const el = h('div.rdh-callout', { hidden: true }, text, sub);
      this.pool.push({ el, text, sub, t: 0, since: 0, flip: false });
      this.el.appendChild(el);
    }
  }

  /** Where a call-out goes: onto the same words, else onto a free line, else onto the one that is up longest. */
  private slot(text: string): (typeof this.pool)[number] {
    let best = this.pool[0] as (typeof this.pool)[number];
    for (let i = 0; i < this.pool.length; i++) {
      const c = this.pool[i] as (typeof this.pool)[number];
      if (c.t > 0 && c.text.textContent === text) return c;
      if (c.t <= 0 ? best.t > 0 : best.t > 0 && c.since < best.since) best = c;
    }
    return best;
  }

  show(text: string, color: string, sub = '', seconds = CALLOUT_SECONDS): void {
    const c = this.slot(text);
    c.text.textContent = text;
    c.sub.textContent = sub;
    c.sub.hidden = sub === '';
    c.el.style.setProperty('--rdh-accent', color);
    c.el.hidden = false;
    c.flip = !c.flip;
    c.el.classList.toggle('is-a', c.flip);
    c.el.classList.toggle('is-b', !c.flip);
    // newest call-out sits in the middle, older ones drift up
    this.el.appendChild(c.el);
    c.el.style.setProperty('--dur', `${seconds}s`);
    // what has to be read longer is said more quietly
    c.el.classList.toggle('is-calm', seconds > CALLOUT_SECONDS);
    c.t = seconds;
    c.since = ++this.count;
    domStats.writes++;
  }

  synergy(id: string, duo: boolean): void {
    const info = synergyInfo(id);
    this.show(`${info.name}!`, info.color, duo ? 'Synergie' : 'Elementarreaktion');
  }

  update(dt: number): void {
    for (let i = 0; i < this.pool.length; i++) {
      const c = this.pool[i] as (typeof this.pool)[number];
      if (c.t <= 0) continue;
      c.t -= dt;
      if (c.t <= 0) {
        c.el.hidden = true;
        domStats.writes++;
      }
    }
  }
}

const MAX_LOOT = 3;
const SOURCE_TEXT: Record<string, string> = { drop: 'Beute', chest: 'Truhe', boss: 'Bossbeute', quest: 'Questbelohnung', event: 'Ereignis', shop: 'Gekauft', run_end: 'Expedition', pickup: 'Aufgehoben' };

interface LootEntry {
  el: HTMLElement;
  t: number;
  leaving: boolean;
}

interface Counter {
  el: HTMLElement;
  num: HTMLElement;
  value: number;
  t: number;
}

type GrantEvent = Extract<SimEvent, { t: 'grant' }>;

/** Loot toasts (items, materials, consumables) stacked on the left, plus merged gain counters underneath. */
export class LootFeed {
  readonly el: HTMLElement;
  private readonly list = h('div.rdh-loot__list');
  private readonly gains = h('div.rdh-gains');
  private readonly entries: LootEntry[] = [];
  private readonly counters: Record<'gold' | 'xp' | 'shards' | 'soul' | 'keys', Counter>;
  private readonly counterList: Counter[];
  /** Called for legendary / mythic drops (audio sting, haptics). */
  onRare: ((rarity: Rarity) => void) | null = null;

  constructor() {
    const counter = (cls: string, iconId: string, label: string): Counter => {
      const num = h('span.rd-num');
      const el = h('span.rdh-gain', { class: cls, hidden: true, aria: { label } }, icon(iconId, 12), num);
      this.gains.appendChild(el);
      return { el, num, value: 0, t: 0 };
    };
    this.counters = {
      gold: counter('rdh-gain--gold', 'coins:gold', 'Gold'),
      xp: counter('rdh-gain--xp', 'star:arcane', 'Erfahrung'),
      shards: counter('rdh-gain--soul', 'shard:soul', 'Seelenscherben'),
      soul: counter('rdh-gain--soul', 'essence:soul', 'Dauerhafte Seelenscherben'),
      keys: counter('rdh-gain--gold', 'key:gold', 'Schlüssel'),
    };
    this.counterList = Object.values(this.counters);
    this.el = h('div.rdh-loot', this.list, this.gains);
  }

  get count(): number {
    return this.entries.length;
  }

  private gain(c: Counter, amount: number): void {
    if (amount <= 0) return;
    c.value += amount;
    c.t = 2.8;
    c.num.textContent = `+${fmtInt(c.value)}`;
    c.el.hidden = false;
    domStats.writes++;
  }

  private push(iconId: string, name: string, sub: string, rarity: Rarity, frame: boolean): void {
    while (this.entries.length >= MAX_LOOT) {
      const old = this.entries.shift() as LootEntry;
      old.el.remove();
    }
    const el = h(
      'div.rdh-lootrow',
      { class: `rd-rarity-${rarity}`, style: { '--rdh-accent': rarityColor(rarity) } },
      icon(iconId, 22, frame ? { frame: 'item', rarity } : { frame: 'round' }),
      h('div.rdh-lootrow__text', h('div.rdh-lootrow__name.rd-ellipsis', name), sub ? h('div.rdh-lootrow__sub', sub) : null),
    );
    const high = rarity === 'legendary' || rarity === 'mythic';
    if (high) el.classList.add('is-high');
    this.list.appendChild(el);
    this.entries.push({ el, t: high ? 6.5 : rarity === 'epic' ? 5 : 3.8, leaving: false });
    domStats.writes++;
    if (high) this.onRare?.(rarity);
  }

  item(item: ItemInstance, source: string): void {
    this.push(itemIcon(item), itemName(item), SOURCE_TEXT[source] ?? '', item.rarity, true);
  }

  /** A 'grant' event addressed to the local player (or both). */
  grant(e: GrantEvent, localPlayer: number): void {
    if (e.player !== -1 && e.player !== localPlayer) return;
    if (e.items) for (const it of e.items) this.item(it, e.source);
    if (e.materials) {
      for (const id in e.materials) {
        const n = e.materials[id] as number;
        if (n <= 0) continue;
        const m = materialInfo(id);
        this.push(m.icon, n > 1 ? `${n}× ${m.name}` : m.name, 'Material', m.rarity, false);
      }
    }
    if (e.consumables) {
      for (const id in e.consumables) {
        const n = e.consumables[id] as number;
        if (n <= 0) continue;
        const c = consumableInfo(id);
        this.push(c.icon, n > 1 ? `${n}× ${c.name}` : c.name, 'Verbrauchsgut', c.rarity, false);
      }
    }
    if (e.gold) this.gain(this.counters.gold, e.gold);
    if (e.xp) this.gain(this.counters.xp, e.xp);
    if (e.soulShards) this.gain(this.counters.soul, e.soulShards);
  }

  /** A 'pickup' event: only run-level currencies are counted here (gold / xp arrive through grants). */
  pickup(kind: number, amount: number): void {
    if (kind === PickupKind.Shards) this.gain(this.counters.shards, amount);
    else if (kind === PickupKind.Key) this.gain(this.counters.keys, Math.max(1, amount));
  }

  clear(): void {
    for (const e of this.entries) e.el.remove();
    this.entries.length = 0;
    for (const c of this.counterList) {
      c.value = 0;
      c.t = 0;
      c.el.hidden = true;
    }
  }

  update(dt: number): void {
    const entries = this.entries;
    for (let i = entries.length - 1; i >= 0; i--) {
      const e = entries[i] as LootEntry;
      e.t -= dt;
      if (e.t <= 0.3 && !e.leaving) {
        e.leaving = true;
        e.el.classList.add('is-leaving');
        domStats.writes++;
      }
      if (e.t <= 0) {
        e.el.remove();
        entries.splice(i, 1);
        domStats.writes++;
      }
    }
    const counters = this.counterList;
    for (let i = 0; i < counters.length; i++) {
      const c = counters[i] as Counter;
      if (c.t <= 0) continue;
      c.t -= dt;
      if (c.t <= 0) {
        c.value = 0;
        c.el.hidden = true;
        domStats.writes++;
      }
    }
  }
}
