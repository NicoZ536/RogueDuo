/** Regression tests of the hardening review: lost loot, stale revive / dash state, leaving and joining partners. */
import { describe, expect, it } from 'vitest';
import { DB } from '../../../../src/data/registry';
import { PickupKind, Tile } from '../../../../src/sim/api';
import { circleBlocked } from '../../../../src/sim/movement';
import { dropPickup } from '../../../../src/sim/interact';
import { playerDowned } from '../../../../src/sim/coop/revive';
import { finishFinale } from '../../../../src/sim/expedition/finale';
import { Bots, Btn, begin, campaign, drain, gotoRoom, loadout, mkSim, place, scene, stepN, stepSec, type ExpeditionScene } from './kit';

const duo = () => mkSim([loadout('vernichter'), loadout('arkanistin')]);

describe('loot is never lost', () => {
  it('collects what still lies around when the room is left', () => {
    const sim = duo();
    const s = begin(sim, {});
    dropPickup(sim.world, PickupKind.Material, 2, 5, 5, -1, null, 'mat_fw_fluesterholz');
    drain(sim);
    for (let i = 0; i < 2; i++) place(sim, i, s.rt.exits[0].x, s.rt.exits[0].y);
    const events = [];
    for (let k = 0; k < 240 && sim.run.expedition!.roomIndex === 0; k++) {
      sim.step();
      events.push(...drain(sim));
    }
    expect(sim.run.expedition!.roomIndex).toBe(1);
    expect(events.some((e) => e.t === 'grant' && e.materials?.mat_fw_fluesterholz === 2)).toBe(true);
  });

  it('valuables do not fade, orbs do; a successful run collects the rest before the summary', () => {
    const sim = mkSim();
    const s: ExpeditionScene = begin(sim, {});
    const w = sim.world;
    const gold = dropPickup(w, PickupKind.Gold, 40, 5, 5);
    const orb = dropPickup(w, PickupKind.HealthOrb, 0.1, 5, 5);
    place(sim, 0, w.layout.tags.center.x, w.layout.tags.center.y);
    stepSec(sim, 61);
    expect(gold.active).toBe(true);
    expect(orb.active).toBe(false);
    s.finish(true);
    expect(gold.active).toBe(false);
    expect(sim.run.summary!.gold).toBeGreaterThanOrEqual(40);
  });
});

describe('downed state', () => {
  it('going down in the middle of a leap lands the player', () => {
    const sim = duo();
    begin(sim, {});
    const p = sim.world.players[0]!;
    p.dashT = 0.2;
    p.dashDur = 0.4;
    p.dashLeap = true;
    stepN(sim, 3);
    expect(p.actor.z).toBeGreaterThan(0);
    playerDowned(sim.world, p);
    expect(p.actor.z).toBe(0);
    expect(p.dashT).toBe(0);
  });

  it('a room change ends a leap', () => {
    const sim = duo();
    const s = begin(sim, {});
    for (let i = 0; i < 2; i++) place(sim, i, s.rt.exits[0].x, s.rt.exits[0].y);
    stepN(sim, 58);
    const a = sim.world.players[0]!;
    a.actor.z = 1.2;
    a.dashT = 0.3;
    a.dashDur = 0.4;
    a.dashVx = a.dashVy = 0;
    a.dashLeap = true;
    for (let k = 0; k < 30 && sim.run.expedition!.roomIndex === 0; k++) stepN(sim, 1);
    expect(sim.run.expedition!.roomIndex).toBe(1);
    expect(a.actor.z).toBe(0);
    expect(a.dashT).toBe(0);
  });

  it('the bleed-out continues when the reviver loses the connection, and the last spark helps', () => {
    const sim = duo();
    begin(sim, {});
    const w = sim.world;
    const [a, b] = [w.players[0]!, w.players[1]!];
    place(sim, 0, w.layout.tags.center.x, w.layout.tags.center.y);
    place(sim, 1, w.layout.tags.center.x + 1, w.layout.tags.center.y);
    playerDowned(w, a);
    sim.setInput(1, { seq: 1, mx: 0, my: 0, buttons: Btn.Interact, ax: 0, ay: 0 });
    stepN(sim, 30);
    expect(b.reviveTarget).toBe(0);
    sim.setConnected(1, false);
    stepSec(sim, 3);
    expect(b.reviveTarget).toBe(-1);
    expect(a.up).toBe(true); // solo rules: Letzter Funke
  });

  it('a bled-out player whose partner leaves does not wait forever', () => {
    const sim = duo();
    begin(sim, {});
    const w = sim.world;
    playerDowned(w, w.players[0]!);
    w.lastSparksUsed = 99;
    stepSec(sim, 31);
    expect(w.players[0]!.dead).toBe(true);
    expect(sim.run.phase).not.toBe('failed');
    sim.setPlayer(1, null);
    stepN(sim, 2);
    expect(sim.run.phase).toBe('failed');
  });
});

