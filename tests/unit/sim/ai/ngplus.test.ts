/**
 * Ewige Finsternis brings new abilities of ordinary enemies in every region (docs/GAME_DESIGN.md §5): the attacks marked
 * `ngPlus` exist, can be read before they hurt, really come out of the enemy — and never outside Ewige Finsternis.
 */
import { describe, expect, it } from 'vitest';
import { isBossDef } from '../../../../src/data/registry';
import type { EnemyAttackDef, EnemyDef } from '../../../../src/data/types';
import { getAttackPattern } from '../../../../src/sim/enemies/ai';
import { DB, Recorder, loadout, mkRoom, openRoom, put, spawn, sturdy } from './kit';

const REGIONS = ['fluesterwald', 'aschelande', 'frostkrone', 'versunkenes_reich', 'vergessene_wueste', 'abgrund', 'finsternis'] as const;
const regulars = (region: string): EnemyDef[] => DB.enemies.all().filter((e) => e.region === region && !isBossDef(e) && e.threat > 0 && !e.id.startsWith('t_'));
const secret = (e: EnemyDef): EnemyAttackDef[] => e.attacks.filter((a) => a.ngPlus);

/** The enemy stands in range of a sturdy target and has nothing but this one attack ready. */
function show(def: EnemyDef, atk: EnemyAttackDef, ngPlus: boolean): { used: number; rec: Recorder; enemy: number } {
  const sim = mkRoom([loadout('vernichter')], openRoom(), { ngPlus });
  const x = 14;
  const y = 15;
  put(sim, 0, x, y);
  const a = sturdy(sim, 0);
  const dist = Math.max(a.radius + def.radius + 0.3, a.radius + def.radius + atk.range[0] + (atk.range[1] - atk.range[0]) * 0.45);
  const e = spawn(sim.world, def.id, x + dist, y);
  e.immortal = true;
  const idx = def.attacks.indexOf(atk);
  const rec = new Recorder(sim);
  let used = 0;
  let was = 0;
  rec.run(22, () => {
    const ai = e.ai!;
    for (let i = 0; i < ai.cds.length; i++) if (i !== idx) ai.cds[i] = 99;
    if (ai.state !== 0 && was === 0 && ai.atkIdx === idx) used++;
    was = ai.state;
    put(sim, 0, x, y);
    if (ai.state === 0) {
      e.x = x + dist;
      e.y = y;
    }
  });
  return { used, rec, enemy: e.id };
}

describe('Ewige Finsternis: new abilities of ordinary enemies', () => {
  for (const region of REGIONS) {
    it(`${region}: two or more enemies have one, each with a warning one can read`, () => {
      const with_ = regulars(region).filter((e) => secret(e).length > 0);
      expect(with_.length, with_.map((e) => e.id).join(', ')).toBeGreaterThanOrEqual(2);
      for (const e of with_) {
        for (const atk of secret(e)) {
          expect(getAttackPattern(atk.pattern), atk.id).toBeDefined();
          expect(atk.name, atk.id).toBeTruthy();
          expect(atk.windup, atk.id).toBeGreaterThanOrEqual(0.55);
          expect(atk.telegraph ?? 'none', atk.id).not.toBe('none');
          // a new way of attacking, not a second helping of what the enemy does anyway
          expect(e.attacks.some((a) => a !== atk && !a.minDifficulty && a.pattern === atk.pattern), `${e.id} ${atk.id} pattern ${atk.pattern}`).toBe(false);
          expect(show(e, atk, false).used, `${atk.id} outside Ewige Finsternis`).toBe(0);
          const { used, rec, enemy } = show(e, atk, true);
          expect(used, `${atk.id} is used`).toBeGreaterThan(0);
          const hits = rec.damage.filter((d) => d.source === enemy && !d.dot && !d.inZone);
          expect(hits.length, `${atk.id} hits a target that does not move`).toBeGreaterThan(0);
          expect(hits.filter((d) => !rec.announced(d, 1.15, 0.3)).map((d) => `${atk.id} @${d.t.toFixed(2)}`)).toEqual([]);
        }
      }
    });
  }

  it('every warden and every boss has one in a phase list', () => {
    const bad: string[] = [];
    for (const b of DB.enemies.all()) {
      if (!isBossDef(b) || b.id.startsWith('t_') || !REGIONS.includes(b.region as never)) continue;
      const own = secret(b).filter((a) => b.phases.some((p) => p.attacks.includes(a.id)));
      if (own.length === 0) bad.push(b.id);
    }
    expect(bad).toEqual([]);
  });

  it('the wardens of the Aschelande and the Gezeitenwächter use theirs, and only in Ewige Finsternis', () => {
    for (const id of ['al_mb_schlackenbestie', 'al_mb_aschepriester', 'vr_mb_gezeitenwaechter']) {
      const def = DB.enemies.get(id);
      const atk = secret(def)[0];
      expect(show(def, atk, false).used, id).toBe(0);
      const { used, rec, enemy } = show(def, atk, true);
      expect(used, id).toBeGreaterThan(0);
      const hits = rec.damage.filter((d) => d.source === enemy && !d.dot && !d.inZone);
      expect(hits.length, id).toBeGreaterThan(0);
      expect(hits.filter((d) => !rec.announced(d, 1.15, 0.3)).length, id).toBe(0);
    }
  });
});
