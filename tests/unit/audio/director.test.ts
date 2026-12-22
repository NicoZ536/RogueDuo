import { beforeAll, beforeEach, describe, expect, it } from 'vitest';
import type { AudioBus, PlayOptions } from '@/audio/api';
import { createAudioDirector, type AudioDirector } from '@/audio/director';
import { bindUiSounds, uiSound } from '@/audio/ui';
import { DB } from '@/data/registry';
import type { ItemInstance } from '@/data/types';
import type { AudioSettings } from '@/save/schema';
import { EntKind, PickupKind, type RunPhase, type RunState, type SimEvent } from '@/sim/api';
import { FX, registerFixtures } from './helpers/fixtures';

/** Recording bus: remembers the requested loops and every one-shot; `files` decides what has() reports. */
class RecordingBus implements AudioBus {
  readonly files = new Set<string>();
  readonly plays: { id: string; opts: PlayOptions }[] = [];
  readonly musicLog: (string | null)[] = [];
  current: string | null = null;
  overlay: string | null = null;
  amb: string | null = null;
  unlocked = true;
  unlock(): Promise<void> {
    return Promise.resolve();
  }
  init(): Promise<void> {
    return Promise.resolve();
  }
  has(id: string): boolean {
    return this.files.has(id);
  }
  play(id: string, opts?: PlayOptions): void {
    this.plays.push({ id, opts: { ...opts } });
  }
  music(id: string | null): void {
    if (id === this.current) return;
    this.current = id;
    this.musicLog.push(id);
  }
  musicOverlay(id: string | null): void {
    this.overlay = id;
  }
  ambient(id: string | null): void {
    this.amb = id;
  }
  voice(): Promise<void> {
    return Promise.resolve();
  }
  stopVoice(): void {}
  setVolumes(_s: AudioSettings): void {}
  setListener(): void {}
  setDucking(): void {}
  suspend(): void {}
  resume(): void {}
  missingEvents(): string[] {
    return [];
  }
  ids(): string[] {
    return this.plays.map((p) => p.id);
  }
}

let rev = 0;
function run(scene: string, phase: RunPhase, roomType = '', boss: { def: string; phase: number } | null = null): RunState {
  rev++;
  return {
    rev,
    scene,
    phase,
    expedition: roomType ? { roomType } : null,
    boss: boss ? { ent: 99, def: boss.def, name: 'Fürst', title: '', phase: boss.phase, phaseCount: 3, phaseName: '', special: -1 } : null,
  } as unknown as RunState;
}

let bus: RecordingBus;
let director: AudioDirector;
const clock = { t: 10 };

beforeAll(() => registerFixtures());
beforeEach(() => {
  bus = new RecordingBus();
  clock.t = 10;
  director = createAudioDirector(bus, { now: () => clock.t, combatHold: 1.5 });
});

function tick(seconds: number): void {
  clock.t += seconds;
  director.update(seconds, 0, 0);
}

