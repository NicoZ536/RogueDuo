/** Test kit of the Vernichter: lab with fixed numbers, casting helpers, the three documented builds and a melee bot. */
import { Btn, DB, campaign, drain, loadout, mkLab, mkSim, place, setInput, stepN, stepSec, target } from '../../helpers';
import type { ItemInstance, TalentNode } from '../../../../../src/data/types';
import type { ClassId, WeaponFamilyId } from '../../../../../src/shared/ids';
import { Slot, type PlayerLoadout, type SimEvent } from '../../../../../src/sim/api';
import type { GameSimImpl } from '../../../../../src/sim';
import type { Actor } from '../../../../../src/sim/core/entities';
import { S } from '../../../../../src/sim/core/stats';
import type { World } from '../../../../../src/sim/core/world';
import { refreshStats } from '../../../../../src/sim/combat/status';
import type { PlayerState } from '../../../../../src/sim/players/player';
import { spawnEnemy, type SpawnOpts } from '../../../../../src/sim/enemies/spawn';
import { exampleBuilds } from '../../../data/classes/vernichter.testkit';

export { Btn, DB, Slot, campaign, drain, loadout, mkLab, mkSim, place, setInput, stepN, stepSec, target };

const FAMILIES: WeaponFamilyId[] = ['grossschwert', 'kriegshammer', 'doppelaxt'];
for (const fam of FAMILIES) DB.itemBases.add({ id: `t_vn_${fam}`, name: `Test ${fam}`, kind: 'weapon', weaponFamily: fam, implicit: [], icon: 'greatsword' });
DB.itemBases.add({ id: 't_vn_gear', name: 'Testausrüstung', kind: 'amulet', implicit: [], icon: 'ring' });
// training enemies of the shared reference stats (BALANCE §4.1) in the categories the talents distinguish
const husk = DB.enemies.get('core_husk');
DB.enemies.add({ ...husk, id: 't_vn_warden', category: 'miniboss', hp: 3000, damage: 20, armor: 30 });
DB.enemies.add({ ...husk, id: 't_vn_boss', category: 'boss', hp: 8000, damage: 26, armor: 30, radius: 1 });

export const weaponItem = (fam: WeaponFamilyId, dmg = 0): ItemInstance => ({
  uid: `t_vn_${fam}`,
  base: `t_vn_${fam}`,
  rarity: 'rare',
  ilvl: 1,
  implicit: dmg > 0 ? [{ stat: 'weaponDamage', op: 'add', value: dmg }] : [],
  affixes: [],
  upgrade: 0,
});

export interface LabOpts {
  talents?: Record<string, number>;
  skills?: [string, string, string];
  ult?: string;
  weapon?: WeaponFamilyId;
  level?: number;
  partner?: Partial<PlayerLoadout> & { classId: ClassId };
}
export interface Lab {
  sim: GameSimImpl;
  w: World;
  pl: PlayerState;
  a: Actor;
  pa: Actor | null;
}

/** Clean lab: attack damage exactly 100, no crits, player at (8, 5) looking along +x; the partner stands 2 m below. */
export function lab(o: LabOpts = {}): Lab {
  const me = loadout('vernichter', {
    level: o.level ?? 30,
    talents: o.talents ?? {},
    skills: o.skills ?? ['vn_zerschmetterer', 'vn_wirbelsturm', 'vn_kriegsschrei'],
    ultimate: o.ult ?? 'vn_weltenspalter',
    items: [weaponItem(o.weapon ?? 'grossschwert')],
  });
  const players = [me];
  if (o.partner) players.push(loadout(o.partner.classId, { level: 30, ...o.partner }));
  const sim = mkLab(players);
  const w = sim.world;
  for (let i = 0; i < players.length; i++) {
    const a = place(sim, i, 8, 5 + i * 2, 0);
    a.base.add[S.critChance] = 0;
    a.base.add[S.weaponDamage] = 100;
    refreshStats(a);
  }
  drain(sim);
  const pl = w.players[0]!;
  return { sim, w, pl, a: pl.actor, pa: w.players[1]?.actor ?? null };
}

