/**
 * Paladin soak: random casts, dashes, aims and movement of two players among fighting enemies — every ability, every
 * talent (at its maximum rank, in turn). No exception, no NaN, no stuck state, no leaked entity, deterministic.
 */
import { describe, expect, it } from 'vitest';
import { Btn, DB, Slot, drain, loadout, mkLab, place, setInput, stepN, stepSec, target, weaponItem, BUILDS, buildLoadout } from './kit';
import { stateHash } from '../../helpers';
import { PALADIN_ABILITIES, PALADIN_TREES } from '../../../../../src/data/content/classes/paladin';
import type { TalentNode } from '../../../../../src/data/types';
import { Rng } from '../../../../../src/shared/rng';
import { EntKind, type PlayerLoadout } from '../../../../../src/sim/api';
import type { GameSimImpl } from '../../../../../src/sim';
import { requestCast } from '../../../../../src/sim/abilities/cast';
import { S } from '../../../../../src/sim/core/stats';
import { stateOf } from '../../../../../src/sim/scripts/paladin/state';

const SKILLS = PALADIN_ABILITIES.filter((a) => a.slot === 'skill').map((a) => a.id);
const ULTS = PALADIN_ABILITIES.filter((a) => a.slot === 'ultimate').map((a) => a.id);
const FAMILIES = ['hammer', 'schwert_schild', 'morgenstern'] as const;
const NODES: TalentNode[] = PALADIN_TREES.flatMap((t) => t.nodes);

function check(sim: GameSimImpl, where: string): void {
  const w = sim.world;
  for (const a of w.actors) {
    for (const v of [a.x, a.y, a.hp, a.maxHp, a.shield, a.vx, a.vy, a.kx, a.ky, a.facing, a.z]) if (!Number.isFinite(v)) throw new Error(`${where}: actor ${a.id} has a non-finite value`);
    if (a.kind === EntKind.Player && a.hp > a.maxHp + 0.01) throw new Error(`${where}: hp above maximum`);
    if (a.shield < 0) throw new Error(`${where}: negative shield`);
  }
  for (const p of w.projectiles) if (!Number.isFinite(p.x + p.y + p.amount + p.life)) throw new Error(`${where}: projectile ${p.def.id}`);
  for (const z of w.zones) if (!Number.isFinite(z.x + z.y + z.radius + z.life)) throw new Error(`${where}: zone ${z.def.id}`);
  for (const p of w.players) if (p && !Number.isFinite(p.resource + p.ultCharge + p.dmgDone + p.healDone + p.dmgTaken)) throw new Error(`${where}: player numbers`);
}

/** Random play for `seconds`; enemies are refilled, both paladins always have resources for something. */
function play(sim: GameSimImpl, rng: Rng, seconds: number, where: string, seen?: Set<string>): void {
  const w = sim.world;
  for (let i = 0; i < seconds * 60; i++) {
    if (i % 30 === 0) {
      let alive = 0;
      for (const a of w.actors) if (a.alive && a.team === 1) alive++;
      if (alive < 7) target(w, rng.range(3, 23), rng.range(3, 15), rng.next() < 0.6 ? 'core_husk' : 'core_spitter', { noAi: false, elite: rng.next() < 0.1 });
      check(sim, where);
    }
    for (let k = 0; k < 2; k++) {
      const p = w.players[k]!;
      if (i % 12 === 0) setInput(sim, k, rng.range(-1, 1), rng.range(-1, 1), rng.next() < 0.6 ? Btn.Attack : rng.next() < 0.1 ? Btn.Interact : 0);
      if (rng.next() < 0.12) {
        const slot = rng.int(1, 5);
        if (rng.next() < 0.7) p.resource = p.actor.stats[S.resourceMax];
        if (rng.next() < 0.1) p.ultCharge = 100;
        if (rng.next() < 0.5) p.slots[slot].charges = p.slots[slot].maxCharges;
        const manual = rng.next() < 0.5;
        requestCast(w, p, slot, manual, rng.range(-9, 9), rng.range(-9, 9), true);
      }
    }
    sim.step();
    if (i % 60 === 59) for (const e of drain(sim)) if (e.t === 'cast') seen?.add(e.ability);
  }
}
/** Everything short-lived is gone once the fight is over. */
function settle(sim: GameSimImpl, where: string): void {
  const w = sim.world;
  setInput(sim, 0);
  setInput(sim, 1);
  for (const a of w.actors.slice()) if (a.team === 1) w.despawnActor(a);
  stepSec(sim, 45);
  check(sim, where);
  expect(w.projectiles.length, `${where}: projectiles`).toBe(0);
  expect(w.zones.length, `${where}: zones`).toBe(0);
  expect(w.delayed.length, `${where}: timers`).toBe(0);
  expect(w.actors.filter((a) => a.kind !== EntKind.Player).length, `${where}: summons`).toBe(0);
  const p = w.players[0]!;
  const st = stateOf(p);
  expect([st.auraUntil, st.stormUntil, st.leapUntil, st.domeId], `${where}: state`).toEqual([-1, -1, -1, 0]);
  expect(p.actor.targetable, `${where}: targetable`).toBe(true);
  expect(p.actor.buffCount, `${where}: buffs ${p.actor.buffs.slice(0, p.actor.buffCount).map((b) => b.id).join()}`).toBe(0);
}
const pick = (o: Partial<PlayerLoadout>): PlayerLoadout => loadout('paladin', { level: 60, ...o });

