/**
 * Room logic of the service rooms: merchant (RunState.shop, 'shopBuy'), shrine (RunState.boonChoice,
 * 'boonPick' / 'boonReroll', duo boons) and event rooms (RunState.event, 'eventPick', weighted outcomes).
 */
import { DB } from '../../data/registry';
import type { BoonDef, EventOutcome, EventRoomDef, ItemInstance } from '../../data/types';
import { RARITIES, type Rarity } from '../../shared/ids';
import type { ShopOffer } from '../api';
import { runEffects } from '../combat/effects';
import { getModifierScript } from '../enemies/modifiers';
import { merchantOfferCount, merchantPrice, openBoonChoice, pickBoon, restHeal, rollBoons } from '../coop/runflags';
import { grantItem } from '../interact';
import { addBoon, recompilePlayer } from '../players/player';
import { lootTable, rollItemsPerPlayer } from './loot';
import { modProduct } from './modifiers';
import type { RoomLogic } from './rooms';
import type { ExpeditionScene } from './scene';
import { consume, enable } from './util';

// ─────────────────────────────────────────────────────────────────────────────
// Boons (shrines, merchants, events) and duo boons
// ─────────────────────────────────────────────────────────────────────────────

/**
 * Duo boons: a player holds one stack of a duo boon; while the partner (solo: the same player) holds its
 * counterpart (`BoonDef.duoWith`), the boon counts two stacks.
 */
export function refreshDuoBoons(s: ExpeditionScene): void {
  const w = s.w;
  for (let i = 0; i < 2; i++) {
    const p = w.players[i];
    if (!p) continue;
    const partner = w.players[i === 0 ? 1 : 0];
    let changed = false;
    for (const id of Object.keys(p.boons)) {
      const def = DB.boons.find(id);
      if (!def || !def.duoWith) continue;
      const other = partner ?? p; // solo fallback: both halves on one player
      const complete = (other.boons[def.duoWith] ?? 0) > 0;
      const want = complete ? 2 : 1;
      if (p.boons[id] !== want) {
        p.boons[id] = want;
        changed = true;
      }
    }
    if (changed) {
      recompilePlayer(w, p);
      p.hudRev++;
    }
  }
}

function announceBoon(s: ExpeditionScene, player: number, def: BoonDef): void {
  const p = s.w.players[player];
  if (!p) return;
  s.w.emit({ t: 'float', text: def.name, x: p.actor.x, y: p.actor.y - 1, style: 'good' });
  s.w.vfx('boon_gain', p.actor.x, p.actor.y, undefined, undefined, p.actor.id);
}

/** 'boonPick' with duo handling. */
export function pickBoonWithDuo(s: ExpeditionScene, player: number, option: number): string | null {
  const id = pickBoon(s.w, player, option);
  if (!id) return null;
  const def = DB.boons.find(id);
  if (def) announceBoon(s, player, def);
  refreshDuoBoons(s);
  return id;
}

/** Grant a random boon of at least `min` rarity to a player (events, merchants). Returns the boon id. */
export function grantRandomBoon(s: ExpeditionScene, player: number, min: Rarity): string | null {
  const w = s.w;
  const p = w.players[player];
  if (!p) return null;
  const allowed = RARITIES.slice(RARITIES.indexOf(min));
  let ids = rollBoons(w, p, 1, allowed);
  if (ids.length === 0) ids = rollBoons(w, p, 1); // nothing of that rarity left: any boon
  if (ids.length === 0 || !addBoon(w, p, ids[0])) return null;
  const def = DB.boons.find(ids[0]);
  if (def) announceBoon(s, player, def);
  refreshDuoBoons(s);
  return ids[0];
}

