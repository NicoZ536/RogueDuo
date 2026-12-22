/**
 * Secures the class balance of docs/BALANCE.md § 3.5: at equal level and with the gear of § 3.2 every class kills a
 * boss in about the same time, sturdy classes pay for it with less damage taken, and the very first expedition can be
 * won alone by a slow but careful player with every class.
 */
import { describe, expect, it } from 'vitest';
import type { StatRange } from '../../../../src/data/types';
import { DAMAGE_TYPES, type ClassId } from '../../../../src/shared/ids';
import type { PlayerLoadout } from '../../../../src/sim/api';
import { S_RES0 } from '../../../../src/sim/core/stats';
import { refreshStats } from '../../../../src/sim/combat/status';
import { BEGINNER, Hero, playExpedition } from '../../../integration/campaign-kit';
import { item } from '../helpers';
import { BossBot } from './bot';
import { DB, Recorder, circleArena, loadout, mkRoom, spawn } from './kit';

const CLASSES: ClassId[] = ['vernichter', 'arkanistin', 'schatten', 'druidin', 'paladin', 'nekromant'];

/**
 * Four seeds and the two outer levels keep this file under a minute (about ±4 % noise per class).
 * `BALANCE_SEEDS=12` measures all three documented levels and prints the table.
 */
const FULL = process.env.BALANCE_SEEDS !== undefined;
const SEEDS = Number(process.env.BALANCE_SEEDS ?? 4);
const LEVELS = FULL ? [1, 10, 18] : [1, 18];

/** Middle of the rolls a base stat has on level 1 (t = 0) … 60 (t = 1). */
const mid = (r: StatRange, t: number): number => ((r.lo[0] + r.lo[1]) / 2) * (1 - t) + ((r.hi[0] + r.hi[1]) / 2) * t;

/** Starter skills, first ultimate from level 12, weapon and armour growth of BALANCE § 3.2, no talents. */
function fighter(classId: ClassId, level: number): PlayerLoadout {
  const cls = DB.classes.get(classId);
  const real = DB.itemBases.all().find((b) => b.weaponFamily === cls.weapons[0] && b.implicit.length > 1 && (b.minIlvl ?? 1) <= 1)!;
  const t = (level - 1) / 59;
  const id = `t_balance_${classId}`;
  if (!DB.itemBases.has(id)) DB.itemBases.add({ id, name: id, kind: 'weapon', weaponFamily: cls.weapons[0], implicit: [], icon: '' });
  const [dmg, second] = real.implicit;
  return loadout(classId, {
    level,
    ultimate: level >= 12 ? cls.specs[0].ultimate : null,
    items: [
      item(id, {
        ilvl: level,
        implicit: [
          // the family factor (heavy weapons hit harder) is the ratio of the level 60 roll to the reference weapon
          { stat: 'weaponDamage', op: 'add', value: (8 + 2.75 * (level - 1)) * (mid(dmg, 1) / 107.5) },
          { stat: second.stat, op: 'add', value: mid(second, t) },
          { stat: 'power', op: 'add', value: 0.022 * (level - 1) },
          { stat: 'maxHp', op: 'more', value: 0.8 * t },
          { stat: 'armor', op: 'add', value: 2 * (level - 1) },
          { stat: 'potionCharges', op: 'add', value: 3 },
        ],
      }),
    ],
  });
}

/** Waldhüter without elemental resistances (those favour single classes on purpose): seconds and life bars lost. */
function bossFight(classId: ClassId, level: number, seed: number): { won: boolean; time: number; taken: number } {
  const layout = circleArena(16);
  const sim = mkRoom([fighter(classId, level)], layout, { level, seed, downed: 'auto' });
  const w = sim.world;
  const c = layout.tags.center;
  const boss = spawn(w, 'boss_waldhueter', c.x, c.y - 4);
  for (let i = 0; i < DAMAGE_TYPES.length; i++) boss.base.add[S_RES0 + i] = 0;
  refreshStats(boss);
  const rec = new Recorder(sim);
  const bot = new BossBot(sim, rec, 0);
  const me = w.players[0]!.actor;
  let time = 0;
  while (boss.alive && time < 480) {
    bot.tick(boss);
    sim.step();
    rec.feed();
    time += 1 / 60;
  }
  let taken = 0;
  for (const d of rec.damage) if (d.target === me.id) taken += d.amount / me.maxHp;
  return { won: !boss.alive, time, taken };
}

const mean = (v: readonly number[]): number => v.reduce((n, x) => n + x, 0) / v.length;

describe('class balance (docs/BALANCE.md § 3.5)', () => {
  it.each(LEVELS)('level %i: every class kills the boss within ±15 % of the mean', (level) => {
    const time: Record<string, number> = {};
    const taken: Record<string, number> = {};
    for (const c of CLASSES) {
      const runs = Array.from({ length: SEEDS }, (_, i) => bossFight(c, level, 11 + 37 * i));
      expect(runs.every((r) => r.won), c).toBe(true);
      time[c] = mean(runs.map((r) => r.time));
      taken[c] = mean(runs.map((r) => r.taken));
    }
    const all = mean(Object.values(time));
    const report = CLASSES.map((c) => `${c} ${time[c].toFixed(0)} s (${((time[c] / all - 1) * 100).toFixed(0)} %), ${taken[c].toFixed(1)} bars`).join('; ');
    if (FULL) console.log(`L${level} mean ${all.toFixed(0)} s: ${report}`);
    for (const c of CLASSES) expect(Math.abs(time[c] / all - 1), report).toBeLessThan(0.15);
    // BALANCE § 1: bosses take 2.5–4 min
    expect(all, report).toBeGreaterThan(150);
    expect(all, report).toBeLessThan(240);
    // the Vernichter stands in the fire and lives: clearly fewer life bars than the two who should not be hit
    for (const c of ['arkanistin', 'druidin']) expect(taken.vernichter, report).toBeLessThan(taken[c] * 0.85);
  }, FULL ? 600_000 : 120_000);

  it('a careful beginner wins the first expedition alone with every class', () => {
    const wins = CLASSES.map((c) => {
      let n = 0;
      for (let s = 1; s <= 2; s++) if (playExpedition([new Hero(c)], 'fw_exp1', 0, 101 * s, {}, 45, BEGINNER).success) n++;
      return n;
    });
    const report = CLASSES.map((c, i) => `${c} ${wins[i]}/2`).join(', ');
    if (FULL) console.log(report);
    // measured over 60 seeds: 92–100 % per class; two seeds leave room for one unlucky run each
    for (const n of wins) expect(n, report).toBeGreaterThanOrEqual(1);
    expect(wins.reduce((a, b) => a + b, 0), report).toBeGreaterThanOrEqual(10);
  }, 120_000);
});
