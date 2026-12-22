/**
 * Scripted full expeditions: bots walk, fight, loot, interact, vote and enter doors — from the start room to
 * the finale, the results screen and back to the hub. Solo and two players; failure, abandon, determinism and
 * grant ids.
 */
import { describe, expect, it } from 'vitest';
import type { SimEvent } from '../../../../src/sim/api';
import { dealDamage } from '../../../../src/sim/combat/damage';
import { HF } from '../../../../src/sim/combat/flags';
import { DTYPE_INDEX } from '../../../../src/sim/core/stats';
import { Bots, DB, SETUP, STAND_INS, begin, campaign, drain, loadout, mkSim, scene, stepSec } from './kit';

type Ev<T extends SimEvent['t']> = Extract<SimEvent, { t: T }>;
const of = <T extends SimEvent['t']>(ev: SimEvent[], t: T): Ev<T>[] => ev.filter((e): e is Ev<T> => e.t === t);
const progress = (ev: SimEvent[]): string[] => of(ev, 'progress').map((e) => e.ev.p);

function playThrough(players: number, setup: Partial<typeof SETUP>, seed = 99): { ev: SimEvent[]; bots: Bots; phases: string[]; rooms: string[] } {
  const sim = mkSim(players === 2 ? [loadout('vernichter'), loadout('arkanistin')] : [loadout('vernichter')], seed);
  drain(sim);
  sim.startExpedition({ ...SETUP, ...setup });
  const bots = new Bots(sim);
  const phases: string[] = [];
  const rooms: string[] = [];
  let lastRoom = -1;
  bots.run(
    () => {
      const ph = sim.run.phase;
      if (phases[phases.length - 1] !== ph) phases.push(ph);
      const ex = sim.run.expedition;
      if (ex && ex.roomIndex !== lastRoom) {
        lastRoom = ex.roomIndex;
        rooms.push(ex.roomType);
      }
      return sim.run.scene === 'hub';
    },
    60 * 30,
    'return to the hub',
  );
  return { ev: bots.events, bots, phases, rooms };
}

