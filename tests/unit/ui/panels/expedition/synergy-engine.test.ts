/**
 * Every synergy against the engine: whatever ability, talent or specialisation a hint names really delivers its half
 * of the synergy in the simulation, for every pair of classes the hint offers.
 */
import { describe, expect, it } from 'vitest';
import '@/data';
import { DB } from '@/data/registry';
import type { AbilityDef, SynergyDef, TalentNode } from '@/data/types';
import { STATUS_IDS, type ClassId } from '@/shared/ids';
import { Slot, type SimEvent } from '@/sim/api';
import { spawnZone } from '@/sim/abilities/zones';
import { applyStatusId, refreshStats } from '@/sim/combat/status';
import type { Actor } from '@/sim/core/entities';
import { S } from '@/sim/core/stats';
import type { GameSimImpl } from '@/sim';
import { drain, loadout, mkLab, place, target } from '../../../sim/helpers';

const CLASSES: [string, ClassId][] = [['Vernichter', 'vernichter'], ['Schatten', 'schatten'], ['Druidin', 'druidin'], ['Arkanistin', 'arkanistin'], ['Paladin', 'paladin'], ['Nekromant', 'nekromant']];

/** 'Feuerfähigkeit (Arkanistin: Feuerball, Meteor · Vernichter)' → [class, name | ''][] */
function named(half: string): [ClassId, string][] {
  const out: [ClassId, string][] = [];
  for (const m of half.matchAll(/\(([^)]*)\)/g)) {
    for (const part of m[1]!.split(' · ')) {
      for (const [name, id] of CLASSES) {
        const r = new RegExp(`(?:^|, )${name}(?:: (.+))?(?:,|$)`).exec(part);
        if (r) for (const n of r[1] ? r[1].split(', ') : ['']) out.push([id, n]);
      }
    }
  }
  return out;
}

interface Candidate {
  classId: ClassId;
  ability: AbilityDef;
  talents: Record<string, number>;
}
const abilitiesOf = (c: ClassId): AbilityDef[] => DB.abilities.all().filter((a) => a.owner === c && a.slot !== 'dash');
const nodesOf = (c: ClassId): TalentNode[] => DB.talentTrees.all().filter((t) => t.classId === c).flatMap((t) => t.nodes);

/** Abilities a talent touches; a talent without one (trigger) goes with every attack of the class. */
function withTalent(c: ClassId, n: TalentNode): Candidate[] {
  const mods = [n.perRank, n.atRank1, n.atMax].flatMap((b) => b?.abilityMods ?? []).map((m) => m.ability);
  const own = abilitiesOf(c);
  const list = own.filter((a) => mods.includes(a.id) || a.id === n.previewAbility);
  return (list.length > 0 ? list : own).map((ability) => ({ classId: c, ability, talents: { [n.id]: n.maxRank } }));
}
/** Everything a name in a hint can stand for. */
function candidates(c: ClassId, name: string): Candidate[] {
  const own = abilitiesOf(c);
  const plain = (list: AbilityDef[]): Candidate[] => list.map((ability) => ({ classId: c, ability, talents: {} }));
  if (name === '') return plain(own);
  const direct = own.filter((a) => a.name === name);
  if (direct.length > 0) return plain(direct);
  const node = nodesOf(c).find((n) => n.name === name);
  if (node) return withTalent(c, node);
  const tree = DB.talentTrees.all().find((t) => t.classId === c && t.name === name);
  const spec = DB.classes.get(c).specs.find((s) => s.name === name);
  return [...plain(own.filter((a) => a.spec && a.spec === spec?.id)), ...plain(own), ...(tree?.nodes ?? []).flatMap((n) => withTalent(c, n))];
}