describe('audio director: music state machine', () => {
  it('menu -> hub -> region explore -> combat -> clear -> elite -> boss phases -> victory', () => {
    director.setScene('main_menu');
    expect(bus.current).toBe('music_main_menu');
    expect(bus.amb).toBeNull();

    director.handleRun(run('hub', 'idle'));
    expect([bus.current, bus.overlay, bus.amb]).toEqual(['music_hub', null, 'ambient_hub']);

    // region without any file: the canonical (most specific) ids are requested
    director.handleRun(run(FX.region, 'intro', 'combat'));
    expect([bus.current, bus.overlay, bus.amb]).toEqual(['music_fx_region', null, 'ambient_fx_region']);
    expect(director.snapshot().rule).toBe('scene');

    director.handleRun(run(FX.region, 'combat', 'combat'));
    expect(bus.overlay).toBe('music_combat_fx_region');
    expect(bus.current).toBe('music_fx_region'); // base keeps playing underneath

    // cleared: the overlay is held briefly, then fades back
    director.handleRun(run(FX.region, 'cleared', 'combat'));
    expect(bus.overlay).toBe('music_combat_fx_region');
    tick(1.0);
    expect(bus.overlay).toBe('music_combat_fx_region');
    tick(0.6);
    expect(bus.overlay).toBeNull();

    // elite room uses the elite overlay
    director.handleEvent({ t: 'room', roomId: 2, roomType: 'elite' } as SimEvent);
    director.handleRun(run(FX.region, 'combat', 'elite'));
    expect(bus.overlay).toBe('music_elite_fx_region');
    director.handleRun(run(FX.region, 'cleared', 'elite'));
    tick(2);
    expect(bus.overlay).toBeNull();

    // boss room: the boss chain replaces the exploration track, no combat overlay
    director.handleEvent({ t: 'room', roomId: 3, roomType: 'boss' } as SimEvent);
    director.handleRun(run(FX.region, 'combat', 'boss', { def: FX.boss, phase: 0 }));
    expect(bus.current).toBe('music_boss_fx_lord_p1');
    expect(bus.overlay).toBeNull();
    expect(director.snapshot().rule).toBe('boss');
    expect(bus.ids()).toContain('sfx_boss_appear');

    director.handleEvent({ t: 'bossPhase', boss: 99, phase: 1, name: 'Zorn' });
    director.handleRun(run(FX.region, 'combat', 'boss', { def: FX.boss, phase: 1 }));
    expect(bus.current).toBe('music_boss_fx_lord_p2');
    expect(bus.ids()).toContain('sfx_boss_phase');

    // BossPhaseDef.music wins (the sim additionally emits a 'music' event with the same id)
    director.handleEvent({ t: 'bossPhase', boss: 99, phase: 2, name: 'Ende', music: 'music_fx_lord_finale' });
    director.handleEvent({ t: 'music', id: 'music_fx_lord_finale' });
    director.handleRun(run(FX.region, 'combat', 'boss', { def: FX.boss, phase: 2 }));
    expect(bus.current).toBe('music_fx_lord_finale');

    director.handleRun(run(FX.region, 'results', 'boss'));
    expect([bus.current, bus.overlay, bus.amb]).toEqual(['music_victory', null, null]);
    expect(director.snapshot().rule).toBe('result');

    expect(bus.musicLog).toEqual([
      'music_main_menu',
      'music_hub',
      'music_fx_region',
      'music_boss_fx_lord_p1',
      'music_boss_fx_lord_p2',
      'music_fx_lord_finale',
      'music_victory',
    ]);
  });

  it('a restored seal replaces the ambience of the region, scripts still win', () => {
    director.handleRun(run(FX.region, 'idle', 'combat'));
    expect(bus.amb).toBe('ambient_fx_region');
    const after = run(FX.region, 'idle', 'combat');
    after.expedition!.ambience = 'ambient_fx_after';
    director.handleRun(after);
    expect(bus.amb).toBe('ambient_fx_after');
    director.handleRun(run('hub', 'idle'));
    expect(bus.amb).toBe('ambient_hub');
  });

  it('falls back along the chains to the first id that has a file', () => {
    bus.files.add('music_boss_phase_2');
    bus.files.add('music_combat');
    bus.files.add('music_boss');
    director.handleRun(run(FX.region, 'combat', 'combat'));
    expect(bus.overlay).toBe('music_combat'); // generic combat overlay
    director.handleRun(run(FX.region, 'combat', 'boss', { def: FX.boss, phase: 0 }));
    expect(bus.current).toBe('music_boss'); // no p1 file, no phase_1 file -> generic boss
    director.handleRun(run(FX.region, 'combat', 'boss', { def: FX.boss, phase: 1 }));
    expect(bus.current).toBe('music_boss_phase_2');
  });

  it('defeat, story rooms, unknown regions and setScene(null)', () => {
    director.handleRun(run('aschelande_x', 'intro', 'story'));
    expect(bus.current).toBe('music_story');
    expect(bus.amb).toBe('ambient_aschelande_x');
    director.handleRun(run('aschelande_x', 'failed', 'story'));
    expect(bus.current).toBe('music_defeat');
    director.setScene(null);
    expect([bus.current, bus.overlay, bus.amb]).toEqual([null, null, null]);
  });

  it('a scripted music request holds until the room changes', () => {
    director.handleRun(run(FX.region, 'intro', 'combat'));
    director.handleEvent({ t: 'music', id: 'music_fx_cut' });
    expect(bus.current).toBe('music_fx_cut');
    director.handleEvent({ t: 'room', roomId: 5, roomType: 'combat' } as SimEvent);
    expect(bus.current).toBe('music_fx_region');
  });
});

