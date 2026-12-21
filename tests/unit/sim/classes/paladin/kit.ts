/** Test kit of the paladin: lab with fixed numbers, casting helpers, the three documented builds and a fight bot. */
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { Btn, DB, campaign, drain, loadout, mkLab, mkSim, place, setInput, stepN, stepSec, target } from '../../helpers';
import { PALADIN_TREES } from '../../../../../src/data/content/classes/paladin';
import type { ItemInstance, TalentNode } from '../../../../../src/data/types';
import { STATUS_IDS, type StatusId, type WeaponFamilyId } from '../../../../../src/shared/ids';
import { Slot, type PlayerLoadout, type SimEvent } from '../../../../../src/sim/api';
import type { GameSimImpl } from '../../../../../src/sim';
import { requestCast } from '../../../../../src/sim/abilities/cast';
import { dealDamage } from '../../../../../src/sim/combat/damage';
import { HF } from '../../../../../src/sim/combat/flags';
import { refreshStats } from '../../../../../src/sim/combat/status';
import type { Actor } from '../../../../../src/sim/core/entities';
import { DTYPE_INDEX, S } from '../../../../../src/sim/core/stats';
import type { World } from '../../../../../src/sim/core/world';
import type { PlayerState } from '../../../../../src/sim/players/player';
import { stateOf, type PaState } from '../../../../../src/sim/scripts/paladin/state';

export { Btn, DB, HF, Slot, campaign, drain, loadout, mkLab, mkSim, place, setInput, stepN, stepSec, target };

const WEAPONS: WeaponFamilyId[] = ['hammer', 'schwert_schild', 'morgenstern'];
for (const fam of WEAPONS) DB.itemBases.add({ id: `t_pa_${fam}`, name: `Test ${fam}`, kind: 'weapon', weaponFamily: fam, implicit: [], icon: 'hammer' });
DB.itemBases.add({ id: 't_pa_gear', name: 'Testausrüstung', kind: 'amulet', implicit: [], icon: 'ring' });

export const weaponItem = (fam: WeaponFamilyId, dmg = 0): ItemInstance => ({
  uid: `t_pa_${fam}`,
  base: `t_pa_${fam}`,
  rarity: 'rare',
  ilvl: 1,
  implicit: dmg > 0 ? [{ stat: 'weaponDamage', op: 'add', value: dmg }] : [],
  affixes: [],
  upgrade: 0,
});

export const START: [string, string, string] = ['pa_heiliger_schild', 'pa_lichtlanze', 'pa_vergeltungsschlag'];

export interface LabOpts {
  talents?: Record<string, number>;
  skills?: [string, string, string];
  ult?: string;
  weapon?: WeaponFamilyId;
  /** Second player: a class id or a loadout patch. */
  partner?: Partial<PlayerLoadout> & { classId: PlayerLoadout['classId'] };
}
export interface Lab {
  sim: GameSimImpl;
  w: World;
  pl: PlayerState;
  a: Actor;
  /** Partner actor (same object as `a` without partner). */
  pa: Actor;
  st: PaState;
}

/** Clean lab: attack damage 100, 1000 hp, no crits, no armor, no regeneration; player at (6, 9) facing +x, faith 0. */
export function lab(o: LabOpts = {}): Lab {
  const me = loadout('paladin', { level: 30, talents: o.talents ?? {}, skills: o.skills ?? START, ultimate: o.ult ?? 'pa_erloesung', items: [weaponItem(o.weapon ?? 'hammer')] });
  const players = [me];
  if (o.partner) players.push(loadout(o.partner.classId, { level: 30, ...o.partner }));
  const sim = mkLab(players);
  const w = sim.world;
  for (let i = 0; i < players.length; i++) {
    const a = place(sim, i, 6, 9 + i * 2, 0);
    norm(a);
    a.hp = a.maxHp;
  }
  const pl = w.players[0]!;
  pl.resource = 0;
  drain(sim);
  return { sim, w, pl, a: pl.actor, pa: (w.players[1] ?? pl).actor, st: stateOf(pl) };
}
/** Fixed defensive / offensive numbers (talent bonuses on these stats are wiped). */
export function norm(a: Actor): void {
  const set = (s: number, v: number): void => {
    a.base.add[s] = v;
    a.base.inc[s] = 0;
    a.base.more[s] = 1;
  };
  set(S.critChance, 0);
  set(S.critDamage, 0);
  set(S.weaponDamage, 100);
  set(S.maxHp, 1000);
  set(S.armor, 0);
  set(S.resAll, 0);
  set(S.hpRegen, 0);
  set(S.shieldPower, 0);
  set(S.healPower, 0);
  set(S.power, 0);
  set(S.dmgBasic, 0);
  set(S.dmgMelee, 0);
  set(S.dmg_holy, 0);
  set(S.res_holy, 0);
  refreshStats(a);
}