interface Lab {
  sim: GameSimImpl;
  me: Actor;
  other: Actor;
  enemy: Actor;
}
function lab(x: Candidate): Lab {
  const base = loadout(x.classId, { level: 40, talents: x.talents });
  if (x.ability.slot === 'ultimate') base.ultimate = x.ability.id;
  else if (x.ability.slot === 'skill') base.skills = [x.ability.id, ...base.skills.filter((s) => s !== x.ability.id).slice(0, 2)] as [string, string, string];
  const sim = mkLab([base, loadout('vernichter')]);
  const me = place(sim, 0, 8, 8, 0);
  const other = place(sim, 1, 8, 12, 0);
  me.base.add[S.weaponDamage] = 100;
  me.base.add[S.critChance] = 1;
  refreshStats(me);
  const enemy = target(sim.world, 9.4, 8, 'core_dummy');
  target(sim.world, 10, 9, 'core_dummy');
  drain(sim);
  return { sim, me, other, enemy };
}
/** Cast the ability a few times and look at every tick. */
function perform(l: Lab, x: Candidate, until: () => boolean, seconds = 5): boolean {
  const p = l.sim.world.players[0]!;
  const slot = x.ability.slot === 'basic' ? Slot.Basic : x.ability.slot === 'ultimate' ? Slot.Ultimate : Slot.Skill1;
  if (p.slots[slot]!.ab?.id !== x.ability.id) return false; // another weapon's basic attack
  for (let t = 0; t < seconds * 60; t++) {
    if (t % 30 === 0) {
      p.resource = p.actor.stats[S.resourceMax];
      p.ultCharge = 1e6;
      p.slots[slot]!.cd = 0;
      p.slots[slot]!.charges = Math.max(1, p.slots[slot]!.maxCharges);
      l.sim.command(0, { c: 'cast', slot, ax: l.enemy.x - p.actor.x, ay: l.enemy.y - p.actor.y, ground: true });
    }
    l.sim.step();
    if (until()) return true;
  }
  return false;
}
const byDuo = (ev: SimEvent[], id: string): boolean => ev.some((e) => e.t === 'synergy' && e.id === id && e.players === 3);
const has = (a: Actor, status: string): boolean => (a.statusMask & (1 << (STATUS_IDS as readonly string[]).indexOf(status))) !== 0;

/** Does `x` provide half `side` (0 / 1) of the synergy while the partner provides the other one? */
function provides(def: SynergyDef, side: number, x: Candidate): boolean {
  const l = lab(x);
  const w = l.sim.world;
  const t = def.trigger;
  const fires = (): boolean => byDuo(drain(l.sim), def.id);
  const zone = (tag: string) => () => w.zones.some((z) => z.active && z.ownerPlayer === 0 && z.tags.includes(tag));
  const partnerZone = (tag: string): void => {
    const z = DB.zones.all().find((d) => d.tags.includes(tag) && !d.trap)! ?? DB.zones.all().find((d) => d.tags.includes(tag))!;
    spawnZone(w, z, l.other, l.enemy.x, l.enemy.y, 3, 30);
  };
  if (t.kind === 'zone_ability') {
    if (side === 0) return perform(l, x, zone(t.zoneTag));
    partnerZone(t.zoneTag);
    return perform(l, x, fires);
  }
  if (t.kind === 'zone_zone') {
    partnerZone(side === 0 ? t.b : t.a);
    return perform(l, x, fires);
  }
  if (t.kind === 'ability_ability') {
    const p = w.players[0]!;
    const tag = side === 0 ? t.tagA : t.tagB;
    return perform(l, x, () => p.cast.ab?.id === x.ability.id && p.cast.ab.tags.includes(tag), 1);
  }
  const status = t.kind === 'status_hit' ? t.status : side === 0 ? t.a : t.b;
  if (side === 0 && t.kind === 'status_hit') return perform(l, x, () => has(l.enemy, status));
  const held = t.kind === 'status_hit' ? t.status : side === 0 ? t.b : t.a;
  return perform(l, x, () => {
    if (!has(l.enemy, held)) applyStatusId(w, l.enemy, held, 1, 30, l.other);
    return fires();
  });
}

describe('synergies: every source a hint names works in the engine', () => {
  for (const def of DB.synergies.all()) {
    it(def.name, () => {
      // 'x + y' = two halves; one list for both = the same kind twice
      const text = def.hint.split(' + ');
      const missing: string[] = [];
      [0, 1].forEach((k) => {
        const half = text[k] ?? text[0]!;
        const t = def.trigger;
        // the hint of a zone pair may name them the other way round
        const swapped = t.kind === 'zone_zone' && t.a === 'fire_field' && half.startsWith(k === 0 ? 'Dornenfeld' : 'Feuerfeld') ? 1 - k : k;
        const list = named(half);
        expect(list.length, half).toBeGreaterThan(0);
        for (const [c, name] of list) {
          if (!candidates(c, name).some((x) => provides(def, swapped, x))) missing.push(`${half}: ${c} ${name}`);
        }
      });
      expect(missing).toEqual([]);
    });
  }
});
