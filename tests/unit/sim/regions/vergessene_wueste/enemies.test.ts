/** Rules of the desert's regular enemies beyond their announced attacks (docs/regions/vergessene_wueste.md, part e). */
import { describe, expect, it } from 'vitest';
import { EntFlag, EntKind, Slot } from '../../../../../src/sim/api';
import type { GameSimImpl } from '../../../../../src/sim';
import { applyStatusId, hasStatus } from '../../../../../src/sim/combat/status';
import { dealDamage } from '../../../../../src/sim/combat/damage';
import { HF } from '../../../../../src/sim/combat/flags';
import type { Actor } from '../../../../../src/sim/core/entities';
import { AI_ACTIVE, AI_WINDUP } from '../../../../../src/sim/enemies/ai';
import { DB, Recorder, loadout, mkRoom, openRoom, put, setInput, spawn, sturdy } from './kit';

function duel(id: string, gap = 6, players = 1): { sim: GameSimImpl; e: Actor; p: Actor; rec: Recorder } {
  const sim = mkRoom(players === 2 ? [loadout('vernichter'), loadout('arkanistin')] : [loadout('vernichter')], openRoom(44, 32), { level: 10 });
  for (let i = 0; i < players; i++) sturdy(sim, i);
  const p = put(sim, 0, 20, 16);
  if (players === 2) put(sim, 1, 20, 19);
  const e = spawn(sim.world, id, 20 + gap, 16);
  return { sim, e, p, rec: new Recorder(sim) };
}
const living = (sim: GameSimImpl, id: string): Actor[] => sim.world.actors.filter((a) => a.alive && a.kind === EntKind.Enemy && a.enemyDef?.id === id);
/** Run until `test` holds; the seconds it took. */
function until(rec: Recorder, test: () => boolean, limit = 30): number {
  let t = 0;
  while (!test()) {
    rec.run(1 / 60);
    t += 1 / 60;
    if (t > limit) throw new Error('never happened');
  }
  return t;
}
const using = (e: Actor, pattern: string, state?: number): boolean => e.ai!.atkIdx >= 0 && e.enemyDef!.attacks[e.ai!.atkIdx].pattern === pattern && (state === undefined ? e.ai!.state !== 0 : e.ai!.state === state);

describe('vw_stundenwaechter', () => {
  it('winds himself up after three attacks: longer open, takes more damage', () => {
    const { sim, e, rec } = duel('vw_stundenwaechter', 2);
    e.immortal = true;
    until(rec, () => using(e, 'vw_rewind', AI_ACTIVE), 40);
    const before = sim.world.time;
    expect(e.ai!.critTaken).toBeGreaterThan(0);
    until(rec, () => !using(e, 'vw_rewind', AI_ACTIVE));
    expect(sim.world.time - before).toBeGreaterThan(1.5);
    expect(e.ai!.critTaken).toBe(0);
  });
});

describe('vw_glasschuetze', () => {
  it('a blow in melee breaks the beam', () => {
    const { sim, e, rec } = duel('vw_glasschuetze', 7);
    e.immortal = true;
    until(rec, () => using(e, 'vw_glass_beam', AI_WINDUP));
    dealDamage(sim.world, sim.world.players[0]!.actor, e, 5, 0, HF.Melee, 'test', null);
    rec.run(0.1);
    expect(using(e, 'vw_glass_beam', AI_WINDUP) || using(e, 'vw_glass_beam', AI_ACTIVE)).toBe(false);
  });
});

describe('vw_sandschreiber', () => {
  it('strikes a boon that comes back, and only if there is one', () => {
    const { sim, e, rec } = duel('vw_sandschreiber', 7);
    e.immortal = true;
    const p = sim.world.players[0]!;
    rec.run(12);
    expect(p.struckBoon).toBe('');
    const boon = DB.boons.all()[0].id;
    p.boons[boon] = 1;
    until(rec, () => p.struckBoon === boon, 30);
    expect(rec.events.some((x) => x.t === 'denied' && x.kind === 'boon' && x.id === boon)).toBe(true);
    until(rec, () => p.struckBoon === '', 9);
  });
  it('a hard blow during the wind-up breaks the cast', () => {
    const { sim, e, rec } = duel('vw_sandschreiber', 7);
    e.immortal = true;
    until(rec, () => e.ai!.state === AI_WINDUP);
    dealDamage(sim.world, sim.world.players[0]!.actor, e, e.maxHp * 0.2, 0, 0, 'test', null);
    rec.run(0.05);
    expect(e.ai!.state).not.toBe(AI_WINDUP);
  });
  it('the partner smudges the glyph by walking through it', () => {
    const { sim, e, rec } = duel('vw_sandschreiber', 7, 2);
    e.immortal = true;
    const w = sim.world;
    const glyph = (): (typeof w.zones)[number] | undefined => w.zones.find((z) => z.active && z.tags.includes('smudgeable'));
    until(rec, () => !!glyph());
    const z = glyph()!;
    const own = Math.hypot(z.x - w.players[0]!.actor.x, z.y - w.players[0]!.actor.y) < Math.hypot(z.x - w.players[1]!.actor.x, z.y - w.players[1]!.actor.y) ? 0 : 1;
    put(sim, own, 5, 5);
    put(sim, 1 - own, z.x, z.y);
    const t0 = w.time;
    until(rec, () => !z.active || z.life <= 0, 6);
    expect(w.time - t0).toBeLessThan(2.7); // half of its five seconds
  });
});

