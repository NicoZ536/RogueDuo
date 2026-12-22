/** The two wardens in their real arenas: every mechanic together and alone (docs/regions/finsternis.md, E-C01 … E-C05, E-C14). */
import { describe, expect, it } from 'vitest';
import { mechState } from '../../../../../src/sim/bosses/framework';
import { hasStatus } from '../../../../../src/sim/combat/status';
import type { Actor } from '../../../../../src/sim/core/entities';
import { burning, fiRoom } from '../../../../../src/sim/regions/finsternis/room';
import { KOLOSS, NHAROS, RICHTER, put } from './kit';
import { stage, type Stage } from './stage';

const plea = (s: Stage) => mechState(s.boss, 'fi_fuersprache');

describe('Seelenrichter: Fürsprache', () => {
  function sentence(players: number): { s: Stage; who: number } {
    const s = stage(RICHTER, players, 0.45);
    s.run(4);
    s.around(0, 180, 6);
    if (players > 1) s.around(1, 0, 6);
    if (players > 1) s.p[1].hp = s.p[1].maxHp * 0.6;
    expect(s.until(() => plea(s).step === 1, 10, 'fuersprache')).toBe(true);
    return { s, who: plea(s).n[0] };
  }
  it('together: names the weaker one; three seconds side by side lift the sentence and the judge reels', () => {
    const { s, who } = sentence(2);
    expect(who).toBe(1);
    expect(hasStatus(s.p[1], 'mark')).toBe(true);
    s.run(1);
    expect(plea(s).step).toBe(1);
    const normal = s.hit(0, s.boss, 100, true);
    // not in one piece: two seconds, a step away, the rest
    put(s.sim, 0, s.p[1].x + 1.5, s.p[1].y);
    s.run(2);
    expect(plea(s).step).toBe(1);
    s.around(0, 180, 6);
    s.run(1);
    put(s.sim, 0, s.p[1].x + 1.5, s.p[1].y);
    s.run(1.3);
    expect(s.said('Urteil aufgehoben')).toBe(1);
    expect(hasStatus(s.p[1], 'mark')).toBe(false);
    expect(s.p[1].downed).toBe(false);
    expect(s.hit(0, s.boss, 100, true) / normal).toBeGreaterThan(1.2);
    // no attack while he reels
    let struck = false;
    s.rec.run(5, () => (struck ||= s.boss.ai!.state !== 0));
    expect(struck).toBe(false);
  });
  it('together: nobody speaks for him — he goes down, but he is not dead', () => {
    const { s, who } = sentence(2);
    s.run(8.5);
    expect(s.said('Vollstreckt')).toBe(1);
    expect(s.p[who].downed).toBe(true);
    expect(s.w.players[who]!.dead).toBe(false);
    expect(s.p[1 - who].downed).toBe(false);
  });
  it('alone: the own soul echo speaks for him', () => {
    const { s } = sentence(1);
    const f = fiRoom(s.w);
    expect(Math.hypot(f.echoX - s.p[0].x, f.echoY - s.p[0].y)).toBeGreaterThan(3.5);
    put(s.sim, 0, f.echoX, f.echoY);
    s.run(3.3);
    expect(s.said('Urteil aufgehoben')).toBe(1);
  });
  it('beam and cross-examination are silent while the sentence runs, and it comes at most every 30 seconds', () => {
    const { s } = sentence(2);
    const t0 = s.sim.time;
    let beam = false;
    s.rec.run(7, () => {
      s.boss.ai!.gcd = Math.min(s.boss.ai!.gcd, 0.1);
      beam ||= s.state('urteilsstrahl') !== 0;
    });
    expect(beam).toBe(false);
    s.run(2);
    s.p[plea(s).n[0]].downed = false;
    expect(s.until(() => plea(s).step === 1, 30, 'fuersprache') ? s.sim.time - t0 : 99).toBeGreaterThan(29);
  });
});

