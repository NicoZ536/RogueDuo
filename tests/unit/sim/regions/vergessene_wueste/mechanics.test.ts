/** Every boss and warden mechanic of the desert, together and alone, in the real arenas. */
import { describe, expect, it } from 'vitest';
import type { BossDef } from '../../../../../src/data/types';
import { Btn, EntKind } from '../../../../../src/sim/api';
import type { GameSimImpl } from '../../../../../src/sim';
import { mechState } from '../../../../../src/sim/bosses/framework';
import { dealDamage } from '../../../../../src/sim/combat/damage';
import { hasStatus } from '../../../../../src/sim/combat/status';
import type { Actor, Interactable } from '../../../../../src/sim/core/entities';
import { registerAiArchetype, getAiArchetype } from '../../../../../src/sim/enemies/ai';
import { chewing, inBelly, onIsland, swallow } from '../../../../../src/sim/regions/vergessene_wueste/devourer';
import { inscribe, swarmOn } from '../../../../../src/sim/regions/vergessene_wueste/mother';
import { startGale } from '../../../../../src/sim/regions/vergessene_wueste/patterns_arena';
import { stormRaging } from '../../../../../src/sim/regions/vergessene_wueste/state';
import { Recorder, loadout, put, setInput, stage, sturdy } from './kit';

registerAiArchetype('vw_t_idle' as never, { think() {} });

interface Set {
  sim: GameSimImpl;
  boss: Actor;
  rec: Recorder;
}
/** A boss who only runs his mechanics, in phase `phase` (1-based) with the entrance behind him. */
function set(id: string, players: number, phase: number, difficulty = 'wanderer'): Set {
  const s = stage(id, players === 2 ? [loadout('vernichter'), loadout('arkanistin')] : [loadout('vernichter')], { level: 10, difficulty });
  s.boss.ai!.arch = getAiArchetype('vw_t_idle' as never)!;
  s.boss.immortal = true;
  for (let i = 0; i < players; i++) sturdy(s.sim, i);
  const def = s.boss.enemyDef as BossDef;
  s.rec.run(0.1);
  // no phase is ever skipped
  for (let k = 1; k <= phase; k++) {
    if (k > 1) s.boss.hp = s.boss.maxHp * (def.phases[k - 1].hpBelow - 0.02);
    until(s, () => s.boss.ai!.phase === k - 1, 5);
    until(s, () => s.boss.invulnT <= 0, 6);
  }
  return s;
}
function until(s: Set, test: () => boolean, limit = 60, fn?: () => void): number {
  let t = 0;
  while (!test()) {
    s.rec.run(1 / 60, fn);
    t += 1 / 60;
    if (t > limit) throw new Error('never happened');
  }
  return t;
}
const plates = (s: Set, tag: string): Interactable[] => s.sim.world.interactables.filter((i) => i.active && i.tag.startsWith(tag)).sort((a, b) => a.tag.localeCompare(b.tag));
const buffed = (a: Actor, id: string): boolean => a.buffs.slice(0, a.buffCount).some((b) => b.id === id);
const beetles = (s: Set): Actor[] => s.sim.world.actors.filter((a) => a.alive && a.kind === EntKind.Enemy && a.enemyDef!.id === 'vw_buchkaefer');

describe('vw_key_plates', () => {
  it('two players: both plates at once jam the spring, one alone does not', () => {
    const s = set('vw_mb_grabwaechter', 2, 2);
    until(s, () => plates(s, 'key').every((p) => p.highlight), 12);
    const [a, b] = plates(s, 'key');
    expect(Math.hypot(a.x - b.x, a.y - b.y)).toBeGreaterThan(12);
    s.rec.run(3, () => put(s.sim, 0, a.x, a.y));
    expect(buffed(s.boss, 'vw_federwerk_blockiert')).toBe(false);
    until(s, () => buffed(s.boss, 'vw_federwerk_blockiert'), 3, () => {
      put(s.sim, 0, a.x, a.y);
      put(s.sim, 1, b.x, b.y);
    });
    expect(a.highlight).toBe(false);
    expect(s.boss.ai!.gcd).toBeGreaterThan(6);
  });
  it('alone: the soul echo holds the first plate', () => {
    const s = set('vw_mb_grabwaechter', 1, 2);
    until(s, () => plates(s, 'key').every((p) => p.highlight), 12);
    const [a, b] = plates(s, 'key');
    s.rec.run(1, () => put(s.sim, 0, a.x, a.y));
    s.rec.run(6, () => put(s.sim, 0, 18, 24)); // plenty of time to walk over
    until(s, () => buffed(s.boss, 'vw_federwerk_blockiert'), 3, () => put(s.sim, 0, b.x, b.y));
  });
});

