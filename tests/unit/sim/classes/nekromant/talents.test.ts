/** Class passive, bundle flags, effect scripts and trigger talents of the Nekromant. */
import { describe, expect, it } from 'vitest';
import { S } from '../../../../../src/sim/core/stats';
import { HF } from '../../../../../src/sim/combat/flags';
import { DTYPE_INDEX } from '../../../../../src/sim/core/stats';
import { dealDamage, killActor } from '../../../../../src/sim/combat/damage';
import { TE, fireTriggers } from '../../../../../src/sim/combat/triggers';
import { loadRoom } from '../../../../../src/sim/scenes/common';
import { playerDowned, reviveBy } from '../../../../../src/sim/coop/revive';
import { PickupKind } from '../../../../../src/sim/api';
import { dropPickup } from '../../../../../src/sim/interact';
import type { Actor } from '../../../../../src/sim/core/entities';
import { Slot, applyStatusId, buff, cast, castRaw, drain, foe, hasStatus, hitsOn, lab, lost, minions, pacify, place, rebase, setInput, Btn, statusStacks, stepSec, vfx, type Lab } from './kit';

const slay = (l: Lab, e: Actor, dtype: keyof typeof DTYPE_INDEX = 'physical', src: Actor | null = l.a): void => {
  dealDamage(l.w, src, e, 1e9, DTYPE_INDEX[dtype], HF.NoCrit | HF.Proc, null, null);
  stepSec(l.sim, 0.05);
};
const hurt = (l: Lab, amount: number, src: Actor | null = null): number => {
  const hp = l.a.hp;
  dealDamage(l.w, src, l.a, amount, 0, HF.True | HF.NoCrit | HF.Unavoidable, null, null);
  return hp - l.a.hp;
};

describe('Seelenernte (Klassenpassiv)', () => {
  it('harvests every death within 8 m, whoever caused it — and own kills at any distance', () => {
    const l = lab({ partner: { classId: 'vernichter' } });
    l.pl.resource = 0;
    slay(l, foe(l, 13, 5, 10), 'physical', l.pa); // the partner's kill nearby
    expect(l.pl.resource).toBeCloseTo(6, 0);
    expect(buff(l.a, 'ne_seelenfragment')).toBe(1);
    slay(l, foe(l, 20, 5, 10), 'physical', l.pa); // too far away
    expect(l.pl.resource).toBeCloseTo(6, 0);
    slay(l, foe(l, 20, 5, 10)); // own kill
    expect(l.pl.resource).toBeCloseTo(12, 0);
    slay(l, foe(l, 11, 5, 10, { elite: true }), 'physical', null); // elite, killed by the environment
    expect(l.pl.resource).toBeCloseTo(30, 0);
    for (let i = 0; i < 6; i++) slay(l, foe(l, 11, 5, 10));
    expect(buff(l.a, 'ne_seelenfragment')).toBe(5);
    expect(l.a.stats[S.minionDamage]).toBeCloseTo(0.15, 5);
    expect(l.w.players[1]!.actor.buffCount === 0 || buff(l.pa!, 'ne_seelenfragment') === 0).toBe(true);
  });

  it('fallen undead refund 4 Seelenkraft; expired or replaced ones do not', () => {
    const l = lab();
    cast(l, Slot.Skill1, 0.5);
    l.pl.resource = 0;
    const [m1, m2] = minions(l);
    m2!.life = 0.02;
    stepSec(l.sim, 0.1);
    expect(l.pl.resource).toBeLessThan(0.5);
    killActor(l.w, m1!, null);
    expect(l.pl.resource).toBeGreaterThanOrEqual(4);
  });

  it('undead minions march into the next room with their hp and remaining time — not into the hub', () => {
    const l = lab({ skills: ['ne_skelettbeschwoerung', 'ne_skelettmagier', 'ne_seelenraub'] });
    cast(l, Slot.Skill1, 0.5);
    cast(l, Slot.Skill2, 3);
    for (const m of minions(l)) m.hp = m.maxHp * 0.6;
    stepSec(l.sim, 0.1);
    const life = minions(l)[0]!.life;
    loadRoom(l.w, l.w.layout);
    const next = minions(l);
    expect(next).toHaveLength(3);
    expect(next.every((m) => Math.abs(m.hp / m.maxHp - 0.6) < 0.01)).toBe(true);
    expect(Math.abs(next[0]!.life - life)).toBeLessThan(0.2);
    // a second time, after one of them died
    killActor(l.w, next[0]!, null);
    stepSec(l.sim, 0.2);
    loadRoom(l.w, l.w.layout);
    expect(minions(l)).toHaveLength(2);
    l.sim.enterHub();
    expect(minions(l)).toHaveLength(0);
    l.sim.enterTraining();
    expect(minions(l)).toHaveLength(0);
  });
});

