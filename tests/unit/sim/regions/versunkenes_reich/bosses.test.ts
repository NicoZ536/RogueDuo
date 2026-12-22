/**
 * Complete fights of bots against the two wardens and the king: real arenas, real rules (alone one 'Letzter Funke', in
 * co-op somebody has to revive), equal level, weapon and armour after docs/BALANCE.md, no talents, no boons.
 * Documented windows: docs/regions/versunkenes_reich.md, "Bosskämpfe – gemessen".
 */
import { describe, expect, it } from 'vitest';
import type { Actor } from '../../../../../src/sim/core/entities';
import { DB, fight, type ClassKey, type FightResult } from './kit';

const VN: ClassKey[] = ['vernichter'];
const AR: ClassKey[] = ['arkanistin'];
const DUO: ClassKey[] = ['vernichter', 'arkanistin'];
const name = (t: ClassKey[]): string => t.join(' + ');

/** Direct hits of the boss nobody announced (DoTs and zone ticks excluded; an Erlass is marked before it lasts 6 s). */
function unannounced(r: FightResult): string[] {
  const out: string[] = [];
  for (const d of r.rec.damage) {
    if (d.dot || d.inZone || d.source !== r.boss.id) continue;
    if (!r.rec.announced(d, 1.4, 0.15, 7)) out.push(`${d.t.toFixed(1)} s: ${d.amount.toFixed(0)} @ ${d.x.toFixed(1)},${d.y.toFixed(1)}`);
  }
  return out;
}
/** Every fight: won, inside the window, all phases, no enrage, nothing out of the blue. */
function sound(r: FightResult, window: [number, number], phases: number[]): void {
  expect(r.won, `lost after ${r.time.toFixed(0)} s at ${(r.hpLeft * 100).toFixed(0)} %`).toBe(true);
  expect(r.time).toBeGreaterThan(window[0]);
  expect(r.time).toBeLessThan(window[1]);
  expect(r.phases).toEqual(phases);
  expect(unannounced(r)).toEqual([]);
}

describe('Der Gezeitenwächter', () => {
  for (const team of [VN, AR, DUO]) {
    it(`against ${name(team)}`, () => {
      const r = fight('vr_mb_gezeitenwaechter', team);
      sound(r, [70, 240], [0, 1]);
      expect(r.attacks.has('stroemung_oeffnen')).toBe(true);
      expect(r.said('Das Wasser läuft ab')).toBeGreaterThanOrEqual(1);
      expect(r.downs).toBeLessThanOrEqual(1);
      expect(r.pressure).toBeLessThan(2.2);
    }, 60000);
  }
  it('can be beaten without touching a wheel, but on average it takes longer', () => {
    let dry = 0;
    let wet = 0;
    for (const seed of [3, 12, 21]) {
      const r = fight('vr_mb_gezeitenwaechter', DUO, { wheels: false, seed });
      expect(r.won).toBe(true);
      expect(r.said('Das Wasser läuft ab')).toBe(0);
      wet += r.time;
      dry += fight('vr_mb_gezeitenwaechter', DUO, { seed }).time;
    }
    expect(wet).toBeGreaterThan(dry);
  }, 120000);
});

describe('Dame Irmeline', () => {
  for (const team of [VN, AR, DUO]) {
    it(`against ${name(team)}`, () => {
      const r = fight('vr_mb_ertrunkene_hofdame', team, team === DUO ? { seed: 21 } : {});
      sound(r, [65, 240], [0, 1]);
      expect(r.attacks.size).toBeGreaterThanOrEqual(6);
      expect(r.attacks.has('unter_wasser')).toBe(true);
      expect(r.downs).toBeLessThanOrEqual(1);
    }, 60000);
  }
});

describe('Der letzte König', () => {
  for (const [team, seed] of [
    // the bots do not win every seed: Vernichter 10 of 10, Arkanistin 9 of 10, together only 5 of 10 (docs/BALANCE.md § 3.5)
    [VN, 12],
    [AR, 12],
    [DUO, 11],
    [DUO, 12],
  ] as [ClassKey[], number][]) {
    it(`against ${name(team)}, seed ${seed}: four phases, seals broken, the storm comes`, () => {
      const r = fight('boss_letzter_koenig', team, { seed });
      sound(r, [180, 540], [0, 1, 2, 3]);
      expect(r.said('Das Thronsiegel bricht!')).toBeGreaterThanOrEqual(2);
      expect(r.said('Die Leitungen laden sich auf!')).toBeGreaterThanOrEqual(1);
      expect(r.said('Geerdet!')).toBeGreaterThanOrEqual(1);
      expect(r.attacks.size).toBeGreaterThanOrEqual(9);
      expect(r.downs).toBeLessThanOrEqual(1);
      expect(r.pressure).toBeLessThan(team.length > 1 ? 1.2 : 1.8);
    }, 90000);
  }
  it('the same seed gives the same fight', () => {
    const a = fight('boss_letzter_koenig', AR, { seed: 5, limit: 60 });
    const b = fight('boss_letzter_koenig', AR, { seed: 5, limit: 60 });
    expect(b.hpLeft).toBe(a.hpLeft);
    expect(b.rec.damage.length).toBe(a.rec.damage.length);
  }, 60000);
});

describe('higher difficulties', () => {
  /** Straight to the later phases, then a slow bleed: the attacks are the point here, not the fight. */
  const each = (_sim: unknown, boss: Actor): void => {
    if (boss.hp > boss.maxHp * 0.74 && boss.enemyDef!.category === 'boss') boss.hp = boss.maxHp * 0.74;
    else if (boss.hp > boss.maxHp * 0.42) boss.hp -= boss.maxHp * 0.0001;
  };
  // characters of the level the difficulty expects; the point is the extra attacks, not the victory
  for (const [id, extra] of [
    ['vr_mb_gezeitenwaechter', ['ueberdruck', 'kreuzstrahl']],
    ['vr_mb_ertrunkene_hofdame', ['doppelknicks', 'nachtgebet']],
    ['boss_letzter_koenig', ['kronenregen', 'doppelter_gnadenstoss', 'ewige_audienz']],
  ] as [string, string[]][]) {
    it(`${id} uses its extra attacks in Verdammnis / Ewige Finsternis`, () => {
      const seen = new Set<string>();
      for (const seed of [1, 2, 3]) {
        const r = fight(id, DUO, { difficulty: 'verdammnis', ngPlus: true, seed, limit: 150, downed: 'auto', each });
        for (const a of r.attacks) seen.add(a);
        expect(unannounced(r).slice(0, 5)).toEqual([]);
      }
      for (const a of extra) expect([...seen], a).toContain(a);
      expect(DB.enemies.get(id).attacks.length).toBeGreaterThan(6);
    }, 100000);
  }
});
