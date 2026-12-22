/** Nharos in his arena, phases I–IV: every mechanic together and alone (docs/regions/finsternis.md, E-A07 … E-A16, E-C06 … E-C11). */
import { describe, expect, it } from 'vitest';
import { Btn } from '../../../../../src/sim/api';
import { killActor } from '../../../../../src/sim/combat/damage';
import { statusStacks } from '../../../../../src/sim/combat/status';
import type { Actor } from '../../../../../src/sim/core/entities';
import { DB, NHAROS, put, setInput } from './kit';
import { stage, type Stage, type StageOpts } from './stage';

/** Into a phase (0 … 3) and past its transition. */
function phase(n: number, players: number, opts: StageOpts = {}): Stage {
  const s = stage(NHAROS, players, [1, 0.79, 0.59, 0.34][n], opts);
  if (n > 0) expect(s.until(() => s.boss.ai!.phase === n && s.boss.invulnT <= 0.3 && (!s.w.run.cutscene || s.w.run.cutscene === ''), 20)).toBe(true);
  s.run(0.5);
  s.boss.immortal = true;
  return s;
}
const hits = (s: Stage, i: number, since = 0): number => s.rec.damage.filter((d) => d.target === s.p[i].id && d.t > since && !d.dot && !d.inZone).length;
const kin = (s: Stage, id: string): Actor[] => s.w.actors.filter((a) => a.alive && a.enemyDef?.id === id);

describe('phase I', () => {
  function caught(players: number): Stage {
    const s = phase(0, players);
    s.around(0, 90, 7);
    if (players > 1) s.around(1, 90, 14);
    s.boss.ai!.targetId = s.p[0].id;
    expect(s.until(() => s.nh().swallowed >= 0, 8, 'verschlingen')).toBe(true);
    return s;
  }
  it('Verschlingen together: the partner strikes him free', () => {
    const s = caught(2);
    const i = s.nh().swallowed;
    s.run(1.2);
    expect(s.p[i].hp).toBeLessThan(s.p[i].maxHp);
    // his own blows do not open the maw
    s.hit(i, s.boss, s.boss.maxHp * 0.02);
    s.run(0.2);
    expect(s.nh().swallowed).toBe(i);
    s.hit(1 - i, s.boss, s.boss.maxHp * 0.01);
    s.run(0.2);
    expect(s.nh().swallowed).toBe(-1);
    expect(s.p[i].invulnT).toBeGreaterThan(0.5);
    expect(s.p[i].targetable).toBe(true);
    expect(Math.hypot(s.p[i].x - s.boss.x, s.p[i].y - s.boss.y)).toBeGreaterThan(5);
  });
  it('Verschlingen alone: he strikes himself free; at the latest after eight seconds he is spat out', () => {
    const s = caught(1);
    s.run(0.5);
    s.hit(0, s.boss, s.boss.maxHp * 0.01);
    s.run(0.2);
    expect(s.nh().swallowed).toBe(-1);
    const t = caught(1);
    const t0 = t.sim.time;
    expect(t.until(() => t.nh().swallowed < 0, 10)).toBe(true);
    expect(t.sim.time - t0).toBeGreaterThan(7.5);
    expect(t.sim.time - t0).toBeLessThan(8.5);
    expect(t.p[0].hp).toBeGreaterThan(t.p[0].maxHp * 0.3);
  });
  it('Verschlingen: who steps out of the mark in time is not caught', () => {
    const s = phase(0, 1);
    s.around(0, 90, 7);
    let jumped = false;
    s.until(() => s.state('verschlingen') >= 2, 8, 'verschlingen', () => {
      if (!jumped && s.state('verschlingen') === 1 && s.boss.ai!.n[4] === 1) (jumped = true), put(s.sim, 0, s.p[0].x + 5, s.p[0].y);
    });
    s.run(0.5);
    expect(jumped).toBe(true);
    expect(s.nh().swallowed).toBe(-1);
  });
  it('Ewige Finsternis: he does not roar', () => {
    for (const ngPlus of [false, true]) {
      const s = phase(0, 1, { ngPlus });
      s.around(0, 90, 6);
      const roared = s.until(() => s.state('bruellen') !== 0, 6, 'bruellen');
      expect(roared).toBe(!ngPlus);
      expect(s.said('Ihr kennt uns schon.')).toBe(ngPlus ? 1 : 0);
    }
  });
});