describe('soak', () => {
  it('60 s with every ability on all weapons', () => {
    const rng = new Rng(4711);
    const seen = new Set<string>();
    const sim = mkLab([pick({}), pick({})]);
    sim.world.rules.aiEnabled = true;
    sim.world.enemyLevel = 20;
    for (let i = 0; i < 9; i++) {
      const skills = [0, 1, 2].map((k) => SKILLS[(i * 3 + k) % SKILLS.length]) as [string, string, string];
      for (let k = 0; k < 2; k++) sim.setPlayer(k, pick({ skills, ultimate: ULTS[(i + k) % 3], items: [weaponItem(FAMILIES[i % 3]!, 40)] }));
      play(sim, rng, 7, skills.join(), seen);
    }
    settle(sim, 'abilities');
    for (const id of PALADIN_ABILITIES.map((a) => a.id)) expect(seen, id).toContain(id);
  });

  it('every talent at maximum rank in turn, with the ability it changes', () => {
    const rng = new Rng(99);
    const sim = mkLab([pick({}), pick({})]);
    sim.world.rules.aiEnabled = true;
    sim.world.enemyLevel = 20;
    NODES.forEach((n, i) => {
      const own = n.previewAbility && SKILLS.includes(n.previewAbility) ? n.previewAbility : SKILLS[i % SKILLS.length]!;
      const rest = SKILLS.filter((s) => s !== own);
      const ult = n.previewAbility && ULTS.includes(n.previewAbility) ? n.previewAbility : ULTS[i % 3]!;
      const l = pick({ talents: { [n.id]: n.maxRank }, skills: [own, rest[i % rest.length]!, rest[(i + 3) % rest.length]!], ultimate: ult, items: [weaponItem(FAMILIES[i % 3]!, 40)] });
      sim.setPlayer(0, l);
      sim.setPlayer(1, l);
      play(sim, rng, 3, n.id);
    });
    settle(sim, 'talents');
  }, 120000);

  it('the documented builds survive a minute of chaos and stay deterministic', () => {
    const run = (): string[] =>
      BUILDS.map((b) => {
        const sim = mkLab([buildLoadout(b, 60), buildLoadout(b, 60)], 5);
        place(sim, 0, 12, 9);
        sim.world.rules.aiEnabled = true;
        sim.world.enemyLevel = 60;
        play(sim, new Rng(7), 60, b.key);
        const h = stateHash(sim);
        // Unzerbrechlich: lasting shields are meant to stay
        if (b.key !== 'schutz') settle(sim, b.key);
        return h;
      });
    expect(run()).toEqual(run());
  }, 120000);

  it('all pools stay bounded: one guardian, one consecration, one dome per paladin', () => {
    const sim = mkLab([pick({ skills: ['pa_lichtwaechter', 'pa_weihe', 'pa_schildwurf'], ultimate: 'pa_goettlicher_schutz' })]);
    const w = sim.world;
    const p = w.players[0]!;
    for (let i = 0; i < 40; i++) {
      for (const slot of [Slot.Skill1, Slot.Skill2, Slot.Ultimate]) {
        p.slots[slot].charges = 1;
        p.slots[slot].cd = 0;
        p.resource = 100;
        p.ultCharge = 100;
        requestCast(w, p, slot);
        stepN(sim, 40);
      }
    }
    const def = DB.summons.get('summon_lichtwaechter');
    expect(w.actors.filter((a) => a.alive && a.summonDef === def).length).toBe(1);
    expect(w.zones.filter((z) => z.def.id === 'pa_weihe_zone').length).toBe(1);
    expect(w.zones.filter((z) => z.def.id === 'pa_goettlicher_schutz_zone').length).toBe(1);
  });
});
