/** Test kit of the Arkanistin: lab with fixed numbers, casting helpers, the three documented builds and a fight bot. */
import { Btn, DB, campaign, drain, loadout, mkLab, mkSim, place, setInput, stepN, stepSec, target } from '../../helpers';
import type { ItemInstance, TalentNode } from '../../../../../src/data/types';
import type { WeaponFamilyId } from '../../../../../src/shared/ids';
import { Slot, type PlayerLoadout, type SimEvent } from '../../../../../src/sim/api';
import type { GameSimImpl } from '../../../../../src/sim';
import type { Actor } from '../../../../../src/sim/core/entities';
import { S } from '../../../../../src/sim/core/stats';
import type { World } from '../../../../../src/sim/core/world';
import { spawnZone } from '../../../../../src/sim/abilities/zones';
import { dealDamage } from '../../../../../src/sim/combat/damage';
import { HF } from '../../../../../src/sim/combat/flags';
import { refreshStats } from '../../../../../src/sim/combat/status';
import { playerDowned } from '../../../../../src/sim/coop/revive';
import type { PlayerState } from '../../../../../src/sim/players/player';
import { exampleBuilds } from '../../../data/classes/arkanistin.testkit';

export { Btn, DB, Slot, campaign, drain, loadout, mkLab, mkSim, place, setInput, stepN, stepSec, target };

const WEAPONS: [string, WeaponFamilyId][] = [
  ['t_ar_zauberstab', 'zauberstab'],
  ['t_ar_runenbuch', 'runenbuch'],
  ['t_ar_magierstab', 'magierstab'],
];
for (const [id, fam] of WEAPONS) DB.itemBases.add({ id, name: `Test ${fam}`, kind: 'weapon', weaponFamily: fam, implicit: [], icon: 'wand' });
DB.itemBases.add({ id: 't_ar_gear', name: 'Testausrüstung', kind: 'amulet', implicit: [], icon: 'ring' });