export const rebase = (a: Actor, stat: number, value: number): void => {
  a.base.add[stat] = value;
  refreshStats(a);
};
/** Unarmoured, unmovable punching bag without resistances: damage numbers are exact. */
export function bag(l: Lab, x: number, y: number): Actor {
  const e = target(l.w, x, y, 'core_dummy');
  e.kbFactor = 0;
  return e;
}
/** Regular enemy (status effects, knockback and death work normally) with a fixed amount of hp and no armour. */
export function foe(l: Lab, x: number, y: number, hp = 1e6, opts?: SpawnOpts, def = 'core_husk'): Actor {
  const e = target(l.w, x, y, def, opts);
  rebase(e, S.armor, 0);
  rebase(e, S.maxHp, hp);
  e.maxHp = hp;
  e.hp = hp;
  return e;
}
export const lost = (a: Actor): number => a.maxHp - a.hp;
export const vfx = (ev: SimEvent[]): string[] => ev.filter((e): e is Extract<SimEvent, { t: 'vfx' }> => e.t === 'vfx').map((e) => e.fx);
export const synergies = (ev: SimEvent[]): string[] => ev.filter((e): e is Extract<SimEvent, { t: 'synergy' }> => e.t === 'synergy').map((e) => e.id);
export const hitsOn = (ev: SimEvent[], a: Actor): Extract<SimEvent, { t: 'damage' }>[] => ev.filter((e): e is Extract<SimEvent, { t: 'damage' }> => e.t === 'damage' && e.target === a.id && !e.dot);
export const buff = (a: Actor, id: string): number => {
  for (let i = 0; i < a.buffCount; i++) if (a.buffs[i].id === id) return a.buffs[i].stacks;
  return 0;
};
/** Ready the slot, fill the rage, cast (optionally towards a direction) and step `after` seconds. */
export function cast(l: Lab, slot: number, after = 0, ax?: number, ay?: number, player = 0): void {
  const p = l.w.players[player]!;
  const s = p.slots[slot];
  s.cd = 0;
  s.charges = s.maxCharges;
  p.resource = p.actor.stats[S.resourceMax];
  if (slot === Slot.Ultimate) p.ultCharge = 100;
  castRaw(l, slot, after, ax, ay, player);
}
/** Cast without touching cooldowns or resources. */
export function castRaw(l: Lab, slot: number, after = 0, ax?: number, ay?: number, player = 0): void {
  if (ax !== undefined) l.sim.command(player, { c: 'cast', slot, ax, ay: ay ?? 0, ground: true });
  else l.sim.command(player, { c: 'cast', slot });
  if (after > 0) stepSec(l.sim, after);
}

// ── documented builds ──────────────────────────────────────────────────────────
export interface VnBuild {
  key: 'blutsturm' | 'wacht' | 'richter';
  title: string;
  weapon: WeaponFamilyId;
  spec: string;
  skills: [string, string, string];
  ult: string;
  ranks: Record<string, number>;
}
const [bBerserker, bWacht, bRichter] = exampleBuilds();
export const BUILDS: VnBuild[] = [
  { key: 'blutsturm', title: bBerserker!.title, weapon: 'doppelaxt', spec: 'vn_berserker', skills: ['vn_blutrausch', 'vn_rasende_klinge', 'vn_zerschmetterer'], ult: 'vn_weltenspalter', ranks: bBerserker!.ranks },
  { key: 'wacht', title: bWacht!.title, weapon: 'kriegshammer', spec: 'vn_waechter', skills: ['vn_kriegsschrei', 'vn_unaufhaltsam', 'vn_erderschuetterung'], ult: 'vn_bollwerk', ranks: bWacht!.ranks },
  { key: 'richter', title: bRichter!.title, weapon: 'grossschwert', spec: 'vn_seelenbrecher', skills: ['vn_zerschmetterer', 'vn_todesurteil', 'vn_blutdurst'], ult: 'vn_seelenernte', ranks: bRichter!.ranks },
];

/**
 * The part of a 70-point build a level-`level` character owns (1 point per level), bought in the order
 * spec tree → class tree → mods → passives under the rules of the game (gates, prerequisites, levels). Within a
 * tree the ability nodes and the shortest path to them come first, then tier by tier.
 */
