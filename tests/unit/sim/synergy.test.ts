import { describe, expect, it } from 'vitest';
import { DB, drain, loadout, mkLab, place, stepN, stepSec, target } from './helpers';
import { Slot, type SimEvent } from '../../../src/sim/api';
import { spawnZone } from '../../../src/sim/abilities/zones';
import { dealDamage } from '../../../src/sim/combat/damage';
import { HF } from '../../../src/sim/combat/flags';
import { applyStatusId, hasStatus, refreshStats } from '../../../src/sim/combat/status';
import { DTYPE_INDEX, S } from '../../../src/sim/core/stats';
import type { Actor } from '../../../src/sim/core/entities';
import type { GameSimImpl } from '../../../src/sim';

type Syn = Extract<SimEvent, { t: 'synergy' }>;
const syn = (sim: GameSimImpl, id?: string): Syn[] => drain(sim).filter((e): e is Syn => e.t === 'synergy' && (!id || e.id === id));

function duo(): { sim: GameSimImpl; a: Actor; b: Actor } {
  const sim = mkLab([loadout('vernichter'), loadout('arkanistin')]);
  const a = place(sim, 0, 8, 9);
  const b = place(sim, 1, 8, 11);
  for (const p of [a, b]) {
    p.base.add[S.critChance] = 0;
    p.base.add[S.weaponDamage] = 100;
    refreshStats(p);
  }
  sim.world.players[0]!.resource = 100;
  sim.world.players[0]!.combatT = 1e9;
  drain(sim);
  return { sim, a, b };
}
function solo(classId: 'vernichter' | 'arkanistin' = 'arkanistin'): { sim: GameSimImpl; a: Actor } {
  const sim = mkLab([loadout(classId)]);
  const a = place(sim, 0, 8, 9);
  a.base.add[S.critChance] = 0;
  a.base.add[S.weaponDamage] = 100;
  refreshStats(a);
  drain(sim);
  return { sim, a };
}
const LIGHTNING = DTYPE_INDEX.lightning;
const zap = (sim: GameSimImpl, src: Actor, tgt: Actor, hf = 0, tags: string[] | null = null, dt = LIGHTNING): number => dealDamage(sim.world, src, tgt, 10, dt, HF.NoCrit | hf, null, tags);

