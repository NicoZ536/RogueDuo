/**
 * The three Flüsterwald story expeditions, played end to end on "wanderer" by bots with honest loadouts: the heroes
 * start at level 1 and own only what the campaign gave them (rewards; nothing crafted, no boosts). The bots react with
 * a human delay, dash out of telegraphs, kite, revive and read every dialog; see campaign-kit.ts.
 *
 * `CAMPAIGN_REPORT=<file> npx vitest run tests/integration/sim-campaign.test.ts` writes the measured table
 * (docs/BALANCE.md quotes it).
 */
import { appendFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import type { ClassId } from '../../src/shared/ids';
import { Hero, perRoomType, playExpedition, type RunResult } from './campaign-kit';

const EXPEDITIONS = ['fw_exp1', 'fw_exp2', 'fw_exp3'];
/** A failed run keeps its loot and experience, so another attempt is part of the design. */
const MAX_ATTEMPTS = 5;
const TEAMS: { classes: ClassId[]; seed: number }[] = [
  { classes: ['vernichter'], seed: 101 },
  { classes: ['arkanistin'], seed: 101 },
  { classes: ['vernichter', 'arkanistin'], seed: 101 },
];

function campaign(classes: ClassId[], seed: number): RunResult[] {
  const heroes = classes.map((c) => new Hero(c));
  const runs: RunResult[] = [];
  for (const expedition of EXPEDITIONS) {
    for (let attempt = 0; attempt < MAX_ATTEMPTS; attempt++) {
      const r = playExpedition(heroes, expedition, attempt, seed + attempt * 17);
      runs.push(r);
      if (r.success) break;
    }
  }
  return runs;
}

function report(name: string, runs: RunResult[], players: number): void {
  const file = process.env.CAMPAIGN_REPORT;
  if (!file) return;
  const lines = runs.map((r) => {
    const last = r.rooms[r.rooms.length - 1];
    return `${name} ${r.expedition}#${r.attempt} ${r.success ? 'won' : 'lost'} ${r.minutes.toFixed(1)} min, level ${r.levels}, downs ${r.downs}, revives ${r.revives}, last room ${last.type} ${last.fight.toFixed(0)} s / ${last.taken.toFixed(1)} bars, gave up [${r.bots.gaveUp.join('; ')}], unannounced ${JSON.stringify([...r.bots.unannounced])}`;
  });
  appendFileSync(file, `${lines.join('\n')}\n${name} per room type ${JSON.stringify(perRoomType(runs, players))}\n`);
}

describe('Flüsterwald campaign with honest loadouts', () => {
  for (const { classes, seed } of TEAMS) {
    const name = classes.join('+');
    it(
      `${name} (seed ${seed}) finishes all three expeditions`,
      () => {
        const runs = campaign(classes, seed);
        report(name, runs, classes.length);
        for (const id of EXPEDITIONS) expect(runs.some((r) => r.expedition === id && r.success), `${id} won within ${MAX_ATTEMPTS} attempts`).toBe(true);

        for (const r of runs) {
          const at = `${r.expedition}#${r.attempt}`;
          // the bots do not linger in calm rooms, people need about half as long again (docs/BALANCE.md)
          if (r.success) {
            expect(r.minutes, `${at} minutes`).toBeGreaterThan(6);
            expect(r.minutes, `${at} minutes`).toBeLessThan(30);
          }
          // nothing the bots wanted was out of reach
          expect(r.bots.gaveUp, `${at} gave up`).toEqual([]);
          for (const room of r.rooms) {
            expect(Number.isFinite(room.taken), at).toBe(true);
            // no fight is a stalemate: normal rooms well below three and a half minutes, bosses below nine
            expect(room.fight, `${at} ${room.type}`).toBeLessThan(room.type === 'boss' ? 540 : 260);
          }
          // unfair damage: single stray hits may slip through the detector, a pattern must not
          let unannounced = 0;
          for (const n of r.bots.unannounced.values()) unannounced += n;
          expect(unannounced, `${at} unannounced ${JSON.stringify([...r.bots.unannounced])}`).toBeLessThanOrEqual(2);
        }

        // levels grow over the campaign
        expect(Math.min(...runs[runs.length - 1].levels)).toBeGreaterThan(Math.max(...runs[0].levels));
        const types = perRoomType(runs, classes.length);
        expect(types.combat.taken, 'an ordinary fight costs less than a health bar').toBeLessThan(1);
        expect(types.boss.n).toBeGreaterThan(0);
      },
      600000,
    );
  }
});
