/** Test kit of the Nekromant: lab with fixed numbers, casting helpers, the three documented builds and a caster bot. */
import { Btn, DB, campaign, drain, loadout, mkLab, mkSim, place, setInput, stepN, stepSec, target } from '../../helpers';
import type { ItemInstance, TalentNode } from '../../../../../src/data/types';
import type { ClassId, StatusId, WeaponFamilyId } from '../../../../../src/shared/ids';
import { EntKind, Slot, type PlayerLoadout, type SimEvent } from '../../../../../src/sim/api';
import type { GameSimImpl } from '../../../../../src/sim';
import type { Actor } from '../../../../../src/sim/core/entities';
import { S } from '../../../../../src/sim/core/stats';
import type { World } from '../../../../../src/sim/core/world';
import { applyStatusId, hasStatus, refreshStats, statusStacks } from '../../../../../src/sim/combat/status';
import type { PlayerState } from '../../../../../src/sim/players/player';
import { spawnEnemy, type SpawnOpts } from '../../../../../src/sim/enemies/spawn';
import { EXAMPLE_BUILDS } from '../../../data/classes/nekromant.testkit';

export { Btn, DB, Slot, applyStatusId, campaign, drain, hasStatus, loadout, mkLab, mkSim, place, setInput, statusStacks, stepN, stepSec, target };

const FAMILIES: WeaponFamilyId[] = ['knochensense', 'seelenstab', 'ritualbuch'];
for (const fam of FAMILIES) DB.itemBases.add({ id: `t_ne_${fam}`, name: `Test ${fam}`, kind: 'weapon', weaponFamily: fam, implicit: [], icon: 'scythe' });
DB.itemBases.add({ id: 't_ne_gear', name: 'Testausrüstung', kind: 'amulet', implicit: [], icon: 'ring' });
const husk = DB.enemies.get('core_husk');
DB.enemies.add({ ...husk, id: 't_ne_warden', category: 'miniboss', hp: 3000, damage: 20, armor: 30, resist: {} });
DB.enemies.add({ ...husk, id: 't_ne_boss', category: 'boss', hp: 8000, damage: 26, armor: 30, radius: 1, resist: {} });
/** Reference trash without the shadow resistance of core_husk (BALANCE §4.1 "melee"). */
DB.enemies.add({ ...husk, id: 't_ne_trash', resist: {} });