export const lost = (a: Actor): number => a.maxHp - a.hp;
export const dummy = (l: Lab, x: number, y: number, opts?: Parameters<typeof target>[4]): Actor => target(l.w, x, y, 'core_dummy', opts);
export const vfx = (ev: SimEvent[]): string[] => ev.filter((e): e is Extract<SimEvent, { t: 'vfx' }> => e.t === 'vfx').map((e) => e.fx);
export const sfxOf = (ev: SimEvent[]): string[] => ev.filter((e): e is Extract<SimEvent, { t: 'sfx' }> => e.t === 'sfx').map((e) => e.id);
export const synergies = (ev: SimEvent[]): string[] => ev.filter((e): e is Extract<SimEvent, { t: 'synergy' }> => e.t === 'synergy').map((e) => e.id);
export const buff = (a: Actor, id: string): number => {
  for (let i = 0; i < a.buffCount; i++) if (a.buffs[i].id === id) return a.buffs[i].stacks;
  return 0;
};
export const statusTime = (a: Actor, id: StatusId): number => {
  const i = STATUS_IDS.indexOf(id);
  return (a.statusMask & (1 << i)) !== 0 ? a.st[i].t : 0;
};

/** Ready the slot, fill the faith bar, cast and step `after` seconds. */
export function cast(l: Lab, slot: number, after = 0, aim?: [number, number], player = 0): void {
  const p = l.w.players[player]!;
  const s = p.slots[slot];
  s.cd = 0;
  s.charges = s.maxCharges;
  p.resource = p.actor.stats[S.resourceMax];
  if (slot === Slot.Ultimate) p.ultCharge = 100;
  castRaw(l, slot, after, aim, player);
}
/** Cast without touching cooldowns or resources; `aim` = ground offset. */
export function castRaw(l: Lab, slot: number, after = 0, aim?: [number, number], player = 0): boolean {
  const p = l.w.players[player]!;
  const ok = aim ? requestCast(l.w, p, slot, true, aim[0], aim[1], true) : requestCast(l.w, p, slot);
  if (after > 0) stepSec(l.sim, after);
  return ok;
}
/** Hold the attack button for `seconds`. */
export function attack(l: Lab, seconds: number): void {
  setInput(l.sim, 0, 0, 0, Btn.Attack);
  stepSec(l.sim, seconds);
  setInput(l.sim, 0);
}
/** One direct enemy hit on a player (physical, unmitigated in the lab). */
export function strike(l: Lab, src: Actor, victim: Actor, amount: number, hf: number = HF.Melee): number {
  return dealDamage(l.w, src, victim, amount, DTYPE_INDEX.physical, hf, 't_hit', null);
}