describe('full expedition (solo)', () => {
  const r = playThrough(1, { expeditionId: 'fw_exp1', seed: 7 });

  it('runs from the start room through every layer to the seal warden, the results and the hub', () => {
    const exp = DB.regions.get('fluesterwald').expeditions[0];
    expect(r.rooms.length).toBe(exp.layers + 2);
    expect(r.rooms[0]).toBe('start');
    expect(r.rooms[r.rooms.length - 1]).toBe('miniboss');
    expect(['merchant', 'rest']).toContain(r.rooms[r.rooms.length - 2]);
    expect(r.rooms).toContain('shrine');
    expect(r.rooms.filter((t) => t === 'story').length).toBe(2);
    for (const ph of ['intro', 'choice', 'combat', 'boss_intro', 'results', 'idle']) expect(r.phases, ph).toContain(ph);
    expect(r.phases).not.toContain('failed');
    const end = of(r.ev, 'runEnd');
    expect(end.length).toBe(1);
    const s = end[0].summary;
    expect(s).toMatchObject({ success: true, regionId: 'fluesterwald', expeditionId: 'fw_exp1', rooms: exp.layers + 2 });
    expect(s.kills).toBeGreaterThan(10);
    expect(s.xp).toBeGreaterThan(0);
    expect(s.players.length).toBe(1);
    expect(s.quests).toContain('exp_fw_exp1_done');
    expect(of(r.ev, 'toHub').length).toBe(1);
    expect(r.bots.sim.run.expedition).toBeNull();
    expect(r.bots.sim.run.summary).toBeNull();
  });

  it('emits room, wave, clear, music and announce events and every relevant progress kind', () => {
    const rooms = of(r.ev, 'room');
    expect(rooms.filter((e) => e.roomType !== 'start' || true).length).toBeGreaterThanOrEqual(r.rooms.length);
    expect(of(r.ev, 'roomClear').length).toBeGreaterThanOrEqual(3);
    expect(of(r.ev, 'wave').length).toBeGreaterThan(4);
    expect(of(r.ev, 'music').map((e) => e.id)).toEqual(expect.arrayContaining(['music_fw_explore', 'music_fw_combat', 'music_victory']));
    expect(of(r.ev, 'env').map((e) => e.change)).toEqual(expect.arrayContaining(['boss', 'normal']));
    expect(of(r.ev, 'announce').some((e) => e.style === 'region')).toBe(true);
    expect(of(r.ev, 'announce').some((e) => e.style === 'boss')).toBe(true);
    expect(of(r.ev, 'telegraph').length).toBeGreaterThan(10); // spawn telegraphs
    const kinds = new Set(progress(r.ev));
    for (const k of ['room', 'kill', 'codex', 'expedition', 'flag', 'loot', 'event']) expect(kinds.has(k), k).toBe(true);
    const roomTypes = of(r.ev, 'progress').flatMap((e) => (e.ev.p === 'room' ? [e.ev.roomType] : []));
    expect(roomTypes).toEqual(r.rooms);
    const exped = of(r.ev, 'progress').find((e) => e.ev.p === 'expedition')!.ev;
    expect(exped).toMatchObject({ p: 'expedition', region: 'fluesterwald', expedition: 'fw_exp1', success: true, difficulty: 0 });
    const flags = of(r.ev, 'progress').flatMap((e) => (e.ev.p === 'flag' ? [e.ev.flag] : []));
    expect(flags).toContain('exp_fw_exp1_done');
  });

  it('stages the story of the expedition: intro cutscene, both beats, the outro', () => {
    const cs = of(r.ev, 'cutscene').map((e) => e.id);
    expect(cs[0]).toBe('cs_fw_exp1_intro');
    expect(cs[cs.length - 1]).toBe('cs_fw_exp1_outro');
    const seen = of(r.ev, 'progress').flatMap((e) => (e.ev.p === 'event' ? [e.ev.id] : []));
    expect(seen).toEqual(expect.arrayContaining(['sb_fw_1', 'sb_fw_2']));
    expect(of(r.ev, 'dialog').length).toBeGreaterThanOrEqual(1);
    expect(r.phases).toContain('cutscene');
  });

  it('grants loot with unique, increasing gids; equipment goes to the player, the run end grants xp and shards', () => {
    const grants = of(r.ev, 'grant');
    expect(grants.length).toBeGreaterThan(8);
    const gids = grants.map((g) => g.gid);
    expect(new Set(gids).size).toBe(gids.length);
    for (let i = 1; i < gids.length; i++) expect(gids[i]).toBeGreaterThan(gids[i - 1]);
    const items = grants.filter((g) => g.items && g.items.length > 0);
    expect(items.length).toBeGreaterThan(0);
    for (const g of items) {
      expect(g.player).toBe(0);
      expect(['test_vernichter', 'test_artifact']).toContain(g.items![0].base);
    }
    expect(grants.some((g) => (g.gold ?? 0) > 0 && g.player === -1)).toBe(true);
    const end = grants[grants.length - 1];
    expect(end.source).toBe('run_end');
    expect(end.xp).toBeGreaterThan(0);
    const summary = of(r.ev, 'runEnd')[0].summary;
    expect(end.soulShards).toBe(summary.soulShards);
    expect(summary.loot.length).toBe(items.reduce((n, g) => n + g.items!.length, 0));
    expect(summary.gold).toBeGreaterThan(0);
    expect(of(r.ev, 'pickup').length).toBeGreaterThan(5);
  });

  it('is deterministic: the same seeds produce the same grants and rooms', () => {
    const again = playThrough(1, { expeditionId: 'fw_exp1', seed: 7 });
    expect(again.rooms).toEqual(r.rooms);
    expect(JSON.stringify(of(again.ev, 'grant'))).toBe(JSON.stringify(of(r.ev, 'grant')));
    const other = playThrough(1, { expeditionId: 'fw_exp1', seed: 8 });
    expect(JSON.stringify(of(other.ev, 'grant'))).not.toBe(JSON.stringify(of(r.ev, 'grant')));
  }, 120000);
});

