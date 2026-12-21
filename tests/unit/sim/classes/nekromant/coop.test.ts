/** Co-op synergies the Nekromant provides a half of, and the talents that answer to them. */
import { describe, expect, it } from 'vitest';
import { HF } from '../../../../../src/sim/combat/flags';
import { S, DTYPE_INDEX } from '../../../../../src/sim/core/stats';
import { dealDamage } from '../../../../../src/sim/combat/damage';
import { useSoulAct } from '../../../../../src/sim/coop/soul';
import { spawnZone } from '../../../../../src/sim/abilities/zones';
import { DB, Slot, applyStatusId, buff, cast, castRaw, drain, foe, hasStatus, lab, minions, stepSec, synergies, type LabOpts } from './kit';

const duo = (o: LabOpts = {}): ReturnType<typeof lab> => lab({ partner: { classId: 'vernichter' }, ...o });

describe('Synergien mit dem Partner', () => {
  it('Blutmond: his bleeding + my curse (Todesfluch) — in either order', () => {
    const l = duo();
    const e = foe(l, 12, 5);
    applyStatusId(l.w, e, 'bleed', 1, 5, l.pa);
    cast(l, Slot.Skill3, 0.3);
    expect(synergies(drain(l.sim))).toContain('blutmond');
    const l2 = duo();
    const e2 = foe(l2, 12, 5);
    cast(l2, Slot.Skill3, 0.3);
    applyStatusId(l2.w, e2, 'bleed', 1, 5, l2.pa);
    expect(synergies(drain(l2.sim))).toContain('blutmond');
  });

  it('Seelenriss: my soul rot (Seelenraub) + his Todesmal', () => {
    const l = duo();
    const e = foe(l, 12, 5);
    applyStatusId(l.w, e, 'mark', 1, 8, l.pa);
    cast(l, Slot.Skill2, 0.2);
    expect(synergies(drain(l.sim))).toContain('seelenriss');
    expect(hasStatus(e, 'vulnerable')).toBe(true);
  });

  it('Läuterung: his holy hit bursts my curse', () => {
    const l = duo();
    const e = foe(l, 12, 5);
    cast(l, Slot.Skill3, 0.3);
    dealDamage(l.w, l.pa, e, 50, DTYPE_INDEX.holy, HF.NoCrit, 'x', ['holy']);
    expect(synergies(drain(l.sim))).toContain('laeuterung');
    expect(hasStatus(e, 'curse')).toBe(false);
  });

  it("Schattenexplosion: my explosions set off the partner's shadow trap, his explosive hit my Fluchsiegel", () => {
    for (const [skill, talents] of [
      ['ne_seelenexplosion', {}],
      ['ne_leichenexplosion', {}],
      ['ne_knochenpanzer', {}],
    ] as const) {
      const l = duo({ skills: [skill, 'ne_skelettbeschwoerung', 'ne_seelenraub'], talents });
      foe(l, 10, 5);
      const z = spawnZone(l.w, DB.zones.get('ne_zone_fluchsiegel'), l.pa, 10, 4.5, 1.2);
      z.armT = 1e9;
      cast(l, Slot.Skill1, 0.9);
      if (skill === 'ne_knochenpanzer') stepSec(l.sim, 6);
      expect(synergies(drain(l.sim)), skill).toContain('schattenexplosion');
      expect(l.w.zones.some((x) => x.active && x.id === z.id), skill).toBe(false);
    }
    const l = duo({ talents: { nem_tf_langes_leiden: 1, nem_tf_fluchsiegel: 1 } });
    cast(l, Slot.Skill3, 0.8, 4, 0);
    expect(l.w.zones[0]!.tags).toContain('shadow_trap');
    // the partner's side of it: any ability tagged explosive landing in the sigil
    l.w.players[1]!.build.ability('vn_zerschmetterer')!.tags.push('explosive');
    l.pa!.x = 11;
    l.pa!.y = 5;
    foe(l, 16, 5);
    cast(l, Slot.Skill1, 0.6, undefined, undefined, 1);
    l.w.players[1]!.build.ability('vn_zerschmetterer')!.tags.pop();
    expect(synergies(drain(l.sim))).toContain('schattenexplosion');
  });

  it('minion statuses count for their master: cursing mages feed Blutmond', () => {
    const l = duo({ talents: { nesk_magierzirkel: 2 }, skills: ['ne_skelettmagier', 'ne_seelenraub', 'ne_todesfluch'] });
    const e = foe(l, 13, 5);
    applyStatusId(l.w, e, 'bleed', 1, 30, l.pa);
    cast(l, Slot.Skill1, 3.5);
    expect(synergies(drain(l.sim))).toContain('blutmond');
  });

  it('solo none of them fires', () => {
    const l = lab();
    const e = foe(l, 12, 5);
    applyStatusId(l.w, e, 'bleed', 1, 5, l.a);
    applyStatusId(l.w, e, 'mark', 1, 5, l.a);
    cast(l, Slot.Skill3, 0.5);
    cast(l, Slot.Skill2, 0.3);
    expect(synergies(drain(l.sim))).toEqual([]);
  });
});

describe('Synergie-Talente', () => {
  it('Verfluchte Eintracht, Zwillingsfluch, Totentanz, Widerhall answer a synergy', () => {
    const l = duo({ talents: { nec_fluchsynergie: 1, nef_zwillingsfluch: 1, nesk_totentanz: 1, nese_widerhall: 1 } });
    const e = foe(l, 12, 5);
    const other = foe(l, 9, 9);
    cast(l, Slot.Skill1, 0.6);
    applyStatusId(l.w, e, 'mark', 1, 8, l.pa);
    castRaw(l, Slot.Skill3, 0.5);
    l.pl.resource = 0;
    castRaw(l, Slot.Skill2, 0.16);
    expect(synergies(drain(l.sim))).toContain('seelenriss');
    expect([hasStatus(other, 'curse'), hasStatus(other, 'vulnerable')]).toEqual([true, true]);
    expect(l.pl.slots[Slot.Skill3].cd).toBeLessThan(0.05);
    expect(l.pl.resource).toBeGreaterThanOrEqual(25);
    expect(minions(l, 'summon_geist')).toHaveLength(2);
    const warriors = minions(l, 'summon_skelettkrieger');
    expect(warriors.every((m) => Math.abs(m.stats[S.attackSpeed] - 0.4) < 1e-6 || m.statsDirty)).toBe(true);
  });

  it('Seelenresonanz: the soul act refills Seelenkraft and empowers both', () => {
    const l = duo({ talents: { nec_seelenresonanz: 1 } });
    foe(l, 12, 5);
    l.w.soulEnergy = 100;
    l.pl.resource = 0;
    useSoulAct(l.w, l.pl);
    stepSec(l.sim, 0.05);
    expect(l.pl.resource).toBeGreaterThanOrEqual(50);
    expect([buff(l.a, 'nec_seelenresonanz'), buff(l.pa!, 'nec_seelenresonanz')]).toEqual([1, 1]);
  });
});