describe('Finsternispuls', () => {
  const strike = (s: Stage, place: () => void): void => {
    const keep = (): void => {
      place();
      for (const z of s.w.zones) z.life = 0; // the pools of the phase would hide what the pulse does
    };
    expect(s.until(() => s.nh().pulseT > 0, 6, 'finsternispuls', keep)).toBe(true);
    s.run(3.3, null, keep);
  };
  it('together: apart it strikes both, side by side or at an anchor nobody; a dash does not help', () => {
    const apart = phase(1, 2);
    strike(apart, () => {
      apart.around(0, 20, 8);
      apart.around(1, 200, 8);
      apart.w.players[0]!.dashT = 0.2;
      apart.p[0].invulnT = 0.2;
    });
    expect([hits(apart, 0), hits(apart, 1)]).toEqual([1, 1]);
    expect(statusStacks(apart.p[1], 'voidtouched')).toBeGreaterThanOrEqual(1);
    const near = phase(1, 2);
    strike(near, () => (near.around(0, 20, 8), near.around(1, 40, 8)));
    expect(hits(near, 0) + hits(near, 1)).toBe(0);
    const held = phase(1, 2);
    const a = (n: number, i: number): Actor => put(held.sim, i, held.w.layout.tags[`anchor${n}`].x, held.w.layout.tags[`anchor${n}`].y - 2);
    strike(held, () => (a(3, 0), a(7, 1)));
    expect(hits(held, 0) + hits(held, 1)).toBe(0);
  });
  it('alone: his echo or an anchor', () => {
    const s = phase(1, 1);
    s.run(4, null, () => s.around(0, 20, 8));
    strike(s, () => s.around(0, 20, 8));
    expect(hits(s, 0)).toBe(0);
    const away = phase(1, 1);
    away.run(4, null, () => away.around(0, 20, 8));
    let warned = false;
    strike(away, () => {
      warned ||= away.nh().pulseT > 0;
      away.around(0, warned ? 200 : 20, 8);
    });
    expect(hits(away, 0)).toBe(1);
  });
});

describe('phase II', () => {
  it('pools open under the chorus, announced, at most four, never beside an anchor', () => {
    const s = phase(1, 2);
    let most = 0;
    const seen = new Map<number, { x: number; y: number; t: number }>();
    s.run(50, null, () => {
      const open = s.w.zones.filter((z) => z.active && z.def.id === 'fi_verderbnis_gross');
      most = Math.max(most, open.length);
      for (const z of open) if (!seen.has(z.id)) seen.set(z.id, { x: z.x, y: z.y, t: s.sim.time });
    });
    expect(seen.size).toBeGreaterThanOrEqual(4);
    expect(most).toBeLessThanOrEqual(4);
    for (const z of seen.values()) {
      for (let n = 1; n <= 7; n++) expect(Math.hypot(s.w.layout.tags[`anchor${n}`].x - z.x, s.w.layout.tags[`anchor${n}`].y - z.y)).toBeGreaterThan(6.9);
      expect(s.rec.teles.some((t) => t.shape.k === 'circle' && Math.hypot(t.x - z.x, t.y - z.y) < 0.1 && Math.abs(z.t - t.t - 1.5) < 0.15)).toBe(true);
    }
  });
  it('Aus der Reihe: six alone, eight together; every fallen one gives two soul energy', () => {
    for (const [players, n] of [[1, 6], [2, 8]]) {
      const s = phase(1, players);
      s.around(0, 90, 18);
      s.until(() => kin(s, 'fi_schemen').length > 0, 6, 'aus_der_reihe');
      expect(kin(s, 'fi_schemen').length).toBe(n);
      s.run(1.2);
      s.w.soulEnergy = 0;
      killActor(s.w, kin(s, 'fi_schemen')[0], null);
      expect(s.w.soulEnergy).toBeGreaterThanOrEqual(2);
    }
  });
});

