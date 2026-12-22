import { describe, expect, it } from 'vitest';
import { Btn, DB, campaign, drain, loadout, mkSim, setInput, stepN, stepSec } from './helpers';
import type { ExpeditionSetup } from '../../../src/sim/api';
import { dealDamage } from '../../../src/sim/combat/damage';
import { HF } from '../../../src/sim/combat/flags';
import { TEAM_ENEMY } from '../../../src/sim/core/entities';
import { registerScene, type Scene } from '../../../src/sim/scenes/scene';
import { BasicArenaScene } from '../../../src/sim/scenes/arena';
import type { GameSimImpl } from '../../../src/sim';

const SETUP: ExpeditionSetup = { regionId: 'fluesterwald', expeditionId: 'free', difficulty: 'wanderer', modifiers: [], seed: 5, ngPlus: false };
const enemies = (sim: GameSimImpl) => sim.world.actors.filter((a) => a.team === TEAM_ENEMY && a.alive);

describe('hub', () => {
  it('starts in the refuge (size grows with the hub levels) in idle phase with both players placed', () => {
    const sim = mkSim([loadout('vernichter'), loadout('arkanistin')], 1, campaign({ hubLevels: { smith: 2 } }));
    expect(sim.run.scene).toBe('hub');
    expect(sim.run.phase).toBe('idle');
    expect([sim.layout.w, sim.layout.h]).toEqual([40, 28]); // base size; grows with the sum of all building levels (world/hub_layout)
    expect(sim.layout.hubLevels).toEqual({ smith: 2 });
    expect(sim.run.players.map((p) => p?.classId)).toEqual(['vernichter', 'arkanistin']);
    expect(drain(sim).some((e) => e.t === 'room')).toBe(true);
    const a = sim.world.players[0]!.actor;
    setInput(sim, 0, 1, 0, 0);
    stepSec(sim, 0.5);
    expect(a.x).toBeGreaterThan(sim.layout.spawns[0].x + 2);
  });
});

describe('training', () => {
  it('builds a 26×18 hall with dummies and tracks dps', () => {
    const sim = mkSim();
    sim.enterTraining();
    expect(sim.run.scene).toBe('training');
    expect([sim.layout.w, sim.layout.h]).toEqual([26, 18]);
    expect(sim.run.training).toEqual({ dps: 0, total: 0, time: 0, ai: true, god: false });
    const dummies = enemies(sim);
    expect(dummies.length).toBe(3);
    expect(sim.run.enemiesLeft).toBe(0); // dummies are not enemies to clear
    const p = sim.world.players[0]!.actor;
    for (let i = 0; i < 180; i++) {
      if (i % 30 === 0) dealDamage(sim.world, p, dummies[0], 100, 0, HF.NoCrit, null, null);
      sim.step();
    }
    expect(sim.run.training!.total).toBeGreaterThanOrEqual(600 - 1);
    expect(sim.run.training!.dps).toBeGreaterThan(100);
    // dummies never die and recover
    dealDamage(sim.world, p, dummies[0], 1e12, 0, HF.NoCrit, null, null);
    expect(dummies[0].alive).toBe(true);
    stepSec(sim, 3.2);
    expect(dummies[0].hp).toBe(dummies[0].maxHp);
  });

  it('handles the training commands', () => {
    const sim = mkSim();
    sim.enterTraining();
    sim.command(0, { c: 'training', action: 'spawn', arg: 'core_husk' });
    sim.command(0, { c: 'training', action: 'spawn', arg: 'dummy' });
    sim.command(0, { c: 'training', action: 'spawn', arg: 'does_not_exist' });
    expect(enemies(sim).length).toBe(5);
    expect(enemies(sim).filter((e) => e.enemyDef?.id === 'core_husk').length).toBe(1);
    sim.command(0, { c: 'training', action: 'toggleAi' });
    expect(sim.run.training!.ai).toBe(false);
    const husk = enemies(sim).find((e) => e.enemyDef?.id === 'core_husk')!;
    const hx = husk.x;
    stepSec(sim, 1.5);
    expect(husk.x).toBe(hx); // brain off
    sim.command(0, { c: 'training', action: 'toggleAi' });
    stepSec(sim, 1.5);
    expect(husk.x !== hx || husk.y !== sim.world.players[0]!.actor.y).toBe(true);
    sim.command(0, { c: 'training', action: 'godmode' });
    expect(sim.run.training!.god).toBe(true);
    const p = sim.world.players[0]!.actor;
    stepN(sim, 1);
    expect(dealDamage(sim.world, husk, p, 50, 0, HF.NoCrit, null, null)).toBe(0);
    sim.command(0, { c: 'training', action: 'godmode' });
    stepN(sim, 1);
    expect(dealDamage(sim.world, husk, p, 50, 0, HF.NoCrit | HF.Unavoidable, null, null)).toBeGreaterThan(0);
    sim.command(0, { c: 'training', action: 'clear' });
    expect(enemies(sim).length).toBe(0);
    sim.command(0, { c: 'training', action: 'reset' });
    expect(enemies(sim).length).toBe(3);
    expect(p.hp).toBe(p.maxHp);
    expect(sim.run.training).toMatchObject({ dps: 0, total: 0 });
    // leaving the hall restores normal rules
    sim.enterHub();
    expect(sim.run.training).toBeNull();
  });
});

