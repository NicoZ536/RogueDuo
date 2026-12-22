/** Rules that tie combat pacing together: ultimate charge, freezing, percentage damage, stealth openers, silence. */
import { describe, expect, it } from 'vitest';
import { dealDamage, lastHit } from '../../../src/sim/combat/damage';
import { HF } from '../../../src/sim/combat/flags';
import { applyStatusId, hasStatus, pctHpMul, refreshStats, statusStacks } from '../../../src/sim/combat/status';
import type { Actor } from '../../../src/sim/core/entities';
import { DTYPE_INDEX, S } from '../../../src/sim/core/stats';
import { aiAttackAllowed } from '../../../src/sim/enemies/ai';
import { resetPlayerForRoom } from '../../../src/sim/players/player';
import type { EnemyDef } from '../../../src/data/types';
import type { GameSimImpl } from '../../../src/sim';
import { DB, drain, loadout, mkLab, place, stepN, target } from './helpers';

const PHYS = DTYPE_INDEX.physical;
const druid = DB.classes.get('druidin');
const beast = DB.abilities.all().find((a) => a.tags.includes('beast') && a.tags.includes('summon') && a.id.startsWith('dr_'))!;
const SUMMON_SKILLS = [beast.id, ...druid.starterSkills.filter((s) => s !== beast.id)].slice(0, 3) as [string, string, string];

DB.talentTrees.add({
  id: 'cr_tree', name: 'Regeln', desc: '', kind: 'character', pool: 'character',
  nodes: [{
    id: 'cr_opener', name: 'Auftakt', desc: '', icon: 'power', kind: 'passive', maxRank: 1, pos: { x: 0, y: 0 },
    atRank1: { triggers: [{ id: 'cr_opener', on: 'onHit', cond: { selfStatus: 'stealth' }, effects: [{ op: 'damage', coeff: 1, dtype: 'shadow', target: 'target' }] }] },
  }],
});

function lab(classId: 'vernichter' | 'druidin' = 'vernichter', talents: Record<string, number> = {}): { sim: GameSimImpl; p: Actor; e: Actor } {
  const skills = classId === 'druidin' ? { skills: SUMMON_SKILLS } : {};
  const sim = mkLab([loadout(classId, { talents, ...skills })]);
  const p = place(sim, 0, 10, 9);
  p.base.add[S.critChance] = 0;
  p.base.add[S.weaponDamage] = 100;
  refreshStats(p);
  const e = target(sim.world, 13, 9, 'core_dummy');
  refreshStats(e);
  return { sim, p, e };
}

describe('ultimate charge', () => {
  /** Seconds of steady fighting until the bar is full, with `hits` heavy hits per step of 0.25 s. */
  function secondsToFull(hits: number): number {
    const { sim, p, e } = lab();
    const pl = sim.world.players[0]!;
    pl.ultCharge = 0;
    let t = 0;
    while (pl.ultCharge < 100 && t < 300) {
      for (let i = 0; i < hits; i++) dealDamage(sim.world, p, e, 150, PHYS, HF.NoCrit, null, null);
      e.hp = e.maxHp;
      stepN(sim, 15);
      t += 0.25;
    }
    return t;
  }

  it('takes 45 to 60 seconds, no matter how many targets are hit', () => {
    for (const hits of [1, 4, 12]) {
      const s = secondsToFull(hits);
      expect(s, `${hits} hits per step`).toBeGreaterThanOrEqual(45);
      expect(s, `${hits} hits per step`).toBeLessThanOrEqual(60);
    }
  });

  it('is not granted by the ultimate itself', () => {
    const { sim, p, e } = lab();
    const pl = sim.world.players[0]!;
    stepN(sim, 120);
    pl.ultCharge = 0;
    dealDamage(sim.world, p, e, 300, PHYS, HF.NoCrit | HF.Ultimate, null, null);
    expect(pl.ultCharge).toBe(0);
    dealDamage(sim.world, p, e, 300, PHYS, HF.NoCrit | HF.Skill, null, null);
    expect(pl.ultCharge).toBeGreaterThan(0);
  });
});

