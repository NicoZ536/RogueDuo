import { describe, expect, it } from 'vitest';
import { DB, drain, loadout, mkLab, mkSim, place, stepN, stepSec } from './helpers';
import type { BossDef, EnemyDef } from '../../../src/data/types';
import { EntFlag, createSnapshot } from '../../../src/sim/api';
import { dealDamage } from '../../../src/sim/combat/damage';
import { HF } from '../../../src/sim/combat/flags';
import { applyStatusId, refreshStats } from '../../../src/sim/combat/status';
import { S } from '../../../src/sim/core/stats';
import { aiApproach, aiTryAttack, registerAiArchetype, registerAttackPattern } from '../../../src/sim/enemies/ai';
import { registerBossMechanic } from '../../../src/sim/enemies/boss';
import { registerEliteAffixScript } from '../../../src/sim/enemies/elite';
import { enemyHitCircle, enemyTelegraph } from '../../../src/sim/enemies/patterns';
import { ELITE_DMG_MUL, ELITE_HP_MUL, NORMAL_HP_MUL, TWO_PLAYER_HP_MUL, enemyDmgLevelMul, enemyHpLevelMul, scaledEnemyHp } from '../../../src/sim/enemies/scaling';
import { spawnEnemy } from '../../../src/sim/enemies/spawn';

describe('scaling', () => {
  it('scales hp / damage by level, difficulty, player count and elite status', () => {
    const def = DB.enemies.get('core_husk') as EnemyDef;
    expect(enemyHpLevelMul(1)).toBe(1);
    expect(enemyDmgLevelMul(1)).toBe(1);
    expect(enemyHpLevelMul(10)).toBeCloseTo(2.44 * Math.pow(1.022, 9));
    expect(enemyHpLevelMul(60)).toBeGreaterThan(34);
    expect(enemyHpLevelMul(60)).toBeLessThan(42);
    expect(enemyDmgLevelMul(60)).toBeGreaterThan(20);
    expect(enemyDmgLevelMul(60)).toBeLessThan(25);
    expect(scaledEnemyHp(def, 1, null, 1, false)).toBe(Math.round(def.hp * NORMAL_HP_MUL));
    expect(scaledEnemyHp(def, 1, null, 2, false)).toBe(Math.round(def.hp * NORMAL_HP_MUL * TWO_PLAYER_HP_MUL));
    expect(scaledEnemyHp(def, 1, { enemyHp: 1.5 } as never, 1, true)).toBe(Math.round(def.hp * 1.5 * ELITE_HP_MUL));
  });

  it('spawned enemies carry the scaled stats (2 players → ×1.6 hp)', () => {
    const def = DB.enemies.get('core_husk') as EnemyDef;
    const solo = mkLab([loadout('vernichter')]);
    const duo = mkLab([loadout('vernichter'), loadout('arkanistin')]);
    const a = spawnEnemy(solo.world, 'core_husk', 10, 5, { level: 10 })!;
    const b = spawnEnemy(duo.world, 'core_husk', 10, 5, { level: 10 })!;
    const elite = spawnEnemy(solo.world, 'core_husk', 12, 5, { level: 10, elite: true })!;
    expect(a.maxHp).toBe(Math.round(def.hp * NORMAL_HP_MUL * enemyHpLevelMul(10)));
    expect(b.maxHp).toBe(Math.round(def.hp * NORMAL_HP_MUL * enemyHpLevelMul(10) * 1.6));
    expect(a.stats[S.weaponDamage]).toBeCloseTo(def.damage * enemyDmgLevelMul(10));
    expect(elite.maxHp).toBe(Math.round(def.hp * enemyHpLevelMul(10) * ELITE_HP_MUL));
    expect(elite.stats[S.weaponDamage]).toBeCloseTo(def.damage * enemyDmgLevelMul(10) * ELITE_DMG_MUL);
    expect(elite.flags & EntFlag.Elite).toBeTruthy();
    expect(a.stats[S.res_shadow]).toBeCloseTo(0.25);
    expect(spawnEnemy(solo.world, 'no_such_enemy', 5, 5)).toBeNull();
  });
});