describe('phase III: the anchors', () => {
  it('six bodies, he hangs in the middle; a broken one costs him three percent, silences its echo and shelters no more', () => {
    const s = phase(2, 1);
    expect(kin(s, 'fi_kettenanker').length).toBe(6);
    const c = s.w.layout.tags.center;
    s.boss.kx = 40;
    s.run(1);
    expect(Math.hypot(s.boss.x - c.x, s.boss.y - c.y)).toBeLessThan(0.2);
    s.around(0, 90, 10);
    expect(s.until(() => s.state('siegelecho_malgrath') !== 0, 6, 'siegelecho_malgrath')).toBe(true);
    s.run(6);
    const before = s.boss.hp;
    const a2 = kin(s, 'fi_kettenanker').find((e) => e.s2 === 2)!;
    s.hit(0, a2, a2.hp + 1);
    s.run(0.2);
    expect((before - s.boss.hp) / s.boss.maxHp).toBeCloseTo(0.03, 2);
    expect(s.until(() => s.state('siegelecho_malgrath') !== 0, 6, 'siegelecho_malgrath')).toBe(false);
    expect(s.until(() => s.state('siegelecho_urdan') !== 0, 6, 'siegelecho_urdan')).toBe(true);
    s.run(4);
    const t0 = s.sim.time;
    let warned = false;
    const beside = (): void => {
      warned ||= s.nh().pulseT > 0;
      const t = s.w.layout.tags.anchor2;
      if (warned) put(s.sim, 0, t.x, t.y - 2);
      else s.around(0, 300, 8);
    };
    s.until(() => s.nh().pulseT > 0, 6, 'finsternispuls', beside);
    s.run(3.3, null, beside);
    expect(hits(s, 0, t0)).toBe(1);
  });
  it('carriers who were released are free from the start: their anchors are gone and count', () => {
    const s = phase(2, 1, { flags: ['decision_wald_welken', 'decision_lied_schweigen'] });
    expect(kin(s, 'fi_kettenanker').map((e) => e.s2).sort()).toEqual([2, 3, 4, 5]);
    expect(s.boss.hp / s.boss.maxHp).toBeCloseTo(0.53, 2);
    expect(s.until(() => s.state('siegelecho_urdan') !== 0, 5, 'siegelecho_urdan')).toBe(false);
  });
  it('two voices (Veteran): two different echoes, the second 0.8 s after the first; with one anchor left none', () => {
    const s = phase(2, 1, { difficulty: 'veteran' });
    s.around(0, 90, 8);
    expect(s.until(() => s.state('siegelecho_doppelt') === 1, 6, 'siegelecho_doppelt')).toBe(true);
    const pair = [s.boss.ai!.n[0], s.boss.ai!.n[1]];
    expect(pair[0]).not.toBe(pair[1]);
    s.until(() => s.state('siegelecho_doppelt') === 0, 6);
    s.run(2);
    for (const e of kin(s, 'fi_kettenanker').slice(1)) s.hit(0, e, e.hp + 1);
    s.run(3);
    expect(s.until(() => s.state('siegelecho_doppelt') !== 0, 6, 'siegelecho_doppelt')).toBe(false);
  });
});