describe('basic arena expedition', () => {
  it('runs intro → 3 waves → cleared → results with a summary, then returns to the hub', () => {
    const sim = mkSim([loadout('vernichter', { level: 20 })]);
    sim.startExpedition(SETUP);
    const w = sim.world;
    expect(sim.run.phase).toBe('intro');
    expect(sim.run.expedition).toMatchObject({ roomIndex: 0, roomType: 'combat', rewardMul: 1, shards: 0 });
    expect([sim.layout.w, sim.layout.h, sim.layout.scene]).toEqual([30, 20, 'fluesterwald']);
    expect(sim.setLoadout(0, loadout('vernichter'))).toBe(false); // locked during the run
    const p = w.players[0]!.actor;
    p.godmode = true;
    w.rules.godmode = true;
    const waves: number[] = [];
    let guard = 0;
    while (sim.run.phase !== 'results' && guard++ < 60 * 120) {
      sim.step();
      // execute everything that is targetable
      for (const e of enemies(sim)) if (e.targetable) dealDamage(w, p, e, 1e9, 0, HF.NoCrit, null, null);
      if (waves[waves.length - 1] !== sim.run.wave) waves.push(sim.run.wave);
    }
    expect(sim.run.phase).toBe('results');
    expect(waves).toEqual([0, 1, 2, 3]);
    const s = sim.run.summary!;
    expect(s.success).toBe(true);
    expect(s.kills).toBe(5 + 7 + 9);
    expect(s.elites).toBe(1);
    expect(s.players[0]).toMatchObject({ classId: 'vernichter', downs: 0 });
    expect(s.xp).toBeGreaterThan(0);
    const ev = drain(sim);
    expect(ev.filter((e) => e.t === 'wave').map((e) => (e.t === 'wave' ? e.wave : -1))).toEqual([0, 1, 2, 3]);
    expect(ev.some((e) => e.t === 'roomClear')).toBe(true);
    expect(ev.some((e) => e.t === 'runEnd' && e.summary.success)).toBe(true);
    expect(ev.some((e) => e.t === 'grant' && e.source === 'run_end' && (e.xp ?? 0) > 0)).toBe(true);
    expect(ev.some((e) => e.t === 'progress' && e.ev.p === 'expedition' && e.ev.success)).toBe(true);
    expect(ev.filter((e) => e.t === 'progress' && e.ev.p === 'kill').length).toBe(21);
    expect(ev.some((e) => e.t === 'progress' && e.ev.p === 'codex')).toBe(true);
    // no casting on the results screen
    setInput(sim, 0, 0, 0, Btn.Attack);
    stepN(sim, 5);
    expect(drain(sim).some((e) => e.t === 'cast')).toBe(false);
    sim.command(0, { c: 'ready', ready: true });
    expect(sim.run.scene).toBe('hub');
    expect(sim.run.expedition).toBeNull();
    expect(drain(sim).some((e) => e.t === 'toHub')).toBe(true);
  });

  it('abandoning needs every connected player', () => {
    const sim = mkSim([loadout('vernichter'), loadout('arkanistin')]);
    sim.startExpedition(SETUP);
    sim.command(0, { c: 'abandon' });
    expect(sim.run.scene).toBe('fluesterwald');
    sim.command(1, { c: 'abandon' });
    expect(sim.run.scene).toBe('hub');
  });

  it('a partner who leaves for good no longer blocks what the other one agreed to', () => {
    const sim = mkSim([loadout('vernichter'), loadout('arkanistin')]);
    sim.startExpedition(SETUP);
    sim.command(0, { c: 'abandon' });
    stepN(sim, 5);
    expect(sim.run.scene).toBe('fluesterwald');
    expect(sim.run.abandon).toEqual([true, false]);
    sim.setPlayer(1, null);
    stepN(sim, 1);
    expect(sim.run.scene).toBe('hub');

    // the same on the results screen; the vote of the one who left is void for whoever takes the seat
    const two = mkSim([loadout('vernichter'), loadout('arkanistin')]);
    two.startExpedition(SETUP);
    two.command(1, { c: 'abandon' });
    stepN(two, 2);
    two.setPlayer(1, null);
    stepN(two, 2);
    expect(two.run.abandon).toEqual([false, false]);
    two.setPlayer(1, loadout('arkanistin'));
    stepN(two, 2);
    two.world.scene.onAllDown?.();
    expect(two.run.phase).toBe('failed');
    two.command(0, { c: 'ready', ready: true });
    stepN(two, 2);
    expect(two.run.scene).toBe('fluesterwald');
    two.setPlayer(1, null);
    stepN(two, 1);
    expect(two.run.scene).toBe('hub');
  });

  it('applies expedition modifiers to enemies and player builds', () => {
    if (!DB.modifiers.has('ts_mod')) {
      DB.modifiers.add({ id: 'ts_mod', name: 'Test', desc: '', icon: 'curse', risk: 0.25, enemyHpMul: 2, playerBundle: { stats: [{ stat: 'maxHp', op: 'inc', value: -0.5 }] } });
    }
    const plain = mkSim([loadout('vernichter')]);
    plain.startExpedition(SETUP);
    const cursed = mkSim([loadout('vernichter')]);
    cursed.startExpedition({ ...SETUP, modifiers: ['ts_mod', 'unknown_mod'] });
    expect(cursed.run.expedition!.rewardMul).toBeCloseTo(1.25);
    expect(cursed.run.expedition!.modifiers).toEqual(['ts_mod']);
    expect(cursed.world.players[0]!.actor.maxHp).toBeCloseTo(plain.world.players[0]!.actor.maxHp * 0.5);
    stepSec(plain, 2);
    stepSec(cursed, 2);
    expect(enemies(cursed)[0].maxHp).toBe(enemies(plain)[0].maxHp * 2);
  });
});