describe('Bundle-Flags', () => {
  it('ne_legion_redirect: a quarter of the damage goes to the undead and may fell them', () => {
    const l = lab({ talents: { nesk_herr_der_legion: 1 } });
    expect(hurt(l, 40)).toBeCloseTo(40, 3);
    cast(l, Slot.Skill1, 0.5);
    const ms = minions(l);
    const hp = ms.map((m) => m.hp);
    expect(hurt(l, 40)).toBeCloseTo(30, 3);
    ms.forEach((m, i) => expect(hp[i]! - m.hp).toBeCloseTo(5, 3));
    for (const m of ms) m.hp = 1;
    l.pl.resource = 0;
    hurt(l, 40);
    stepSec(l.sim, 0.05);
    expect(minions(l)).toHaveLength(0);
    expect(l.pl.resource).toBeGreaterThanOrEqual(8); // both count as fallen
    // the price: −25 % own damage
    const e = foe(l, 12, 5);
    castRaw(l, Slot.Skill2, 0.2);
    expect(lost(e)).toBeCloseTo(150 * 0.75, 0);
  });

  it('ne_soul_shield: Seelenkraft pays a fifth of the damage while it lasts', () => {
    const l = lab({ talents: { nese_aetherhaut: 1 } });
    l.pl.resource = 50;
    const hit = l.a.maxHp * 0.1;
    expect(hurt(l, hit)).toBeCloseTo(hit * 0.8, 2);
    expect(l.pl.resource).toBeCloseTo(48, 5);
    l.pl.resource = 0.5;
    expect(hurt(l, hit)).toBeCloseTo(hit - l.a.maxHp * 0.005, 2);
    expect(l.pl.resource).toBe(0);
    expect(vfx(drain(l.sim))).toContain('shield_soul');
  });

  it('ne_dot_crit: Todesfluch, Siechtum and status DoTs crit; without the talent never', () => {
    for (const on of [false, true]) {
      const l = lab({ talents: on ? { nef_lehre_qual: 1 } : {}, skills: ['ne_siechtum', 'ne_todesfluch', 'ne_seelenraub'] });
      rebase(l.a, S.critChance, 1);
      const e = foe(l, 13, 5);
      cast(l, Slot.Skill1, 0.5);
      cast(l, Slot.Skill2, 2.5);
      const dots = hitsOn(drain(l.sim), e).filter((h) => h.dot);
      expect(dots.length).toBeGreaterThan(5);
      expect(dots.every((h) => h.crit === on)).toBe(true);
      if (on) expect(dots.some((h) => h.dtype === 'soul')).toBe(true);
    }
  });

  it('ne_ghost_hits_grant_resource: 1 per spirit hit, at most 6 per second', () => {
    const l = lab({ talents: { nese_hungrige_geister: 1 }, ult: 'ne_geisterarmee' });
    foe(l, 11, 5);
    cast(l, Slot.Ultimate, 1.5);
    l.pl.resource = 0;
    stepSec(l.sim, 5);
    // six spirits × ~0.9 hits per second
    expect(l.pl.resource).toBeGreaterThan(15);
    expect(l.pl.resource).toBeLessThanOrEqual(6 * 6 + 3);
  });
});