describe('Seelenrichter: the scales', () => {
  const plate = (s: Stage, n: number) => s.w.layout.tags[`plate${n}`];
  const said = 'Die Waage steht still';
  it('together: one each with the same share of life silences the beam for ten seconds', () => {
    const s = stage(RICHTER, 2, 0.45);
    s.run(4);
    put(s.sim, 0, plate(s, 1).x, plate(s, 1).y);
    put(s.sim, 1, plate(s, 2).x, plate(s, 2).y);
    s.p[1].hp = s.p[1].maxHp * 0.6;
    s.run(2.5);
    expect(s.said(said)).toBe(0);
    expect(s.said('Ungleich')).toBe(1);
    s.p[1].hp = s.p[1].maxHp * 0.95;
    s.run(1.8);
    expect(s.said(said)).toBe(1);
    const t0 = s.sim.time;
    s.around(0, 200, 5);
    const beam = s.def.attacks.findIndex((a) => a.id === 'urteilsstrahl');
    s.boss.ai!.cds[beam] = 0.5;
    let at = 0;
    s.rec.run(14, () => {
      for (let i = 0; i < s.boss.ai!.cds.length; i++) if (i !== beam) s.boss.ai!.cds[i] = 9;
      if (!at && s.state('urteilsstrahl') !== 0) at = s.sim.time;
    });
    expect(at - t0).toBeGreaterThan(9);
    expect(at - t0).toBeLessThan(12);
  });
  it('a beam that already burns goes out', () => {
    const s = stage(RICHTER, 2, 0.45);
    s.run(4);
    s.until(() => s.state('urteilsstrahl') === 2, 8, 'urteilsstrahl', () => {
      put(s.sim, 0, plate(s, 1).x, plate(s, 1).y);
      put(s.sim, 1, plate(s, 2).x - 4, plate(s, 2).y);
    });
    mechState(s.boss, 'fi_waagschalen').n[0] = 1.45;
    put(s.sim, 1, plate(s, 2).x, plate(s, 2).y);
    s.run(0.2, 'urteilsstrahl');
    expect(s.said(said)).toBe(1);
    expect(s.state('urteilsstrahl')).toBe(0);
  });
  it('alone: a second on the first plate leaves the echo there, then the other one', () => {
    const s = stage(RICHTER, 1, 0.45);
    s.run(4);
    put(s.sim, 0, plate(s, 1).x, plate(s, 1).y);
    s.run(1.2);
    put(s.sim, 0, plate(s, 2).x, plate(s, 2).y);
    s.run(2);
    expect(s.said(said)).toBe(1);
  });
  it('the plates lie dead in the first phase', () => {
    const s = stage(RICHTER, 2);
    s.run(1);
    put(s.sim, 0, plate(s, 1).x, plate(s, 1).y);
    put(s.sim, 1, plate(s, 2).x, plate(s, 2).y);
    s.run(3);
    expect(s.said(said)).toBe(0);
  });
  it('the beam looks for the one with more life', () => {
    for (const rich of [0, 1]) {
      const s = stage(RICHTER, 2);
      s.p[1 - rich].hp = s.p[1 - rich].maxHp * 0.5;
      expect(s.until(() => s.state('urteilsstrahl') !== 0, 8, 'urteilsstrahl')).toBe(true);
      expect(s.boss.ai!.targetId).toBe(s.p[rich].id);
    }
  });
});

describe('Knochenkoloss: lantern cores', () => {
  const cores = (s: Stage): Actor[] => s.w.actors.filter((a) => a.alive && a.enemyDef?.id === 'fi_laternenkern');
  it('closed he takes a fifth; an arm sweep lays both cores bare for four seconds, blows on them go through', () => {
    const s = stage(KOLOSS, 1);
    s.run(1);
    const closed = s.hit(0, s.boss, 1000, true);
    expect(cores(s).length).toBe(0);
    expect(s.until(() => cores(s).length === 2, 20, 'armfeger')).toBe(true);
    const t0 = s.sim.time;
    const before = s.boss.hp;
    s.hit(0, cores(s)[0], 1000);
    expect((before - s.boss.hp) / closed).toBeGreaterThan(5);
    // his body stays closed meanwhile
    expect(s.hit(0, s.boss, 1000, true) / closed).toBeLessThan(1.3);
    let moved = false;
    s.until(() => cores(s).length === 0, 8, null, () => (moved ||= s.boss.ai!.state === 1));
    expect(s.sim.time - t0).toBeGreaterThan(3.5);
    expect(s.sim.time - t0).toBeLessThan(4.5);
    expect(moved).toBe(false);
  });
  it('the sweep comes at the latest with every fourth attack', () => {
    const s = stage(KOLOSS, 1);
    const order: string[] = [];
    let was = false;
    s.rec.run(60, () => {
      const ai = s.boss.ai!;
      if (ai.state !== 0 && !was) order.push(s.def.attacks[ai.atkIdx].id);
      was = ai.state !== 0;
      put(s.sim, 0, s.boss.x, s.boss.y + s.boss.radius + 2);
    });
    expect(order.length).toBeGreaterThan(8);
    let since = 0;
    for (const id of order) {
      since = id === 'armfeger' ? 0 : since + 1;
      expect(since, order.join(' ')).toBeLessThan(4);
    }
  });
  it('the eclipse pulse: apart both are struck, together or beside a lantern nobody', () => {
    const run = (edit: (s: Stage) => void, players = 2): number => {
      const s = stage(KOLOSS, players);
      s.run(21, null, () => edit(s));
      return s.rec.damage.filter((d) => d.source === 0 && !d.dot).length;
    };
    expect(run((s) => (s.around(0, 90, 12), s.around(1, 0, 12)))).toBe(2);
    expect(run((s) => (s.around(0, 90, 12), s.around(1, 80, 12)))).toBe(0);
    const at = (s: Stage, i: number, n: number): Actor => put(s.sim, i, s.w.layout.tags[`lantern${n}`].x + 1.5, s.w.layout.tags[`lantern${n}`].y);
    expect(run((s) => (at(s, 0, 1), at(s, 1, 3)))).toBe(0);
    expect(run((s) => at(s, 0, 2), 1)).toBe(0);
  });
  it('Laternenraub (Ewige Finsternis): one lantern goes out for a while, never fewer than two burn, then it lights itself', () => {
    const s = stage(KOLOSS, 1, 0.9, { ngPlus: true });
    s.run(1);
    expect(burning(s.w)).toBe(4);
    s.until(() => burning(s.w) < 4, 30, 'laternenraub');
    expect(burning(s.w)).toBe(3);
    const least = { n: 4 };
    s.run(40, 'laternenraub', () => (least.n = Math.min(least.n, burning(s.w))));
    expect(least.n).toBeGreaterThanOrEqual(2);
    s.run(16);
    expect(burning(s.w)).toBe(4);
  });
});

