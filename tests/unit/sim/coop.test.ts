import { describe, expect, it } from 'vitest';
import { Btn, DB, campaign, drain, loadout, mkLab, mkSim, place, setInput, soulActUnlocks, stepN, stepSec, target } from './helpers';
import type { ExpeditionSetup, SimEvent } from '../../../src/sim/api';
import { dealDamage } from '../../../src/sim/combat/damage';
import { HF } from '../../../src/sim/combat/flags';
import { hasStatus, refreshStats } from '../../../src/sim/combat/status';
import { BLEED_OUT_TIME, START_REVIVE_TOKENS } from '../../../src/sim/coop/revive';
import { DTYPE_INDEX, S } from '../../../src/sim/core/stats';
import type { Actor } from '../../../src/sim/core/entities';
import type { GameSimImpl } from '../../../src/sim';

const SETUP: ExpeditionSetup = { regionId: 'fluesterwald', expeditionId: 'free', difficulty: 'wanderer', modifiers: [], seed: 99, ngPlus: false };
const kill = (sim: GameSimImpl, a: Actor): void => {
  a.invulnT = 0;
  dealDamage(sim.world, null, a, 1e9, DTYPE_INDEX.physical, HF.True | HF.Unavoidable, null, null);
};

function arena(two = true, soulAct = 'seelenstoss'): GameSimImpl {
  // the five non-starter soul acts need their pact node (SoulActDef.unlockNode)
  const sim = mkSim(two ? [loadout('vernichter', { soulAct }), loadout('arkanistin', { soulAct })] : [loadout('vernichter', { soulAct })], 1234, campaign({ coopTalents: soulActUnlocks() }));
  sim.startExpedition(SETUP);
  sim.world.rules.aiEnabled = false; // the arena waves must not interfere with the scripted scenario
  drain(sim);
  return sim;
}

describe('soul energy and soul acts', () => {
  it('kills fill the shared soul energy (mirrored into RunState)', () => {
    const sim = mkLab([loadout('vernichter'), loadout('arkanistin')]);
    const w = sim.world;
    const p = place(sim, 0, 10, 9);
    for (let i = 0; i < 5; i++) {
      const e = target(w, 12, 9, 'core_husk');
      dealDamage(w, p, e, 1e9, 0, HF.NoCrit, null, null);
    }
    expect(w.soulEnergy).toBeCloseTo(10);
    const elite = target(w, 12, 9, 'core_husk', { elite: true });
    dealDamage(w, p, elite, 1e9, 0, HF.NoCrit, null, null);
    expect(w.soulEnergy).toBeCloseTo(18);
    stepN(sim, 2);
    expect(sim.run.soulEnergy).toBe(18);
    const snap = { tick: 0, time: 0, roomId: 0, count: 0, ents: [], playerEnt: [0, 0] as [number, number], ackSeq: [0, 0] as [number, number], soulEnergy: 0, bossHp: -1 };
    sim.writeSnapshot(snap);
    expect(snap.soulEnergy).toBeCloseTo(w.soulEnergy);
  });

  it('a soul act costs energy, has a cooldown and needs enough energy', () => {
    const sim = mkLab([loadout('vernichter'), loadout('arkanistin')]);
    const w = sim.world;
    const p = place(sim, 0, 10, 9);
    place(sim, 1, 20, 12);
    const e = target(w, 12, 9, 'core_husk');
    const def = DB.soulActs.get('seelenstoss');
    w.soulEnergy = def.cost - 1;
    expect(sim.hud(0).soulActUsable).toBe(false);
    sim.command(0, { c: 'soulAct' });
    expect(drain(sim).some((x) => x.t === 'soulAct')).toBe(false);
    w.soulEnergy = 100;
    expect(sim.hud(0).soulActUsable).toBe(true);
    sim.command(0, { c: 'soulAct' });
    const ev = drain(sim);
    expect(ev.find((x) => x.t === 'soulAct')).toMatchObject({ id: 'seelenstoss', player: 0, resonance: false });
    expect(ev.some((x) => x.t === 'progress' && x.ev.p === 'soulAct' && !x.ev.resonance)).toBe(true);
    expect(w.soulEnergy).toBe(100 - def.cost);
    expect(e.hp).toBeLessThan(e.maxHp);
    expect(sim.hud(0).soulActCd).toBeCloseTo(def.cooldown);
    sim.command(0, { c: 'soulAct' });
    expect(drain(sim).some((x) => x.t === 'soulAct')).toBe(false); // on cooldown
    void p;
  });

  it('resonance: the partner triggering within 2 s gets the amplified effect at half cost', () => {
    const run = (gap: number): { ev: SimEvent[]; energy: number; stunned: boolean; dmg: number } => {
      const sim = mkLab([loadout('vernichter'), loadout('arkanistin')]);
      const w = sim.world;
      const a = place(sim, 0, 10, 9);
      const b = place(sim, 1, 11, 9);
      for (const p of [a, b]) {
        p.base.add[S.weaponDamage] = 100;
        p.base.add[S.critChance] = 0;
        refreshStats(p);
      }
      const e = target(w, 13, 9, 'core_dummy');
      w.soulEnergy = 100;
      sim.command(0, { c: 'soulAct' });
      const first = e.maxHp - e.hp;
      stepSec(sim, gap);
      drain(sim);
      sim.command(1, { c: 'soulAct' });
      return { ev: drain(sim), energy: w.soulEnergy, stunned: hasStatus(e, 'stun'), dmg: e.maxHp - e.hp - first };
    };
    const def = DB.soulActs.get('seelenstoss');
    const inWindow = run(1.5);
    const late = run(2.5);
    expect(inWindow.ev.find((x) => x.t === 'soulAct')).toMatchObject({ player: 1, resonance: true });
    expect(Math.abs(inWindow.energy - (100 - def.cost * 1.5))).toBeLessThan(1.5); // + a little proximity gain
    expect(inWindow.stunned).toBe(true);
    expect(late.ev.find((x) => x.t === 'soulAct')).toMatchObject({ player: 1, resonance: false });
    expect(Math.abs(late.energy - (100 - def.cost * 2))).toBeLessThan(2);
    expect(late.stunned).toBe(false);
    // resonance: both players release a doubled wave → 4× the single wave
    expect(inWindow.dmg).toBeCloseTo(late.dmg * 4, 0);
  });

  it('every soul act script runs in normal and resonance mode', () => {
    for (const id of ['seelenstoss', 'seelenbarriere', 'synchronschlag', 'seelenuebertragung', 'doppelte_explosion', 'vereinte_macht']) {
      const sim = mkLab([loadout('vernichter', { soulAct: id }), loadout('arkanistin', { soulAct: id })], 1234, campaign({ coopTalents: soulActUnlocks() }));
      const w = sim.world;
      const a = place(sim, 0, 10, 9);
      const b = place(sim, 1, 11, 9);
      a.hp = a.maxHp * 0.5;
      b.hp = b.maxHp * 0.5;
      const e = target(w, 12.5, 9, 'core_dummy');
      w.soulEnergy = 100;
      sim.command(0, { c: 'soulAct' });
      w.soulEnergy = 100;
      sim.command(1, { c: 'soulAct' });
      const ev = drain(sim).filter((x) => x.t === 'soulAct');
      expect(ev.length, id).toBe(2);
      expect(ev[1], id).toMatchObject({ resonance: true });
      stepSec(sim, 0.5);
      const acted = e.hp < e.maxHp || a.shield > 0 || a.hp !== a.maxHp * 0.5 || a.buffCount > 0;
      expect(acted, id).toBe(true);
    }
  });
});