describe('chill', () => {
  it('freezes a fresh target when five stacks arrive at once', () => {
    const { sim, p, e } = lab();
    applyStatusId(sim.world, e, 'chill', 5, 0, p);
    expect(hasStatus(e, 'freeze')).toBe(true);
    expect(statusStacks(e, 'chill')).toBe(0);
  });
  it('keeps counting stacks below the threshold', () => {
    const { sim, p, e } = lab();
    applyStatusId(sim.world, e, 'chill', 4, 0, p);
    expect(hasStatus(e, 'freeze')).toBe(false);
    applyStatusId(sim.world, e, 'chill', 1, 0, p);
    expect(hasStatus(e, 'freeze')).toBe(true);
  });
});

describe('damage from the target’s max hp', () => {
  function rotTick(power: number): number {
    const { sim, p, e } = lab();
    e.base.add[S.maxHp] = 100000;
    refreshStats(e);
    e.hp = e.maxHp;
    p.base.add[S.weaponDamage] = 1;
    p.base.add[S.power] = power;
    refreshStats(p);
    applyStatusId(sim.world, e, 'soulrot', 1, 0, p);
    const before = e.hp;
    stepN(sim, 62);
    return before - e.hp;
  }
  it('does not grow with the attacker’s bonuses', () => {
    const plain = rotTick(0);
    expect(plain).toBeGreaterThan(900);
    expect(rotTick(3)).toBeLessThan(plain * 1.01);
  });
  it('is reduced on wardens and bosses', () => {
    const { e } = lab();
    expect(pctHpMul(e)).toBe(1);
    e.miniboss = true;
    expect(pctHpMul(e)).toBe(0.25);
    e.boss = true;
    expect(pctHpMul(e)).toBe(0.1);
  });
});

describe('stealth opener', () => {
  it('fires triggers that ask for stealth; their own damage is no second free crit', () => {
    const { sim, p, e } = lab('vernichter', { cr_opener: 1 });
    const w = sim.world;
    applyStatusId(w, p, 'stealth');
    drain(sim);
    dealDamage(w, p, e, 50, PHYS, 0, null, null);
    const hits = drain(sim).filter((ev) => ev.t === 'damage');
    expect(hits.map((h) => (h.t === 'damage' ? h.crit : null)).sort()).toEqual([false, true]);
    expect(hasStatus(p, 'stealth')).toBe(false);

    dealDamage(w, p, e, 50, PHYS, 0, null, null);
    const later = drain(sim).filter((ev) => ev.t === 'damage');
    expect(later).toHaveLength(1);
    expect(later[0].t === 'damage' && later[0].crit).toBe(false);
  });
});

describe('silence on enemies', () => {
  it('leaves only the quickest attack', () => {
    const { sim } = lab();
    const e = target(sim.world, 16, 9, 'core_husk', { noAi: false });
    const base = DB.enemies.get('core_husk');
    const quick = { ...base.attacks[0], id: 'cr_quick', cooldown: 1 };
    const skill = { ...base.attacks[0], id: 'cr_skill', cooldown: 6 };
    const def: EnemyDef = { ...base, attacks: [skill, quick] };
    const ai = e.ai!;
    expect(aiAttackAllowed(sim.world, def, ai, skill)).toBe(true);
    ai.silenced = true;
    expect(aiAttackAllowed(sim.world, def, ai, skill)).toBe(false);
    expect(aiAttackAllowed(sim.world, def, ai, quick)).toBe(true);
  });
  it('follows the status', () => {
    const { sim } = lab();
    sim.command(0, { c: 'training', action: 'toggleAi' });
    const e = target(sim.world, 16, 9, 'core_husk', { noAi: false });
    applyStatusId(sim.world, e, 'silence', 1, 0.5);
    stepN(sim, 2);
    expect(e.ai!.silenced).toBe(true);
    stepN(sim, 40);
    expect(e.ai!.silenced).toBe(false);
  });
});

describe('entering a room', () => {
  it('readies calls for companions, but not other skills', () => {
    const { sim } = lab('druidin');
    const p = sim.world.players[0]!;
    const ready: boolean[] = [];
    for (const s of p.slots) {
      if (!s.ab) continue;
      s.cd = 9;
      s.charges = 0;
    }
    resetPlayerForRoom(sim.world, p);
    let summons = 0;
    for (const s of p.slots) {
      if (!s.ab) continue;
      const summon = s.ab.tags.includes('summon') && !s.ab.tags.includes('ultimate');
      if (summon) summons++;
      ready.push(s.cd === 0 === summon);
    }
    expect(summons).toBeGreaterThan(0);
    expect(ready.every(Boolean)).toBe(true);
  });
});