describe('Diener-Talente', () => {
  it('Knochenbund: 3 % less damage per minion (five at most), gone without minions', () => {
    const l = lab({ talents: { nec_bund_knochen: 1, nesk_horde: 1 } });
    const e = foe(l, 25, 12);
    for (let i = 0; i < 2; i++) cast(l, Slot.Skill1, 0.5, -1, 0);
    pacify(l);
    l.pl.combatT = l.w.time;
    stepSec(l.sim, 1.2);
    expect(minions(l)).toHaveLength(6);
    expect(buff(l.a, 'nec_bund_knochen')).toBe(5);
    expect(1 + l.a.stats[S.damageTaken]).toBeCloseTo(0.85, 5);
    for (const m of minions(l)) killActor(l.w, m, null);
    stepSec(l.sim, 1.6);
    expect(buff(l.a, 'nec_bund_knochen')).toBe(0);
    expect(e.alive).toBe(true);
  });

  it('Angriffsbefehl: minions leave their target for mine and strike 20 % faster', () => {
    const l = lab({ talents: { nesk_angriffsbefehl: 1 }, weapon: 'seelenstab' });
    const near = foe(l, 9, 8);
    const far = foe(l, 15, 5);
    cast(l, Slot.Skill1, 0.6, 0.5, 2);
    expect(minions(l).every((m) => m.atkTargetId === near.id)).toBe(true);
    castRaw(l, Slot.Basic, 0.6, 4, 0);
    expect(minions(l).every((m) => m.atkTargetId === far.id)).toBe(true);
    expect(minions(l).every((m) => Math.abs(m.stats[S.attackSpeed] - 0.2) < 1e-6)).toBe(true);
    stepSec(l.sim, 3.2);
    expect(minions(l).every((m) => m.stats[S.attackSpeed] === 0)).toBe(true);
  });

  it('Knochenernte, Knochensplitter, Knochensturm, Wiederkehr react to fallen undead at the place of their fall', () => {
    const l = lab({ talents: { nesk_knochenernte: 1, nec_knochensplitter: 1, nesk_knochensturm: 1 } });
    cast(l, Slot.Skill1, 0.3);
    pacify(l);
    const m = minions(l)[0]!;
    m.x = 15;
    m.y = 8;
    const e = foe(l, 16.5, 8);
    const cd = l.pl.slots[Slot.Skill1].cd;
    l.pl.resource = 0;
    const before = lost(e);
    killActor(l.w, m, null);
    expect(l.pl.resource).toBeGreaterThanOrEqual(12);
    expect(l.pl.slots[Slot.Skill1].cd).toBeCloseTo(cd - 1.5, 2);
    expect(lost(e) - before).toBeCloseTo(80, 0);
    expect(l.w.projectiles).toHaveLength(8);
    expect(l.w.projectiles.every((p) => Math.hypot(p.x - 15, p.y - 8) < 1)).toBe(true);
    stepSec(l.sim, 0.3);
    expect(lost(e) - before).toBeGreaterThanOrEqual(125 - 0.5);

    const l2 = lab({ talents: { nesk_wiederkehr: 1 } });
    let raised = 0;
    for (let i = 0; i < 40; i++) {
      cast(l2, Slot.Skill1, 0.5);
      for (const x of minions(l2)) if (!x.extraSummon) killActor(l2.w, x, null);
      raised += minions(l2).filter((x) => x.extraSummon).length > 0 ? 1 : 0;
      for (const x of minions(l2)) x.life = 0.001;
      stepSec(l2.sim, 0.05);
    }
    expect(raised).toBeGreaterThan(10);
    expect(raised).toBeLessThan(38);
  });

  it('Knochenabbild: the dash leaves a warrior behind, at most every 4 s, in a pool of its own', () => {
    const l = lab({ talents: { nec_wandel_gebein: 1 } });
    castRaw(l, Slot.Dash, 0.4, 1, 0);
    castRaw(l, Slot.Dash, 0.4, -1, 0);
    expect(minions(l)).toHaveLength(1);
    expect(minions(l)[0]!.extraSummon).toBe(true);
    for (let i = 0; i < 2; i++) cast(l, Slot.Skill1, 0.6);
    expect(minions(l)).toHaveLength(5);
  });

  it('minions follow the current stats of their master', () => {
    const l = lab();
    cast(l, Slot.Skill1, 0.5);
    const wd = minions(l)[0]!.stats[S.weaponDamage];
    rebase(l.a, S.minionDamage, 0.5);
    stepSec(l.sim, 0.05);
    expect(minions(l)[0]!.stats[S.weaponDamage]).toBeCloseTo(wd * 1.5, 3);
  });
});