// ── documented builds ─────────────────────────────────────────────────────────
export interface PaBuild {
  key: 'licht' | 'schutz' | 'vergeltung';
  title: string;
  weapon: WeaponFamilyId;
  skills: [string, string, string];
  ult: string;
  ranks: Record<string, number>;
}
/** Parse section 4 of the class document (the data self-test guarantees that the allocations are legal). */
function documented(): { title: string; ranks: Record<string, number> }[] {
  const doc = readFileSync(fileURLToPath(new URL('../../../../../docs/classes/paladin.md', import.meta.url)), 'utf8');
  const section = doc.split('\n## 4. ')[1]!.split('\n## 5. ')[0]!;
  return section.split('\n### 4.').slice(1).map((text) => {
    const ranks: Record<string, number> = {};
    for (const m of text.matchAll(/`(pa[a-z]_[a-z0-9_]+)` (\d)/g)) ranks[m[1]!] = Number(m[2]);
    return { title: text.split('\n')[0]!.trim(), ranks };
  });
}
const [d1, d2, d3] = documented();
export const BUILDS: PaBuild[] = [
  { key: 'licht', title: d1!.title, weapon: 'schwert_schild', skills: ['pa_weihe', 'pa_lichtlanze', 'pa_lichtsegen'], ult: 'pa_erloesung', ranks: d1!.ranks },
  { key: 'schutz', title: d2!.title, weapon: 'schwert_schild', skills: ['pa_heiliger_schild', 'pa_schildwurf', 'pa_lichtwaechter'], ult: 'pa_goettlicher_schutz', ranks: d2!.ranks },
  { key: 'vergeltung', title: d3!.title, weapon: 'hammer', skills: ['pa_vergeltungsschlag', 'pa_hammer_des_zorns', 'pa_aura_der_vergeltung'], ult: 'pa_heiliger_sturm', ranks: d3!.ranks },
];
const SPEC: Record<PaBuild['key'], string> = { licht: 'pa_licht', schutz: 'pa_schutz', vergeltung: 'pa_vergeltung' };

/** The part of a 70-point build a level-`level` character owns: 1 point per level, bought under the rules of the game. */
export function ranksAtLevel(b: PaBuild, level: number): Record<string, number> {
  const order = [SPEC[b.key], 'paladin_class', 'paladin_mods', 'paladin_passives'];
  let budget = level >= 60 ? 70 : level;
  const out: Record<string, number> = {};
  for (let progress = true; progress && budget > 0; ) {
    progress = false;
    outer: for (const id of order) {
      const nodes: TalentNode[] = [...PALADIN_TREES.find((t) => t.id === id)!.nodes].sort((x, y) => x.pos.y - y.pos.y);
      for (const n of nodes) {
        const have = out[n.id] ?? 0;
        if ((b.ranks[n.id] ?? 0) <= have || (n.requiredLevel ?? 1) > level) continue;
        const below = nodes.filter((m) => m.pos.y < n.pos.y).reduce((s, m) => s + (out[m.id] ?? 0), 0);
        if (below < (n.requiredPoints ?? 0)) continue;
        const req = n.requires ?? [];
        if (req.length > 0 && !(n.requiresAny ? req.some((r) => out[r]) : req.every((r) => out[r]))) continue;
        out[n.id] = have + 1;
        budget--;
        progress = true;
        break outer;
      }
    }
  }
  return out;
}

export const weaponDamageAt = (level: number): number => 8 + 2.75 * (level - 1);
/** Typical non-weapon gear (docs/BALANCE.md § 3.2) as flat affixes; the same numbers as in the Arkanistin harness. */
function gear(level: number): ItemInstance {
  const f = (level - 1) / 59;
  const affix = (stat: string, op: string, value: number): ItemInstance['affixes'][number] => ({ id: 't', stat, op, value }) as ItemInstance['affixes'][number];
  return {
    uid: 't_pa_gear',
    base: 't_pa_gear',
    rarity: 'epic',
    ilvl: level,
    implicit: [],
    affixes: [
      affix('power', 'add', 0.3 * f),
      affix('critChance', 'add', 0.08 * f),
      affix('critDamage', 'add', 0.3 * f),
      affix('maxHp', 'inc', 0.6 * f),
      affix('armor', 'add', 120 * f),
      affix('resAll', 'add', 0.2 * f),
    ],
    upgrade: 0,
  };
}
export function buildLoadout(b: PaBuild, level: number, talents: Record<string, number> = ranksAtLevel(b, level), withGear = true): PlayerLoadout {
  const items = [weaponItem(b.weapon, weaponDamageAt(level))];
  if (withGear) items.push(gear(level));
  return loadout('paladin', { level, talents, skills: b.skills, ultimate: b.ult, items });
}

// ── bot ───────────────────────────────────────────────────────────────────────
export interface FightStats {
  time: number;
  won: boolean;
  dps: number;
  taken: number;
  healed: number;
  minHp: number;
  downs: number;
  potions: number;
  casts: Record<string, number>;
  /** Share of the fight in which at least one ready skill was unaffordable. */
  starved: number;
  /** Share of the fight with faith >= 50 % (Inbrunst). */
  fervor: number;
  byAbility: Record<string, number>;
}

