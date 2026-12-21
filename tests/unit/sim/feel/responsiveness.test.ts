/** docs/GAME_FEEL.md §1 and §4: reaction, buffering, cancelling, movement. */
import { describe, expect, it } from 'vitest';
import { Btn, DB, drain, loadout, mkLab, place, setInput, stepN, target } from '../helpers';
import { ANIM_IDS, type AbilityDef } from '../../../../src/data/types';
import { finalizeRegistry } from '../../../../src/data/registry';
import { Slot, Tile, createSnapshot, type SimEvent } from '../../../../src/sim/api';
import { DASH_IFRAMES_MIN, INPUT_BUFFER, RECOVER_MOVE_FACTOR, castMoveFactor } from '../../../../src/sim/abilities/cast';
import { meleeArc, startDash } from '../../../../src/sim/abilities/lib';
import { registerAbilityScript } from '../../../../src/sim/abilities/registry';
import { CAST_CHANNEL, CAST_IDLE, CAST_RECOVER, CAST_WINDUP } from '../../../../src/sim/abilities/types';
import { dealDamage } from '../../../../src/sim/combat/damage';
import { applyStatusId } from '../../../../src/sim/combat/status';
import { knockback } from '../../../../src/sim/core/collision';
import { playerDowned } from '../../../../src/sim/coop/revive';
import type { GameSimImpl } from '../../../../src/sim';

const base: AbilityDef = {
  id: 'tf_x',
  owner: 'shared',
  name: 'Test',
  desc: '',
  icon: 'x',
  slot: 'skill',
  cooldown: 0,
  cost: 0,
  windup: 0.3,
  recover: 0.4,
  moveFactor: 0.2,
  range: 2.5,
  targeting: 'enemy',
  dtype: 'physical',
  tags: ['melee'],
  anim: 'attack_heavy',
  params: { coeff: 1 },
};
if (!DB.abilities.has('tf_skill')) {
  DB.abilities.add({ ...base, id: 'tf_skill', script: 'melee_arc' });
  DB.abilities.add({ ...base, id: 'tf_spin', script: 'whirl', targeting: 'self', params: { coeff: 0.2, channel: 2, tick: 0.2 } });
  DB.abilities.add({ ...base, id: 'tf_leap', script: 'tf_leap', targeting: 'dir', windup: 0, recover: 0.5, range: 6 });
  registerAbilityScript('tf_leap', { fire: (c) => startDash(c, 6, 0.6, true) });
  finalizeRegistry();
}
void meleeArc;

function lab(): GameSimImpl {
  const sim = mkLab([loadout('vernichter', { skills: ['tf_skill', 'tf_spin', 'tf_leap'] })]);
  place(sim, 0, 10, 9);
  sim.world.players[0]!.resource = 100;
  return sim;
}
const castsOf = (ev: SimEvent[], id: string): SimEvent[] => ev.filter((e) => e.t === 'cast' && e.ability === id);
/** Step until the cast state machine is in `state` (at most `max` ticks). */
function until(sim: GameSimImpl, state: number, max = 120): number {
  const pl = sim.world.players[0]!;
  let n = 0;
  while (pl.cast.state !== state && n < max) {
    sim.step();
    n++;
  }
  expect(pl.cast.state).toBe(state);
  return n;
}

describe('reaction', () => {
  it('a press shows animation and facing in the very next snapshot (1 tick), for commands and held buttons', () => {
    for (const how of ['command', 'button'] as const) {
      const sim = lab();
      const a = place(sim, 0, 10, 9, Math.PI); // looks away
      target(sim.world, 10, 11.5, 'core_dummy');
      const seq = a.animSeq;
      if (how === 'command') sim.command(0, { c: 'cast', slot: Slot.Basic });
      else setInput(sim, 0, 0, 0, Btn.Attack);
      sim.step();
      const snap = createSnapshot();
      sim.writeSnapshot(snap);
      const e = snap.ents.find((x) => x.id === a.id)!;
      expect(e.animSeq).toBe(seq + 1);
      expect(e.anim).toBe(ANIM_IDS.indexOf('attack1'));
      expect(e.facing).toBeCloseTo(Math.PI / 2, 1);
    }
  });

  it('keeps facing a moving target during the windup', () => {
    const sim = lab();
    const a = sim.world.players[0]!.actor;
    const e = target(sim.world, 12, 9, 'core_dummy');
    sim.command(0, { c: 'cast', slot: Slot.Skill1 });
    for (let i = 0; i < 12; i++) {
      e.y += 0.12;
      sim.step();
    }
    expect(a.facing).toBeCloseTo(Math.atan2(e.y - a.y, e.x - a.x), 1);
  });

  it('a held attack chains without an idle frame between two blows', () => {
    const sim = lab();
    target(sim.world, 12, 9, 'core_dummy');
    const pl = sim.world.players[0]!;
    setInput(sim, 0, 0, 0, Btn.Attack);
    sim.step();
    let idle = 0;
    for (let i = 0; i < 180; i++) {
      sim.step();
      if (pl.actor.anim === 0 || pl.cast.state === CAST_IDLE) idle++;
    }
    expect(idle).toBe(0);
  });
});

