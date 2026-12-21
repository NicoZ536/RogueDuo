/** Test kit of the Schatten: lab with fixed numbers, casting helpers, the three documented builds and a combat bot. */
import { Btn, DB, campaign, drain, loadout, mkLab, mkSim, place, setInput, stepN, stepSec, target } from '../../helpers';
import type { ItemInstance, TalentNode } from '../../../../../src/data/types';
import { DAMAGE_TYPES, type ClassId, type WeaponFamilyId } from '../../../../../src/shared/ids';
import { Slot, type PlayerLoadout, type SimEvent } from '../../../../../src/sim/api';
import type { GameSimImpl } from '../../../../../src/sim';
import { refreshStats, statusStacks } from '../../../../../src/sim/combat/status';
import type { Actor } from '../../../../../src/sim/core/entities';
import { S, S_RES0 } from '../../../../../src/sim/core/stats';
import type { World } from '../../../../../src/sim/core/world';
import { spawnEnemy, type SpawnOpts } from '../../../../../src/sim/enemies/spawn';
import type { PlayerState } from '../../../../../src/sim/players/player';
import { SCHATTEN_BUILDS } from '../../../data/classes/schatten.testkit';

export { Btn, DB, S, Slot, campaign, drain, loadout, mkLab, mkSim, place, setInput, statusStacks, stepN, stepSec, target };

const FAMILIES: WeaponFamilyId[] = ['dolche', 'katanas', 'armbrust'];
for (const fam of FAMILIES) DB.itemBases.add({ id: `t_sc_${fam}`, name: `Test ${fam}`, kind: 'weapon', weaponFamily: fam, implicit: [], icon: 'daggers' });
DB.itemBases.add({ id: 't_sc_gear', name: 'Testausrüstung', kind: 'amulet', implicit: [], icon: 'ring' });
const husk = DB.enemies.get('core_husk');
DB.enemies.add({ ...husk, id: 't_sc_warden', category: 'miniboss', hp: 3000, damage: 20, armor: 30 });
DB.enemies.add({ ...husk, id: 't_sc_boss', category: 'boss', hp: 8000, damage: 26, armor: 30, radius: 1 });

