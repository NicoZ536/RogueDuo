/** Test kit of the Druidin: lab with fixed numbers, casting helpers, the three documented builds and a fighting bot. */
import { Btn, DB, campaign, drain, loadout, mkLab, mkSim, place, setInput, stepN, stepSec, target } from '../../helpers';
import { DRUIDIN_EXAMPLE_BUILDS, type DruidinExampleBuild } from '../../../../../src/data/content/classes/druidin/builds';
import type { ItemInstance, TalentNode } from '../../../../../src/data/types';
import type { ClassId, WeaponFamilyId } from '../../../../../src/shared/ids';
import { EntKind, Slot, type PlayerLoadout, type SimEvent } from '../../../../../src/sim/api';
import type { GameSimImpl } from '../../../../../src/sim';
import type { Actor, Zone } from '../../../../../src/sim/core/entities';
import { S } from '../../../../../src/sim/core/stats';
import type { World } from '../../../../../src/sim/core/world';
import { refreshStats } from '../../../../../src/sim/combat/status';
import type { PlayerState } from '../../../../../src/sim/players/player';
import { spawnEnemy, type SpawnOpts } from '../../../../../src/sim/enemies/spawn';

export { Btn, DB, Slot, campaign, drain, loadout, mkLab, mkSim, place, setInput, stepN, stepSec, target };

const FAMILIES: WeaponFamilyId[] = ['naturstab', 'sichel', 'dornenzepter'];
for (const fam of FAMILIES) DB.itemBases.add({ id: `t_dr_${fam}`, name: `Test ${fam}`, kind: 'weapon', weaponFamily: fam, implicit: [], icon: 'staff' });
DB.itemBases.add({ id: 't_dr_gear', name: 'Testausrüstung', kind: 'amulet', implicit: [], icon: 'ring' });
const husk = DB.enemies.get('core_husk');
DB.enemies.add({ ...husk, id: 't_dr_warden', category: 'miniboss', hp: 3000, damage: 20, armor: 30 });
DB.enemies.add({ ...husk, id: 't_dr_boss', category: 'boss', hp: 8000, damage: 26, armor: 30, radius: 1 });

