/** Arkanistin in a duo: the synergies she is meant to enable fire with a partner, and every partner talent works. */
import { describe, expect, it } from 'vitest';
import { spawnZone } from '../../../../../src/sim/abilities/zones';
import { dealDamage } from '../../../../../src/sim/combat/damage';
import { HF } from '../../../../../src/sim/combat/flags';
import { applyStatusId, hasStatus, statusStacks } from '../../../../../src/sim/combat/status';
import { reviveBy } from '../../../../../src/sim/coop/revive';
import { DTYPE_INDEX, S } from '../../../../../src/sim/core/stats';
import { DB, Slot, buff, cast, drain, lab, lost, place, stepSec, synergies, target, type Lab } from './kit';

const VN = { classId: 'vernichter' as const };
const duo = (o: Parameters<typeof lab>[0] = {}): Lab => lab({ partner: VN, ...o });
const zoneOf = (l: Lab, id: string, owner: number, x: number, y: number): void => {
  spawnZone(l.w, DB.zones.get(id), l.w.players[owner]!.actor, x, y);
};
const interval = (l: Lab, s = 1.1): void => {
  for (const p of l.w.players) if (p) p.combatT = l.w.time;
  stepSec(l.sim, s);
};

describe('synergies with a partner', () => {
  it('Feuersturm: Feuerball, Meteor and Flammenwand inside a partner wind zone', () => {
    const l = duo({ skills: ['ar_feuerball', 'ar_meteor', 'ar_flammenwand'] });
    for (const [slot, wait] of [[Slot.Skill1, 1], [Slot.Skill2, 1.8], [Slot.Skill3, 0.5]] as const) {
      stepSec(l.sim, 7); // let the previous fields run out
      l.w.coop.synReady.length = 0;
      zoneOf(l, 'wind_zone', 1, 11, 9);
      const e = target(l.w, 11, 9, 'core_dummy');
      drain(l.sim);
      cast(l, slot, wait, 5, 0);
      expect(synergies(drain(l.sim)), `slot ${slot}`).toContain('feuersturm');
      expect(lost(e)).toBeGreaterThan(200);
    }
  });
  it('Verpuffung and Giftbrand: her fire on a partner poison', () => {
    const l = duo();
    zoneOf(l, 'poison_cloud', 1, 11, 9);
    target(l.w, 11, 9, 'core_dummy');
    cast(l, Slot.Skill1, 1);
    expect(synergies(drain(l.sim))).toContain('verpuffung');
    const g = duo();
    const e = target(g.w, 10, 9, 'core_dummy');
    applyStatusId(g.w, e, 'poison', 1, 0, g.pa);
    cast(g, Slot.Skill1, 1);
    expect(synergies(drain(g.sim))).toContain('giftbrand');
  });
  it('Eisbrecher and Kettenblitz: the partner exploits her freeze and chill', () => {
    const l = duo({ ult: 'ar_absoluter_nullpunkt' });
    const e = target(l.w, 9, 9, 'core_dummy');
    cast(l, Slot.Ultimate, 0.5);
    expect(hasStatus(e, 'freeze')).toBe(true);
    drain(l.sim);
    dealDamage(l.w, l.pa, e, 50, DTYPE_INDEX.physical, HF.Melee | HF.Basic, null, ['melee']);
    expect(synergies(drain(l.sim))).toContain('eisbrecher');
    const k = duo();
    const f = target(k.w, 9, 9, 'core_dummy');
    cast(k, Slot.Skill2, 0.4);
    drain(k.sim);
    dealDamage(k.w, k.pa, f, 50, DTYPE_INDEX.lightning, HF.Spell, null, ['spell', 'lightning']);
    expect(synergies(drain(k.sim))).toContain('kettenblitz');
  });
  it('Schattenexplosion: a fireball with Gewaltige Explosion detonates a partner shadow trap', () => {
    const run = (talents: Record<string, number>): string[] => {
      const l = duo({ talents });
      const def = DB.zones.all().find((z) => z.tags.includes('shadow_trap'))!;
      const z = spawnZone(l.w, def, l.pa, 12, 9);
      z.armT = 99; // not triggered by the enemy itself
      target(l.w, 11.5, 9, 'core_dummy');
      cast(l, Slot.Skill1, 1);
      return synergies(drain(l.sim));
    };
    expect(run({ arm_fb_explosion: 1 })).toContain('schattenexplosion');
    expect(run({})).not.toContain('schattenexplosion');
  });
  it('Heiliges Feuer: her fire ability next to a partner holy ability', () => {
    const l = lab({ partner: { classId: 'paladin' } });
    const rec = l.w.coop.casts[0]!;
    rec.player = 1;
    rec.time = l.w.time;
    rec.x = l.a.x;
    rec.y = l.a.y;
    rec.tags = ['holy', 'spell'];
    cast(l, Slot.Skill1, 0.4);
    expect(synergies(drain(l.sim))).toContain('heiliges_feuer');
  });
  it('Dampfexplosion solo: her own meteor field in her own ice field', () => {
    const l = lab({ skills: ['ar_meteor', 'ar_blizzard', 'ar_feuerball'] });
    target(l.w, 11, 9, 'core_dummy');
    cast(l, Slot.Skill2, 0.7, 5, 0);
    cast(l, Slot.Skill1, 2.2, 5, 0);
    expect(synergies(drain(l.sim))).toContain('dampfexplosion');
  });
});

