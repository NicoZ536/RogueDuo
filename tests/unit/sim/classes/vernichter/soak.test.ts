/** Bot soak: random casts of every ability with every talent maxed in turn — no exceptions, no NaN, no entity leak. */
import { describe, expect, it } from 'vitest';
import { Btn, DB, Slot, arena, drain, loadout, pack, setInput, stepSec, weaponDamageAt, weaponItem } from './kit';
import type { TalentNode, TalentTreeDef } from '../../../../../src/data/types';
import type { WeaponFamilyId } from '../../../../../src/shared/ids';
import { Rng } from '../../../../../src/shared/rng';
import type { PlayerLoadout } from '../../../../../src/sim/api';
import type { GameSimImpl } from '../../../../../src/sim';
import { stateHash } from '../../helpers';

const TREES = ['vernichter_class', 'vn_berserker', 'vn_waechter', 'vn_seelenbrecher', 'vernichter_mods', 'vernichter_passives'];
const SKILLS = DB.abilities.all().filter((a) => a.owner === 'vernichter' && a.slot === 'skill').map((a) => a.id);
const ULTS = DB.abilities.all().filter((a) => a.owner === 'vernichter' && a.slot === 'ultimate').map((a) => a.id);
const WEAPONS: WeaponFamilyId[] = ['grossschwert', 'kriegshammer', 'doppelaxt'];

function withPrereqs(tree: TalentTreeDef, node: TalentNode, out: Record<string, number> = {}): Record<string, number> {
  const req = node.requires ?? [];
  for (const id of node.requiresAny ? req.slice(0, 1) : req) {
    const dep = tree.nodes.find((n) => n.id === id)!;
    if (out[id]) continue;
    out[id] = dep.maxRank;
    withPrereqs(tree, dep, out);
  }
  return out;
}
const player = (talents: Record<string, number>, skills: string[], ult: string, weapon: WeaponFamilyId): PlayerLoadout =>
  loadout('vernichter', { level: 40, talents, skills: skills as [string, string, string], ultimate: ult, items: [weaponItem(weapon, weaponDamageAt(40))] });

function sane(sim: GameSimImpl, where: string): void {
  const w = sim.world;
  for (const a of w.actors) {
    for (const v of [a.x, a.y, a.hp, a.maxHp, a.shield, a.vx, a.vy, a.kx, a.ky, a.facing]) if (!Number.isFinite(v)) throw new Error(`${where}: non-finite value on actor ${a.id}`);
    if (a.hp < 0 || a.hp > a.maxHp + 1e-6) throw new Error(`${where}: hp ${a.hp} / ${a.maxHp}`);
  }
  for (const p of w.players) {
    if (!p) continue;
    for (const v of [p.resource, p.ultCharge, p.dmgDone, p.healDone]) if (!Number.isFinite(v)) throw new Error(`${where}: non-finite player value`);
    if (p.resource < 0 || p.ultCharge > 100 + 1e-6) throw new Error(`${where}: resource ${p.resource}, ult ${p.ultCharge}`);
    for (const s of p.slots) if (s.charges < 0 || s.charges > s.maxCharges || !Number.isFinite(s.cd)) throw new Error(`${where}: slot charges ${s.charges}/${s.maxCharges}, cd ${s.cd}`);
  }
}