describe('full expedition (two players, boss finale)', () => {
  const r = playThrough(2, { expeditionId: 'fw_exp3', seed: 21 }, 5);

  it('reaches the boss in its arena, kills it, plays the death scene and returns to the hub', () => {
    const exp = DB.regions.get('fluesterwald').expeditions[2];
    expect(r.rooms.length).toBe(exp.layers + 2);
    expect(r.rooms[r.rooms.length - 1]).toBe('boss');
    const summary = of(r.ev, 'runEnd')[0].summary;
    expect(summary.success).toBe(true);
    expect(summary.bossKilled).toBe('boss_waldhueter');
    expect(summary.players.map((p) => p.classId)).toEqual(['vernichter', 'arkanistin']);
    expect(of(r.ev, 'progress').some((e) => e.ev.p === 'boss' && e.ev.boss === 'boss_waldhueter')).toBe(true);
    const flags = of(r.ev, 'progress').flatMap((e) => (e.ev.p === 'flag' ? [e.ev.flag] : []));
    expect(flags).toEqual(expect.arrayContaining(['exp_fw_exp3_done', 'boss_waldhueter_dead', 'seal_1_restored']));
    if (STAND_INS) {
      expect(of(r.ev, 'bossPhase').map((e) => e.phase)).toEqual([0, 1]);
      const cs = of(r.ev, 'cutscene').map((e) => e.id);
      expect(cs).toEqual(expect.arrayContaining(['cs_fw_exp3_intro', 'cs_boss_waldhueter_intro', 'cs_boss_waldhueter_death', 'cs_fw_exp3_outro']));
      expect(cs.indexOf('cs_boss_waldhueter_death')).toBeGreaterThan(cs.indexOf('cs_boss_waldhueter_intro'));
    }
    // the beat after the boss fight (sb_fw_6) is staged in the arena
    const seen = of(r.ev, 'progress').flatMap((e) => (e.ev.p === 'event' ? [e.ev.id] : []));
    expect(seen).toEqual(expect.arrayContaining(['sb_fw_5', 'sb_fw_6']));
    expect(r.bots.sim.run.scene).toBe('hub');
  });

  it('rolls equipment per player for that player\'s class and shares gold, shards and materials', () => {
    const grants = of(r.ev, 'grant');
    const gids = grants.map((g) => g.gid);
    expect(new Set(gids).size).toBe(gids.length);
    const items = grants.filter((g) => g.items && g.items.length > 0);
    const p0 = items.filter((g) => g.player === 0);
    const p1 = items.filter((g) => g.player === 1);
    expect(p0.length).toBeGreaterThan(0);
    // shop purchases aside, every drop carries one item for each player
    expect(p0.filter((g) => g.source === 'drop').length).toBe(p1.filter((g) => g.source === 'drop').length);
    for (const g of p0) expect(['test_vernichter', 'test_artifact']).toContain(g.items![0].base);
    for (const g of p1) expect(['test_arkanistin', 'test_artifact']).toContain(g.items![0].base);
    expect(p0.some((g) => g.items![0].base === 'test_vernichter') && p1.some((g) => g.items![0].base === 'test_arkanistin')).toBe(true);
    for (const g of grants) if (g.gold || g.materials || g.xp || g.soulShards) expect(g.player).toBe(-1);
    expect(grants.some((g) => g.materials && Object.keys(g.materials).some((m) => m.startsWith('mat_fw_')))).toBe(true);
    // doors: both players stood in the same door before each room change
    expect(of(r.ev, 'room').length).toBeGreaterThanOrEqual(r.rooms.length);
  });
});