describe('status_hit', () => {
  it('two players: full power, shared soul energy, progress event, internal cooldown', () => {
    const { sim, a, b } = duo();
    const w = sim.world;
    const e = target(w, 13, 9, 'core_dummy');
    const other = target(w, 15, 9, 'core_dummy');
    applyStatusId(w, e, 'chill', 1, 0, b); // Arkanistin chills
    zap(sim, a, e); // partner hits with lightning
    const ev = drain(sim);
    const s = ev.filter((x): x is Syn => x.t === 'synergy');
    expect(s.length).toBe(1);
    expect(s[0]).toMatchObject({ id: 'kettenblitz', players: 3 });
    expect(ev.some((x) => x.t === 'progress' && x.ev.p === 'synergy' && x.ev.id === 'kettenblitz')).toBe(true);
    expect(w.soulEnergy).toBeCloseTo(DB.synergies.get('kettenblitz').soulEnergy);
    expect(w.counters.synergies).toBe(1);
    expect(other.hp).toBeLessThan(other.maxHp); // chained
    expect(hasStatus(e, 'shock')).toBe(true);
    // icd 2 s
    zap(sim, a, e);
    expect(syn(sim).length).toBe(0);
    stepSec(sim, 2.1);
    applyStatusId(w, e, 'chill', 1, 0, b);
    zap(sim, a, e);
    expect(syn(sim, 'kettenblitz').length).toBe(1);
  });

  it('solo: fires as a weakened elemental reaction when the synergy allows it', () => {
    const { sim, a } = solo();
    const w = sim.world;
    const e = target(w, 13, 9, 'core_dummy');
    const other = target(w, 15, 9, 'core_dummy');
    applyStatusId(w, e, 'chill', 1, 0, a);
    zap(sim, a, e);
    const s = syn(sim);
    expect(s.length).toBe(1);
    expect(s[0].players).toBe(1);
    expect(w.soulEnergy).toBeCloseTo(DB.synergies.get('kettenblitz').soulEnergy * 0.5);
    // solo power 0.5: 1.2 × 100 × 0.5 chain damage (shock lowers lightning resistance afterwards)
    expect(other.maxHp - other.hp).toBeCloseTo(60, 0);
  });

  it('requiresTwoPlayers: never fires with both halves from one player; consumes the status', () => {
    const { sim, a, b } = duo();
    const w = sim.world;
    const e = target(w, 13, 9, 'core_husk');
    e.base.add[S.maxHp] = 100000;
    refreshStats(e);
    e.hp = 100000;
    applyStatusId(w, e, 'freeze', 1, 0, a); // Vernichter froze it himself
    zap(sim, a, e, HF.Melee, ['melee'], DTYPE_INDEX.physical);
    expect(syn(sim, 'eisbrecher').length).toBe(0);
    stepSec(sim, 8); // freeze immunity window (5 s after it expired)
    applyStatusId(w, e, 'freeze', 1, 0, b); // now the Arkanistin freezes
    zap(sim, a, e, HF.Melee, ['melee'], DTYPE_INDEX.physical);
    expect(syn(sim, 'eisbrecher').length).toBe(1);
    expect(hasStatus(e, 'freeze')).toBe(false); // consumed
  });

  it('checks the tag / damage type half', () => {
    const { sim, a, b } = duo();
    const e = target(sim.world, 13, 9, 'core_dummy');
    applyStatusId(sim.world, e, 'chill', 1, 0, b);
    zap(sim, a, e, 0, null, DTYPE_INDEX.fire); // wrong damage type for Kettenblitz
    expect(syn(sim, 'kettenblitz').length).toBe(0);
  });
});

describe('status_status', () => {
  it('fires when statuses of two players meet; solo-capable ones fire weakened for one player', () => {
    const { sim, a, b } = duo();
    const w = sim.world;
    const e = target(w, 13, 9, 'core_dummy');
    applyStatusId(w, e, 'bleed', 1, 0, a);
    applyStatusId(w, e, 'curse', 1, 0, a);
    expect(syn(sim, 'blutmond').length).toBe(0); // same player, requires two
    const e2 = target(w, 13, 12, 'core_dummy');
    applyStatusId(w, e2, 'bleed', 1, 0, a);
    applyStatusId(w, e2, 'curse', 1, 0, b);
    const s = syn(sim, 'blutmond');
    expect(s.length).toBe(1);
    expect(s[0].players).toBe(3);
    // nervengift (chill + poison) may fire solo
    const one = solo();
    const e3 = target(one.sim.world, 13, 9, 'core_dummy');
    applyStatusId(one.sim.world, e3, 'chill', 1, 0, one.a);
    applyStatusId(one.sim.world, e3, 'poison', 1, 0, one.a);
    expect(syn(one.sim, 'nervengift')[0].players).toBe(1);
    expect(hasStatus(e3, 'weaken')).toBe(true);
  });
});