/**
 * Plays player 0: walks to the nearest enemy, holds attack, casts what is ready, drinks potions below 35 %.
 * It never dodges — survival numbers are a lower bound.
 */
export function fight(sim: GameSimImpl, limit: number, still = false): FightStats {
  const w = sim.world;
  const p = w.players[0]!;
  const a = p.actor;
  const start = w.time;
  const dmg0 = p.dmgDone;
  const taken0 = p.dmgTaken;
  const heal0 = p.healDone;
  const downs0 = p.downs;
  const pot0 = p.potions;
  const casts: Record<string, number> = {};
  let next = 0;
  let minHp = 1;
  let starved = 0;
  let fervor = 0;
  let ticks = 0;
  p.abilityDmg.clear();
  let px = 0;
  let py = 0;
  let stuck = 0;
  const ev: SimEvent[] = [];
  while (w.time - start < limit) {
    let near: Actor | null = null;
    let nd = Infinity;
    let alive = 0;
    for (const e of w.actors) {
      if (!e.alive || e.team === a.team) continue;
      alive++;
      const d = Math.hypot(e.x - a.x, e.y - a.y);
      if (e.targetable && d < nd) {
        nd = d;
        near = e;
      }
    }
    if (alive === 0) break;
    let mx = 0;
    let my = 0;
    let buttons = 0;
    if (near) {
      const gap = nd - near.radius - a.radius;
      if (!still && gap > 0.9) {
        mx = (near.x - a.x) / nd;
        my = (near.y - a.y) / nd;
        // walked into a pillar: slide around it
        if (w.tick % 30 === 0) {
          stuck = Math.hypot(a.x - px, a.y - py) < 0.3 ? 30 : 0;
          px = a.x;
          py = a.y;
        }
        if (stuck-- > 0) [mx, my] = [mx * 0.2 - my, my * 0.2 + mx];
      }
      if (gap < 3.5) buttons |= Btn.Attack;
      let want = false;
      for (let k = 0; k < 3; k++) {
        const slot = 1 + ((next + k) % 3);
        const s = p.slots[slot];
        if (!s.ab || s.charges <= 0) continue;
        const r = s.ab.range > 0 ? s.ab.range : 4;
        if (gap > r) continue;
        const before = s.charges;
        if (p.resource < s.ab.cost && !p.build.hasFlag('pa_overdraw') && !p.build.hasFlag('pa_sonnenkern')) {
          want = true;
          continue;
        }
        if (requestCast(w, p, slot, false, 0, 0, false, false) || s.charges < before) {
          casts[s.ab.id] = (casts[s.ab.id] ?? 0) + 1;
          next = slot % 3;
          break;
        }
      }
      if (want) starved++;
      if (p.ultCharge >= 100 && gap < 4 && requestCast(w, p, Slot.Ultimate, false, 0, 0, false, false)) casts.ult = (casts.ult ?? 0) + 1;
    }
    if (a.hp / a.maxHp < 0.35 && !a.downed) buttons |= w.tick % 2 === 0 ? Btn.Potion : 0;
    setInput(sim, 0, mx, my, buttons);
    sim.step();
    ticks++;
    if (p.resource >= 0.5 * a.stats[S.resourceMax]) fervor++;
    minHp = Math.min(minHp, a.hp / a.maxHp);
    ev.length = 0;
    sim.drainEvents(ev);
  }
  setInput(sim, 0);
  const time = w.time - start;
  return {
    time,
    won: w.actors.every((e) => !e.alive || e.team === a.team),
    dps: (p.dmgDone - dmg0) / Math.max(0.1, time),
    taken: p.dmgTaken - taken0,
    healed: p.healDone - heal0,
    minHp,
    downs: p.downs - downs0,
    potions: pot0 - p.potions,
    casts,
    starved: starved / Math.max(1, ticks),
    fervor: fervor / Math.max(1, ticks),
    byAbility: Object.fromEntries(p.abilityDmg),
  };
}