describe('vw_urnenhueterin', () => {
  it('sets up breakable urns that hatch, never more than her cap', () => {
    const { sim, e, rec } = duel('vw_urnenhueterin', 8);
    e.immortal = true;
    until(rec, () => living(sim, 'vw_buchkaefer').length >= 2, 30);
    let most = 0;
    rec.run(25, () => (most = Math.max(most, living(sim, 'vw_buchkaefer').length)));
    expect(most).toBeLessThanOrEqual(11);
    expect(sim.world.props.some((p) => p.def.id.includes('urn'))).toBe(true);
  });
});

describe('vw_truggestalt', () => {
  it('splits into mirages that pop at a touch and die with her', () => {
    const { sim, e, rec } = duel('vw_truggestalt', 5);
    e.immortal = true;
    const w = sim.world;
    const fakes = (): Actor[] => living(sim, 'vw_truggestalt').filter((a) => (a.flags & EntFlag.Illusion) !== 0);
    until(rec, () => fakes().length === 2, 30);
    const f = fakes()[0];
    dealDamage(w, w.players[0]!.actor, f, 1, 0, 0, 'test', null);
    rec.run(0.1);
    expect(f.alive).toBe(false);
    expect(fakes().length).toBe(1);
    e.immortal = false;
    dealDamage(w, w.players[0]!.actor, e, e.maxHp * 20, 0, HF.Unavoidable, 'test', null);
    rec.run(0.1);
    expect(living(sim, 'vw_truggestalt').length).toBe(0);
  });
});

describe('vw_duenenbrecher', () => {
  it('dives, cannot be hit below ground and lies open afterwards; frost keeps him up', () => {
    const { sim, e, rec } = duel('vw_duenenbrecher', 9);
    e.immortal = true;
    until(rec, () => (e.flags & EntFlag.Burrowed) !== 0, 40);
    expect(e.targetable).toBe(false);
    until(rec, () => (e.flags & EntFlag.Burrowed) === 0, 5);
    expect(e.targetable).toBe(true);
    const idx = e.enemyDef!.attacks.findIndex((a) => a.pattern === 'vw_burrow_strike');
    until(rec, () => e.ai!.state === 0, 6);
    e.ai!.cds[idx] = 0;
    applyStatusId(sim.world, e, 'chill', 1, 3, null);
    rec.run(0.1);
    expect(e.ai!.cds[idx]).toBeGreaterThan(3);
  });
});

describe('vw_namenloser', () => {
  it('lets an ally be forgotten: out of reach for three seconds, then back', () => {
    const { sim, e, rec } = duel('vw_namenloser', 9);
    e.immortal = true;
    const guard = spawn(sim.world, 'vw_stundenwaechter', 24, 16);
    guard.immortal = true;
    guard.hp = guard.maxHp * 0.6;
    until(rec, () => hasStatus(guard, 'invulnerable'), 20);
    const t0 = sim.world.time;
    until(rec, () => !hasStatus(guard, 'invulnerable'), 6);
    expect(sim.world.time - t0).toBeGreaterThan(2.5);
    expect(sim.world.time - t0).toBeLessThan(3.6);
  });
});

describe('vw_sandlaeufer', () => {
  it('a leap into quicksand leaves him stuck', () => {
    const l = openRoom(44, 32);
    l.hazards.push({ id: 1, def: 'hz_quicksand', shape: 'circle', x: 20, y: 16, r: 5 });
    const sim = mkRoom([loadout('vernichter')], l, { level: 10 });
    sturdy(sim, 0);
    put(sim, 0, 20, 16);
    const e = spawn(sim.world, 'vw_sandlaeufer', 28, 16);
    e.immortal = true;
    const rec = new Recorder(sim);
    until(rec, () => rec.events.some((x) => x.t === 'float' && x.text === 'Steckt fest!'), 30);
  });
});

describe('denials', () => {
  it('a locked skill cannot be cast and shows in the HUD', async () => {
    const { sim, rec } = duel('core_dummy', 3);
    const { lockSlot, lockSoulAct } = await import('../../../../../src/sim/players/denials');
    const p = sim.world.players[0]!;
    rec.run(0.2);
    const slot = [Slot.Skill1, Slot.Skill2, Slot.Skill3].find((k) => sim.hud(0).slots[k]!.usable)!;
    expect(slot).toBeDefined();
    lockSlot(sim.world, p, slot, 2);
    lockSoulAct(sim.world, p, 2);
    rec.run(0.1);
    expect(sim.hud(0).slots[slot]!.usable).toBe(false);
    expect(sim.hud(0).slots[slot]!.locked).toBeGreaterThan(1.5);
    expect(sim.hud(0).soulActLock).toBeGreaterThan(1.5);
    rec.run(2.1, () => setInput(sim, 0, 0, 0, 0));
    expect(sim.hud(0).slots[slot]!.usable).toBe(true);
    expect(hasStatus(p.actor, 'silence')).toBe(false);
  });
});