describe('built-in AI', () => {
  it('chaser walks to the player, telegraphs its melee arc and hits', () => {
    const sim = mkSim([loadout('vernichter')]);
    sim.enterTraining();
    sim.command(0, { c: 'training', action: 'clear' });
    const w = sim.world;
    const p = place(sim, 0, 8, 9);
    p.base.add[S.dodge] = 0;
    refreshStats(p);
    const e = spawnEnemy(w, 'core_husk', 16, 9, { spawnDelay: 0.3 })!;
    const snap = createSnapshot();
    sim.writeSnapshot(snap);
    expect(snap.ents.find((x) => x.id === e.id)!.flags & EntFlag.Spawning).toBeTruthy();
    drain(sim);
    stepSec(sim, 4);
    expect(e.x).toBeLessThan(10.5);
    const ev = drain(sim);
    const tele = ev.filter((x) => x.t === 'telegraph');
    expect(tele.length).toBeGreaterThan(0);
    expect(tele[0]).toMatchObject({ hostile: true, shape: { k: 'cone' } });
    expect(ev.some((x) => x.t === 'telegraphEnd')).toBe(true);
    expect(ev.some((x) => x.t === 'damage' && x.target === p.id && x.source === e.id)).toBe(true);
    expect(p.hp).toBeLessThan(p.maxHp);
  });

  it('kiter keeps its distance and shoots projectiles', () => {
    const sim = mkSim([loadout('vernichter')]);
    sim.enterTraining();
    sim.command(0, { c: 'training', action: 'clear' });
    const w = sim.world;
    const p = place(sim, 0, 8, 9);
    const e = spawnEnemy(w, 'core_spitter', 10, 9, { spawnDelay: 0 })!;
    let shots = 0;
    for (let i = 0; i < 360; i++) {
      sim.step();
      shots = Math.max(shots, w.projectiles.length);
    }
    const d = Math.hypot(e.x - p.x, e.y - p.y);
    expect(d).toBeGreaterThan(4);
    expect(shots).toBeGreaterThan(0);
    expect(drain(sim).some((x) => x.t === 'damage' && x.target === p.id && x.dtype === 'shadow')).toBe(true);
  });

  it('hard CC interrupts a windup and removes the telegraph; enemies navigate around walls', () => {
    const sim = mkSim([loadout('vernichter')]);
    sim.enterTraining();
    sim.command(0, { c: 'training', action: 'clear' });
    const w = sim.world;
    const p = place(sim, 0, 8, 9);
    const e = spawnEnemy(w, 'core_husk', 9.2, 9, { spawnDelay: 0 })!;
    let guard = 0;
    while (e.ai!.state !== 1 && guard++ < 200) sim.step();
    expect(e.ai!.state).toBe(1);
    const hp = p.hp;
    drain(sim);
    applyStatusId(w, e, 'stun', 1, 1);
    stepN(sim, 3);
    expect(e.ai!.state).toBe(0);
    expect(drain(sim).some((x) => x.t === 'telegraphEnd')).toBe(true);
    stepN(sim, 30);
    expect(p.hp).toBe(hp);
    // navigation: the hall has a pillar at (6, 11); put the player behind it
    const walker = spawnEnemy(w, 'core_husk', 6.5, 14, { spawnDelay: 0 })!;
    place(sim, 0, 6.5, 8.5);
    stepSec(sim, 4);
    expect(Math.hypot(walker.x - 6.5, walker.y - 8.5)).toBeLessThan(2.5);
  });
});

