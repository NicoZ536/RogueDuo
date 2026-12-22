/** How many of a kind the spawn code may send (EnemyDef.spawnLimit) and how many kinds an introductory room shows. */
import '../../../../src/data/content';
import { describe, expect, it } from 'vitest';
import { DB } from '../../../../src/data/registry';
import type { ExpeditionSetup } from '../../../../src/sim/api';
import type { GameSimImpl } from '../../../../src/sim';
import { killActor } from '../../../../src/sim/combat/damage';
import type { ExpeditionScene } from '../../../../src/sim/expedition/scene';
import { loadout, mkSim } from '../helpers';

interface Seen {
  /** Per id: total of the room, most in one wave, most alive at once. */
  room: Map<string, number>;
  wave: Map<string, number>;
  alive: Map<string, number>;
}
const top = (m: Map<string, number>, id: string, n: number): void => void m.set(id, Math.max(m.get(id) ?? 0, n));

/** Fight one encounter in the current room; everything standing is killed every 1.5 s, except the last few. */
function fight(sim: GameSimImpl, kind: 'combat' | 'challenge', layer: number, spare = 0): Seen {
  const w = sim.world;
  const s = w.scene as ExpeditionScene;
  const seen: Seen = { room: new Map(), wave: new Map(), alive: new Map() };
  const perWave = new Map<string, number>();
  for (const p of w.players) if (p) p.actor.invulnT = 1e9;
  s.layer = layer;
  s.startFight(kind, { waves: 3, eliteChance: 0.3 }, () => {});
  s.enc.onSpawn = (e) => {
    const id = e.enemyDef!.id;
    seen.room.set(id, (seen.room.get(id) ?? 0) + 1);
    const k = `${s.enc.wave}:${id}`;
    perWave.set(k, (perWave.get(k) ?? 0) + 1);
    top(seen.wave, id, perWave.get(k)!);
  };
  for (let t = 0; t < 60 * 40 && s.enc.active; t++) {
    s.enc.step(1 / 60);
    w.stepDelayed(1 / 60);
    const alive = new Map<string, number>();
    for (const a of w.actors) if (a.alive && a.team === 1 && !a.passive) alive.set(a.enemyDef!.id, (alive.get(a.enemyDef!.id) ?? 0) + 1);
    for (const [id, n] of alive) top(seen.alive, id, n);
    if (t % 90 === 89 && s.enc.pending === 0) {
      let left = spare;
      for (const a of [...w.actors]) if (a.alive && a.team === 1 && !a.passive && left-- <= 0) killActor(w, a, w.players[0]!.actor);
    }
  }
  return seen;
}
function run(regionId: ExpeditionSetup['regionId'], expeditionId: string, seed: number, players = 2): GameSimImpl {
  const sim = mkSim(players > 1 ? [loadout('vernichter'), loadout('arkanistin')] : [loadout('vernichter')], seed);
  sim.startExpedition({ regionId, expeditionId, difficulty: 'wanderer', modifiers: [], ngPlus: false, seed });
  return sim;
}
const KOLOSS = 'al_magmakoloss';

describe('at most n of a kind', () => {
  it('Magmakoloss: one per room, however many fights it holds; two in challenge rooms of the last stage', () => {
    let met = 0;
    let pairs = 0;
    for (let seed = 1; seed <= 12; seed++) {
      const sim = run('aschelande', 'al_exp3', seed);
      const first = fight(sim, 'combat', 7).room.get(KOLOSS) ?? 0;
      const second = fight(sim, 'combat', 7).room.get(KOLOSS) ?? 0;
      expect(first + second, `seed ${seed}`).toBeLessThanOrEqual(1);
      met += first + second;
      const late = fight(run('aschelande', 'al_exp3', 100 + seed), 'challenge', 9).room.get(KOLOSS) ?? 0;
      expect(late).toBeLessThanOrEqual(2);
      if (late === 2) pairs++;
      expect(fight(run('aschelande', 'al_exp2', 200 + seed), 'challenge', 9).room.get(KOLOSS) ?? 0).toBeLessThanOrEqual(1);
    }
    expect(met).toBeGreaterThan(3);
    expect(pairs).toBeGreaterThan(0);
  });

  it.each([1, 2])('Abgrund with %i player(s): limits per wave and at the same time', (players) => {
    const seen = new Set<string>();
    for (let seed = 1; seed <= 14; seed++) {
      const f = fight(run('abgrund', 'ab_exp3', seed, players), 'combat', 8, 2);
      for (const id of ['ab_kettenschlepper', 'ab_spaltrufer']) expect(f.wave.get(id) ?? 0, `${id} ${seed}`).toBeLessThanOrEqual(1);
      expect(f.wave.get('ab_kristallhueter') ?? 0).toBeLessThanOrEqual(2);
      expect(f.alive.get('ab_nachbild') ?? 0, `mirror images ${seed}`).toBeLessThanOrEqual(players);
      expect(f.alive.get('ab_implosionskeim') ?? 0).toBeLessThanOrEqual(5);
      for (const id of f.room.keys()) seen.add(id);
    }
    expect([...seen]).toEqual(expect.arrayContaining(['ab_kettenschlepper', 'ab_spaltrufer', 'ab_nachbild', 'ab_implosionskeim', 'ab_kristallhueter']));
  });

  it('the first two layers of the abyss show at most two kinds per room, later ones more', () => {
    let most = 0;
    for (let seed = 1; seed <= 10; seed++) {
      const sim = run('abgrund', 'ab_exp2', seed);
      const kinds = new Set([...fight(sim, 'combat', 1 + (seed % 2)).room.keys(), ...fight(sim, 'combat', 1).room.keys()]);
      expect(kinds.size, `seed ${seed}: ${[...kinds].join(', ')}`).toBeLessThanOrEqual(2);
      expect(kinds.size).toBeGreaterThan(0);
      most = Math.max(most, fight(run('abgrund', 'ab_exp2', seed), 'combat', 6).room.size);
    }
    expect(most).toBeGreaterThan(2);
  });

  it('limits name kinds that exist in the wave table of their region', () => {
    const table = new Set(DB.regions.all().flatMap((r) => r.enemies.map((e) => e.id)));
    const limited = DB.enemies.all().filter((e) => e.spawnLimit);
    expect(limited.length).toBeGreaterThanOrEqual(6);
    for (const e of limited) expect(table.has(e.id), e.id).toBe(true);
  });
});