describe('zone_ability', () => {
  it('Feuersturm: a Feuerball flying into the partner\'s Wirbelsturm', () => {
    const { sim, a, b } = duo();
    const w = sim.world;
    place(sim, 0, 14, 9);
    place(sim, 1, 6, 9, 0);
    const e = target(w, 15.5, 9, 'core_dummy');
    sim.command(0, { c: 'cast', slot: Slot.Skill2 }); // Wirbelsturm (wind zone attached)
    stepSec(sim, 0.4);
    expect(w.zones.some((z) => z.tags.includes('wind') && z.attachId === a.id)).toBe(true);
    drain(sim);
    sim.command(1, { c: 'cast', slot: Slot.Skill1 }); // Feuerball towards the Vernichter's target
    stepSec(sim, 1.2);
    const s = syn(sim, 'feuersturm');
    expect(s.length).toBe(1);
    expect(s[0].players).toBe(3);
    expect(hasStatus(e, 'burn')).toBe(true);
    void b;
  });

  it('requires two players: own wind zone + own fire does nothing; solo-capable variants fire weakened', () => {
    const { sim, a } = solo();
    const w = sim.world;
    const wind = spawnZone(w, DB.zones.get('wind_zone'), a, 13, 9);
    target(w, 13, 9, 'core_dummy');
    sim.command(0, { c: 'cast', slot: Slot.Skill1 });
    stepSec(sim, 1.2);
    expect(syn(sim, 'feuersturm').length).toBe(0);
    wind.active = false;
    // Verpuffung (poison cloud + fire) is solo capable and consumes the cloud
    spawnZone(w, DB.zones.get('poison_cloud'), a, 13, 9);
    stepSec(sim, 3);
    drain(sim);
    sim.command(0, { c: 'cast', slot: Slot.Skill1 });
    stepSec(sim, 1.2);
    const s = syn(sim, 'verpuffung');
    expect(s.length).toBe(1);
    expect(s[0].players).toBe(1);
    expect(w.zones.some((z) => z.def.id === 'poison_cloud')).toBe(false);
  });
});

describe('zone_zone', () => {
  it('fires when tagged zones of both players overlap', () => {
    const { sim, a, b } = duo();
    const w = sim.world;
    target(w, 13, 9, 'core_dummy');
    spawnZone(w, DB.zones.get('fire_field'), a, 13, 9);
    spawnZone(w, DB.zones.get('ice_field'), b, 20, 9); // far apart: no overlap
    stepSec(sim, 0.6);
    expect(syn(sim, 'dampfexplosion').length).toBe(0);
    spawnZone(w, DB.zones.get('ice_field'), b, 14, 9);
    stepSec(sim, 0.6);
    const s = syn(sim, 'dampfexplosion');
    expect(s.length).toBe(1);
    expect(s[0].players).toBe(3);
    // consumed: both overlapping zones are gone, the distant one stays
    expect(w.zones.map((z) => Math.round(z.x))).toEqual([20]);
  });
});

describe('ability_ability', () => {
  it('fires when both players cast matching abilities within the window, close together', () => {
    const { sim, a, b } = duo();
    const w = sim.world;
    // two Vernichter-style melee casts: player 1 (Arkanistin) has none, so use the cast log directly via real casts
    const sim2 = mkLab([loadout('vernichter'), loadout('vernichter')]);
    const p0 = sim2.world.players[0]!;
    const p1 = sim2.world.players[1]!;
    place(sim2, 0, 10, 9);
    place(sim2, 1, 11, 9);
    p0.resource = p1.resource = 100;
    p0.combatT = p1.combatT = 1e9;
    target(sim2.world, 12, 9, 'core_dummy');
    drain(sim2);
    sim2.command(0, { c: 'cast', slot: Slot.Skill1 });
    sim2.command(1, { c: 'cast', slot: Slot.Skill1 });
    stepSec(sim2, 0.6);
    const s = syn(sim2, 'zwillingsschlag');
    expect(s.length).toBe(1);
    expect(s[0].players).toBe(3);
    // too far apart in time: no synergy
    stepSec(sim2, 7);
    sim2.command(0, { c: 'cast', slot: Slot.Skill1 });
    stepSec(sim2, 2);
    sim2.command(1, { c: 'cast', slot: Slot.Skill1 });
    stepSec(sim2, 1);
    expect(syn(sim2, 'zwillingsschlag').length).toBe(0);
    // solo: a single player chaining melee skills never triggers it
    const one = solo('vernichter');
    one.sim.world.players[0]!.resource = 100;
    one.sim.world.players[0]!.combatT = 1e9;
    one.sim.command(0, { c: 'cast', slot: Slot.Skill1 });
    stepN(one.sim, 40);
    one.sim.command(0, { c: 'cast', slot: Slot.Basic });
    stepSec(one.sim, 1);
    expect(syn(one.sim, 'zwillingsschlag').length).toBe(0);
    void w;
    void a;
    void b;
  });
});