describe('Seelen-Talente', () => {
  it('Nachhall: every fifth death shortens skills and dash by 1 s', () => {
    const l = lab({ talents: { nec_nachhall: 1 } });
    foe(l, 12, 5);
    castRaw(l, Slot.Dash, 0.3, -1, 0);
    castRaw(l, Slot.Skill2, 0.3);
    const [s, d] = [l.pl.slots[Slot.Skill2].cd, l.pl.slots[Slot.Dash].cd];
    for (let i = 0; i < 5; i++) {
      const e = foe(l, 9, 7, 5);
      killActor(l.w, e, null);
    }
    stepSec(l.sim, 0.05);
    expect(s - l.pl.slots[Slot.Skill2].cd).toBeGreaterThan(1);
    expect(d - l.pl.slots[Slot.Dash].cd).toBeGreaterThan(1);
  });

  it('Seelenbund, Seelenhort: only while enough Seelenkraft is held', () => {
    const l = lab({ talents: { nec_bund_seele: 1, nese_seelenhort: 1 } });
    foe(l, 20, 5);
    l.pl.resource = 80;
    stepSec(l.sim, 1.1);
    expect(l.a.stats[S.power]).toBeCloseTo(0.1, 5);
    expect(1 + l.a.stats[S.damageTaken]).toBeCloseTo(0.9, 5);
    l.pl.resource = 10;
    stepSec(l.sim, 1.7);
    expect(l.a.stats[S.power]).toBeCloseTo(0, 5);
  });

  it('Seelenüberladung, Seelenbrand, Splitterseele', () => {
    const l = lab({ talents: { nec_seelenueberladung: 1, nese_seelenbrand: 1, nec_splitterseele: 1 } });
    const e = foe(l, 11, 5);
    l.pl.resource = 100;
    castRaw(l, Slot.Skill2, 0.2);
    expect(vfx(drain(l.sim))).toContain('nova_soul');
    expect(lost(e)).toBeGreaterThanOrEqual(299);
    expect(buff(l.a, 'nese_seelenbrand')).toBe(1);
    slay(l, foe(l, 9, 7, 5));
    expect(l.a.stats[S.critChance]).toBeCloseTo(0.02, 5);
  });

  it('Zehrende Seelen, Geisterecho, Meister der Seelen', () => {
    const l = lab({ talents: { nese_zehrende_seelen: 1, nese_geisterecho: 1 }, weapon: 'seelenstab' });
    const e = foe(l, 12, 5);
    setInput(l.sim, 0, 0, 0, Btn.Attack);
    stepSec(l.sim, 5);
    expect(hasStatus(e, 'soulrot')).toBe(true);
    setInput(l.sim, 0, 0, 0, 0);
    let ghosts = 0;
    for (let i = 0; i < 25; i++) {
      slay(l, foe(l, 9, 7, 5), 'soul');
      stepSec(l.sim, 1);
      ghosts = Math.max(ghosts, minions(l, 'summon_geist').length);
    }
    expect(ghosts).toBeGreaterThan(0);
    const l2 = lab({ talents: { nese_meister_der_seelen: 5 } });
    for (let i = 0; i < 8; i++) slay(l2, foe(l2, 9, 7, 5));
    expect(minions(l2, 'summon_geist')).toHaveLength(1);
  });

  it('Rachegeister: a fading spirit detonates once; Seelenchor counts spirits', () => {
    const l = lab({ talents: { nese_rachegeister: 1 }, ult: 'ne_geisterarmee' });
    const e = foe(l, 10, 6);
    cast(l, Slot.Ultimate, 0.5);
    for (const m of minions(l)) {
      m.atkCd = 1e9;
      m.x = 10;
      m.y = 5;
      m.life = 0.02;
    }
    const b = lost(e);
    stepSec(l.sim, 0.1);
    expect(lost(e) - b).toBeCloseTo(480, -1);
    const l2 = lab({ talents: { nese_seelenchor: 1 }, ult: 'ne_geisterarmee' });
    foe(l2, 12, 5);
    cast(l2, Slot.Ultimate, 1.8);
    expect(l2.a.stats[S.power]).toBeCloseTo(0.12, 5);
  });
});