describe('input buffer', () => {
  it(`keeps a press for ${INPUT_BUFFER} s and drops older ones`, () => {
    for (const [early, ok] of [
      [0.2, true],
      [0.35, false],
    ] as const) {
      const sim = lab();
      const pl = sim.world.players[0]!;
      sim.command(0, { c: 'cast', slot: Slot.Skill1 });
      until(sim, CAST_RECOVER);
      stepN(sim, Math.round(pl.cast.t * 60) - Math.round(early * 60));
      drain(sim);
      sim.command(0, { c: 'cast', slot: Slot.Skill3 });
      stepN(sim, 40);
      expect(castsOf(drain(sim), 'tf_leap').length).toBe(ok ? 1 : 0);
    }
  });

  it('a skill pressed at any moment of a basic attack comes out right after the blow, which still lands', () => {
    for (const wait of [1, 6, 12, 18]) {
      const sim = lab();
      const pl = sim.world.players[0]!;
      const e = target(sim.world, 12, 9, 'core_dummy');
      const hp = e.hp;
      sim.command(0, { c: 'cast', slot: Slot.Basic });
      const windup = Math.ceil(pl.cast.t * 60);
      stepN(sim, wait);
      drain(sim);
      sim.command(0, { c: 'cast', slot: Slot.Skill1 });
      stepN(sim, Math.max(0, windup - wait) + 2);
      expect(e.hp).toBeLessThan(hp);
      expect(castsOf(drain(sim), 'tf_skill').length).toBe(1);
      expect(pl.cast.ab!.id).toBe('tf_skill');
    }
  });

  it('a press shortly before a stun ends is not lost', () => {
    const sim = lab();
    applyStatusId(sim.world, sim.world.players[0]!.actor, 'stun', 1, 0.5);
    stepN(sim, 20);
    drain(sim);
    sim.command(0, { c: 'cast', slot: Slot.Dash });
    stepN(sim, 14);
    expect(castsOf(drain(sim), 'vn_dash').length).toBe(1);
  });
});