describe('phase IV: the bond', () => {
  it('Bandriss together: too far hurts both, near enough nobody; the next time it is the other way round', () => {
    const s = phase(3, 2);
    let mode = 0;
    const seen: boolean[] = [];
    for (let k = 0; k < 2; k++) {
      s.run(0.5);
      const i = s.def.attacks.findIndex((a) => a.id === 'bandriss');
      s.nh().cds[i] = 0;
      s.rec.run(1 / 60);
      expect(s.nh().strain).toBe(1);
      const far = s.nh().far;
      seen.push(far);
      const wrong = (): void => void (s.around(0, 0, far ? 8 : 1), s.around(1, 180, far ? 8 : 1));
      const right = (): void => void (s.around(0, 0, 3.5), s.around(1, 180, 3.5));
      let t0 = s.sim.time;
      s.run(1.9, null, wrong);
      expect(hits(s, 0, t0), 'announcement').toBe(0);
      s.run(2, null, wrong);
      expect(hits(s, 0, t0)).toBeGreaterThanOrEqual(3);
      expect(hits(s, 1, t0)).toBe(hits(s, 0, t0));
      t0 = s.sim.time + 0.05;
      s.run(3.5, null, right);
      expect(hits(s, 0, t0) + hits(s, 1, t0)).toBe(0);
      s.run(2, null, right);
      expect(s.nh().strain).toBe(0);
      mode++;
    }
    expect(mode).toBe(2);
    expect(seen[0]).not.toBe(seen[1]);
  });
  it('Bandriss alone: the echo stands opposite of the centre', () => {
    const s = phase(3, 1);
    const i = s.def.attacks.findIndex((a) => a.id === 'bandriss');
    s.nh().cds[i] = 0;
    s.rec.run(1 / 60);
    const far = s.nh().far;
    s.run(4, null, () => s.around(0, 0, far ? 9 : 1.2));
    expect(hits(s, 0)).toBeGreaterThan(0);
    const t0 = s.sim.time + 0.05;
    s.run(3, null, () => s.around(0, 0, 4));
    expect(hits(s, 0, t0)).toBe(0);
  });
  it('Vertauschung: together they change places, alone he stands on the other side of the centre', () => {
    const s = phase(3, 2);
    s.around(0, 10, 9);
    s.around(1, 170, 6);
    const [a, b] = s.p.map((q) => ({ x: q.x, y: q.y }));
    expect(s.until(() => s.nh().swapT > 0, 4, 'vertauschung')).toBe(true);
    expect(s.rec.teles.filter((t) => t.follow === s.p[0].id || t.follow === s.p[1].id).length).toBeGreaterThanOrEqual(2);
    const bond = (): string | undefined => s.w.layout.holds?.find((h) => h.key === 'bond')?.change;
    expect(bond()).toBe('bond_knot');
    s.until(() => s.nh().swapT <= 0, 4);
    expect(bond()).toBe('bond_crimson'); // the knot is undone, for whoever joins later as well
    expect(Math.hypot(s.p[0].x - b.x, s.p[0].y - b.y)).toBeLessThan(0.5);
    expect(Math.hypot(s.p[1].x - a.x, s.p[1].y - a.y)).toBeLessThan(0.5);
    expect(s.p[0].invulnT).toBeGreaterThan(0.3);
    const lone = phase(3, 1);
    lone.around(0, 10, 9);
    const c = lone.w.layout.tags.center;
    lone.until(() => lone.nh().swapT > 0, 4, 'vertauschung');
    lone.until(() => lone.nh().swapT <= 0, 4);
    expect(Math.atan2(lone.p[0].y - c.y, lone.p[0].x - c.x)).toBeCloseTo((-170 * Math.PI) / 180, 1);
  });
  it('Bandknoten (Albtraum): the change falls into the moment in which the announced mode begins', () => {
    const s = phase(3, 2, { difficulty: 'albtraum' });
    s.around(0, 0, 4);
    s.around(1, 180, 4);
    const x = s.p[0].x;
    const at = (id: string): number => s.def.attacks.findIndex((a) => a.id === id);
    s.nh().cds[at('bandknoten')] = 0;
    s.rec.run(0.5);
    expect(s.nh().swapT).toBe(0);
    s.nh().cds[at('bandriss')] = 0;
    s.nh().cds[at('bandknoten')] = 0;
    s.rec.run(0.6);
    expect(s.nh().strain).toBe(1);
    expect(s.nh().swapT).toBeGreaterThan(0);
    const bond = (): string | undefined => s.w.layout.holds?.find((h) => h.key === 'bond')?.change;
    expect(bond()).toBe('bond_knot');
    s.until(() => s.nh().strain === 2, 3);
    s.run(1 / 30);
    expect(bond(), 'the rule that runs now').toBe(s.nh().far ? 'bond_far' : 'bond_near');
    expect(Math.abs(s.p[0].x - x)).toBeGreaterThan(6);
  });
  it('Überfüllung: the bond bursts at both when it is full, a soul act discharges it', () => {
    for (const act of [false, true]) {
      const s = phase(3, 2);
      s.around(0, 0, 4);
      s.around(1, 180, 4);
      s.w.soulEnergy = 40;
      expect(s.until(() => s.nh().fillWarn > 0, 4, 'ueberfuellung')).toBe(true);
      s.until(() => s.nh().fillT > 0, 4);
      let pressed = 0;
      s.run(12, null, () => {
        if (act && s.w.soulEnergy > 85 && pressed < 2) pressed++, setInput(s.sim, 0, 0, 0, Btn.Soul);
        else setInput(s.sim, 0, 0, 0, 0);
      });
      expect(s.said('Entladen')).toBe(act ? 1 : 0);
      expect(hits(s, 0) + hits(s, 1)).toBe(act ? 0 : 2);
      if (!act) {
        expect(s.w.soulEnergy).toBeLessThan(60);
      }
    }
  });
  it('Überfüllung: a bond that is full from the start still marks both players before it bursts', () => {
    const s = phase(3, 2);
    s.around(0, 0, 4);
    s.around(1, 180, 4);
    s.w.soulEnergy = s.w.soulEnergyMax;
    expect(s.until(() => s.nh().fillWarn > 0, 4, 'ueberfuellung')).toBe(true);
    s.run(6, null, () => setInput(s.sim, 0, 0, 0, 0));
    const burst = s.rec.damage.filter((d) => d.source === s.boss.id && !d.dot && !d.inZone && s.p.some((a) => a.id === d.target));
    expect(burst.length).toBe(2);
    for (const d of burst) expect(s.rec.teles.some((t) => t.hostile && t.follow === d.target && t.shape.k === 'circle' && t.shape.r === 1.2 && d.t - t.t > 1.4 && d.t - t.t < 2.5)).toBe(true);
  });
  it('Falsches Echo together: a wall between them, each fights the shadow of the other, he waits; two dead shadows end it', () => {
    const s = phase(3, 2);
    s.around(0, 10, 8);
    s.around(1, 60, 8);
    expect(s.until(() => s.nh().wallWarn > 0, 6, 'falsches_echo')).toBe(true);
    expect(s.until(() => kin(s, 'fi_partnerschatten').length === 2, 5)).toBe(true);
    const wall = s.w.zones.find((z) => z.active && z.def.id === 'fi_finsterniswand')!;
    const side = (a: Actor): number => Math.sign(-(a.x - wall.x) * Math.sin(wall.dir) + (a.y - wall.y) * Math.cos(wall.dir));
    expect(side(s.p[0])).not.toBe(side(s.p[1]));
    const sh = kin(s, 'fi_partnerschatten');
    expect(sh.map((e) => side(e) === side(s.p[e.s2]))).toEqual([true, true]);
    // each wears the class of the partner
    expect(sh.map((e) => e.extra - 1)).toEqual(sh.map((e) => DB.classes.index(s.w.players[1 - e.s2]!.loadout.classId)));
    expect(s.hit(0, s.boss, 1000)).toBe(0);
    // nobody gets through the wall
    s.run(2, null, () => setInput(s.sim, 0, -Math.sin(wall.dir) * -side(s.p[0]), Math.cos(wall.dir) * -side(s.p[0])));
    expect(side(s.p[0])).not.toBe(side(s.p[1]));
    for (const e of sh) s.hit(e.s2, e, e.hp + 10);
    s.run(0.3);
    expect(s.w.zones.some((z) => z.active && z.def.id === 'fi_finsterniswand')).toBe(false);
    s.run(0.5);
    expect(s.hit(0, s.boss, 1000)).toBeGreaterThan(0);
  });
  it('Falsches Echo alone: the own echo, no wall; a shadow that still stands after fifteen seconds takes its share', () => {
    const s = phase(3, 1);
    s.around(0, 10, 8);
    expect(s.until(() => kin(s, 'fi_partnerschatten').length === 1, 8, 'falsches_echo')).toBe(true);
    expect(s.w.zones.some((z) => z.active && z.def.id === 'fi_finsterniswand')).toBe(false);
    for (const e of kin(s, 'fi_partnerschatten')) e.noAi = true;
    const hp = s.p[0].hp / s.p[0].maxHp;
    s.run(15.5);
    expect(kin(s, 'fi_partnerschatten').length).toBe(0);
    expect(hp - s.p[0].hp / s.p[0].maxHp).toBeCloseTo(0.15, 1);
  });
  it('Geliehener Funke: standing up again costs nothing but feeds him, never above the threshold of the phase', () => {
    const s = phase(3, 2);
    s.boss.hp = s.boss.maxHp * 0.25;
    s.w.reviveTokens = 1;
    s.run(0.2);
    s.around(0, 0, 4);
    killActor(s.w, s.p[1], null);
    s.run(0.2);
    expect(s.p[1].downed).toBe(true);
    put(s.sim, 0, s.p[1].x + 1, s.p[1].y);
    s.run(6, null, () => setInput(s.sim, 0, 0, 0, Btn.Interact));
    expect(s.p[1].downed).toBe(false);
    expect(s.w.reviveTokens).toBe(1);
    expect(s.said('Geliehener Funke')).toBe(1);
    expect(s.boss.hp / s.boss.maxHp).toBeCloseTo(0.28, 2);
  });
  it('Nachhall der Vierzehn (Ewige Finsternis): a pair on one chain, the fallen one stands up again unless the other falls too', () => {
    const s = phase(3, 2, { ngPlus: true });
    s.around(0, 90, 16);
    s.around(1, 100, 16);
    expect(s.until(() => kin(s, 'fi_seelenhaescher').length === 2, 8, 'nachhall_der_vierzehn')).toBe(true);
    s.run(1.5);
    const a = kin(s, 'fi_seelenhaescher')[0];
    s.hit(0, a, a.hp + 10);
    s.run(5);
    expect(kin(s, 'fi_seelenhaescher').length).toBe(1);
    s.run(2.5);
    expect(kin(s, 'fi_seelenhaescher').length).toBe(2);
    for (const e of kin(s, 'fi_seelenhaescher')) s.hit(0, e, e.hp + 10);
    s.run(8);
    expect(kin(s, 'fi_seelenhaescher').length).toBe(0);
  });
});

describe('Drängen', () => {
  it('after ten minutes of fighting he presses on', () => {
    const s = phase(0, 1);
    s.nh().fightT = 598;
    s.run(1);
    expect(s.said('Sie drängen')).toBe(0);
    s.run(2);
    expect(s.said('Sie drängen')).toBe(1);
  });
});
