/**
 * Fairness of the warnings: every boss and warden of the seven regions fights heroes who trust the drawing on the
 * ground and stand just outside of it (./stage). Every avoidable hit they take has to come out of a warning that was
 * drawn over them long enough — where it is really drawn, moving bearers included (./ledger).
 *
 * The normal run keeps one duo at the hardest setting and one lone hero per foe. The full set (every difficulty with and
 * without Ewige Finsternis, both solo classes and the duo, FAIRNESS_SEEDS seeds, default 2):
 *   FAIRNESS=full npx vitest run --maxWorkers=1 tests/unit/sim/fairness
 */
import { describe, expect, it } from 'vitest';
import type { ClassId } from '../../../../src/shared/ids';
import { type Hit } from './ledger';
import { DB, FOES, FOLK, REGIONS, bout, nameOf, type Bout } from './stage';

const FULL = process.env.FAIRNESS === 'full';
const SEEDS = Math.max(1, Number(process.env.FAIRNESS_SEEDS ?? 2));
const LEVELS = ['wanderer', 'veteran', 'albtraum', 'verdammnis'] as const;
const DUO: ClassId[] = ['vernichter', 'arkanistin'];

/** One line per hit out of the blue. */
function unfair(b: Bout, hits: Hit[]): string[] {
  return hits.filter((h) => h.why === '').map((h) => `${nameOf(b)}: ${h.t.toFixed(1)} s, ${h.by}, ${h.note}`);
}

function bouts(foe: string, index: number): Bout[] {
  if (!FULL) {
    // the lone hero goes through classes, difficulties and seeds from foe to foe
    return [
      { foe, team: DUO, difficulty: 'verdammnis', ngPlus: true, seed: 1, seconds: 66 },
      { foe, team: [DUO[index % 2]], difficulty: LEVELS[index % 4], ngPlus: false, seed: 2 + (index % 3), seconds: 36 },
    ];
  }
  const out: Bout[] = [];
  for (const difficulty of LEVELS)
    for (const ngPlus of [false, true])
      for (const team of [DUO, [DUO[0]], [DUO[1]]]) for (let seed = 1; seed <= SEEDS; seed++) out.push({ foe, team, difficulty, ngPlus, seed, seconds: 90 });
  return out;
}

describe('every hit is announced', () => {
  it('the list holds one boss and at least two wardens of every region', () => {
    for (const region of REGIONS) {
      const of = FOES.filter((f) => f.region === region).map((f) => DB.enemies.get(f.id).category);
      expect(of.filter((c) => c === 'boss').length, region).toBe(1);
      expect(of.filter((c) => c === 'miniboss').length, region).toBeGreaterThanOrEqual(2);
    }
  });

  FOES.forEach(({ id }, index) => {
    it(id, () => {
      const wrong: string[] = [];
      let hits = 0;
      for (const b of bouts(id, index)) {
        const r = bout(b);
        wrong.push(...unfair(b, r.hits));
        hits += r.hits.length;
        const def = DB.enemies.get(id) as { phases?: unknown[] };
        if (b.seconds >= 60) expect(r.phases, `${nameOf(b)}: phases seen`).toBe(def.phases!.length);
      }
      expect(wrong).toEqual([]);
      // the heroes stand close enough to the warnings to be hit at all
      expect(hits).toBeGreaterThan(0);
    }, 900_000);
  });
});

// A raft, a current, a pull or a heavy blow moves a figure while it announces its attack: the drawing goes along.
describe('a warning travels with its bearer', () => {
  const run = (list: readonly { id: string }[], seconds: number): string[] => {
    const wrong: string[] = [];
    for (const f of list)
      for (let seed = 1; seed <= (FULL ? SEEDS : 1); seed++) {
        const b: Bout = { foe: f.id, team: DUO, difficulty: 'verdammnis', ngPlus: true, seed, seconds, drift: 4 };
        wrong.push(...unfair(b, bout(b).hits));
      }
    return wrong;
  };
  it('bosses and wardens', () => expect(run(FOES, FULL ? 90 : 36)).toEqual([]), 900_000);
  it('all other enemies', () => expect(run(FOLK, FULL ? 40 : 18)).toEqual([]), 900_000);
});