describe('cancelling', () => {
  it('skills cut the recover of a basic attack, not its windup; a basic attack does not cut a skill', () => {
    const sim = lab();
    const pl = sim.world.players[0]!;
    target(sim.world, 12, 9, 'core_dummy');
    sim.command(0, { c: 'cast', slot: Slot.Basic });
    until(sim, CAST_RECOVER);
    sim.command(0, { c: 'cast', slot: Slot.Skill1 });
    expect(pl.cast.ab!.id).toBe('tf_skill'); // same tick
    until(sim, CAST_RECOVER);
    sim.command(0, { c: 'cast', slot: Slot.Basic });
    expect(pl.cast.ab!.id).toBe('tf_skill');
  });

  it('a dash cancels windup, channel, recover and the leap of another ability on the spot', () => {
    const cases: { slot: number; state: number }[] = [
      { slot: Slot.Basic, state: CAST_WINDUP },
      { slot: Slot.Skill1, state: CAST_WINDUP },
      { slot: Slot.Skill1, state: CAST_RECOVER },
      { slot: Slot.Skill2, state: CAST_CHANNEL },
      { slot: Slot.Skill3, state: CAST_RECOVER },
    ];
    for (const c of cases) {
      const sim = lab();
      const pl = sim.world.players[0]!;
      sim.command(0, { c: 'cast', slot: c.slot });
      until(sim, c.state);
      stepN(sim, 3);
      setInput(sim, 0, -1, 0);
      const x = pl.actor.x;
      sim.command(0, { c: 'cast', slot: Slot.Dash });
      expect(pl.dashSlot).toBe(Slot.Dash);
      expect(pl.actor.z).toBe(0);
      sim.step();
      expect(pl.actor.x).toBeLessThan(x - 0.3); // already moving, against the leap
    }
  });

  it('a dash gets out of the revive channel and out of a running push', () => {
    const sim = mkLab([loadout('vernichter'), loadout('arkanistin')]);
    const w = sim.world;
    w.rules.downed = 'coop';
    w.reviveTokens = 2;
    const a = place(sim, 0, 10, 9);
    place(sim, 1, 11, 9);
    playerDowned(w, w.players[1]!);
    setInput(sim, 0, 0, 0, Btn.Interact);
    stepN(sim, 10);
    expect(w.players[0]!.reviveTarget).toBe(1);
    sim.command(0, { c: 'cast', slot: Slot.Dash });
    stepN(sim, 5);
    expect(Math.hypot(a.x - 10, a.y - 9)).toBeGreaterThan(1.5);
    expect(w.players[0]!.reviveTarget).toBe(-1);
    // push
    const sim2 = lab();
    const b = sim2.world.players[0]!.actor;
    knockback(b, 11, 9, 20);
    expect(b.kx).toBeLessThan(0);
    sim2.command(0, { c: 'cast', slot: Slot.Dash });
    expect(b.kx).toBe(0);
  });

  it(`every dash grants its invulnerability from the first tick (at least ${DASH_IFRAMES_MIN} s)`, () => {
    for (const cls of DB.classes.all()) {
      const sim = mkLab([loadout(cls.id)]);
      const w = sim.world;
      const a = place(sim, 0, 10, 9);
      sim.command(0, { c: 'cast', slot: Slot.Dash });
      const def = DB.abilities.get(cls.dash);
      expect(a.invulnT, cls.id).toBeGreaterThanOrEqual(Math.max(DASH_IFRAMES_MIN, def.params.iframes ?? 0) - 1e-9);
      expect(dealDamage(w, null, a, 50, 0, 0, null, null), cls.id).toBe(0);
      stepN(sim, 10);
      expect(dealDamage(w, null, a, 50, 0, 0, null, null), cls.id).toBe(0);
      stepN(sim, 20);
      expect(dealDamage(w, null, a, 5, 0, 0, null, null), cls.id).toBeGreaterThan(0);
    }
  });
});

describe('movement', () => {
  it('starts at full speed, turns at once and stops within 0.08 s — also with haste', () => {
    for (const haste of [false, true]) {
      const sim = lab();
      const pl = sim.world.players[0]!;
      const a = pl.actor;
      if (haste) applyStatusId(sim.world, a, 'haste', 1, 20);
      sim.step();
      setInput(sim, 0, 1, 0);
      sim.step();
      const speed = sim.hud(0).moveSpeed;
      expect(a.vx).toBeCloseTo(speed, 5);
      setInput(sim, 0, 0, -1);
      sim.step();
      expect(a.vx).toBeCloseTo(0, 5);
      expect(a.vy).toBeCloseTo(-speed, 5);
      setInput(sim, 0, 0, 0);
      let ticks = 0;
      while (a.vx !== 0 || a.vy !== 0) {
        sim.step();
        ticks++;
      }
      expect(ticks / 60).toBeLessThanOrEqual(0.08);
    }
  });

  it('ice stays slippery', () => {
    const sim = lab();
    const a = sim.world.players[0]!.actor;
    sim.world.layout.tiles.fill(Tile.Ice, 0);
    setInput(sim, 0, 1, 0);
    sim.step();
    expect(a.vx).toBeLessThan(0.2);
  });

  it(`moves with at least ${RECOVER_MOVE_FACTOR * 100} % speed while recovering`, () => {
    const sim = lab();
    const pl = sim.world.players[0]!;
    sim.command(0, { c: 'cast', slot: Slot.Skill1 });
    sim.step();
    expect(castMoveFactor(pl)).toBeCloseTo(0.2);
    until(sim, CAST_RECOVER);
    expect(castMoveFactor(pl)).toBeCloseTo(RECOVER_MOVE_FACTOR);
    setInput(sim, 0, 1, 0);
    sim.step();
    expect(pl.actor.vx).toBeCloseTo(6 * RECOVER_MOVE_FACTOR, 1);
  });
});