export const SHRINE_LOGIC: RoomLogic = {
  start(s) {
    enable(s.it('shrine'));
    s.openDoors();
  },
  interact(s, it) {
    if (it.tag !== 'shrine') return;
    const w = s.w;
    consume(it);
    let any = false;
    for (let i = 0; i < 2; i++) if (w.players[i] && openBoonChoice(w, i, 'shrine')) any = true;
    if (!any) {
      // no boon content: the shrine heals instead
      for (let i = 0; i < 2; i++) {
        const p = w.players[i];
        if (p && p.up) restHeal(w, p, 0.2);
      }
      s.warn('no boons registered — shrines heal instead');
    }
    w.emit({ t: 'announce', text: 'Schrein der Seelen', sub: any ? 'Wählt einen Segen' : undefined, style: 'objective' });
    s.rt.n[0] = 0;
  },
  step(s, dt) {
    // close the choice overlay shortly after everybody picked
    const w = s.w;
    const c0 = w.run.boonChoice[0];
    const c1 = w.run.boonChoice[1];
    if (!c0 && !c1) return;
    if ((c0 && c0.picked < 0 && w.players[0]?.connected) || (c1 && c1.picked < 0 && w.players[1]?.connected)) return;
    s.rt.n[0] += dt;
    if (s.rt.n[0] < 1.2) return;
    w.run.boonChoice[0] = w.run.boonChoice[1] = null;
    w.touchRun();
  },
  leave(s) {
    s.w.run.boonChoice[0] = s.w.run.boonChoice[1] = null;
  },
};

// ─────────────────────────────────────────────────────────────────────────────
// Merchant
// ─────────────────────────────────────────────────────────────────────────────

export const SHOP_RANGE = 9;
const SHOP_WEIGHTS: Partial<Record<Rarity, number>> = { uncommon: 40, rare: 45, epic: 14, legendary: 1 };

function itemOffer(s: ExpeditionScene, priceMul: number): ShopOffer | null {
  const w = s.w;
  const items = rollItemsPerPlayer(w, lootTable('loot_chest'), s.lootCtx(), SHOP_WEIGHTS);
  let price = 0;
  let n = 0;
  let best: ItemInstance | null = null;
  for (const it of items) {
    if (!it) continue;
    price += w.loot.price(it);
    n++;
    if (!best || RARITIES.indexOf(it.rarity) > RARITIES.indexOf(best.rarity)) best = it;
  }
  if (!best || n === 0) return null;
  return { kind: 'item', name: 'Ausrüstung', desc: 'Ein Stück für jeden von euch – jeder kauft sein eigenes.', icon: 'bag:gold', price: Math.max(5, Math.round((price / n) * priceMul)), items, sold: 0 };
}

export function buildShop(s: ExpeditionScene): ShopOffer[] {
  const w = s.w;
  const mul = modProduct(w, 'mod_prices', 'priceMul');
  const pr = (v: number): number => Math.max(1, Math.round(v * mul));
  const layer = s.layer;
  const offers: ShopOffer[] = [];
  const total = merchantOfferCount(w, 6);
  const items = 2 + Math.max(0, total - 6);
  for (let i = 0; i < items; i++) {
    const o = itemOffer(s, mul);
    if (o) offers.push(o);
  }
  offers.push({ kind: 'heal', name: 'Heiltrunk des Händlers', desc: 'Stellt bei euch beiden sofort 50 % der Lebenspunkte wieder her.', icon: 'potion:blood', price: pr(25 + 3 * layer), sold: 0 });
  offers.push({ kind: 'consumable', name: 'Tränke auffüllen', desc: 'Füllt die Tränke von euch beiden vollständig auf.', icon: 'flask:nature', price: pr(20 + 2 * layer), ref: 'potion_refill', sold: 0 });
  if (DB.boons.size > 0) offers.push({ kind: 'boon', name: 'Gesegnete Reliquie', desc: 'Gewährt dem Käufer einen zufälligen Segen von mindestens seltener Güte.', icon: 'relic:holy', price: pr(70 + 6 * layer), sold: 0 });
  offers.push({ kind: 'key', name: 'Rostiger Schlüssel', desc: 'Öffnet eine Prunktruhe.', icon: 'key:gold', price: pr(40), sold: 0 });
  offers.push({ kind: 'reroll', name: 'Neue Ware', desc: 'Der Händler kramt andere Ausrüstung hervor.', icon: 'dice:gold', price: pr(15), sold: 0 });
  return offers;
}