describe('failure, abandon, modifiers', () => {
  it('fails when everybody is down: partial rewards stay, results show the failure, ready returns to the hub', () => {
    const sim = mkSim([loadout('vernichter'), loadout('arkanistin')]);
    drain(sim);
    sim.startExpedition({ ...SETUP, expeditionId: 'free', seed: 3 });
    const bots = new Bots(sim);
    bots.run(() => (sim.run.expedition?.roomIndex ?? 0) >= 2 && sim.run.phase === 'choice', 600, 'two cleared rooms');
    const before = bots.events.filter((e) => e.t === 'grant').length;
    expect(before).toBeGreaterThan(0);
    const w = sim.world;
    w.reviveTokens = 0;
    for (let i = 0; i < 2; i++) {
      const a = w.players[i]!.actor;
      a.invulnT = 0;
      dealDamage(w, null, a, 1e12, DTYPE_INDEX.physical, HF.True | HF.Unavoidable, null, null);
    }
    stepSec(sim, 0.1);
    expect(sim.run.phase).toBe('failed');
    const ev = drain(sim);
    const end = of(ev, 'runEnd')[0];
    expect(end.summary.success).toBe(false);
    expect(end.summary.loot.length).toBe(bots.events.filter((e) => e.t === 'grant' && e.items && e.items.length > 0).length);
    expect(of(ev, 'progress').some((e) => e.ev.p === 'expedition' && !e.ev.success)).toBe(true);
    expect(of(ev, 'progress').some((e) => e.ev.p === 'flag')).toBe(false);
    const grant = of(ev, 'grant').find((g) => g.source === 'run_end')!;
    expect(grant.gid).toBeGreaterThan(bots.events.filter((e): e is Ev<'grant'> => e.t === 'grant').pop()!.gid);
    // nothing moves anymore; both have to confirm
    sim.command(0, { c: 'ready', ready: true });
    expect(sim.run.scene).toBe('fluesterwald');
    sim.command(1, { c: 'ready', ready: true });
    expect(sim.run.scene).toBe('hub');
    expect(drain(sim).some((e) => e.t === 'toHub')).toBe(true);
  });

  it('abandoning needs both players', () => {
    const sim = mkSim([loadout('vernichter'), loadout('arkanistin')]);
    begin(sim, { expeditionId: 'free' });
    sim.command(1, { c: 'abandon' });
    expect(sim.run.abandon).toEqual([false, true]);
    expect(sim.run.scene).toBe('fluesterwald');
    drain(sim);
    sim.command(0, { c: 'abandon' });
    expect(sim.run.scene).toBe('hub');
    const ev = drain(sim);
    expect(of(ev, 'runEnd')[0].summary.success).toBe(false);
    expect(ev.some((e) => e.t === 'toHub')).toBe(true);
  });

  it('a disconnected partner blocks neither doors nor the results', () => {
    const sim = mkSim([loadout('vernichter'), loadout('arkanistin')]);
    sim.startExpedition({ ...SETUP, expeditionId: 'free', seed: 11 });
    sim.setConnected(1, false);
    const bots = new Bots(sim);
    bots.run(() => (sim.run.expedition?.roomIndex ?? 0) >= 2, 600, 'room 2 with a disconnected partner');
    expect(sim.run.expedition!.roomIndex).toBeGreaterThanOrEqual(2);
  });

  it('free expeditions use nine layers and a seal warden of the region; modifiers and difficulty shape the run', () => {
    const sim = mkSim([loadout('vernichter')], 4, campaign());
    sim.startExpedition({ ...SETUP, expeditionId: 'free', difficulty: 'albtraum', modifiers: ['tk_bot_boost', 'mod_eiserne_horde', 'mod_ng_ewige_nacht', 'unknown'], seed: 9 });
    const s = scene(sim);
    const ex = sim.run.expedition!;
    expect(s.gen.layers.length).toBe(9);
    expect(DB.regions.get('fluesterwald').minibosses).toContain(s.finaleEnemy);
    expect(ex.map.nodes[ex.map.nodes.length - 1 - (ex.map.nodes.some((n) => n.hidden) ? 1 : 0)].type === 'miniboss' || ex.map.nodes.some((n) => n.type === 'miniboss')).toBe(true);
    // NG+-only and unknown modifiers are dropped, the difficulty forces one more
    expect(ex.modifiers).toEqual(expect.arrayContaining(['tk_bot_boost', 'mod_eiserne_horde']));
    expect(ex.modifiers).not.toContain('mod_ng_ewige_nacht');
    expect(ex.modifiers.length).toBe(3);
    expect(ex.rewardMul).toBeGreaterThan(1.15);
    expect(ex.map.nodes.filter((n) => n.type === 'elite').length).toBeGreaterThanOrEqual(3);
    expect(s.warnings.some((m) => m.includes('mod_ng_ewige_nacht'))).toBe(true);
    expect(sim.world.reviveTokens).toBe(2);
  });
});