export const weaponItem = (fam: WeaponFamilyId, dmg = 0): ItemInstance => ({
  uid: `t_ne_${fam}`,
  base: `t_ne_${fam}`,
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

/** Clean lab: attack damage 100, no crits, player at (8, 5) looking along +x; the partner stands 2 m below. */
export function lab(o: LabOpts = {}): Lab {
  const me = loadout('nekromant', {
    level: o.level ?? 30,
    talents: o.talents ?? {},
    skills: o.skills ?? ['ne_skelettbeschwoerung', 'ne_seelenraub', 'ne_todesfluch'],
    ultimate: o.ult ?? 'ne_knochengolem',
    items: [weaponItem(o.weapon ?? 'seelenstab')],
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
/** Immovable enemy without armour / resistances and with a fixed amount of hp: damage numbers are exact. */
export function foe(l: Lab, x: number, y: number, hp = 1e6, opts?: SpawnOpts, def = 't_ne_trash'): Actor {
  const e = target(l.w, x, y, def, opts);
  e.kbFactor = 0;
  rebase(e, S.armor, 0);
  rebase(e, S.maxHp, hp);
  e.maxHp = hp;
  e.hp = hp;
  return e;
}
export const lost = (a: Actor): number => a.maxHp - a.hp;
export const vfx = (ev: SimEvent[]): string[] => ev.filter((e): e is Extract<SimEvent, { t: 'vfx' }> => e.t === 'vfx').map((e) => e.fx);
export const synergies = (ev: SimEvent[]): string[] => ev.filter((e): e is Extract<SimEvent, { t: 'synergy' }> => e.t === 'synergy').map((e) => e.id);
export const hitsOn = (ev: SimEvent[], a: Actor): Extract<SimEvent, { t: 'damage' }>[] => ev.filter((e): e is Extract<SimEvent, { t: 'damage' }> => e.t === 'damage' && e.target === a.id);
export const buff = (a: Actor, id: string): number => {
  for (let i = 0; i < a.buffCount; i++) if (a.buffs[i].id === id) return a.buffs[i].stacks;
  return 0;
};
export function minions(l: Lab | GameSimImpl, id?: string): Actor[] {
  const w = 'w' in l ? (l as Lab).w : (l as GameSimImpl).world;
  return w.actors.filter((m) => m.alive && m.kind === EntKind.Summon && (!id || m.summonDef?.id === id));
}
/** Freeze minions (tests of the caster's own numbers). */
export function pacify(l: Lab): void {
  for (const m of minions(l)) m.atkCd = 1e9;
}

/** Ready the slot, fill the Seelenkraft, cast (optionally at a ground offset) and step `after` seconds. */
export function cast(l: Lab, slot: number, after = 0, ax?: number, ay?: number, player = 0): void {
  const p = l.w.players[player]!;
  const s = p.slots[slot];
  s.cd = 0;
  s.charges = s.maxCharges;
  p.resource = p.actor.stats[S.resourceMax];
  if (slot === Slot.Ultimate) p.ultCharge = 100;
  castRaw(l, slot, after, ax, ay, player);
}
export function castRaw(l: Lab, slot: number, after = 0, ax?: number, ay?: number, player = 0): void {
  if (ax !== undefined) l.sim.command(player, { c: 'cast', slot, ax, ay: ay ?? 0, ground: true });
  else l.sim.command(player, { c: 'cast', slot });
  if (after > 0) stepSec(l.sim, after);
}

// ── documented builds ──────────────────────────────────────────────────────────
export interface NeBuild {
  key: 'knochenfuerst' | 'seelenbrenner' | 'seuchenprediger';
  title: string;
  weapon: WeaponFamilyId;
  spec: string;
  skills: [string, string, string];
  ult: string;
  /** Preferred fighting distance of the bot (metres). */
  dist: number;
  ranks: Record<string, number>;
}
export const BUILDS: NeBuild[] = [
  { key: 'knochenfuerst', title: 'Knochenfürst', weapon: 'knochensense', spec: 'ne_skelette', skills: ['ne_skelettbeschwoerung', 'ne_skelettmagier', 'ne_leichenexplosion'], ult: 'ne_knochengolem', dist: 2, ranks: EXAMPLE_BUILDS.knochenfuerst! },
  { key: 'seelenbrenner', title: 'Seelenbrenner', weapon: 'seelenstab', spec: 'ne_seelen', skills: ['ne_seelenraub', 'ne_opferritual', 'ne_seelenexplosion'], ult: 'ne_geisterarmee', dist: 7, ranks: EXAMPLE_BUILDS.seelenbrenner! },
  { key: 'seuchenprediger', title: 'Seuchenprediger', weapon: 'ritualbuch', spec: 'ne_flueche', skills: ['ne_todesfluch', 'ne_siechtum', 'ne_grabesgriff'], ult: 'ne_schwarze_ernte', dist: 6, ranks: EXAMPLE_BUILDS.seuchenprediger! },
];

/** The part of a 70-point build a level-`level` character owns (order: spec → class → mods → passives, game rules). */
export function ranksAtLevel(b: NeBuild, level: number): Record<string, number> {
  const order = [b.spec, 'nekromant_class', 'nekromant_mods', 'nekromant_passives'];
  let budget = level >= 60 ? 70 : level;
  const out: Record<string, number> = {};
  for (let progress = true; progress && budget > 0; ) {
    progress = false;
    outer: for (const id of order) {
      const nodes: TalentNode[] = [...DB.talentTrees.get(id).nodes].sort((x, y) => x.pos.y - y.pos.y);
      for (const n of nodes) {
        if ((b.ranks[n.id] ?? 0) <= (out[n.id] ?? 0) || (n.requiredLevel ?? 1) > level) continue;
        const spent = nodes.filter((m) => m.pos.y < n.pos.y).reduce((s, m) => s + (out[m.id] ?? 0), 0);
        if (spent < (n.requiredPoints ?? 0)) continue;
        if ((n.requires ?? []).some((r) => !out[r])) continue;
        out[n.id] = (out[n.id] ?? 0) + 1;
        budget--;
        progress = true;
        break outer;
      }
    }
  }
  return out;
}

/** Typical non-weapon gear (docs/BALANCE.md § 3.2) as flat affixes, identical to the kits of the other classes. */
function gear(level: number): ItemInstance {
  const f = (level - 1) / 59;
  return {
    uid: 't_ne_gear',
    base: 't_ne_gear',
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
/** Skills a character of this level owns: spec skills unlock at 4 / 8, the ultimate at 12. */
export function buildLoadout(b: NeBuild, level: number, withTalents = true, withGear = true): PlayerLoadout {
  const items = [weaponItem(b.weapon, weaponDamageAt(level))];
  if (withGear) items.push(gear(level));
  return loadout('nekromant', { level, talents: withTalents ? ranksAtLevel(b, level) : {}, skills: b.skills, ultimate: b.ult, items });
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
  maxMinions: number;
}
export interface FightOpts {
  limit: number;
  dist: number;
  noUlt?: boolean;
  still?: boolean;
  /** Punching bags restored to full hp every tick (sustained damage measurements). */
  refill?: Actor[];
}

/** Plays player 0: keeps its distance, holds attack, casts what is ready and sensible in turn, dashes away, drinks potions. */
export function fight(sim: GameSimImpl, o: FightOpts): FightStats {
  const w = sim.world;
  const p = w.players[0]!;
  const a = p.actor;
  const start = w.time;
  const [dmg0, taken0, heal0, downs0, pot0] = [p.dmgDone, p.dmgTaken, p.healDone, p.downs, p.potions];
  const casts: Record<string, number> = {};
  const cx = w.layout.w / 2;
  const cy = w.layout.h / 2;
  let next = 0;
  let minHp = 1;
  let starved = 0;
  let ticks = 0;
  let maxMinions = 0;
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
    if (!o.still && !a.downed) {
      const dx = near.x - a.x;
      const dy = near.y - a.y;
      const d = Math.hypot(dx, dy) || 1;
      if (nd > o.dist + 0.7) {
        mx = dx / d;
        my = dy / d;
      } else if (nd < o.dist - 0.7) {
        mx = -dx / d + (cx - a.x) * 0.12 - (dy / d) * 0.5;
        my = -dy / d + (cy - a.y) * 0.16 + (dx / d) * 0.5;
      }
      const m = Math.hypot(mx, my);
      if (m > 1) {
        mx /= m;
        my /= m;
      }
      if (nd < 1.2 && o.dist > 3 && p.slots[Slot.Dash].charges > 0 && ticks % 8 === 0) sim.command(0, { c: 'cast', slot: Slot.Dash, ax: mx || 1, ay: my });
    }
    setInput(sim, 0, mx, my, Btn.Attack | (a.hp < a.maxHp * 0.35 && ticks % 10 === 0 ? Btn.Potion : 0));
    let dry = false;
    if (p.cast.state === 0 || p.cast.state === 3) {
      if (!o.noUlt && p.ultCharge >= 100 && nd < o.dist + 1.5) sim.command(0, { c: 'cast', slot: Slot.Ultimate });
      else {
        for (let k = 0; k < 3; k++) {
          const slot = 1 + ((next + k) % 3);
          const s = p.slots[slot];
          if (s.charges <= 0 || !s.ab || (s.ab.range > 0 && nd > s.ab.range)) continue;
          // the overflow build only detonates a full tank
          if (s.ab.flags.has('se_overflow') && p.resource < a.stats[S.resourceMax] * 0.75) continue;
          if (s.ab.id === 'ne_opferritual' && (p.resource > a.stats[S.resourceMax] * 0.6 || a.hp < a.maxHp * 0.5)) continue;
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
    if (ticks % 30 === 0) maxMinions = Math.max(maxMinions, minions(sim).length);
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
    maxMinions,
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
/** Sustained damage per second of a loadout on `n` boss-sized dummies (no armour) over 60 s. */
export function sustained(me: PlayerLoadout, dist: number, n = 1): FightStats {
  const sim = arena([me]);
  const refill: Actor[] = [];
  for (let i = 0; i < n; i++) {
    const e = spawnEnemy(sim.world, 't_ne_boss', 14, 5 + i * 1.6, { level: sim.world.enemyLevel, spawnDelay: 0, noAi: true })!;
    e.kbFactor = 0;
    rebase(e, S.armor, 0);
    refill.push(e);
  }
  sim.world.hash.rebuild(sim.world.actors);
  return fight(sim, { limit: 60, dist, refill });
}
/** Statuses currently on an actor. */
export const statuses = (a: Actor, ...ids: StatusId[]): boolean[] => ids.map((id) => hasStatus(a, id));