/** 'shopBuy': returns true when the purchase went through. */
export function shopBuy(s: ExpeditionScene, player: number, index: number): boolean {
  const w = s.w;
  const ex = w.run.expedition;
  const shop = w.run.shop;
  const p = w.players[player];
  const merchant = s.it('merchant');
  if (!ex || !shop || !p || !p.up) return false;
  const offer = shop.offers[index];
  if (!offer) return false;
  if (merchant) {
    const dx = p.actor.x - merchant.x;
    const dy = p.actor.y - merchant.y;
    if (dx * dx + dy * dy > SHOP_RANGE * SHOP_RANGE) return false;
  }
  const bit = 1 << player;
  if ((offer.sold & bit) !== 0) return false;
  const price = merchantPrice(w, player, offer.price);
  if (ex.shards < price) {
    w.emit({ t: 'float', text: 'Zu wenig Seelenscherben', x: p.actor.x, y: p.actor.y - 1, style: 'bad' });
    return false;
  }
  switch (offer.kind) {
    case 'item': {
      const item = offer.items ? offer.items[player] : null;
      if (!item) return false;
      grantItem(w, player, item, 'shop');
      offer.sold |= bit;
      break;
    }
    case 'heal':
      for (let i = 0; i < 2; i++) {
        const q = w.players[i];
        if (q && q.up) restHeal(w, q, 0.5);
      }
      offer.sold = 3;
      break;
    case 'consumable':
      for (let i = 0; i < 2; i++) {
        const q = w.players[i];
        if (!q) continue;
        q.potions = q.potionsMax;
        q.hudRev++;
      }
      offer.sold = 3;
      break;
    case 'boon':
      if (!grantRandomBoon(s, player, 'rare')) return false;
      offer.sold |= bit;
      break;
    case 'key':
      ex.keys++;
      offer.sold = 3;
      break;
    case 'reroll': {
      const mul = modProduct(w, 'mod_prices', 'priceMul');
      for (let i = 0; i < shop.offers.length; i++) {
        if (shop.offers[i].kind !== 'item' || shop.offers[i].sold !== 0) continue;
        const o = itemOffer(s, mul);
        if (o) shop.offers[i] = o;
      }
      offer.price = Math.round(offer.price * 1.6);
      break;
    }
    default:
      return false;
  }
  ex.shards -= price;
  w.emit({ t: 'sfx', id: 'sfx_shop_buy' });
  w.touchRun();
  return true;
}

export const MERCHANT_LOGIC: RoomLogic = {
  start(s) {
    const w = s.w;
    enable(s.it('merchant'));
    w.run.shop = { offers: buildShop(s) };
    w.touchRun();
    s.openDoors();
    w.setObjective('Der Händler wartet');
  },
  interact(s, it) {
    // the 'interact' event (kind 'merchant') opens the shop panel; talking counts for quests
    if (it.tag === 'merchant') s.w.emit({ t: 'progress', ev: { p: 'talk', npc: 'npc_quendel' } });
  },
  command(s, player, cmd) {
    if (cmd.c !== 'shopBuy') return false;
    shopBuy(s, player, cmd.offer | 0);
    return true;
  },
  leave(s) {
    s.w.run.shop = null;
  },
};

// ─────────────────────────────────────────────────────────────────────────────
// Lore
// ─────────────────────────────────────────────────────────────────────────────

/**
 * An undiscovered lore entry that may be found in rooms (lowest `order` first), or null: entries of the region, and in
 * the Ewige Finsternis also its world-wide memories (no region) once the region has nothing left to tell.
 */
export function findLore(s: ExpeditionScene): string | null {
  const known = s.w.campaign.lore;
  let best: string | null = null;
  let bestOrder = Infinity;
  let bestLocal = false;
  for (const l of DB.lore.all()) {
    const local = l.region === s.setup.regionId;
    if ((!local && (l.region || !l.ngPlus)) || l.category === 'bossakte') continue;
    if (known.includes(l.id) || s.newLore.includes(l.id)) continue;
    if (l.unlockFlag && !s.hasFlag(l.unlockFlag)) continue;
    if (l.ngPlus && !s.setup.ngPlus) continue;
    const o = l.order ?? 1000;
    if ((local && !bestLocal) || (local === bestLocal && o < bestOrder)) {
      bestOrder = o;
      bestLocal = local;
      best = l.id;
    }
  }
  return best;
}