export function ranksAtLevel(b: VnBuild, level: number): Record<string, number> {
  const order = [b.spec, 'vernichter_class', 'vernichter_mods', 'vernichter_passives'];
  let budget = level >= 60 ? 70 : level;
  const out: Record<string, number> = {};
  for (let progress = true; progress && budget > 0; ) {
    progress = false;
    outer: for (const id of order) {
      const all = DB.talentTrees.get(id).nodes;
      const path = new Set<string>();
      const mark = (n: TalentNode): void => {
        path.add(n.id);
        for (const r of n.requires ?? []) if (b.ranks[r]) mark(all.find((m) => m.id === r)!);
      };
      for (const n of all) if (n.kind === 'active' || n.kind === 'ultimate') mark(n);
      const first = (n: TalentNode): number => (path.has(n.id) && !out[n.id] ? 0 : 100) + n.pos.y;
      const nodes: TalentNode[] = [...all].sort((x, y) => first(x) - first(y));
      for (const n of nodes) {
        if ((b.ranks[n.id] ?? 0) <= (out[n.id] ?? 0) || (n.requiredLevel ?? 1) > level) continue;
        const below = nodes.filter((m) => m.pos.y < n.pos.y).reduce((s, m) => s + (out[m.id] ?? 0), 0);
        if (below < (n.requiredPoints ?? 0)) continue;
        const req = n.requires ?? [];
        if (req.length > 0 && !(n.requiresAny ? req.some((r) => out[r]) : req.every((r) => out[r]))) continue;
        out[n.id] = (out[n.id] ?? 0) + 1;
        budget--;
        progress = true;
        break outer;
      }
    }
  }
  return out;
}

/** Typical non-weapon gear (docs/BALANCE.md § 3.2) as flat affixes; scales linearly to level 60. */
function gear(level: number): ItemInstance {
  const f = (level - 1) / 59;
  return {
    uid: 't_vn_gear',
    base: 't_vn_gear',
    rarity: 'epic',
    ilvl: level,
    implicit: [],
    affixes: [
      { id: 't', stat: 'power', op: 'add', value: 0.3 * f },
      { id: 't', stat: 'critChance', op: 'add', value: 0.08 * f },
      { id: 't', stat: 'critDamage', op: 'add', value: 0.3 * f },
      { id: 't', stat: 'maxHp', op: 'inc', value: 0.6 * f },
      { id: 't', stat: 'armor', op: 'add', value: 120 * f },
      { id: 't', stat: 'resAll', op: 'add', value: 0.2 * f },
    ],
    upgrade: 0,
  };
}
export const weaponDamageAt = (level: number): number => 8 + 2.75 * (level - 1);
export const M = (level: number): number => 1 + 0.022 * (level - 1);

export function buildLoadout(b: VnBuild, level: number, withTalents = true, withGear = true): PlayerLoadout {
  const items = [weaponItem(b.weapon, weaponDamageAt(level))];
  if (withGear) items.push(gear(level));
  return loadout('vernichter', { level, talents: withTalents ? ranksAtLevel(b, level) : {}, skills: b.skills, ultimate: b.ult, items });
}

// ── bot ────────────────────────────────────────────────────────────────────────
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
  /** Share of the fight in which a ready skill was unaffordable. */
  starved: number;
  byAbility: Record<string, number>;
}
export interface FightOpts {
  limit: number;
  noUlt?: boolean;
  /** Punching bags that are restored to full hp every tick (sustained damage measurements). */
  refill?: Actor[];
}