describe('vw_shifting_walls', () => {
  it('the shelves of the antechamber ride after an announcement', () => {
    const s = set('vw_mb_grabwaechter', 1, 2);
    until(s, () => s.rec.events.some((e) => e.t === 'propMove'), 20);
    const warn = s.rec.events.findIndex((e) => e.t === 'hazard' && e.state === 'warn');
    expect(warn).toBeGreaterThanOrEqual(0);
    expect(warn).toBeLessThan(s.rec.events.findIndex((e) => e.t === 'propMove'));
  });
});

describe('vw_egg_sacs', () => {
  it('a marked sac hatches; destroyed in time it does not', () => {
    const s = set('vw_mb_skarabaeenmutter', 1, 1);
    const w = s.sim.world;
    const pulse = (): boolean => s.rec.teles.some((t) => t.style === 'hazard' && w.time - t.t < 0.05);
    until(s, pulse, 12);
    const t = s.rec.teles[s.rec.teles.length - 1];
    s.rec.run(3.8);
    expect(beetles(s).length).toBe(0);
    s.rec.run(0.6);
    expect(beetles(s).length).toBe(3);
    expect(beetles(s).every((b) => Math.hypot(b.x - t.x, b.y - t.y) < 3)).toBe(true);
    for (const b of beetles(s)) dealDamage(w, null, b, 1e6, 0, 0, 'test', null);
    until(s, pulse, 16);
    const u = s.rec.teles[s.rec.teles.length - 1];
    const sac = w.props.find((p) => p.active && p.def.id === 'vw_egg_sac' && Math.hypot(p.x - u.x, p.y - u.y) < 1)!;
    sac.active = false;
    s.rec.run(5);
    expect(beetles(s).length).toBe(0);
    expect(s.rec.events.some((e) => e.t === 'float' && e.text === 'Brut vernichtet')).toBe(true);
  });
});

describe('vw_inscribed', () => {
  it('two players: the partner strikes the swarm off without hurting the marked one', () => {
    const s = set('vw_mb_skarabaeenmutter', 2, 2);
    const w = s.sim.world;
    put(s.sim, 0, 12, 24);
    const p1 = put(s.sim, 1, 14, 24, 0);
    inscribe(w, s.boss, w.players[1]!);
    expect(swarmOn(w)).toBe(1);
    const t = until(s, () => swarmOn(w) < 0, 13, () => {
      p1.x = 13.6;
      p1.y = 24;
      s.sim.setInput(0, { seq: w.tick, mx: 0, my: 0, buttons: Btn.Attack, ax: 1, ay: 0 });
    });
    expect(t).toBeLessThan(9);
    expect(s.rec.damage.some((d) => d.target === p1.id && d.source === w.players[0]!.actor.id)).toBe(false);
    expect(s.rec.damage.some((d) => d.target === p1.id && d.source === s.boss.id)).toBe(true);
    expect(s.boss.ai!.gcd).toBeGreaterThan(0);
  });
  it('alone: three dashes through the torch lane burn it off', () => {
    const s = set('vw_mb_skarabaeenmutter', 1, 2);
    const w = s.sim.world;
    const lane = w.layout.tags.torch3;
    inscribe(w, s.boss, w.players[0]!);
    let next = 0;
    const t = until(s, () => swarmOn(w) < 0, 13.5, () => {
      const p = w.players[0]!;
      const ready = p.dashT <= 0 && w.time >= next;
      if (ready) {
        put(s.sim, 0, lane.x, lane.y - 1.5);
        next = w.time + 0.5;
      }
      setInput(s.sim, 0, 0, 1, ready ? Btn.Dash : 0);
    });
    expect(t).toBeLessThan(13);
    expect(s.boss.ai!.gcd).toBeGreaterThan(0);
  });
  it('ignored it bursts for a third of the life', () => {
    const s = set('vw_mb_skarabaeenmutter', 1, 2);
    const w = s.sim.world;
    const p = put(s.sim, 0, 8, 24);
    inscribe(w, s.boss, w.players[0]!);
    until(s, () => swarmOn(w) < 0, 15);
    expect(Math.max(...s.rec.damage.filter((d) => d.target === p.id).map((d) => d.amount))).toBeGreaterThan(p.maxHp * 0.25);
  });
});