// ─────────────────────────────────────────────────────────────────────────────
// Event rooms
// ─────────────────────────────────────────────────────────────────────────────

export const EVENT_VOTE_TIMEOUT = 30;
export const EVENT_RESULT_TIMEOUT = 12;
const EVENT_SHOW = 1.2;

/** Choose the event of an event room: region events first, no repeats within a run, `once` / flags respected. */
export function pickEvent(s: ExpeditionScene): EventRoomDef | null {
  const pool: EventRoomDef[] = [];
  for (const e of DB.events.all()) {
    if (e.region && e.region !== s.setup.regionId) continue;
    if (e.requiresFlag && !s.hasFlag(e.requiresFlag)) continue;
    if (s.usedEvents.includes(e.id)) continue;
    if (e.once && s.w.campaign.seenEvents.includes(e.id)) continue;
    if (!e.options.some((_o, i) => optionAvailable(s, e, i))) continue;
    pool.push(e);
  }
  return s.rng.weighted(pool, (e) => (e.region ? 2 : 1)) ?? null;
}

/** Gold each player has to have for an option: what it demands, at least what its dearest outcome takes. */
export function optionPrice(def: EventRoomDef, i: number): number {
  const o = def.options[i];
  let price = o?.requiresGold ?? 0;
  if (o) for (const oc of o.outcomes) if ((oc.goldCost ?? 0) > price) price = oc.goldCost as number;
  return price;
}

/** Why the group cannot choose an option (shown to the players), null = open. Costs hit both, so both have to pay. */
export function optionLock(s: ExpeditionScene, def: EventRoomDef, i: number): string | null {
  const o = def.options[i];
  if (!o || (o.requiresFlag && !s.hasFlag(o.requiresFlag))) return 'Nicht verfügbar';
  const price = optionPrice(def, i);
  if (price <= 0) return null;
  const w = s.w;
  let poor: string | null = null;
  let seats = 0;
  let short = 0;
  for (let k = 0; k < 2; k++) {
    const p = w.players[k];
    if (!p) continue;
    seats++;
    if (p.gold < 0 || p.gold >= price) continue; // below zero = unknown
    short++;
    poor = p.loadout.name;
  }
  if (short === 0) return null;
  return seats < 2 ? 'Nicht genug Gold' : short === 2 ? 'Ihr habt beide nicht genug Gold' : `${poor} hat nicht genug Gold`;
}

function optionAvailable(s: ExpeditionScene, def: EventRoomDef, i: number): boolean {
  return optionLock(s, def, i) === null;
}

/** Tell the players which options are closed (RunState.event.locked). */
function showLocks(s: ExpeditionScene, def: EventRoomDef): void {
  const ev = s.w.run.event;
  if (!ev) return;
  const locked = def.options.map((_o, i) => optionLock(s, def, i));
  if (locked.every((l, i) => l === (ev.locked?.[i] ?? null))) return;
  ev.locked = locked;
  s.w.touchRun();
}