export const weaponItem = (fam: WeaponFamilyId, dmg = 0): ItemInstance => ({
  uid: `t_dr_${fam}`,
  base: `t_dr_${fam}`,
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

/** Clean lab: attack damage exactly 100, no crits or regeneration, druid at (8, 5) looking along +x, partner 2 m below. */
export function lab(o: LabOpts = {}): Lab {
  const me = loadout('druidin', {
    level: o.level ?? 30,
    talents: o.talents ?? {},
    skills: o.skills ?? ['dr_heilkreis', 'dr_dornenwuchs', 'dr_bestienruf'],
    ultimate: o.ult ?? 'dr_zorn_des_waldes',
    items: [weaponItem(o.weapon ?? 'naturstab')],
  });
  const players = [me];
  if (o.partner) players.push(loadout(o.partner.classId, { level: 30, ...o.partner }));
  const sim = mkLab(players);
  const w = sim.world;
  for (let i = 0; i < players.length; i++) {
    const a = place(sim, i, 8, 5 + i * 2, 0);
    a.base.add[S.critChance] = 0;
    a.base.add[S.hpRegen] = 0;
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
  e.hp = e.maxHp = hp;
  return e;
}
export const lost = (a: Actor): number => a.maxHp - a.hp;
type Ev<K extends SimEvent['t']> = Extract<SimEvent, { t: K }>;
export const vfx = (ev: SimEvent[]): string[] => ev.filter((e): e is Ev<'vfx'> => e.t === 'vfx').map((e) => e.fx);
export const synergies = (ev: SimEvent[]): string[] => ev.filter((e): e is Ev<'synergy'> => e.t === 'synergy').map((e) => e.id);
export const hitsOn = (ev: SimEvent[], a: Actor): Ev<'damage'>[] => ev.filter((e): e is Ev<'damage'> => e.t === 'damage' && e.target === a.id && !e.dot);
/** Direct hits of one source actor. */
export const hitsBy = (ev: SimEvent[], src: Actor): Ev<'damage'>[] => ev.filter((e): e is Ev<'damage'> => e.t === 'damage' && e.source === src.id && !e.dot);
export const healsOn = (ev: SimEvent[], a: Actor): number[] => ev.filter((e): e is Ev<'heal'> => e.t === 'heal' && e.target === a.id).map((e) => e.amount);
export const buff = (a: Actor, id: string): number => {
  for (let i = 0; i < a.buffCount; i++) if (a.buffs[i].id === id) return a.buffs[i].stacks;
  return 0;
};
export const zones = (l: Lab, def: string): Zone[] => l.w.zones.filter((z) => z.active && z.def.id === def);
export const minions = (l: Lab, def?: string): Actor[] => l.w.actors.filter((x) => x.alive && x.kind === EntKind.Summon && (!def || x.summonDef?.id === def));

/** Ready the slot, fill the essence, cast (optionally towards an offset in metres) and step `after` seconds. */
export function cast(l: Lab, slot: number, after = 0, ax?: number, ay?: number): void {
  const p = l.pl;
  const s = p.slots[slot];
  s.cd = 0;
  s.charges = s.maxCharges;
  p.resource = p.actor.stats[S.resourceMax];
  if (slot === Slot.Ultimate) p.ultCharge = 100;
  if (ax !== undefined) l.sim.command(0, { c: 'cast', slot, ax, ay: ay ?? 0, ground: true });
  else l.sim.command(0, { c: 'cast', slot });
  if (after > 0) stepSec(l.sim, after);
}

// ── documented builds ──────────────────────────────────────────────────────────
export interface DrBuild extends DruidinExampleBuild {
  skills: [string, string, string];
  ult: string;
}
const KIT: Record<string, { skills: [string, string, string]; ult: string }> = {
  dr_build_dornendickicht: { skills: ['dr_dornenwuchs', 'dr_wurzelgefaengnis', 'dr_sturmboee'], ult: 'dr_zorn_des_waldes' },
  dr_build_rudelmutter: { skills: ['dr_bestienruf', 'dr_naturgeist', 'dr_jagdbefehl'], ult: 'dr_wilde_jagd' },
  dr_build_lebensquell: { skills: ['dr_heilkreis', 'dr_lebensbluete', 'dr_rindenhaut'], ult: 'dr_weltenbaum' },
};
/** Lebensquell on its own swaps the bark for its thorn wall (documented solo variant). */
export const soloVariant = (b: DrBuild): DrBuild => ({ ...b, name: `${b.name} (solo)`, skills: ['dr_heilkreis', 'dr_lebensbluete', 'dr_dornenwuchs'] });
export const BUILDS: DrBuild[] = DRUIDIN_EXAMPLE_BUILDS.map((b) => ({ ...b, ...(KIT[b.id] as (typeof KIT)[string]) }));

/**
 * The part of a 70-point build a level-`level` character owns (1 point per level), bought in the order
 * spec tree → class tree → mods → passives under the rules of the game (gates, prerequisites, levels); abilities
 * are learned as soon as they open.
 */
const unlocks = (n: TalentNode): number => (n.kind === 'active' || n.kind === 'ultimate' ? 1 : 0);
export function ranksAtLevel(b: DrBuild, level: number): Record<string, number> {
  if (level >= 60) return { ...b.talents };
  let budget = level;
  const out: Record<string, number> = {};
  for (let progress = true; progress && budget > 0; ) {
    progress = false;
    outer: for (const id of [b.spec, 'druidin_class', 'druidin_mods', 'druidin_passives']) {
      const nodes: TalentNode[] = [...DB.talentTrees.get(id).nodes].sort((x, y) => unlocks(y) - unlocks(x) || x.pos.y - y.pos.y);
      const spent = nodes.reduce((s, n) => s + (out[n.id] ?? 0), 0);
      for (const n of nodes) {
        if ((b.talents[n.id] ?? 0) <= (out[n.id] ?? 0) || (n.requiredLevel ?? 1) > level || spent < (n.requiredPoints ?? 0)) continue;
        if (!(n.requires ?? []).every((r) => out[r])) continue;
        out[n.id] = (out[n.id] ?? 0) + 1;
        budget--;
        progress = true;
        break outer;
      }
    }
  }
  return out;
}

/** Typical non-weapon gear (docs/BALANCE.md § 3.2; the same model as in the Vernichter's kit). */
function gear(level: number): ItemInstance {
  const f = (level - 1) / 59;
  return {
    uid: 't_dr_gear',
    base: 't_dr_gear',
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

export function buildLoadout(b: DrBuild, level: number, withTalents = true, withGear = true): PlayerLoadout {
  const items = [weaponItem(b.weapon as WeaponFamilyId, weaponDamageAt(level))];
  if (withGear) items.push(gear(level));
  return loadout('druidin', { level, talents: withTalents ? ranksAtLevel(b, level) : {}, skills: b.skills, ultimate: b.ult, items });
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
  /** Preferred distance (melee builds 0.6). */
  dist?: number;
}

/** Plays player 0: keeps its distance, holds attack, casts what is ready and affordable in turn, dashes and drinks when hurt. */
export function fight(sim: GameSimImpl, o: FightOpts): FightStats {
  const w = sim.world;
  const p = w.players[0]!;
  const a = p.actor;
  const melee = p.build.weaponFamily === 'sichel';
  const want = o.dist ?? (melee ? 0.6 : p.build.weaponFamily === 'dornenzepter' ? 4 : 6.5);
  const reach = melee ? 2.2 : p.build.weaponFamily === 'dornenzepter' ? 7 : 10;
  const start = w.time;
  const base = { dmg: p.dmgDone, taken: p.dmgTaken, heal: p.healDone, downs: p.downs, pot: p.potions };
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
    const d = Math.hypot(near.x - a.x, near.y - a.y) || 1;
    const ux = (near.x - a.x) / d;
    const uy = (near.y - a.y) / d;
    let mx = 0;
    let my = 0;
    if (nd > want + 0.5) {
      mx = ux;
      my = uy;
    } else if (nd < want - 1.5) {
      // back off along the room, circling when a wall is near
      mx = -ux * 0.6 - uy * 0.8;
      my = -uy * 0.6 + ux * 0.8;
      mx += (w.layout.w / 2 - a.x) * 0.06;
      my += (w.layout.h / 2 - a.y) * 0.06;
    }
    const l = Math.hypot(mx, my) || 1;
    if (!melee && nd < 1.2 && p.slots[Slot.Dash].charges > 0 && ticks % 20 === 0) sim.command(0, { c: 'cast', slot: Slot.Dash, ax: mx / l, ay: my / l });
    setInput(sim, 0, mx / l, my / l, (nd < reach ? Btn.Attack : 0) | (a.hp < a.maxHp * 0.35 && ticks % 10 === 0 ? Btn.Potion : 0));
    let dry = false;
    if (p.cast.state === 0 || p.cast.state === 3) {
      if (!o.noUlt && p.ultCharge >= 100 && nd < 6) sim.command(0, { c: 'cast', slot: Slot.Ultimate });
      else
        for (let k = 0; k < 3; k++) {
          const slot = 1 + ((next + k) % 3);
          const s = p.slots[slot];
          if (s.charges <= 0 || !s.ab || nd > 9) continue;
          if (s.ab.cost > 0 && p.resource < s.ab.cost) {
            dry = true;
            continue;
          }
          sim.command(0, { c: 'cast', slot });
          next = slot % 3;
          break;
        }
    }
    if (dry) starved++;
    sim.step();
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
    dps: (p.dmgDone - base.dmg) / Math.max(0.01, time),
    taken: p.dmgTaken - base.taken,
    healed: p.healDone - base.heal,
    minHp,
    downs: p.downs - base.downs,
    potions: base.pot - p.potions,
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