export const weaponItem = (fam: WeaponFamilyId, dmg = 0): ItemInstance => ({
  uid: `t_ar_${fam}`,
  base: `t_ar_${fam}`,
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
  /** Second player (same or another class). */
  partner?: Partial<PlayerLoadout> & { classId: PlayerLoadout['classId'] };
}
export interface Lab {
  sim: GameSimImpl;
  w: World;
  pl: PlayerState;
  a: Actor;
  pa: Actor | null;
}

/** Clean lab: attack damage exactly 100, no crits, player at (6, 9) looking along +x, endless resource on request. */
export function lab(o: LabOpts = {}): Lab {
  const me = loadout('arkanistin', {
    level: o.level ?? 30,
    talents: o.talents ?? {},
    skills: o.skills ?? ['ar_feuerball', 'ar_frostnova', 'ar_arkaner_strahl'],
    ultimate: o.ult ?? 'ar_inferno',
    items: o.weapon ? [weaponItem(o.weapon)] : [],
  });
  const players = [me];
  if (o.partner) players.push(loadout(o.partner.classId, { level: 30, ...o.partner }));
  const sim = mkLab(players);
  const w = sim.world;
  for (let i = 0; i < players.length; i++) {
    const a = place(sim, i, 6, 9 + i * 2, 0);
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
export const lost = (a: Actor): number => a.maxHp - a.hp;
export const vfx = (ev: SimEvent[]): string[] => ev.filter((e): e is Extract<SimEvent, { t: 'vfx' }> => e.t === 'vfx').map((e) => e.fx);
export const synergies = (ev: SimEvent[]): string[] => ev.filter((e): e is Extract<SimEvent, { t: 'synergy' }> => e.t === 'synergy').map((e) => e.id);
export const buff = (a: Actor, id: string): number => {
  for (let i = 0; i < a.buffCount; i++) if (a.buffs[i].id === id) return a.buffs[i].stacks;
  return 0;
};
/** Reset the slot, pay nothing, cast (optionally at a ground offset) and step `after` seconds. */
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
/** Free the caster (recover, combo) and expire projectiles / delayed hits. */
export const settle = (l: Lab, s = 1): void => stepSec(l.sim, s);

// ── documented builds ──────────────────────────────────────────────────────────
export interface ArBuild {
  key: 'feuer' | 'frost' | 'arkan';
  title: string;
  weapon: WeaponFamilyId;
  skills: [string, string, string];
  ult: string;
  /** Preferred fighting distance of the bot. */
  dist: number;
  ranks: Record<string, number>;
}
const [bFeuer, bFrost, bArkan] = exampleBuilds();
export const BUILDS: ArBuild[] = [
  { key: 'feuer', title: bFeuer!.title, weapon: 'magierstab', skills: ['ar_feuerball', 'ar_meteor', 'ar_flammenwand'], ult: 'ar_inferno', dist: 6.5, ranks: bFeuer!.ranks },
  { key: 'frost', title: bFrost!.title, weapon: 'zauberstab', skills: ['ar_eislanze', 'ar_frostnova', 'ar_blizzard'], ult: 'ar_absoluter_nullpunkt', dist: 4, ranks: bFrost!.ranks },
  { key: 'arkan', title: bArkan!.title, weapon: 'runenbuch', skills: ['ar_arkaner_strahl', 'ar_magische_barriere', 'ar_dimensionsriss'], ult: 'ar_arkane_singularitaet', dist: 6.5, ranks: bArkan!.ranks },
];

/**
 * The part of a 70-point build a level-`level` character owns (1 point per level): nodes are bought in the order
 * spec tree → class tree → mods → passives under the same rules as in the game (gates, prerequisites, levels).
 */
export function ranksAtLevel(b: ArBuild, level: number): Record<string, number> {
  const order = ['ar_feuer', 'ar_frost', 'ar_arkan', 'arkanistin_class', 'arkanistin_mods', 'arkanistin_passives'];
  let budget = level >= 60 ? 70 : level;
  const out: Record<string, number> = {};
  const spent: Record<string, number> = {};
  for (let progress = true; progress && budget > 0; ) {
    progress = false;
    outer: for (const id of order) {
      const tree = DB.talentTrees.get(id);
      const nodes: TalentNode[] = [...tree.nodes].sort((x, y) => x.pos.y - y.pos.y);
      for (const n of nodes) {
        const want = b.ranks[n.id] ?? 0;
        if (want <= (out[n.id] ?? 0) || (n.requiredLevel ?? 1) > level) continue;
        const below = nodes.filter((m) => (m.requiredPoints ?? 0) < (n.requiredPoints ?? 0)).reduce((s, m) => s + (out[m.id] ?? 0), 0);
        if (below < (n.requiredPoints ?? 0)) continue;
        const req = n.requires ?? [];
        if (req.length > 0 && !(n.requiresAny ? req.some((r) => out[r]) : req.every((r) => out[r]))) continue;
        out[n.id] = (out[n.id] ?? 0) + 1;
        spent[id] = (spent[id] ?? 0) + 1;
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
    uid: 't_ar_gear',
    base: 't_ar_gear',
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
    ] as ItemInstance['affixes'],
    upgrade: 0,
  };
}
const STARTER = DB.classes.get('arkanistin').starterSkills as readonly string[];
const ABILITY_NODES: [string, string][] = DB.talentTrees
  .all()
  .filter((t) => t.classId === 'arkanistin')
  .flatMap((t) => t.nodes.flatMap((n) => (n.atRank1?.grantAbilities ?? []).map((id): [string, string] => [n.id, id])));
export const weaponDamageAt = (level: number): number => 8 + 2.75 * (level - 1);

export function buildLoadout(b: ArBuild, level: number, withTalents = true, withGear = true): PlayerLoadout {
  const items = [weaponItem(b.weapon, weaponDamageAt(level))];
  if (withGear) items.push(gear(level));
  const owned = ranksAtLevel(b, level);
  const granted = new Set(ABILITY_NODES.filter(([node]) => owned[node]).map(([, id]) => id));
  // like the game: only granted abilities can be equipped, open slots keep an unused starter skill
  const skills = [...b.skills] as [string, string, string];
  const spare = STARTER.filter((s) => !b.skills.includes(s));
  for (let i = 0; i < 3; i++) if (!STARTER.includes(skills[i]!) && !granted.has(skills[i]!)) skills[i] = spare.shift()!;
  return loadout('arkanistin', { level, talents: withTalents ? owned : {}, skills, ultimate: granted.has(b.ult) ? b.ult : null, items });
}

// ── bot ────────────────────────────────────────────────────────────────────────
export interface FightStats {
  /** Seconds until the last enemy died (or the time limit). */
  time: number;
  won: boolean;
  dps: number;
  taken: number;
  minHp: number;
  downs: number;
  potions: number;
  casts: Record<string, number>;
  /** Share of the fight in which at least one ready skill was unaffordable. */
  starved: number;
  byAbility: Record<string, number>;
}
export interface FightOpts {
  limit: number;
  dist: number;
  /** Stand still (dummy measurements). */
  still?: boolean;
  /** Fixed skill order (default: slots 1-3 in turn). */
  noUlt?: boolean;
}

/** Plays player 0: holds attack, casts what is ready in turn, keeps its distance, blinks away, drinks potions. */
export function fight(sim: GameSimImpl, o: FightOpts): FightStats {
  const w = sim.world;
  const p = w.players[0]!;
  const a = p.actor;
  const start = w.time;
  const dmg0 = p.dmgDone;
  const taken0 = p.dmgTaken;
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
    let alive = 0;
    for (const e of w.actors) {
      if (!e.alive || e.team === a.team) continue;
      alive++;
      const d = Math.hypot(e.x - a.x, e.y - a.y);
      if (d < nd) {
        nd = d;
        near = e;
      }
    }
    if (alive === 0) break;
    let mx = 0;
    let my = 0;
    if (near && !o.still && !a.downed) {
      const dx = a.x - near.x;
      const dy = a.y - near.y;
      const d = nd || 1;
      if (nd < o.dist - 0.7) {
        // away from the enemy, sliding along the walls towards the room centre
        mx = dx / d + (13 - a.x) * 0.12 - (dy / d) * 0.5;
        my = dy / d + (9 - a.y) * 0.16 + (dx / d) * 0.5;
      } else if (nd > o.dist + 0.7) {
        mx = -dx / d;
        my = -dy / d;
      }
      const m = Math.hypot(mx, my);
      if (m > 1) {
        mx /= m;
        my /= m;
      }
      if (nd < 1.8 && p.slots[Slot.Dash].charges > 0 && ticks % 6 === 0) sim.command(0, { c: 'cast', slot: Slot.Dash, ax: mx || 1, ay: my });
    }
    const btn = Btn.Attack | (a.hp < a.maxHp * 0.35 && ticks % 10 === 0 ? Btn.Potion : 0);
    setInput(sim, 0, mx, my, btn);
    let dry = false;
    if (p.cast.state === 0 || p.cast.state === 3) {
      if (!o.noUlt && p.slots[Slot.Ultimate].ab && p.ultCharge >= 100 && nd < 9) sim.command(0, { c: 'cast', slot: Slot.Ultimate });
      else {
        for (let k = 0; k < 3; k++) {
          const slot = 1 + ((next + k) % 3);
          const s = p.slots[slot];
          if (s.charges <= 0 || !s.ab) continue;
          if (nd > Math.max(4, s.ab.range)) continue;
          if (p.resource < s.ab.cost && !sim.hud(0).slots[slot].usable) {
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
  place(sim, 0, 8, 9, 0);
  if (players[1]) place(sim, 1, 8, 11, 0);
  drain(sim);
  return sim;
}

// ── event helpers ──────────────────────────────────────────────────────────────
/** A direct enemy hit on player 0 worth `amount` before mitigation. */
export function enemyHit(l: Lab, amount: number, src: Actor | null = null, unavoidable = false): number {
  return dealDamage(l.w, src, l.a, amount, 0, HF.NoCrit | (unavoidable ? HF.Unavoidable : 0), null, null);
}
/** Solo Elementarreaktion: own fire field + own ice field → Dampfexplosion at (x, y). */
export function steam(l: Lab, x: number, y: number): void {
  l.w.coop.synReady.length = 0;
  spawnZone(l.w, DB.zones.get('fire_field'), l.a, x, y);
  spawnZone(l.w, DB.zones.get('ice_field'), l.a, x, y);
}
/** Player 1 goes down under co-op rules. */
export function downPartner(l: Lab): void {
  l.w.rules.downed = 'coop';
  l.w.reviveTokens = 2;
  playerDowned(l.w, l.w.players[1]!);
}