describe('vw_turning_ring', () => {
  for (const [difficulty, ride] of [['wanderer', false], ['veteran', true]] as const) {
    it(`${difficulty}: turns by a segment after an announcement, the plates ${ride ? 'ride along' : 'stay'}`, () => {
      const s = set('boss_sandverschlinger', 1, 2, difficulty);
      s.rec.run(0.1);
      const c = s.sim.world.layout.tags.center;
      const p = put(s.sim, 0, c.x + 15, c.y + 3);
      const plate = plates(s, 'syl')[0];
      const x0 = plate.x;
      const y0 = plate.y;
      const a0 = Math.atan2(p.y - c.y, p.x - c.x);
      until(s, () => s.rec.events.some((e) => e.t === 'announce' && e.text === 'Der Boden dreht sich'), 20);
      s.rec.run(2.9);
      expect(Math.atan2(p.y - c.y, p.x - c.x)).toBeCloseTo(a0, 1);
      s.rec.run(3.3);
      let turned = Math.abs(Math.atan2(p.y - c.y, p.x - c.x) - a0);
      if (turned > Math.PI) turned = Math.PI * 2 - turned;
      expect(turned).toBeGreaterThan(0.7);
      expect(s.rec.damage.length).toBe(0);
      expect(Math.hypot(plate.x - x0, plate.y - y0) > 5).toBe(ride);
    });
  }
});

describe('vw_devour', () => {
  const bite = (s: Set) => (s.boss.enemyDef as BossDef).attacks.find((a) => a.pattern === 'vw_devour')!;
  it('two players: the partner frees the swallowed one through the throat', () => {
    const s = set('boss_sandverschlinger', 2, 1);
    const w = s.sim.world;
    put(s.sim, 1, 20, 30);
    swallow(w, s.boss, w.players[0]!, bite(s));
    s.rec.run(0.5);
    expect(chewing(w)).toBe(true);
    expect(inBelly(w, 0)).toBe(true);
    expect(beetles(s).length).toBe(3);
    expect(Math.hypot(w.players[0]!.actor.x - w.layout.tags.belly.x, w.players[0]!.actor.y - w.layout.tags.belly.y)).toBeLessThan(2);
    const front = put(s.sim, 1, s.boss.x + Math.cos(s.boss.facing) * 4, s.boss.y + Math.sin(s.boss.facing) * 4);
    dealDamage(w, front, s.boss, s.boss.maxHp * 0.03, 0, 0, 'test', null);
    s.rec.run(0.1);
    expect(chewing(w)).toBe(false);
    expect(Math.hypot(w.players[0]!.actor.x - s.boss.x, w.players[0]!.actor.y - s.boss.y)).toBeLessThan(12);
    expect(buffed(s.boss, 'vw_ausgespien')).toBe(true);
    expect(beetles(s).length).toBe(0);
  });
  it('alone: killing what stirs inside is enough', () => {
    const s = set('boss_sandverschlinger', 1, 1);
    const w = s.sim.world;
    swallow(w, s.boss, w.players[0]!, bite(s));
    s.rec.run(0.6);
    for (const b of beetles(s)) dealDamage(w, w.players[0]!.actor, b, 1e6, 0, 0, 'test', null);
    s.rec.run(0.1);
    expect(chewing(w)).toBe(false);
    expect(buffed(s.boss, 'vw_ausgespien')).toBe(true);
  });
  it('nobody helps: spat out after six seconds, badly hurt but alive', () => {
    const s = set('boss_sandverschlinger', 1, 1);
    const w = s.sim.world;
    const p = w.players[0]!;
    swallow(w, s.boss, p, bite(s));
    const t = until(s, () => !chewing(w), 8);
    expect(t).toBeGreaterThan(5.5);
    expect(p.up).toBe(true);
    expect(buffed(s.boss, 'vw_ausgespien')).toBe(false);
  });
});