describe('Knochenkoloss: the halves', () => {
  const halves = (s: Stage): Actor[] => s.w.actors.filter((a) => a.alive && a.enemyDef?.id === 'fi_koloss_haelfte');
  function split(players: number): Stage {
    const s = stage(KOLOSS, players, 0.45);
    expect(s.until(() => halves(s).length === 2, 10)).toBe(true);
    s.run(3);
    return s;
  }
  const fell = (s: Stage, e: Actor): number => s.hit(0, e, e.hp + 10);
  for (const [players, window] of [[2, 6], [1, 12]]) {
    it(`${players === 2 ? 'together' : 'alone'}: both within ${window} seconds end the fight`, () => {
      const s = split(players);
      expect(s.boss.targetable).toBe(false);
      const [a, b] = halves(s);
      fell(s, a);
      s.run(window - 1);
      expect(s.boss.alive).toBe(true);
      expect(s.said('Eine Hälfte liegt')).toBe(1);
      fell(s, b);
      s.run(0.3);
      expect(s.boss.alive).toBe(false);
      expect(s.rec.events.some((e) => e.t === 'death' && e.ent === s.boss.id)).toBe(true);
    });
    it(`${players === 2 ? 'together' : 'alone'}: too late, and both stand again with a quarter of his life — as often as it takes`, () => {
      const s = split(players);
      for (let round = 0; round < 2; round++) {
        fell(s, halves(s)[0]);
        s.run(window + 0.3);
        expect(s.said('Der Koloss setzt sich zusammen')).toBe(round + 1);
        // untouchable while they grow together
        const last = halves(s)[0];
        expect(s.hit(0, last, 1000)).toBe(0);
        s.run(4.2);
        const two = halves(s);
        expect(two.length).toBe(2);
        expect((two[0].maxHp + two[1].maxHp) / s.boss.maxHp).toBeCloseTo(0.25, 2);
      }
      const [a, b] = halves(s);
      fell(s, a);
      fell(s, b);
      s.run(0.3);
      expect(s.boss.alive).toBe(false);
    });
  }
  it('what he leaves behind lies in the middle, not where he fell, and is marked before it is there', () => {
    const s = stage(KOLOSS, 1, 0.9);
    s.run(1);
    const c = s.w.layout.tags.center;
    s.boss.x = c.x - 13;
    s.boss.hp = s.boss.maxHp * 0.45;
    const pool = () => s.w.zones.find((z) => z.active && z.def.id === 'fi_verderbnis_gross');
    expect(s.until(() => !!pool(), 12)).toBe(true);
    expect([pool()!.x, pool()!.y]).toEqual([c.x, c.y]);
    expect(s.rec.teles.some((t) => t.hostile && t.shape.k === 'circle' && t.x === c.x && t.y === c.y && s.sim.time - t.t > 2.3)).toBe(true);
  });
  it('together each half goes for its own player', () => {
    const s = split(2);
    s.around(0, 0, 8);
    s.around(1, 180, 8);
    s.run(2);
    expect(new Set(halves(s).map((e) => e.ai!.targetId))).toEqual(new Set(s.p.map((q) => q.id)));
  });
});

describe('soft enrage of the wardens', () => {
  for (const id of [RICHTER, KOLOSS]) {
    it(id, () => {
      const s = stage(id, 1, id === KOLOSS ? 0.45 : 1);
      s.run(4);
      const who = (): Actor[] => (id === KOLOSS ? s.w.actors.filter((a) => a.alive && a.enemyDef?.id === 'fi_koloss_haelfte') : [s.boss]);
      const raging = (): boolean => who().every((e) => e.buffs.some((b) => /rage/i.test(b.id)));
      const limit = s.def.enrageAfter!;
      s.run(limit - 12);
      expect(raging()).toBe(false);
      s.run(20);
      expect(raging()).toBe(true);
    }, 60000);
  }
});

describe('the sky', () => {
  it('is silent until the fight begins, then the arena gets the air of its place', () => {
    for (const [id, air] of [[RICHTER, 'black_sun'], [KOLOSS, 'ash_of_souls'], [NHAROS, 'black_sun']]) {
      const s = stage(id, 1);
      expect(s.w.layout.weather, id).toBe('silence');
      s.run(1);
      expect(s.w.layout.weather, id).toBe(air);
      expect(s.rec.events.filter((e) => e.t === 'env' && e.change === `weather_${air}`).length).toBe(1);
    }
  });
});