/** Apply one outcome. Returns the ambush budget multiplier (0 = no ambush). */
export function applyOutcome(s: ExpeditionScene, oc: EventOutcome): number {
  const w = s.w;
  const ex = w.run.expedition!;
  if (oc.setFlags) for (const f of oc.setFlags) s.setFlag(f);
  if (oc.hpCostPct) {
    for (let i = 0; i < 2; i++) {
      const p = w.players[i];
      if (p && p.up) p.actor.hp = Math.max(1, p.actor.hp - p.actor.hp * oc.hpCostPct);
    }
  }
  if (oc.goldCost) {
    w.counters.gold -= oc.goldCost;
    w.emit({ t: 'grant', gid: w.nextGrantId(), player: -1, gold: -oc.goldCost, source: 'event' });
  }
  if (oc.reward) s.grantReward(oc.reward);
  if (oc.effects) {
    let src = null;
    for (let i = 0; i < 2 && !src; i++) {
      const p = w.players[i];
      if (p && p.up) src = p.actor;
    }
    if (src) runEffects(w, oc.effects, src, src, src.x, src.y);
  }
  if (oc.boon) for (let i = 0; i < 2; i++) if (w.players[i]) grantRandomBoon(s, i, oc.boon);
  if (oc.curse) {
    const def = DB.modifiers.find(oc.curse);
    if (def && !ex.modifiers.includes(def.id)) {
      const script = def.script ? (getModifierScript(def.script) ?? null) : null;
      w.modifiers.push({ def, script });
      ex.modifiers.push(def.id);
      ex.rewardMul += def.risk;
      for (let i = 0; i < 2; i++) {
        const p = w.players[i];
        if (p) recompilePlayer(w, p);
      }
      script?.onStart?.(w, def);
      w.emit({ t: 'announce', text: def.name, sub: 'Ein Fluch begleitet euch', style: 'warning' });
    } else if (!def) s.warn(`curse "${oc.curse}" is not a registered modifier`);
  }
  return oc.ambush ?? 0;
}

/**
 * The group or its gold changed while the vote is open (somebody left or came back, sold gear, picked up gold): show the
 * new reasons and take back the votes nobody can stand by any more — a closed option, a player who is gone.
 */
function refreshVote(s: ExpeditionScene, def: EventRoomDef): void {
  const w = s.w;
  const n = s.rt.n;
  let changed = false;
  for (let i = 0; i < 2; i++) {
    const p = w.players[i];
    const gold = p ? p.gold : NO_PLAYER;
    if (n[SEEN_GOLD + i] === gold) continue;
    n[SEEN_GOLD + i] = gold;
    changed = true;
  }
  if (!changed) return;
  showLocks(s, def);
  const votes = w.run.votes;
  for (let i = 0; i < 2; i++) {
    if (votes[i] < 0 || (w.players[i] && optionAvailable(s, def, votes[i]))) continue;
    votes[i] = -1;
    w.touchRun();
  }
}
/** RoomRt.n: gold of both players the open vote was last checked against. */
const SEEN_GOLD = 3;
const NO_PLAYER = -2;

/** What nobody's vote decides: the first open option that costs nothing, a paid one only when there is no other. */
function defaultOption(s: ExpeditionScene, def: EventRoomDef): number {
  let paid = -1;
  for (let i = 0; i < def.options.length; i++) {
    if (!optionAvailable(s, def, i)) continue;
    if (optionPrice(def, i) <= 0) return i;
    if (paid < 0) paid = i;
  }
  return paid;
}

/** What a connected player voted for, -1 = nothing or something the group can no longer pay. */
function eventVote(s: ExpeditionScene, def: EventRoomDef, player: number): number {
  const v = s.w.players[player]?.connected ? s.w.run.votes[player] : -1;
  return v >= 0 && optionAvailable(s, def, v) ? v : -1;
}

function eventAmbushDone(s: ExpeditionScene): void {
  s.clearRoom();
}