describe('puzzle rooms', () => {
  it.each(['plates', 'barrier'])('%s: the survivor of a bled-out partner gets the solo rules', (variant) => {
    const sim = duo();
    begin(sim, {});
    const s = gotoRoom(sim, 'puzzle', { variant });
    const w = sim.world;
    stepN(sim, 2);
    expect(s.it('plate1')!.usable).toBe(false);
    playerDowned(w, w.players[1]!);
    w.players[1]!.dead = true;
    stepN(sim, 2);
    expect(scene(sim).it('plate1')!.usable).toBe(true);
  });
});

describe('joining partner', () => {
  it('never appears inside a wall', () => {
    const sim = mkSim();
    begin(sim, {});
    const w = sim.world;
    const l = w.layout;
    // a floor cell with a wall to its right
    let at: { x: number; y: number } | null = null;
    for (let y = 2; y < l.h - 2 && !at; y++) {
      for (let x = 2; x < l.w - 3 && !at; x++) if (l.tiles[y * l.w + x] === Tile.Floor && l.tiles[y * l.w + x + 1] === Tile.Wall) at = { x: x + 0.5, y: y + 0.5 };
    }
    expect(at).not.toBeNull();
    place(sim, 0, at!.x, at!.y);
    sim.setPlayer(1, loadout('arkanistin'));
    const b = w.players[1]!.actor;
    expect(circleBlocked(l, b.x, b.y, b.radius * 0.9, false)).toBe(false);
  });
});


describe('finale', () => {
  const end = (flags: string[]): string[] => {
    const sim = mkSim([loadout()], 99, campaign({ flags }));
    const s = begin(sim, {});
    s.expedition = { ...s.expedition!, outroCutscene: 'cs_fw_exp1_outro', outroVariants: [{ flag: 'ending_siegel', cutscene: 'cs_ending_siegel' }], epilogueCutscene: 'cs_epilog' };
    const bots = new Bots(sim);
    finishFinale(s);
    bots.run(() => sim.run.phase === 'results', 300, 'results');
    const played = bots.events.flatMap((e) => (e.t === 'cutscene' ? [e.id] : []));
    expect(sim.run.phase).toBe('results');
    return played;
  };
  it('plays outro, the ending that was chosen and the epilogue — in this order, on the first completion only', () => {
    expect(end(['ending_siegel'])).toEqual(['cs_fw_exp1_outro', 'cs_ending_siegel', 'cs_epilog']);
    expect(end([])).toEqual(['cs_fw_exp1_outro', 'cs_epilog']);
    expect(end(['ending_siegel', 'exp_fw_exp1_done'])).toEqual([]);
  });
});

describe('scene changes', () => {
  it('the clock restarts: cooldown stamps of the last scene do not block the next one', () => {
    const sim = duo();
    begin(sim, {});
    const w = sim.world;
    const a = w.players[0]!.actor;
    stepSec(sim, 30);
    a.ixReady = new Float32Array(16).fill(w.time + 5);
    a.syncReadyAt = a.tetherRootAt = w.time + 5;
    a.zoneHealAt0 = a.zoneHealAt1 = a.lastDamagedT = a.syncT = w.time;
    sim.enterHub();
    expect(w.time).toBeLessThan(1);
    expect(Math.max(...a.ixReady)).toBe(0);
    for (const t of [a.syncReadyAt, a.tetherRootAt, a.zoneHealAt0, a.zoneHealAt1, a.lastDamagedT, a.syncT]) expect(t).toBeLessThanOrEqual(0);
  });

  it('the benchmark starts with upright players without boons', () => {
    const sim = duo();
    begin(sim, {});
    const p = sim.world.players[0]!;
    p.boons = { [DB.boons.all()[0].id]: 1 };
    playerDowned(sim.world, p);
    sim.enterBenchmark(1);
    expect(p.up).toBe(true);
    expect(p.actor.downed).toBe(false);
    expect(p.boons).toEqual({});
  });

  it('an interact tap behind the pause menu does nothing after resuming', () => {
    const sim = mkSim();
    sim.setPaused(true, 'menu');
    sim.command(0, { c: 'interact' });
    expect(sim.world.players[0]!.interactPressed).toBe(false);
    sim.setPaused(false, '');
    sim.command(0, { c: 'interact' });
    expect(sim.world.players[0]!.interactPressed).toBe(true);
  });
});
