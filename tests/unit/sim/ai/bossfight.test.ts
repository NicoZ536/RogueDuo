/** Complete fights: bots against the wardens and the Waldhüter at equal level on a circular arena. */
import { describe, expect, it } from 'vitest';
import type { PlayerLoadout } from '../../../../src/sim/api';
import type { BossDef } from '../../../../src/data/types';
import { BossBot } from './bot';
import { DB, Recorder, circleArena, loadout, mkRoom, spawn } from './kit';
import { item } from '../helpers';

const LEVEL = 10;

/** Level-appropriate character: weapon and damage growth as assumed by docs/BALANCE.md §3.2, no talents. */
function fighter(classId: 'vernichter' | 'arkanistin'): PlayerLoadout {
  const family = DB.classes.get(classId).weapons[0];
  const base = `t_weapon_${family}`;
  if (!DB.itemBases.has(base)) DB.itemBases.add({ id: base, name: base, kind: 'weapon', weaponFamily: family, implicit: [], icon: '' });
  return loadout(classId, {
    level: LEVEL,
    items: [
      item(base, {
        ilvl: LEVEL,
        implicit: [
          { stat: 'weaponDamage', op: 'add', value: 8 + 2.75 * (LEVEL - 1) },
          { stat: 'power', op: 'add', value: 0.022 * (LEVEL - 1) },
          { stat: 'potionCharges', op: 'add', value: 3 },
        ],
      }),
    ],
  });
}

interface FightResult {
  won: boolean;
  time: number;
  phases: number[];
  downs: number;
  runes: number;
  runeFails: number;
  crashes: number;
  /** Entity id of the boss. */
  boss: number;
  attacks: Set<string>;
  rec: Recorder;
}

function fight(bossId: string, players: PlayerLoadout[], seed = 11, limit = 420, ngPlus = false): FightResult {
  const layout = circleArena(16);
  const sim = mkRoom(players, layout, { level: LEVEL, seed, downed: 'auto', ngPlus });
  const w = sim.world;
  const c = layout.tags.center;
  const boss = spawn(w, bossId, c.x, c.y - 4);
  const rec = new Recorder(sim);
  const bots = players.map((_, i) => new BossBot(sim, rec, i));
  const def = boss.enemyDef as BossDef;
  const attacks = new Set<string>();
  let time = 0;
  while (boss.alive && time < limit) {
    rec.run(1 / 60, () => {
      for (const b of bots) b.tick(boss);
      const ai = boss.ai!;
      if (ai.state === 1 && ai.atkIdx >= 0) attacks.add(def.attacks[ai.atkIdx].pattern);
    });
    time += 1 / 60;
  }
  const said = (text: string): number => rec.events.filter((e) => e.t === 'announce' && e.text === text).length;
  return {
    won: !boss.alive,
    time,
    phases: rec.events.flatMap((e) => (e.t === 'bossPhase' ? [e.phase] : [])),
    downs: bots.reduce((n, b) => n + b.downs, 0),
    runes: said('Der Schild bricht!'),
    runeFails: said('Die Runen erlöschen!'),
    crashes: said('Schwachpunkt offen!'),
    boss: boss.id,
    attacks,
    rec,
  };
}

const VN = (): PlayerLoadout => fighter('vernichter');
const AR = (): PlayerLoadout => fighter('arkanistin');

/** Hits of the boss that were not announced (projectile pad included; DoT and zone ticks excluded). */
function unannounced(r: FightResult): number {
  return r.rec.damage.filter((d) => !d.dot && !d.inZone && d.source === r.boss && !r.rec.announced(d, 1.3, 0.15, 4)).length;
}

describe('bot fights at equal level', () => {
  // docs/BALANCE.md §1: wardens 60–90 s, bosses 2.5–4 min; bots without talents get some slack
  const wardens: [string, () => PlayerLoadout[]][] = [
    ['fw_mb_dornenkoenigin', () => [VN()]],
    ['fw_mb_dornenkoenigin', () => [VN(), AR()]],
    ['fw_mb_hohler_ritter', () => [VN()]],
    ['fw_mb_hohler_ritter', () => [AR()]],
    ['fw_mb_hohler_ritter', () => [VN(), AR()]],
  ];
  for (const [id, team] of wardens) {
    it(`${id} against ${team().map((t) => t.classId).join(' + ')}`, () => {
      const r = fight(id, team());
      expect(r.won).toBe(true);
      // the thorn queen falls to two bots after 33 s on average, 29–36 s depending on the seed (12 seeds) — well below
      // the 60 s of BALANCE § 1; her life points are the lever for that, not the class numbers
      expect(r.time).toBeGreaterThan(27);
      expect(r.time).toBeLessThan(170);
      expect(r.phases).toEqual([0, 1]);
      // a kiting caster rarely lets the warden use its close-range swing, two players end the fight before the fifth
      // pattern in 2 of 12 seeds
      expect(r.attacks.size).toBeGreaterThanOrEqual(team().some((t) => t.classId === 'arkanistin') ? 4 : 5);
      expect(unannounced(r)).toBe(0);
      // the armour mechanic happens in every fight, at any distance
      if (id === 'fw_mb_hohler_ritter') expect(r.crashes).toBeGreaterThanOrEqual(2);
    }, 60000);
  }

  for (const team of [[VN()], [VN(), AR()]]) {
    it(`boss_waldhueter in Ewige Finsternis against ${team.map((t) => t.classId).join(' + ')}: the wandering runes can be held in time`, () => {
      const r = fight('boss_waldhueter', team, 11, 420, true);
      expect(r.won).toBe(true);
      expect(r.phases).toEqual([0, 1, 2]);
      expect(r.rec.events.filter((e) => e.t === 'announce' && e.text === 'Die Runen wandern!').length).toBeGreaterThanOrEqual(r.runes);
      expect(r.runes).toBeGreaterThanOrEqual(1);
      expect(r.runes).toBeGreaterThanOrEqual(r.runeFails);
    }, 60000);
  }

  for (const team of [[VN()], [AR()], [VN(), AR()]]) {
    it(`boss_waldhueter against ${team.map((t) => t.classId).join(' + ')}: all phases, the runes are broken, no enrage`, () => {
      const r = fight('boss_waldhueter', team);
      expect(r.won).toBe(true);
      expect(r.time).toBeGreaterThan(100);
      expect(r.time).toBeLessThan(400);
      expect(r.phases).toEqual([0, 1, 2]);
      expect(r.runes).toBeGreaterThanOrEqual(2);
      // usually 2 : 0; 2 : 2 is the worst of 12 seeds per team
      expect(r.runes).toBeGreaterThanOrEqual(r.runeFails);
      expect(r.attacks.size).toBeGreaterThanOrEqual(8);
      expect(unannounced(r)).toBe(0);
    }, 60000);
  }

  it('the same seed gives the same fight', () => {
    const a = fight('fw_mb_dornenkoenigin', [AR()], 5);
    const b = fight('fw_mb_dornenkoenigin', [AR()], 5);
    expect(b.time).toBe(a.time);
    expect(b.rec.damage.length).toBe(a.rec.damage.length);
  }, 60000);
});