describe('audio director: sound effects', () => {
  it('hits: damage type + crit chains, rate limited bursts', () => {
    director.handleEvent({ t: 'damage', target: 5, source: 1, amount: 10, dtype: 'fire', crit: false, kill: false, x: 0, y: 0 });
    director.handleEvent({ t: 'damage', target: 6, source: 1, amount: 10, dtype: 'fire', crit: true, kill: false, x: 0, y: 0 });
    expect(bus.ids()).toEqual(['sfx_hit_fire', 'sfx_hit_fire_crit']);

    // with only the generic file the generic one plays; 30 simultaneous hits do not stack into 30 sounds
    bus.plays.length = 0;
    bus.files.add('sfx_hit');
    clock.t += 5;
    for (let i = 0; i < 30; i++) {
      director.handleEvent({ t: 'damage', target: 10 + i, source: 1, amount: 3, dtype: 'frost', crit: false, kill: false, x: i, y: 0 });
    }
    expect(bus.plays.length).toBe(1);
    expect(bus.plays[0]?.id).toBe('sfx_hit');
    // spread over time a few more get through, louder to represent the dropped ones
    for (let i = 0; i < 30; i++) {
      clock.t += 0.02;
      director.handleEvent({ t: 'damage', target: 10 + i, source: 1, amount: 3, dtype: 'frost', crit: false, kill: false, x: i, y: 0 });
    }
    expect(bus.plays.length).toBeGreaterThan(1);
    expect(bus.plays.length).toBeLessThanOrEqual(12);
    expect(bus.plays[1]?.opts.volume ?? 0).toBeGreaterThan(0.85);
    expect(director.snapshot().limited).toBeGreaterThan(20);

    // DoT ticks are silent (represented by the status sound)
    bus.plays.length = 0;
    clock.t += 5;
    director.handleEvent({ t: 'damage', target: 5, source: 1, amount: 1, dtype: 'fire', crit: false, kill: false, x: 0, y: 0, dot: true });
    expect(bus.plays.length).toBe(0);
  });

  it('casts: AbilityDef.audio.cast is left to the sim sfx event, others use sfx_cast_<id> -> sfx_cast_<dtype>', () => {
    director.handleEvent({ t: 'cast', ent: 1, ability: FX.ability, x: 0, y: 0, dir: 0, windup: 0 });
    expect(bus.ids()).toEqual(['sfx_cast_fx_slash']);
    bus.files.add('sfx_cast_physical');
    clock.t += 1;
    director.handleEvent({ t: 'cast', ent: 1, ability: FX.ability, x: 0, y: 0, dir: 0, windup: 0 });
    expect(bus.ids()[1]).toBe('sfx_cast_physical');
    clock.t += 1;
    director.handleEvent({ t: 'cast', ent: 1, ability: 'fx_roll', x: 0, y: 0, dir: 0, windup: 0 });
    expect(bus.ids()[2]).toBe('sfx_cast_fx_roll');

    bus.plays.length = 0;
    clock.t += 1;
    director.handleEvent({ t: 'cast', ent: 2, ability: FX.abilityAudio, x: 0, y: 0, dir: 0, windup: 0 });
    expect(bus.plays.length).toBe(0);
    // the sim announces it; without a file the generic cast of the damage type plays
    bus.files.add('sfx_cast_lightning');
    director.handleEvent({ t: 'sfx', id: 'sfx_fx_bolt_cast' });
    expect(bus.ids()).toEqual(['sfx_cast_lightning']);
    // the following hit of that caster uses the ability impact when it has a file
    bus.files.add('sfx_fx_bolt_impact');
    director.handleEvent({ t: 'damage', target: 7, source: 2, amount: 5, dtype: 'lightning', crit: false, kill: false, x: 0, y: 0 });
    expect(bus.ids()[1]).toBe('sfx_fx_bolt_impact');
  });

  it('enemy deaths, pickups, loot, synergy, co-op and status events', () => {
    const ghoul = DB.enemies.index(FX.enemy);
    director.handleEvent({ t: 'death', ent: 5, kind: EntKind.Enemy, def: ghoul, x: 0, y: 0, elite: false, boss: false });
    expect(bus.ids().pop()).toBe('sfx_fx_ghoul_death');
    bus.files.add('sfx_enemy_death');
    clock.t += 1;
    director.handleEvent({ t: 'death', ent: 6, kind: EntKind.Enemy, def: ghoul, x: 0, y: 0, elite: false, boss: false });
    expect(bus.ids().pop()).toBe('sfx_enemy_death');
    clock.t += 1;
    bus.files.add('sfx_enemy_death_elite');
    director.handleEvent({ t: 'death', ent: 7, kind: EntKind.Enemy, def: ghoul, x: 0, y: 0, elite: true, boss: false });
    expect(bus.ids().pop()).toBe('sfx_enemy_death_elite');

    director.handleEvent({ t: 'pickup', player: 0, kind: PickupKind.Gold, amount: 5, x: 0, y: 0 });
    expect(bus.ids().pop()).toBe('sfx_pickup_gold');

    const items = [{ rarity: 'rare' }, { rarity: 'legendary' }] as unknown as ItemInstance[];
    director.handleEvent({ t: 'grant', gid: 1, player: 0, items } as SimEvent);
    expect(bus.ids().pop()).toBe('sfx_loot_legendary');
    // grants for the partner are not announced on this device
    const before = bus.plays.length;
    director.handleEvent({ t: 'grant', gid: 2, player: 1, items } as SimEvent);
    expect(bus.plays.length).toBe(before);

    director.handleEvent({ t: 'synergy', id: FX.synergy, x: 0, y: 0, players: 3 });
    expect(bus.ids().pop()).toBe('sfx_synergy_fx_syn');
    bus.files.add('sfx_synergy');
    clock.t += 1;
    director.handleEvent({ t: 'synergy', id: FX.synergy, x: 0, y: 0, players: 3 });
    expect(bus.ids().pop()).toBe('sfx_synergy');

    director.setLocalPlayer(0, 1, 2);
    director.handleEvent({ t: 'downed', player: 1 });
    expect(bus.ids().pop()).toBe('sfx_partner_downed');
    director.handleEvent({ t: 'revived', player: 1, by: 0 });
    expect(bus.ids().pop()).toBe('sfx_revive');

    director.handleEvent({ t: 'status', target: 5, status: FX.status, stacks: 1, on: true } as unknown as SimEvent);
    expect(bus.ids().pop()).toBe('sfx_status_fx_burn');
    bus.files.add('sfx_status_dot');
    clock.t += 1;
    director.handleEvent({ t: 'status', target: 5, status: FX.status, stacks: 1, on: true } as unknown as SimEvent);
    expect(bus.ids().pop()).toBe('sfx_status_dot');

    director.cue('level_up');
    expect(bus.ids().pop()).toBe('sfx_level_up');
  });

  it('never throws on unknown / malformed input', () => {
    expect(() => {
      director.handleEvent({ t: 'cast', ent: 1, ability: 'does_not_exist', x: 0, y: 0, dir: 0, windup: 0 });
      director.handleEvent({ t: 'death', ent: 1, kind: EntKind.Enemy, def: 9999, x: 0, y: 0, elite: false, boss: false });
      director.handleEvent({ t: 'status', target: 1, status: 'nope', stacks: 1, on: true } as unknown as SimEvent);
      director.handleEvent({ t: 'what' } as unknown as SimEvent);
      director.handleRun({} as RunState);
      director.update(0.016, 0, 0);
    }).not.toThrow();
  });
});

describe('uiSound helper', () => {
  it('plays ui_<name> on the bound bus and collapses double events', () => {
    const ui = new RecordingBus();
    bindUiSounds(ui);
    uiSound('confirm');
    uiSound('confirm'); // same tick: touchend + click
    uiSound('ui_back');
    expect(ui.ids()).toEqual(['ui_confirm', 'ui_back']);
    bindUiSounds(null);
    uiSound('select');
    expect(ui.ids().length).toBe(2);
  });
});