describe('extension registries', () => {
  it('custom archetypes, attack patterns and elite affix scripts are driven by the engine', () => {
    let fired = 0;
    let affixTicks = 0;
    let affixDeath = 0;
    registerAiArchetype('t_arch', {
      think(c) {
        if (!aiTryAttack(c)) aiApproach(c, 2);
      },
    });
    registerAttackPattern('t_slam', {
      begin(c) {
        enemyTelegraph(c, { k: 'circle', r: 3 }, c.e.x, c.e.y, 0, c.atk.windup);
      },
      fire(c) {
        fired++;
        enemyHitCircle(c, c.e.x, c.e.y, c.p('radius', 3));
      },
    });
    registerEliteAffixScript('t_affix_script', {
      tick() {
        affixTicks++;
      },
      onDeath() {
        affixDeath++;
      },
    });
    DB.eliteAffixes.add({ id: 't_affix', name: 'Testaffix', desc: '', color: '#ffffff', hpMul: 2, dmgMul: 3, script: 't_affix_script' });
    DB.enemies.add({
      id: 't_slammer',
      name: 'Testschläger',
      region: 'any',
      category: 'brute',
      desc: '',
      weakness: '',
      model: 'x',
      scale: 1,
      radius: 0.6,
      hp: 100,
      damage: 10,
      speed: 3,
      armor: 0,
      xp: 5,
      threat: 2,
      ai: { archetype: 't_arch' as never },
      attacks: [{ id: 't_slam_atk', pattern: 't_slam', cooldown: 2, range: [0, 2.5], windup: 0.4, recover: 0.3, dmg: 2, dtype: 'physical', params: { radius: 3 }, anim: 'attack_heavy', status: { id: 'slow', chance: 1 } }],
    });
    const sim = mkSim([loadout('vernichter')]);
    sim.enterTraining();
    sim.command(0, { c: 'training', action: 'clear' });
    const w = sim.world;
    const p = place(sim, 0, 8, 9);
    p.base.add[S.armor] = 0;
    p.base.add[S.dodge] = 0;
    refreshStats(p);
    const e = spawnEnemy(w, 't_slammer', 12, 9, { spawnDelay: 0, affixes: ['t_affix'] })!;
    expect(e.elite).toBe(true);
    expect(e.maxHp).toBe(100 * ELITE_HP_MUL * 2);
    const snap = createSnapshot();
    sim.writeSnapshot(snap);
    expect(snap.ents.find((x) => x.id === e.id)!.extra).toBe(1 << DB.eliteAffixes.index('t_affix'));
    stepSec(sim, 3);
    expect(fired).toBeGreaterThan(0);
    expect(affixTicks).toBeGreaterThan(100);
    // 10 damage × 2 (attack) × 1.25 (elite) × 3 (affix)
    expect(drain(sim).some((x) => x.t === 'damage' && x.target === p.id && Math.abs(x.amount - 75) < 0.01)).toBe(true);
    expect(p.debuffMask).not.toBe(0);
    dealDamage(w, p, e, 1e9, 0, HF.NoCrit, null, null);
    expect(affixDeath).toBe(1);
  });

  it('bosses switch phases by hp, run mechanics and maintain the boss bar', () => {
    const log: string[] = [];
    registerBossMechanic('t_mech', { onEnter: (c) => log.push(`enter${c.phaseIndex}`), tick: () => undefined, onLeave: (c) => log.push(`leave${c.phaseIndex}`) });
    const boss: BossDef = {
      id: 'boss_test',
      name: 'Testboss',
      title: 'Der Geprüfte',
      region: 'any',
      category: 'boss',
      desc: '',
      weakness: '',
      model: 'x',
      scale: 2,
      radius: 1.2,
      hp: 5000,
      damage: 20,
      speed: 2,
      armor: 0,
      xp: 100,
      threat: 20,
      ai: { archetype: 'chaser' },
      attacks: [
        { id: 'b_a', pattern: 'melee_arc', cooldown: 2, range: [0, 2.5], windup: 0.5, recover: 0.5, dmg: 1, dtype: 'physical', params: {}, anim: 'attack1' },
        { id: 'b_b', pattern: 'shot', cooldown: 2, range: [0, 12], windup: 0.5, recover: 0.5, dmg: 1, dtype: 'shadow', params: {}, anim: 'shoot', proj: 'enemy_bolt' },
      ],
      phases: [
        { name: 'Erwachen', hpBelow: 1, attacks: ['b_a'], mechanics: ['t_mech'] },
        { name: 'Zorn', hpBelow: 0.5, attacks: ['b_b'], mechanics: ['t_mech'], dmgMul: 2, onEnter: { announce: 'Der Boss tobt!', duration: 1 } },
      ],
      arena: 'none',
      trophy: 'x',
      lore: '',
    };
    DB.enemies.add(boss);
    const sim = mkSim([loadout('vernichter')]);
    sim.enterTraining();
    sim.command(0, { c: 'training', action: 'clear' });
    const w = sim.world;
    const p = place(sim, 0, 5, 9);
    const b = spawnEnemy(w, 'boss_test', 16, 9, { spawnDelay: 0 })!;
    stepN(sim, 3);
    expect(sim.run.boss).toMatchObject({ def: 'boss_test', name: 'Testboss', phase: 0, phaseCount: 2, phaseName: 'Erwachen' });
    const snap = createSnapshot();
    sim.writeSnapshot(snap);
    expect(snap.bossHp).toBeCloseTo(1);
    const dmg0 = b.stats[S.weaponDamage];
    dealDamage(w, p, b, b.maxHp * 0.6, 0, HF.NoCrit | HF.True, null, null);
    drain(sim);
    stepN(sim, 2);
    expect(sim.run.boss).toMatchObject({ phase: 1, phaseName: 'Zorn' });
    expect(log).toEqual(['enter0', 'leave0', 'enter1']);
    const ev = drain(sim);
    expect(ev.some((x) => x.t === 'bossPhase' && x.phase === 1)).toBe(true);
    expect(ev.some((x) => x.t === 'announce' && x.text === 'Der Boss tobt!')).toBe(true);
    expect(b.invulnT).toBeGreaterThan(0.5); // transition protection
    refreshStats(b);
    expect(b.stats[S.weaponDamage] * (1 + b.statAdd[S.power]) * b.statMul[S.power]).toBeCloseTo(dmg0 * 2);
    sim.writeSnapshot(snap);
    expect(snap.bossHp).toBeCloseTo(0.5); // a hit never reaches past the threshold of the next phase
    // phase 2 only uses the shot
    stepSec(sim, 4);
    expect(drain(sim).some((x) => x.t === 'damage' && x.dtype === 'shadow')).toBe(true);
    b.invulnT = 0;
    dealDamage(w, p, b, 1e9, 0, HF.NoCrit | HF.True, null, null);
    stepN(sim, 2);
    expect(sim.run.boss).toBeNull();
    expect(log[log.length - 1]).toBe('leave1');
    expect(w.counters.bossKilled).toBe('boss_test');
  });
});