describe('scene registry', () => {
  it('lets another module replace the expedition scene', () => {
    let entered = 0;
    registerScene('expedition', (host) => {
      const scene: Scene = {
        id: 'custom',
        enter() {
          entered++;
          host.w.setObjective('Eigene Szene');
        },
        step() {},
      };
      return scene;
    });
    const sim = mkSim();
    sim.startExpedition(SETUP);
    expect(entered).toBe(1);
    expect(sim.run.objective).toBe('Eigene Szene');
    registerScene('expedition', (host, arg) => new BasicArenaScene(host, arg as ExpeditionSetup));
  });
});

describe('player management', () => {
  it('adds, removes and reconnects the second player; pause stops the world', () => {
    const sim = mkSim([loadout('vernichter')]);
    expect(sim.run.players[1]).toBeNull();
    sim.setPlayer(1, loadout('arkanistin'));
    expect(sim.run.players[1]).toMatchObject({ classId: 'arkanistin', connected: true });
    expect(sim.hud(1).maxHp).toBeGreaterThan(0);
    sim.setConnected(1, false);
    expect(sim.run.players[1]!.connected).toBe(false);
    setInput(sim, 1, 1, 0, 0);
    const x = sim.world.players[1]!.actor.x;
    stepSec(sim, 0.5);
    expect(sim.world.players[1]!.actor.x).toBeCloseTo(x); // disconnected players do not act
    sim.setConnected(1, true);
    sim.setPlayer(1, null);
    expect(sim.run.players[1]).toBeNull();
    expect(sim.world.players[1]).toBeNull();
    expect(() => sim.setPlayer(1, loadout('vernichter', { classId: 'nope' as never }))).toThrow(/unknown class/);
    const tick = sim.tick;
    const rev = sim.run.rev;
    sim.command(0, { c: 'pause', on: true });
    expect(sim.run.paused).toBe(true);
    expect(sim.run.pauseReason).toBe('menu');
    expect(sim.run.rev).toBeGreaterThan(rev);
    stepN(sim, 10);
    expect(sim.tick).toBe(tick);
    sim.setPaused(false, '');
    stepN(sim, 10);
    expect(sim.tick).toBe(tick + 10);
  });

  it('setLoadout recompiles the build outside of combat and setCampaign pushes hub bonuses', () => {
    const sim = mkSim([loadout('vernichter', { level: 5 })]);
    const a = sim.world.players[0]!.actor;
    const hp5 = a.maxHp;
    expect(sim.setLoadout(0, loadout('vernichter', { level: 30 }))).toBe(true);
    expect(a.maxHp).toBeGreaterThan(hp5);
    expect(sim.run.players[0]!.level).toBe(30);
    expect(sim.setLoadout(0, loadout('arkanistin'))).toBe(true); // class switch in the hub
    expect(sim.hud(0).slots[1].ability).toBe('ar_feuerball');
    expect(sim.setLoadout(0, loadout('vernichter', { classId: 'nope' as never }))).toBe(false);
    const rev = sim.run.rev;
    sim.setCampaign(campaign({ hubLevels: { smith: 3 } }));
    expect(sim.layout.hubLevels).toEqual({ smith: 3 });
    expect(sim.run.rev).toBeGreaterThan(rev);
  });
});