/** Both players mash everything at random among respawning enemies. Returns the set of abilities that were cast. */
function mash(sim: GameSimImpl, seconds: number, rng: Rng, where: string): Set<string> {
  const w = sim.world;
  const used = new Set<string>();
  const wave = ['core_husk', 'core_husk', 'core_husk', 'core_spitter', 'core_husk'];
  for (let i = 0; i < seconds * 60; i++) {
    if (i % 60 === 0 && w.enemiesAlive < 4) pack(sim, wave, { elite: rng.next() < 0.2 });
    for (let k = 0; k < 2; k++) {
      const p = w.players[k];
      if (!p) continue;
      if (i % 12 === k) {
        const t = w.nearestTarget(p.actor.x, p.actor.y, 40, 1);
        const dx = t ? t.x - p.actor.x : 1;
        const dy = t ? t.y - p.actor.y : 0;
        const d = Math.hypot(dx, dy) || 1;
        setInput(sim, k, dx / d, dy / d, Btn.Attack | (rng.next() < 0.02 ? Btn.Potion : 0) | Btn.Interact * (rng.next() < 0.1 ? 1 : 0));
      }
      if (rng.next() < 0.08) {
        const slot = rng.int(1, 5);
        if (rng.next() < 0.5) {
          p.slots[slot].cd = 0;
          p.slots[slot].charges = p.slots[slot].maxCharges;
          p.resource = Math.max(p.resource, 60);
        }
        if (slot === Slot.Ultimate) p.ultCharge = 100;
        const ang = rng.next() * Math.PI * 2;
        if (rng.next() < 0.3) sim.command(k, { c: 'cast', slot, ax: Math.cos(ang) * 4, ay: Math.sin(ang) * 4, ground: true });
        else sim.command(k, { c: 'cast', slot });
      }
    }
    sim.step();
    if (i % 10 === 0) {
      for (const e of drain(sim)) if (e.t === 'cast') used.add(e.ability);
      sane(sim, where);
    }
  }
  return used;
}
/** Let everything run out and check that no class entity stays behind. */
function settled(sim: GameSimImpl, where: string): void {
  for (let k = 0; k < 2; k++) if (sim.world.players[k]) setInput(sim, k);
  sim.command(0, { c: 'training', action: 'clear' });
  stepSec(sim, 14);
  const w = sim.world;
  expect([w.projectiles.length, w.zones.length, w.delayed.length], where).toEqual([0, 0, 0]);
  expect(w.actors.filter((a) => a.team === 0).length, where).toBe(w.players.filter(Boolean).length);
  for (const p of w.players) if (p) expect(p.actor.buffCount, `${where}: buffs`).toBe(0);
}

describe('Vernichter soak', () => {
  it('60 s duo, every ability is cast', () => {
    const used = new Set<string>();
    for (let round = 0; round < 3; round++) {
      const all: Record<string, number> = {};
      for (const id of TREES) {
        const groups = new Set<string>();
        for (const n of DB.talentTrees.get(id).nodes) {
          // of an exclusive pair one form per round
          if (n.exclusiveGroup && groups.has(n.exclusiveGroup) === (round % 2 === 0)) continue;
          if (n.exclusiveGroup) groups.add(n.exclusiveGroup);
          all[n.id] = n.maxRank;
        }
      }
      const pick = (o: number): string[] => [0, 1, 2].map((i) => SKILLS[(round * 3 + i + o) % SKILLS.length]!);
      const sim = arena([player(all, pick(0), ULTS[round]!, WEAPONS[round]!), player({}, pick(4), ULTS[(round + 1) % 3]!, WEAPONS[(round + 1) % 3]!)], 100 + round);
      for (const id of mash(sim, 60, new Rng(900 + round), `round ${round}`)) used.add(id);
      settled(sim, `round ${round}`);
    }
    const mine = DB.abilities.all().filter((a) => a.owner === 'vernichter').map((a) => a.id);
    expect(mine.filter((id) => !used.has(id))).toEqual([]);
  }, 120_000);

  it.each(TREES)('every node of %s maxed in turn', (id) => {
    const tree = DB.talentTrees.get(id);
    tree.nodes.forEach((node, i) => {
      const talents = { ...withPrereqs(tree, node), [node.id]: node.maxRank };
      const focus = node.previewAbility && SKILLS.includes(node.previewAbility) ? [node.previewAbility] : [];
      const skills = [...focus, ...SKILLS.filter((s) => !focus.includes(s)).slice(i % 6)].slice(0, 3);
      const ult = node.previewAbility && ULTS.includes(node.previewAbility) ? node.previewAbility : ULTS[i % 3]!;
      const sim = arena([player(talents, skills, ult, WEAPONS[i % 3]!)], 7 + i);
      expect(sim.world.players[0]!.build.warnings).toEqual([]);
      mash(sim, 8, new Rng(50 + i), node.id);
      settled(sim, node.id);
    });
  }, 120_000);

  it('is deterministic', () => {
    const run = (): string => {
      const sim = arena([player({ vnb_klinge_wiederkehr: 1, vnw_haltung_rammbock: 1, vnb_rausch_endlos: 1 }, ['vn_rasende_klinge', 'vn_unaufhaltsam', 'vn_blutrausch'], ULTS[0]!, 'doppelaxt')], 3);
      mash(sim, 15, new Rng(4), 'determinism');
      return stateHash(sim);
    };
    expect(run()).toBe(run());
  }, 60_000);
});