describe('partner talents', () => {
  it('Kreuzfeuer: area damage at a distance, a pact close by', () => {
    const l = duo({ talents: { arf_kreuzfeuer: 1 } });
    place(l.sim, 1, 20, 9);
    interval(l);
    expect(l.a.stats[S.dmgAoe]).toBeCloseTo(0.12);
    cast(l, Slot.Skill1, 0.4);
    expect(buff(l.pa!, 'arf_flammenpakt')).toBe(0);
    place(l.sim, 1, 8, 9);
    cast(l, Slot.Skill1, 0.4);
    expect(l.pa!.stats[S.power]).toBeCloseTo(0.08);
    stepSec(l.sim, 1.6);
    expect(buff(l.a, 'arf_kreuzfeuer')).toBe(0);
  });
  it('Frostwacht, Geteilte Weisheit, Schutzgeist: auras while the partner is near', () => {
    const l = duo({ talents: { arfr_frostwacht: 1, arc_geteilte_weisheit: 1, ara_schutzgeist: 1 } });
    interval(l, 3.1);
    for (const a of [l.a, l.pa!]) {
      expect(a.statMul[S.damageTaken]).toBeCloseTo(0.92);
      expect(a.stats[S.cdr]).toBeCloseTo(0.06);
    }
    expect(l.pa!.shield).toBeCloseTo(l.pa!.maxHp * 0.04, 0);
    expect(l.a.shield).toBe(0);
    place(l.sim, 1, 22, 9);
    stepSec(l.sim, 1.6);
    expect(l.a.stats[S.cdr]).toBe(0);
  });
  it('Letzte Glut, Eisgrab, Seelenanker answer a downed partner', async () => {
    const { downPartner } = await import('./kit');
    const f = duo({ talents: { arf_letzte_glut: 1 } });
    const e = target(f.w, 8, 11, 'core_dummy');
    cast(f, Slot.Skill2, 0.4);
    const b = lost(e);
    downPartner(f);
    stepSec(f.sim, 0.05);
    expect(lost(e) - b).toBeGreaterThanOrEqual(150);
    expect(f.pl.slots[Slot.Skill2].charges).toBe(1);
    expect(statusStacks(f.a, 'might')).toBe(3);

    const g = duo({ talents: { arfr_eisgrab: 1 } });
    const h = target(g.w, 10, 11, 'core_dummy');
    downPartner(g);
    expect(hasStatus(h, 'freeze')).toBe(true);
    stepSec(g.sim, 0.05);
    expect(g.a.stats[S.reviveSpeed]).toBeCloseTo(0.5);

    const k = duo({ talents: { ara_seelenanker: 1 } });
    const m = target(k.w, 8, 11, 'core_husk');
    downPartner(k);
    expect(hasStatus(m, 'weaken')).toBe(true);
    stepSec(k.sim, 0.5);
    expect(m.x).toBeGreaterThan(8.4); // pushed away from the partner at (6, 11)
    reviveBy(k.w, k.pl, k.w.players[1]!, 0.4);
    expect([statusStacks(k.a, 'barrier'), statusStacks(k.pa!, 'barrier')]).toEqual([2, 2]);
  });
});