describe('Fluch-Talente', () => {
  it('Fluchzunge, Fluch der Schwäche: every curse pays and weakens', () => {
    const l = lab({ talents: { nec_fluchzunge: 1, nef_fluch_der_schwaeche: 1 } });
    const e = foe(l, 12, 5);
    l.pl.resource = 0;
    applyStatusId(l.w, e, 'curse', 1, 3, l.a);
    expect(l.pl.resource).toBeCloseTo(3, 5);
    expect(hasStatus(e, 'weaken')).toBe(true);
  });

  it('Fluchbund and Todesangst: react to the death of a cursed enemy', () => {
    const l = lab({ talents: { nec_bund_fluch: 1, nef_todesangst: 1 } });
    const v = foe(l, 12, 5, 50);
    const n = foe(l, 14, 5);
    applyStatusId(l.w, v, 'curse', 1, 5, l.a);
    slay(l, v);
    expect([hasStatus(n, 'curse'), hasStatus(n, 'fear')]).toEqual([true, true]);
    const l2 = lab({ talents: { nec_bund_fluch: 1 } });
    const n2 = foe(l2, 14, 5);
    slay(l2, foe(l2, 12, 5, 50));
    expect(hasStatus(n2, 'curse')).toBe(false);
  });

  it('Verderbnis, Ewiges Leiden, Vollstreckung, Seelenpein', () => {
    const l = lab({ talents: { nef_verderbnis: 1, nef_ewiges_leiden: 1 } });
    const e = foe(l, 12, 5);
    castRaw(l, Slot.Basic, 0.5);
    expect(hasStatus(e, 'soulrot')).toBe(false);
    applyStatusId(l.w, e, 'curse', 1, 2, l.a);
    castRaw(l, Slot.Basic, 0.6);
    expect(statusStacks(e, 'soulrot')).toBe(1);
    castRaw(l, Slot.Skill2, 0.3);
    expect(e.st.some((s) => s.active && s.t > 3.5)).toBe(true);
    const l2 = lab({ talents: { nef_vollstreckung: 1 } });
    const w = foe(l2, 12, 5, 100000);
    w.hp = 15000;
    applyStatusId(l2.w, w, 'curse', 1, 5, l2.a);
    castRaw(l2, Slot.Skill2, 0.2);
    expect(15000 - w.hp).toBeGreaterThan(6000);
    const l3 = lab({ talents: { nef_seelenpein: 1 } });
    const s = foe(l3, 12, 5);
    for (let i = 0; i < 6; i++) applyStatusId(l3.w, s, 'soulrot', 1, 0.1, l3.a);
    expect(lost(s)).toBeCloseTo(80, 0);
  });

  it('Schwächende Präsenz, Fluchfürst: auras in combat, the price is paid', () => {
    const l = lab({ talents: { nec_schwaechende_praesenz: 1, nef_fluchfuerst: 1 } });
    const e = foe(l, 12, 5);
    stepSec(l.sim, 3.2);
    expect([hasStatus(e, 'weaken'), hasStatus(e, 'curse')]).toEqual([true, true]);
    expect(1 + l.a.stats[S.damageTaken]).toBeCloseTo(1.12, 5);
    expect(l.a.stats[S.healTaken]).toBeCloseTo(-0.25, 5);
  });
});