/** rt.state: 0 idle, 1 voting, 2 showing the vote result, 3 showing the outcome, 4 done; rt.n[0] timer, n[1] choice, n[2] ambush, n[3..4] SEEN_GOLD */
export const EVENT_LOGIC: RoomLogic = {
  request(s, _n, _i, req) {
    const ev = pickEvent(s);
    s.pendingEvent = ev;
    if (ev) {
      req.staging = ev.staging;
      s.usedEvents.push(ev.id);
    }
  },
  start(s) {
    const it = s.it('altar');
    enable(it);
    if (it && s.pendingEvent) it.prompt = 'Untersuchen';
    s.openDoors();
    if (s.pendingEvent) s.w.setObjective(s.pendingEvent.name);
  },
  interact(s, it) {
    if (it.tag !== 'altar' || s.rt.state !== 0) return;
    const w = s.w;
    const def = s.pendingEvent;
    consume(it);
    if (!def) {
      s.rt.state = 4;
      s.dropLoot('loot_prop', it.x, it.y, { shards: 15 });
      return;
    }
    s.suspendDoors();
    s.rt.state = 1;
    s.rt.n[0] = 0;
    w.run.votes[0] = w.run.votes[1] = -1;
    w.run.voteResult = null;
    w.run.event = { id: def.id, resultText: null };
    s.rt.n[SEEN_GOLD] = s.rt.n[SEEN_GOLD + 1] = Number.NaN;
    refreshVote(s, def);
    w.setPhase('event');
    w.touchRun();
  },
  command(s, player, cmd) {
    const w = s.w;
    const def = s.pendingEvent;
    if (cmd.c === 'eventPick') {
      if (s.rt.state !== 1 || !def || !def.options[cmd.option | 0]) return true;
      refreshVote(s, def);
      const lock = optionLock(s, def, cmd.option | 0);
      if (lock === null) {
        w.run.votes[player] = cmd.option | 0;
        w.touchRun();
      } else {
        const a = w.players[player]?.actor;
        if (a) w.emit({ t: 'float', text: lock, x: a.x, y: a.y - 1, style: 'bad' });
      }
      return true;
    }
    if (cmd.c === 'dialogNext' && s.rt.state === 3) {
      s.rt.n[0] = EVENT_RESULT_TIMEOUT; // dismiss
      return true;
    }
    return false;
  },
  always(s, dt) {
    const rt = s.rt;
    if (rt.state < 1 || rt.state > 3) return;
    const w = s.w;
    const def = s.pendingEvent as EventRoomDef;
    rt.n[0] += dt;
    if (rt.state === 1) {
      refreshVote(s, def);
      let all = true;
      for (let i = 0; i < 2; i++) {
        const p = w.players[i];
        if (p && p.connected && w.run.votes[i] < 0) all = false;
      }
      if (!all && rt.n[0] < EVENT_VOTE_TIMEOUT) return;
      const v0 = eventVote(s, def, 0);
      const v1 = eventVote(s, def, 1);
      let choice = v0 >= 0 ? v0 : v1;
      let tie = false;
      if (v0 >= 0 && v1 >= 0 && v0 !== v1) {
        tie = true;
        choice = s.die.chance(0.5) ? v0 : v1;
      }
      if (choice < 0) choice = defaultOption(s, def);
      rt.n[1] = choice;
      rt.n[0] = 0;
      rt.state = 2;
      w.run.voteResult = { choice, tie };
      w.touchRun();
      if (tie) w.emit({ t: 'announce', text: 'Der Seelenwürfel entscheidet', sub: def.options[choice]?.text, style: 'objective' });
    } else if (rt.state === 2) {
      if (rt.n[0] < EVENT_SHOW) return;
      const opt = def.options[rt.n[1]];
      const oc = opt ? s.rng.weighted(opt.outcomes, (o) => o.weight) : undefined;
      rt.n[2] = oc ? applyOutcome(s, oc) : 0;
      rt.n[0] = 0;
      rt.state = 3;
      w.run.event = { id: def.id, resultText: oc ? oc.text : '' };
      w.touchRun();
      w.emit({ t: 'progress', ev: { p: 'event', id: def.id } });
      w.emit({ t: 'announce', text: def.name, sub: opt ? opt.text : undefined, style: 'objective' });
    } else {
      if (rt.n[0] < EVENT_RESULT_TIMEOUT) return;
      rt.state = 4;
      w.run.event = null;
      w.run.votes[0] = w.run.votes[1] = -1;
      w.touchRun();
      if (rt.n[2] > 0) {
        w.emit({ t: 'announce', text: 'Hinterhalt', style: 'warning' });
        s.startFight('ambush', { waves: 1, mul: rt.n[2] }, eventAmbushDone);
      } else s.openDoors();
    }
  },
  leave(s) {
    s.w.run.event = null;
  },
};
