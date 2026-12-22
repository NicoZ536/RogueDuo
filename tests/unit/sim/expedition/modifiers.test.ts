/** Less healing, fiercer elements and bosses with more abilities: the modifiers do what the portal says, to both sides. */
import { describe, expect, it } from 'vitest';
import '../../../../src/data/content/enemies';
import { DB, SETUP, begin, drain, loadout, mkSim } from './kit';
import { isBossDef } from '../../../../src/data/registry';
import { DAMAGE_TYPES } from '../../../../src/shared/ids';
import type { World } from '../../../../src/sim/core/world';
import type { Actor } from '../../../../src/sim/core/entities';
import { DTYPE_INDEX, S } from '../../../../src/sim/core/stats';
import { dealDamage, healActor } from '../../../../src/sim/combat/damage';
import { HF } from '../../../../src/sim/combat/flags';
import { refreshStats } from '../../../../src/sim/combat/status';
import { aiAttackAllowed } from '../../../../src/sim/enemies/ai';
import { spawnEnemy } from '../../../../src/sim/enemies/spawn';

const IDS = ['mod_welkes_fleisch', 'mod_entfesselte_elemente', 'mod_entsiegelte_macht'];

function run(modifiers: string[], difficulty = 'wanderer'): { w: World; a: Actor } {
  const sim = mkSim([loadout()]);
  begin(sim, { ...SETUP, expeditionId: 'free', modifiers, difficulty });
  const w = sim.world;
  // difficulties may draw further modifiers: only the chosen ones count here
  expect(w.modifiers.map((m) => m.def.id)).toEqual(expect.arrayContaining(modifiers));
  const a = w.players[0]!.actor;
  a.base.add[S.maxHp] += 1e6;
  refreshStats(a);
  a.hp = a.maxHp / 2;
  drain(sim);
  return { w, a };
}
const spawn = (w: World, id: string): Actor => {
  const e = spawnEnemy(w, id, 8, 8, { spawnDelay: 0 })!;
  refreshStats(e);
  e.maxHp = e.hp = 1e9;
  return e;
};

describe('modifiers: healing, elements, bosses', () => {
  it('apply in every region, are free to choose and carry a risk', () => {
    for (const id of IDS) {
      const m = DB.modifiers.get(id);
      expect(m.risk, id).toBeGreaterThan(0);
      expect(m.ngPlus, id).toBeFalsy();
    }
  });

  it('Welkes Fleisch: every heal and the regeneration give 45 % less', () => {
    const heal = (mods: string[]): { heal: number; regen: number } => {
      const { w, a } = run(mods);
      a.base.add[S.hpRegen] += 10;
      refreshStats(a);
      const hp = a.hp;
      healActor(w, null, a, 1000);
      return { heal: a.hp - hp, regen: a.stats[S.hpRegen] };
    };
    const plain = heal([]);
    const less = heal(['mod_welkes_fleisch']);
    expect(less.heal / plain.heal).toBeCloseTo(0.55, 3);
    expect(less.regen / plain.regen).toBeCloseTo(0.55, 3);
  });

  it('Entfesselte Elemente: 35 % more from everything but plain blows, on both sides', () => {
    const hits = (mods: string[]): Record<string, [number, number]> => {
      const { w, a } = run(mods);
      const e = spawn(w, 'fw_moderwolf');
      const out: Record<string, [number, number]> = {};
      const flags = HF.NoCrit | HF.Unavoidable | HF.NoReact | HF.Proc;
      for (const t of DAMAGE_TYPES) {
        a.shield = 0;
        out[t] = [dealDamage(w, a, e, 100, DTYPE_INDEX[t], flags, null, null), dealDamage(w, e, a, 100, DTYPE_INDEX[t], flags, null, null)];
      }
      return out;
    };
    const plain = hits([]);
    const wild = hits(['mod_entfesselte_elemente']);
    for (const t of DAMAGE_TYPES) {
      const want = t === 'physical' ? 1 : 1.35;
      expect(plain[t][0], t).toBeGreaterThan(0);
      expect(plain[t][1], t).toBeGreaterThan(0);
      expect(wild[t][0] / plain[t][0], `player ${t}`).toBeCloseTo(want, 2);
      expect(wild[t][1] / plain[t][1], `enemy ${t}`).toBeCloseTo(want, 2);
    }
  });

  it('Entsiegelte Macht: wardens and bosses use the attacks of the next difficulty, ordinary enemies do not', () => {
    const open = (mods: string[], id: string, difficulty = 'wanderer'): number[] => {
      const { w } = run(mods, difficulty);
      const e = spawn(w, id);
      const def = e.enemyDef!;
      const out = new Set<number>();
      for (const atk of def.attacks) {
        if (!atk.minDifficulty) continue;
        if (isBossDef(def)) e.ai!.phase = def.phases.findIndex((p) => p.attacks.includes(atk.id));
        if (aiAttackAllowed(w, def, e.ai!, atk)) out.add(atk.minDifficulty);
      }
      return [...out].sort();
    };
    const mod = ['mod_entsiegelte_macht'];
    // Malgrath has something new on Veteran, Albtraum and Verdammnis
    expect(open([], 'boss_malgrath')).toEqual([]);
    expect(open(mod, 'boss_malgrath')).toEqual([1]);
    expect(open([], 'boss_malgrath', 'veteran')).toEqual([1]);
    expect(open(mod, 'boss_malgrath', 'veteran')).toEqual([1, 2]);
    expect(open(mod, 'fw_mb_dornenkoenigin', 'veteran')).toEqual([2]);
    // on every difficulty below the last one, every warden and every boss has something to show — also those who learn
    // nothing on Veteran
    for (const def of DB.enemies.all()) {
      if (!isBossDef(def) || def.id.startsWith('t_')) continue;
      const steps = [...new Set(def.attacks.map((a) => a.minDifficulty ?? 0).filter((m) => m > 0))].sort();
      expect(steps.length, def.id).toBeGreaterThan(0);
      expect(open(mod, def.id), def.id).toEqual([steps[0]]);
    }
    // the wolf's or the thornling's Veteran attack stays where it is
    const common = DB.enemies.all().find((e) => !isBossDef(e) && e.region === 'fluesterwald' && e.attacks.some((a) => a.minDifficulty === 1))!;
    expect(open(mod, common.id)).toEqual([]);
  });

  it('Entsiegelte Macht: they also attack 15 % more often, so it counts where every attack is open already', () => {
    const pace = (mods: string[], id: string): number => spawn(run(mods, 'verdammnis').w, id).stats[S.attackSpeed];
    const mod = ['mod_entsiegelte_macht'];
    const base = run([], 'verdammnis').w.modifiers.some((m) => mod.includes(m.def.id)) ? 0.15 : 0;
    expect(pace(mod, 'fw_mb_hohler_ritter')).toBeCloseTo(0.15, 6);
    expect(pace(mod, 'boss_waldhueter')).toBeCloseTo(0.15, 6);
    expect(pace([], 'boss_waldhueter')).toBeCloseTo(base, 6);
    expect(pace(mod, 'fw_moderwolf')).toBeCloseTo(0, 6);
  });
});