export const weaponItem = (fam: WeaponFamilyId, dmg = 0): ItemInstance => ({
  uid: `t_sc_${fam}`,
  base: `t_sc_${fam}`,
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
  seed?: number;
}
export interface Lab {
  sim: GameSimImpl;
  w: World;
  pl: PlayerState;
  a: Actor;
  pa: Actor | null;
}

/** Set a base stat for good (kept through recomputations). */
export const rebase = (a: Actor, stat: number, value: number): void => {
  a.base.add[stat] = value;
  refreshStats(a);
};

/** Clean lab: attack damage exactly 100, no random crits (+50 % on ambush crits), player at (8, 5) facing +x. */
export function lab(o: LabOpts = {}): Lab {
  const me = loadout('schatten', {
    level: o.level ?? 30,
    talents: o.talents ?? {},
    skills: o.skills ?? ['sc_schattenschritt', 'sc_sprengbolzen', 'sc_schattenfalle'],
    ultimate: o.ult ?? 'sc_todestanz',
    items: [weaponItem(o.weapon ?? 'dolche')],
  });
  const players = [me];
  if (o.partner) players.push(loadout(o.partner.classId, { level: 30, ...o.partner }));
  const sim = mkLab(players, o.seed);
  const w = sim.world;
  for (let i = 0; i < players.length; i++) {
    const a = place(sim, i, 8, 5 + i * 2, 0);
    a.base.add[S.critChance] = 0;
    a.base.add[S.critDamage] = 0;
    a.base.add[S.dodge] = 0;
    a.base.add[S.weaponDamage] = 100;
    refreshStats(a);
  }
  drain(sim);
  const pl = w.players[0]!;
  return { sim, w, pl, a: pl.actor, pa: w.players[1]?.actor ?? null };
}

/** Unarmoured, unmovable enemy with a lot of hp (or `hp`): damage numbers are exact, statuses work normally. */
export function foe(l: Lab, x: number, y: number, hp = 1e6, opts?: SpawnOpts, def = 'core_husk'): Actor {
  const e = target(l.w, x, y, def, opts);
  rebase(e, S.armor, 0);
  for (let t = 0; t < DAMAGE_TYPES.length; t++) e.base.add[S_RES0 + t] = 0;
  rebase(e, S.maxHp, hp);
  e.maxHp = hp;
  e.hp = hp;
  e.kbFactor = 0;
  e.facing = Math.PI; // looks at the player's side (behind = +x)
  return e;
}
export const lost = (a: Actor): number => a.maxHp - a.hp;

type Ev<T extends SimEvent['t']> = Extract<SimEvent, { t: T }>;
export const vfx = (ev: SimEvent[]): string[] => ev.filter((e): e is Ev<'vfx'> => e.t === 'vfx').map((e) => e.fx);
export const synergies = (ev: SimEvent[]): string[] => ev.filter((e): e is Ev<'synergy'> => e.t === 'synergy').map((e) => e.id);
export const hitsOn = (ev: SimEvent[], a: Actor): Ev<'damage'>[] => ev.filter((e): e is Ev<'damage'> => e.t === 'damage' && e.target === a.id && !e.dot);
export const has = (a: Actor, id: Parameters<typeof statusStacks>[1]): boolean => statusStacks(a, id) > 0;
export const buff = (a: Actor, id: string): number => {
  for (let i = 0; i < a.buffCount; i++) if (a.buffs[i].id === id) return a.buffs[i].stacks;
  return 0;
};
export const zones = (w: World, id: string) => w.zones.filter((z) => z.active && z.def.id === id);
export const summons = (w: World, id: string): Actor[] => w.actors.filter((a) => a.alive && a.summonDef?.id === id);

/** Ready the slot, fill the focus, cast (optionally at a ground offset) and step `after` seconds. */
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
export interface ScBuild {
  key: keyof typeof SCHATTEN_BUILDS;
  weapon: WeaponFamilyId;
  /** Weapon family damage factor (content/items/bases.ts). */
  dmg: number;
  spec: string;
  skills: [string, string, string];
  ult: string;
  /** Preferred distance (edge to edge) of the bot. */
  dist: number;
  ranks: Record<string, number>;
}
export const BUILDS: ScBuild[] = [
  { key: 'nachtklinge', weapon: 'dolche', dmg: 0.8, spec: 'sc_assassine', skills: ['sc_schattenschritt', 'sc_todeszeichen', 'sc_hinrichtung'], ult: 'sc_todestanz', dist: 0.7, ranks: SCHATTEN_BUILDS.nachtklinge },
  { key: 'maskenspieler', weapon: 'katanas', dmg: 0.9, spec: 'sc_trickster', skills: ['sc_schattenschritt', 'sc_doppelgaenger', 'sc_schattenfalle'], ult: 'sc_maskenball', dist: 1, ranks: SCHATTEN_BUILDS.maskenspieler },
  { key: 'seuchenschuetze', weapon: 'armbrust', dmg: 1, spec: 'sc_giftmeister', skills: ['sc_giftklingen', 'sc_giftwolke', 'sc_sprengbolzen'], ult: 'sc_seuchensturm', dist: 6, ranks: SCHATTEN_BUILDS.seuchenschuetze },
];

/** The part of a 70-point build a level-`level` character owns, bought spec tree → class tree → mods → passives. */
export function ranksAtLevel(b: ScBuild, level: number): Record<string, number> {
  const order = [b.spec, 'schatten_class', 'schatten_mods', 'schatten_passives'];
  let budget = level >= 60 ? 70 : level;
  const out: Record<string, number> = {};
  for (let progress = true; progress && budget > 0; ) {
    progress = false;
    outer: for (const id of order) {
      const nodes: TalentNode[] = [...DB.talentTrees.get(id).nodes].sort((x, y) => x.pos.y - y.pos.y);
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

/** Typical non-weapon gear (docs/BALANCE.md § 3.2) as flat affixes; same curve as the Vernichter kit. */
function gear(level: number): ItemInstance {
  const f = (level - 1) / 59;
  return {
    uid: 't_sc_gear',
    base: 't_sc_gear',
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

export function buildLoadout(b: ScBuild, level: number, withTalents = true, withGear = true): PlayerLoadout {
  const items = [weaponItem(b.weapon, weaponDamageAt(level) * b.dmg)];
  if (withGear) items.push(gear(level));
  return loadout('schatten', { level, talents: withTalents ? ranksAtLevel(b, level) : {}, skills: b.skills, ultimate: b.ult, items });
}

// ── bot ────────────────────────────────────────────────────────────────────────
export interface FightStats {
  time: number;
  won: boolean;
  dps: number;
  taken: number;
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
  dist?: number;
  /** Punching bags that are restored to full hp every tick (sustained damage measurements). */
  refill?: Actor[];
}

/** Plays player 0: keeps its distance, holds attack, dashes for ambushes, casts what is ready in turn, drinks potions. */
export function fight(sim: GameSimImpl, o: FightOpts): FightStats {
  const w = sim.world;
  const p = w.players[0]!;
  const a = p.actor;
  const start = w.time;
  const ranged = (o.dist ?? 0.7) > 3;
  const [dmg0, taken0, downs0, pot0] = [p.dmgDone, p.dmgTaken, p.downs, p.potions];
  const casts: Record<string, number> = {};
  let next = 0;
  let minHp = 1;
  let starved = 0;
  let ticks = 0;
  let dashAt = -10;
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
    const d = Math.hypot(near.x - a.x, near.y - a.y) || 1;
    const ux = (near.x - a.x) / d;
    const uy = (near.y - a.y) / d;
    let mx = 0;
    let my = 0;
    // a ready ultimate is brought to the enemy, also by ranged builds
    const dist = ranged && p.ultCharge >= 100 ? 2.5 : (o.dist ?? 0.7);
    if (nd > dist + 0.2) [mx, my] = [ux, uy];
    else if (ranged && nd < dist - 2) [mx, my] = [-ux * 0.6 - uy * 0.8, -uy * 0.6 + ux * 0.8]; // back off in an arc
    if (p.slots[Slot.Dash].charges > (nd > 4 ? 0 : 1) && w.time - dashAt > 1.2 && p.dashT <= 0) {
      dashAt = w.time;
      // melee dashes past the target, ranged sidesteps
      sim.command(0, ranged ? { c: 'cast', slot: Slot.Dash, ax: -uy, ay: ux } : { c: 'cast', slot: Slot.Dash, ax: nd > 2 ? ux : -uy, ay: nd > 2 ? uy : ux });
    }
    const reach = ranged ? 10 : 1.6;
    setInput(sim, 0, mx, my, (nd < reach ? Btn.Attack : 0) | (a.hp < a.maxHp * 0.35 && ticks % 10 === 0 ? Btn.Potion : 0));
    let dry = false;
    if (p.cast.state === 0 || p.cast.state === 3) {
      if (p.ultCharge >= 100 && nd < 3.5) sim.command(0, { c: 'cast', slot: Slot.Ultimate });
      else {
        for (let k = 0; k < 3; k++) {
          const slot = 1 + ((next + k) % 3);
          const s = p.slots[slot];
          if (s.charges <= 0 || !s.ab || nd > (s.ab.def.targeting === 'self' ? 8 : Math.max(1.5, s.ab.range - 1))) continue;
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
/** Sustained damage per second of a loadout on `n` unarmoured boss dummies over 60 s. */
export function sustained(b: ScBuild, me: PlayerLoadout, n = 1): FightStats {
  const sim = arena([me]);
  const refill: Actor[] = [];
  for (let i = 0; i < n; i++) {
    const e = spawnEnemy(sim.world, 't_sc_boss', 13, 6 + i * 1.6, { level: sim.world.enemyLevel, spawnDelay: 0, noAi: true })!;
    e.kbFactor = 0;
    rebase(e, S.armor, 0);
    refill.push(e);
  }
  for (const e of refill) {
    for (let t = 0; t < DAMAGE_TYPES.length; t++) e.base.add[S_RES0 + t] = 0;
    refreshStats(e);
  }
  sim.world.hash.rebuild(sim.world.actors);
  return fight(sim, { limit: 60, refill, dist: b.dist });
}