describe('downed and revive', () => {
  it('downed → partner channels 3 s within 2 m → revived with 40 % hp, 2 s invulnerable, one token used', () => {
    const sim = arena();
    const w = sim.world;
    const a = w.players[0]!;
    const b = w.players[1]!;
    expect(w.reviveTokens).toBe(START_REVIVE_TOKENS);
    place(sim, 0, 10, 15);
    place(sim, 1, 11, 15);
    kill(sim, a.actor);
    expect(a.actor.downed).toBe(true);
    expect(sim.hud(0).downedT).toBeCloseTo(BLEED_OUT_TIME);
    expect(drain(sim).some((x) => x.t === 'downed' && x.player === 0)).toBe(true);
    expect(sim.hud(1).interact?.prompt).toBe('Wiederbeleben');
    // downed players crawl slowly and cannot attack
    setInput(sim, 0, -1, 0, Btn.Attack);
    stepSec(sim, 0.5);
    expect(a.actor.x).toBeLessThan(10);
    expect(a.actor.x).toBeGreaterThan(9);
    expect(drain(sim).some((x) => x.t === 'cast' && x.ent === a.actor.id)).toBe(false);
    setInput(sim, 0, 0, 0, 0);
    // partner holds interact, tries to walk away: rooted while channeling
    setInput(sim, 1, 1, 0, Btn.Interact);
    const bx = b.actor.x;
    stepSec(sim, 1.5);
    expect(b.actor.x).toBeCloseTo(bx);
    expect(sim.hud(1).reviveProgress).toBeCloseTo(0.5, 1);
    expect(sim.hud(0).reviveProgress).toBeCloseTo(0.5, 1);
    stepSec(sim, 1.6);
    expect(a.actor.downed).toBe(false);
    expect(a.actor.hp).toBeCloseTo(a.actor.maxHp * 0.4, 0);
    expect(a.actor.invulnT).toBeGreaterThan(1.5);
    expect(w.reviveTokens).toBe(START_REVIVE_TOKENS - 1);
    expect(sim.hud(0).reviveTokens).toBe(START_REVIVE_TOKENS - 1);
    const ev = drain(sim);
    expect(ev.some((x) => x.t === 'revived' && x.player === 0 && x.by === 1)).toBe(true);
    expect(ev.some((x) => x.t === 'progress' && x.ev.p === 'revive')).toBe(true);
    expect(b.revives).toBe(1);
    expect(a.downs).toBe(1);
  });

  it('damage interrupts the revive channel; no tokens means no revive', () => {
    const sim = arena();
    const w = sim.world;
    const a = w.players[0]!;
    const b = w.players[1]!;
    place(sim, 0, 10, 15);
    place(sim, 1, 11, 15);
    kill(sim, a.actor);
    setInput(sim, 1, 0, 0, Btn.Interact);
    stepSec(sim, 2);
    expect(b.reviveProgress).toBeGreaterThan(0.5);
    dealDamage(w, null, b.actor, 5, 0, 0, null, null);
    expect(b.reviveProgress).toBe(0);
    stepSec(sim, 2);
    expect(a.actor.downed).toBe(true); // had to start over
    stepSec(sim, 1.2);
    expect(a.actor.downed).toBe(false);
    // second down without tokens
    w.reviveTokens = 0;
    a.actor.invulnT = 0;
    kill(sim, a.actor);
    stepSec(sim, 4);
    expect(a.actor.downed).toBe(true);
    expect(sim.hud(1).interact?.blocked).toBe('Keine Seelenfunken');
  });

  it('Seelenübertragung revives without a token at the cost of hp', () => {
    const sim = arena(true, 'seelenuebertragung');
    const w = sim.world;
    const a = w.players[0]!;
    const b = w.players[1]!;
    place(sim, 0, 10, 15);
    place(sim, 1, 12, 15);
    w.reviveTokens = 0;
    w.soulEnergy = 100;
    kill(sim, a.actor);
    const hp = b.actor.hp;
    sim.command(1, { c: 'soulAct' });
    expect(a.actor.downed).toBe(false);
    expect(b.actor.hp).toBeCloseTo(hp - b.actor.maxHp * 0.3);
    expect(w.reviveTokens).toBe(0);
  });

  it('bleeding out kills the player; both down → expedition failed with a summary', () => {
    const sim = arena();
    const w = sim.world;
    const a = w.players[0]!;
    const b = w.players[1]!;
    kill(sim, a.actor);
    expect(sim.run.phase).not.toBe('failed');
    stepSec(sim, BLEED_OUT_TIME + 0.5);
    expect(a.dead).toBe(true);
    expect(sim.run.phase).not.toBe('failed'); // the partner still stands
    b.actor.invulnT = 0;
    kill(sim, b.actor);
    expect(sim.run.phase).toBe('failed');
    expect(sim.run.summary?.success).toBe(false);
    const ev = drain(sim);
    expect(ev.some((x) => x.t === 'runEnd' && !x.summary.success)).toBe(true);
    expect(ev.some((x) => x.t === 'progress' && x.ev.p === 'expedition' && !x.ev.success)).toBe(true);
    // both confirm → back to the hub
    sim.command(0, { c: 'ready', ready: true });
    expect(sim.run.scene).not.toBe('hub');
    sim.command(1, { c: 'ready', ready: true });
    expect(sim.run.scene).toBe('hub');
    expect(sim.run.phase).toBe('idle');
    expect(drain(sim).some((x) => x.t === 'toHub')).toBe(true);
    expect(a.actor.downed).toBe(false);
    expect(a.actor.hp).toBe(a.actor.maxHp);
  });

  it('both downed at once fails immediately', () => {
    const sim = arena();
    const w = sim.world;
    kill(sim, w.players[0]!.actor);
    kill(sim, w.players[1]!.actor);
    expect(sim.run.phase).toBe('failed');
  });

  it('solo: one "Letzter Funke" per run, the second down fails the run', () => {
    const sim = arena(false);
    const w = sim.world;
    const a = w.players[0]!;
    kill(sim, a.actor);
    expect(a.actor.downed).toBe(true);
    expect(sim.run.phase).not.toBe('failed');
    expect(drain(sim).some((x) => x.t === 'float' && x.text === 'Letzter Funke')).toBe(true);
    stepSec(sim, 1.6);
    expect(a.actor.downed).toBe(false);
    expect(a.actor.hp).toBeCloseTo(a.actor.maxHp * 0.4, 0);
    a.actor.invulnT = 0;
    kill(sim, a.actor);
    expect(sim.run.phase).toBe('failed');
  });

  it('hub / training: players simply get up again', () => {
    const sim = mkLab([loadout('vernichter')]);
    const a = sim.world.players[0]!;
    kill(sim, a.actor);
    expect(a.actor.downed).toBe(true);
    stepSec(sim, 2.1);
    expect(a.actor.downed).toBe(false);
    expect(a.actor.hp).toBe(a.actor.maxHp);
  });
});