describe('vw_name_syllables', () => {
  const NAME = 'vw_name_syllables';
  const syl = (s: Set, state: number): Interactable => plates(s, 'syl').find((p) => p.state === state)!;
  const glow = (s: Set): void => void until(s, () => plates(s, 'syl').every((p) => p.highlight), 25);
  it('two players: ME + REK, then THO + LEN', () => {
    const s = set('boss_sandverschlinger', 2, 2);
    glow(s);
    for (const first of [1, 3]) {
      until(s, () => buffed(s.boss, 'vw_zoegert'), 4, () => {
        const a = syl(s, first);
        const b = syl(s, first + 1);
        if (a && b) {
          put(s.sim, 0, a.x, a.y);
          put(s.sim, 1, b.x, b.y);
        }
      });
      put(s.sim, 0, 20, 27);
      put(s.sim, 1, 22, 27);
      if (first === 1) until(s, () => !buffed(s.boss, 'vw_zoegert'), 8);
    }
    expect(s.rec.events.filter((e) => e.t === 'music' && e.id === 'music_boss_sandverschlinger_name').length).toBe(2);
    expect(plates(s, 'syl').some((p) => p.highlight)).toBe(false);
  });
  it('alone: the echo holds the first syllable while the second is walked to', () => {
    const s = set('boss_sandverschlinger', 1, 2);
    glow(s);
    const a = syl(s, 1);
    s.rec.run(0.8, () => put(s.sim, 0, a.x, a.y));
    s.rec.run(7, () => put(s.sim, 0, 20, 27));
    const b = syl(s, 2);
    until(s, () => buffed(s.boss, 'vw_zoegert'), 3, () => put(s.sim, 0, b.x, b.y));
  });
  it('a wrong syllable costs a skill, crossing it does not', () => {
    const s = set('boss_sandverschlinger', 1, 2);
    glow(s);
    const wrong = syl(s, 5);
    s.rec.run(0.2, () => put(s.sim, 0, wrong.x, wrong.y));
    s.rec.run(0.5, () => put(s.sim, 0, 20, 27));
    expect(s.rec.events.some((e) => e.t === 'denied')).toBe(false);
    s.rec.run(0.6, () => put(s.sim, 0, wrong.x, wrong.y));
    expect(s.rec.events.some((e) => e.t === 'denied' && e.kind === 'skill')).toBe(true);
    expect(mechState(s.boss, NAME).step).toBe(0);
  });
});

describe('vw_maelstrom', () => {
  it('pulls towards the maw, the islands hold, one sinks and another rises', () => {
    const s = set('boss_sandverschlinger', 1, 3);
    const w = s.sim.world;
    const c = w.layout.tags.center;
    const isles = [1, 2, 3, 4, 5, 6].map((i) => w.layout.tags[`island${i}`]);
    const up = (): number[] => isles.map((t, i) => (onIsland(w, t.x, t.y, 3.5) ? i : -1)).filter((i) => i >= 0);
    expect(up().length).toBe(3);
    const first = up();
    const on = isles[first[0]];
    const p = put(s.sim, 0, on.x, on.y);
    s.rec.run(1);
    expect(Math.hypot(p.x - on.x, p.y - on.y)).toBeLessThan(0.3);
    const sunk = isles[[0, 1, 2, 3, 4, 5].find((i) => !first.includes(i))!];
    put(s.sim, 0, c.x + (sunk.x - c.x) * 0.9, c.y + (sunk.y - c.y) * 0.9);
    const d0 = Math.hypot(p.x - c.x, p.y - c.y);
    s.rec.run(1);
    expect(Math.hypot(p.x - c.x, p.y - c.y)).toBeLessThan(d0 - 1.5);
    until(s, () => up().join() !== first.join(), 25);
    s.rec.run(1);
    expect(up().length).toBe(3);
  });
});

describe('sturm', () => {
  it('blows in announced waves; the lee of a shelf is safe, the open is not', () => {
    const s = set('boss_sandverschlinger', 2, 1);
    const w = s.sim.world;
    const def = s.boss.enemyDef as BossDef;
    const atk = def.attacks.find((a) => a.id === 'sturm')!;
    const shelf = w.layout.tags.shelf1;
    startGale(w, s.boss, atk, 100, 0);
    expect(stormRaging(w)).toBe(true);
    const safe = put(s.sim, 0, shelf.x + 2.4, shelf.y);
    const open = put(s.sim, 1, 20, 28.5);
    s.rec.run(2.9);
    expect(s.rec.damage.length).toBe(0);
    s.rec.run(3.9, () => put(s.sim, 0, shelf.x + 2.4, shelf.y));
    expect(s.rec.damage.filter((d) => d.target === safe.id).length).toBe(0);
    expect(s.rec.damage.filter((d) => d.target === open.id).length).toBeGreaterThan(5);
    until(s, () => !stormRaging(w), 20);
    expect(hasStatus(open, 'root')).toBe(false);
  });
});
