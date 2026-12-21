/** 60 s random play with every ability and every talent of the class in turn: no exceptions, NaN or entity leaks. */
import { describe, expect, it } from 'vitest';
import { Btn, DB, S, Slot, arena, loadout, pack, setInput, stateHash2, weaponItem } from './soakkit';
import type { WeaponFamilyId } from '../../../../../src/shared/ids';
import type { PlayerLoadout } from '../../../../../src/sim/api';
import { Rng } from '../../../../../src/shared/rng';
import type { GameSimImpl } from '../../../../../src/sim';

const SKILLS = DB.abilities.all().filter((a) => a.owner === 'schatten' && a.slot === 'skill').map((a) => a.id);
const ULTS = ['sc_todestanz', 'sc_maskenball', 'sc_seuchensturm'];
const WEAPONS: WeaponFamilyId[] = ['dolche', 'katanas', 'armbrust'];
const NODES = DB.talentTrees.all().filter((t) => t.classId === 'schatten').flatMap((t) => t.nodes);
const WAVE = ['core_husk', 'core_spitter', 'core_husk', 'core_husk', 't_sc_warden', 'core_spitter'];

function check(sim: GameSimImpl, where: string): void {
  const w = sim.world;
  for (const a of w.actors) {
    if (![a.x, a.y, a.hp, a.maxHp, a.shield, a.facing, a.vx, a.vy].every(Number.isFinite)) throw new Error(`${where}: broken actor ${a.kind} ${a.summonDef?.id ?? ''}`);
    if (a.x < 0 || a.y < 0 || a.x > w.layout.w || a.y > w.layout.h) throw new Error(`${where}: actor left the room`);
  }
  const p = w.players[0]!;
  if (![p.resource, p.ultCharge, p.dmgDone].every(Number.isFinite)) throw new Error(`${where}: broken player numbers`);
  expect(w.actors.length, where).toBeLessThan(60);
  expect(w.zones.length, where).toBeLessThan(24);
  expect(w.projectiles.length, where).toBeLessThan(80);
  expect(w.delayed.length, where).toBeLessThan(40);
  expect(w.damageWatchers.length, where).toBeLessThanOrEqual(3);
}

/** Random movement, attacks, manual and automatic casts of all slots for `seconds`. */
function play(sim: GameSimImpl, seconds: number, seed: number, where: string): void {
  const rng = new Rng(seed);
  const w = sim.world;
  const buf: Parameters<GameSimImpl['drainEvents']>[0] = [];
  let mx = 0;
  let my = 0;
  for (let t = 0; t < seconds * 60; t++) {
    for (let i = 0; i < 2; i++) {
      const p = w.players[i];
      if (!p) continue;
      if (t % 20 === 0) {
        const ang = rng.range(-Math.PI, Math.PI);
        [mx, my] = rng.next() < 0.8 ? [Math.cos(ang), Math.sin(ang)] : [0, 0];
      }
      setInput(sim, i, mx, my, rng.next() < 0.7 ? Btn.Attack : 0);
      if (t % 7 === i) {
        const slot = rng.int(0, 5);
        const s = p.slots[slot];
        if (rng.next() < 0.5) {
          s.cd = 0;
          s.charges = s.maxCharges;
        }
        p.resource = Math.max(p.resource, 60);
        if (slot === Slot.Ultimate && rng.next() < 0.15) p.ultCharge = 100;
        if (rng.next() < 0.5) sim.command(i, { c: 'cast', slot });
        else sim.command(i, { c: 'cast', slot, ax: rng.range(-9, 9), ay: rng.range(-9, 9), ground: rng.next() < 0.7 });
      }
    }
    if (t % 180 === 0 && w.enemiesAlive < 6) pack(sim, WAVE);
    sim.step();
    if (t % 30 === 0) {
      check(sim, `${where} t=${(t / 60).toFixed(1)}`);
      buf.length = 0;
      sim.drainEvents(buf);
      sim.hud(0);
    }
  }
}

function kit(i: number, talents: Record<string, number>): PlayerLoadout {
  return loadout('schatten', {
    level: 60,
    talents,
    skills: [SKILLS[i % SKILLS.length]!, SKILLS[(i + 3) % SKILLS.length]!, SKILLS[(i + 5) % SKILLS.length]!],
    ultimate: ULTS[i % 3]!,
    items: [weaponItem(WEAPONS[(i + (i / 3 | 0)) % 3]!, 100)],
  });
}

describe('soak', () => {
  it('every ability and every single talent at its maximum rank (2.5 s each, > 60 s per weapon)', () => {
    const cast = new Set<string>();
    NODES.forEach((n, i) => {
      const sim = arena([kit(i, { [n.id]: n.maxRank })], 100 + i);
      const p = sim.world.players[0]!;
      p.actor.base.add[S.maxHp] = 1e5;
      p.actor.statsDirty = true;
      play(sim, 2.5, 500 + i, n.id);
      for (const s of p.slots) if (s.ab) cast.add(s.ab.id);
    });
    expect([...cast].sort()).toEqual(DB.abilities.all().filter((a) => a.owner === 'schatten').map((a) => a.id).sort());
  }, 60000);

  it('60 s with all talents at once, two Schatten together, deterministic and without leftovers', () => {
    const all = Object.fromEntries(NODES.map((n) => [n.id, n.maxRank]));
    const run = (): string => {
      const sim = arena([kit(1, all), kit(2, all)], 9);
      for (const p of sim.world.players) {
        p!.actor.base.add[S.maxHp] = 1e5;
        p!.actor.statsDirty = true;
      }
      play(sim, 60, 77, 'all talents');
      // let everything run out: nothing of the class may stay behind
      for (const a of sim.world.actors) if (a.team === 1) a.noAi = true;
      for (let i = 0; i < 2; i++) setInput(sim, i, 0, 0, 0);
      for (let t = 0; t < 26 * 60; t++) sim.step();
      const w = sim.world;
      expect(w.actors.filter((a) => a.summonDef).length).toBe(0);
      expect(w.zones.filter((z) => z.active).length).toBe(0);
      expect(w.projectiles.filter((z) => z.active).length).toBe(0);
      return stateHash2(sim);
    };
    expect(run()).toBe(run());
  }, 60000);
});