describe('Überleben und Koop', () => {
  it('Seelengefäß and Todesnähe trigger below 30 % — also through Opferritual', () => {
    const l = lab({ talents: { nec_seelengefaess: 1 } });
    const e = foe(l, 11, 5);
    hurt(l, l.a.maxHp * 0.75);
    expect(l.a.hp / l.a.maxHp).toBeGreaterThan(0.44);
    expect(l.a.shield).toBeGreaterThan(0);
    expect(hasStatus(e, 'fear')).toBe(true);
    const l2 = lab({ talents: { nep_todesnaehe: 1 }, skills: ['ne_opferritual', 'ne_seelenraub', 'ne_todesfluch'] });
    l2.a.hp = l2.a.maxHp * 0.32;
    castRaw(l2, Slot.Skill1, 0.2);
    expect(buff(l2.a, 'nep_todesnaehe')).toBe(1);
    expect(l2.a.stats[S.lifesteal]).toBeCloseTo(0.1, 5);
  });

  it('Schreckensschritt, Seelenwanderer, Ernteglück, Totenruhe, Herr der Schwelle, Meister des Grabes', () => {
    const l = lab({ talents: { nec_wandel_schrecken: 1, nep_seelenwanderer: 1, nep_ernteglueck: 1, nep_totenruhe: 1, nec_herr_der_schwelle: 5, nec_meister_des_grabes: 1 } });
    const e = foe(l, 10, 5);
    castRaw(l, Slot.Dash, 0.1, -1, 0);
    expect(hasStatus(e, 'fear')).toBe(true);
    expect(l.a.stats[S.castSpeed]).toBeCloseTo(0.2, 5);
    stepSec(l.sim, 0.3);
    l.pl.resource = 0;
    dropPickup(l.w, PickupKind.SoulOrb, 0, l.a.x, l.a.y);
    stepSec(l.sim, 1);
    expect(l.pl.resource).toBeGreaterThanOrEqual(10);
    l.a.hp = l.a.maxHp / 2;
    l.pl.resource = 0;
    fireTriggers(l.w, l.pl, TE.onRoomClear, null);
    expect(l.pl.resource).toBeCloseTo(25, 0);
    expect(l.a.hp / l.a.maxHp).toBeCloseTo(0.56, 2);
    l.pl.resource = 0;
    fireTriggers(l.w, l.pl, TE.onRoomStart, null);
    expect(l.pl.resource).toBeCloseTo(50, 0);
  });

  it('Totenpakt and Seelenwächter: help for the fallen partner', () => {
    const l = lab({ talents: { nec_totenpakt: 1, nep_seelenwaechter: 1 }, partner: { classId: 'vernichter' } });
    l.w.rules.downed = 'coop';
    l.w.reviveTokens = 2;
    place(l.sim, 1, 14, 9);
    playerDowned(l.w, l.w.players[1]!);
    const g = minions(l, 'summon_skelettkrieger');
    expect(g).toHaveLength(2);
    expect(g.every((m) => Math.hypot(m.x - 14, m.y - 9) < 2)).toBe(true);
    expect(l.a.statsDirty || l.a.stats[S.reviveSpeed] > 0.49).toBe(true);
    reviveBy(l.w, l.pl, l.w.players[1]!, 0.4);
    expect(l.a.shield).toBeGreaterThan(0);
    expect(l.pa!.shield).toBeGreaterThan(0);
  });

  it('Gemeinsame Ernte, Geteilte Seele, Geteiltes Leid feed the partner nearby', () => {
    const l = lab({ talents: { nec_gemeinsame_ernte: 1, nese_geteilte_seele: 1, nef_geteiltes_leid: 1 }, partner: { classId: 'vernichter' } });
    const e = foe(l, 12, 5);
    l.pa!.hp = l.pa!.maxHp / 2;
    const soul = l.w.soulEnergy;
    slay(l, foe(l, 9, 4, 5));
    expect(l.w.soulEnergy).toBeGreaterThan(soul + 1);
    expect(l.pa!.hp).toBeGreaterThan(l.pa!.maxHp * 0.505);
    castRaw(l, Slot.Skill2, 0.2);
    expect(buff(l.pa!, 'nese_geteilte_seele')).toBe(1);
    applyStatusId(l.w, e, 'curse', 1, 2, l.a);
    expect(buff(l.pa!, 'nef_geteiltes_leid')).toBe(1);
  });

  it('Knochenwache: one skeleton stays with the partner, taunts his attackers and shields him', () => {
    const l = lab({ talents: { nesk_knochenwache: 1 }, partner: { classId: 'vernichter' } });
    place(l.sim, 1, 15, 9);
    const e = foe(l, 16.5, 9);
    e.ai!.targetId = l.pa!.id;
    cast(l, Slot.Skill1, 0.6, -2, 0);
    stepSec(l.sim, 3.5);
    const guards = minions(l).filter((m) => m.s0 > l.w.time);
    expect(guards).toHaveLength(1);
    expect(Math.hypot(guards[0]!.x - l.pa!.x, guards[0]!.y - l.pa!.y)).toBeLessThan(4.5);
    expect(e.ai!.tauntId).toBe(guards[0]!.id);
    expect(1 + l.pa!.stats[S.damageTaken]).toBeCloseTo(0.94, 5);
    // the partner walks away: the guard returns to its master
    place(l.sim, 1, 25, 14);
    stepSec(l.sim, 5);
    expect(minions(l).filter((m) => m.s0 > l.w.time)).toHaveLength(0);
  });
});