/** Plays player 0: runs at the nearest enemy, holds attack, casts what is ready and affordable in turn, drinks potions. */
export function fight(sim: GameSimImpl, o: FightOpts): FightStats {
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
  let ticks = 0;
  p.abilityDmg.clear();
  const ev: SimEvent[] = [];
  while (w.time - start < o.limit) {
    let near: Actor | null = null;
    let nd = Infinity;
    for (const e of w.actors) {
      if (!e.alive || e.team === a.team) continue;
      const d = Math.hypot(e.x - a.x, e.y - a.y) - e.radius - a.radius;
      if (d < nd) {
        nd = d;
        near = e;
      }
    }
    if (!near) break;
    let mx = 0;
    let my = 0;
    if (nd > 0.8 && !a.downed) {
      const d = Math.hypot(near.x - a.x, near.y - a.y) || 1;
      mx = (near.x - a.x) / d;
      my = (near.y - a.y) / d;
    }
    if (nd > 5 && p.slots[Slot.Dash].charges > 0 && ticks % 10 === 0) sim.command(0, { c: 'cast', slot: Slot.Dash, ax: mx, ay: my });
    setInput(sim, 0, mx, my, (nd < 3 ? Btn.Attack : 0) | (a.hp < a.maxHp * 0.35 && ticks % 10 === 0 ? Btn.Potion : 0));
    let dry = false;
    if (p.cast.state === 0 || p.cast.state === 3) {
      if (!o.noUlt && p.ultCharge >= 100 && nd < 3) sim.command(0, { c: 'cast', slot: Slot.Ultimate });
      else {
        for (let k = 0; k < 3; k++) {
          const slot = 1 + ((next + k) % 3);
          const s = p.slots[slot];
          if (s.charges <= 0 || !s.ab || nd > 2) continue;
          if (s.ab.cost > 0 && p.resource < s.ab.cost) {
            dry = true;
            continue;
          }
          sim.command(0, { c: 'cast', slot });
          next = slot % 3;
          break;
        }
      }
    }
    if (dry) starved++;
    sim.step();
    if (o.refill) for (const e of o.refill) e.hp = e.maxHp;
    ticks++;
    ev.length = 0;
    sim.drainEvents(ev);
    for (const e of ev) if (e.t === 'cast' && e.ent === a.id) casts[e.ability] = (casts[e.ability] ?? 0) + 1;
    minHp = Math.min(minHp, a.hp / a.maxHp);
  }
  const time = w.time - start;
  return {
    time,
    won: time < o.limit - 0.02,
    dps: (p.dmgDone - dmg0) / Math.max(0.01, time),
    taken: p.dmgTaken - taken0,
    healed: p.healDone - heal0,
    minHp,
    downs: p.downs - downs0,
    potions: pot0 - p.potions,
    casts,
    starved: starved / Math.max(1, ticks),
    byAbility: Object.fromEntries([...p.abilityDmg.entries()].sort((x, y) => y[1] - x[1])),
  };
}

/** Training hall without dummies; enemy level = player level, enemy AI on. */
export function arena(players: PlayerLoadout[], seed = 77): GameSimImpl {
  const sim = mkSim(players, seed);
  sim.enterTraining();
  sim.command(0, { c: 'training', action: 'clear' });
  sim.world.enemyLevel = players[0]!.level;
  place(sim, 0, 8, 6, 0);
  if (players[1]) place(sim, 1, 8, 8, 0);
  drain(sim);
  return sim;
}
/** Spawn a pack of thinking enemies around (17, 6). */
export function pack(sim: GameSimImpl, ids: readonly string[], opts?: SpawnOpts): Actor[] {
  const out: Actor[] = [];
  ids.forEach((id, i) => {
    const ang = (i / ids.length) * Math.PI * 2;
    const e = spawnEnemy(sim.world, id, 17 + Math.cos(ang) * 2, 6 + Math.sin(ang) * 2, { level: sim.world.enemyLevel, spawnDelay: 0, ...opts });
    if (e) out.push(e);
  });
  sim.world.hash.rebuild(sim.world.actors);
  return out;
}

/** Unarmoured boss-sized training dummies (hp of a boss of this level: percentage effects count like on a boss). */
export function dummies(sim: GameSimImpl, n: number): Actor[] {
  const out: Actor[] = [];
  for (let i = 0; i < n; i++) {
    const e = spawnEnemy(sim.world, 't_vn_boss', 10, 5 + i * 1.6, { level: sim.world.enemyLevel, spawnDelay: 0, noAi: true })!;
    e.kbFactor = 0;
    rebase(e, S.armor, 0);
    out.push(e);
  }
  sim.world.hash.rebuild(sim.world.actors);
  return out;
}
/** Sustained damage per second of a loadout on `n` dummies over 60 s. */
export function sustained(me: PlayerLoadout, n = 1): FightStats {
  const sim = arena([me]);
  const refill = dummies(sim, n);
  place(sim, 0, 8, 5.5);
  return fight(sim, { limit: 60, refill });
}
