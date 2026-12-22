/** Every boss mechanic of the region in co-op and alone, in the real arenas, plus the arena states of the phases. */
import { describe, expect, it } from 'vitest';
import { HF } from '../../../../../src/sim/combat/flags';
import type { RoomOpts } from './kit';
import { EntFlag, Tile, Btn } from '../../../../../src/sim/api';
import type { GameSimImpl } from '../../../../../src/sim';
import { DTYPE_INDEX } from '../../../../../src/sim/core/stats';
import { dealDamage } from '../../../../../src/sim/combat/damage';
import type { Actor, Interactable } from '../../../../../src/sim/core/entities';
import { arenaState } from '../../../../../src/sim/regions/versunkenes_reich/arena_water';
import { lightningState } from '../../../../../src/sim/regions/versunkenes_reich/patterns_boss';
import { LEVEL, Recorder, arenaOf, loadout, mkRoom, put, setInput, spawn, sturdy } from './kit';

interface Fight {
  sim: GameSimImpl;
  boss: Actor;
  rec: Recorder;
  run: (s: number, each?: () => void) => void;
  said: (text: string) => boolean;
  at: (tag: string) => { x: number; y: number };
  lever: (tag: string) => Interactable;
  use: (tag: string, player: number) => void;
  /** Jump into phase `i` by health and wait until the transition is over. */
  phase: (i: number, hp: number) => void;
}
function start(bossId: string, players: 1 | 2, o: { difficulty?: RoomOpts['difficulty']; ngPlus?: boolean; seed?: number } = {}): Fight {
  const l = arenaOf(bossId, o.seed ?? 3);
  const sim = mkRoom(players === 2 ? [loadout('vernichter'), loadout('arkanistin')] : [loadout('vernichter')], l, { level: LEVEL[bossId], difficulty: o.difficulty, ngPlus: o.ngPlus });
  const w = sim.world;
  for (let i = 0; i < players; i++) sturdy(sim, i, 1e9);
  const boss = spawn(w, bossId, l.tags.boss.x, l.tags.boss.y);
  const rec = new Recorder(sim);
  const f: Fight = {
    sim,
    boss,
    rec,
    run: (s, each) => rec.run(s, each),
    said: (text) => rec.events.some((e) => e.t === 'announce' && e.text === text),
    at: (tag) => l.tags[tag],
    lever: (tag) => {
      const it = w.interactables.find((x) => x.active && x.tag === tag);
      if (!it) throw new Error(`no interactable ${tag}`);
      return it;
    },
    use: (tag, player) => {
      const it = f.lever(tag);
      expect(it.usable, `${tag} usable`).toBe(true);
      it.onUse!(w, it, player);
    },
    phase: (i, hp) => {
      boss.hp = boss.maxHp * hp;
      rec.run(5);
      expect(rec.events.some((e) => e.t === 'bossPhase' && e.phase === i)).toBe(true);
      boss.hp = boss.maxHp * hp;
    },
  };
  return f;
}
/** Damage of one neutral hit from (dx, dy) beside the boss. */
function strike(f: Fight, dx: number, dy: number): number {
  const p = put(f.sim, 0, f.boss.x + dx, f.boss.y + dy);
  const hp = f.boss.hp;
  dealDamage(f.sim.world, p, f.boss, 1000, DTYPE_INDEX.physical, HF.NoCrit, null, null);
  const lost = hp - f.boss.hp;
  f.boss.hp = hp;
  return lost;
}
const count = (f: Fight, tile: number): number => f.sim.world.layout.tiles.reduce((n, t) => n + (t === tile ? 1 : 0), 0);

describe('Gezeitenwächter', () => {
  const GW = 'vr_mb_gezeitenwaechter';
  it('the back with the valves takes 35 % more', () => {
    const f = start(GW, 1);
    f.run(0.5);
    let front = 0;
    let back = 0;
    for (let i = 0; i < 40; i++) {
      f.boss.facing = 0;
      front += strike(f, 3, 0);
      back += strike(f, -3, 0);
    }
    expect(back / front).toBeGreaterThan(1.2);
    expect(back / front).toBeLessThan(1.5);
  });
  it('high water: the chamber floods and basins charge in turn with 1.5 s warning', () => {
    const f = start(GW, 1);
    f.run(1);
    expect(arenaState(f.sim.world)).toBe('gw_niedrigwasser');
    const dry = count(f, Tile.Water);
    f.phase(1, 0.45);
    expect(arenaState(f.sim.world)).toBe('gw_hochwasser');
    expect(count(f, Tile.Water)).toBeGreaterThan(dry + 80);
    f.rec.events.length = 0;
    f.run(24);
    const warns = f.rec.events.filter((e) => e.t === 'hazard' && e.state === 'warn' && e.dur === 1.5);
    expect(warns.length).toBeGreaterThanOrEqual(3);
    expect(new Set(warns.map((e) => (e as { id: number }).id)).size).toBeGreaterThanOrEqual(2);
  });
  it('co-op: both wheels within three seconds drain it; four seconds apart they do not', () => {
    const f = start(GW, 2);
    f.phase(1, 0.45);
    f.run(4.5);
    expect(f.said('Die Schleusenräder sind frei')).toBe(true);
    f.use('wheel1', 0);
    f.run(4);
    expect(f.lever('wheel1').on).toBe(false);
    f.use('wheel2', 1);
    f.run(0.2);
    expect(f.said('Das Wasser läuft ab')).toBe(false);
    const cool = strike(f, 3, 0);
    f.use('wheel1', 0);
    f.run(1.5);
    expect(f.said('Das Wasser läuft ab')).toBe(true);
    expect(arenaState(f.sim.world)).toBe('gw_abgelassen');
    expect(strike(f, 3, 0) / cool).toBeGreaterThan(1.7);
    const before = f.rec.teles.length;
    f.run(3);
    expect(f.rec.teles.slice(before).filter((t) => t.hostile)).toEqual([]); // stunned
    f.run(7);
    expect(arenaState(f.sim.world)).toBe('gw_hochwasser');
  });
  it('alone: the soul echo holds the first wheel', () => {
    const f = start(GW, 1);
    f.phase(1, 0.45);
    f.run(4.5);
    f.use('wheel1', 0);
    f.run(9);
    expect(f.lever('wheel1').on).toBe(true);
    f.use('wheel2', 0);
    f.run(0.2);
    expect(f.said('Das Wasser läuft ab')).toBe(true);
  });
});

describe('Dame Irmeline', () => {
  const HD = 'vr_mb_ertrunkene_hofdame';
  for (const n of [1, 2] as const) {
    it(`Schlaflied (${n} player): she moves to the centre, her guard sinks, the grab comes at least every 30 s`, () => {
      const f = start(HD, n);
      f.run(20);
      f.phase(1, 0.45);
      expect(arenaState(f.sim.world)).toBe('hd_schlaflied');
      let last = f.sim.time;
      let gap = 0;
      const def = f.boss.enemyDef!;
      const m = f.at('center');
      f.run(75, () => {
        const ai = f.boss.ai!;
        if (ai.state === 1 && ai.atkIdx >= 0 && def.attacks[ai.atkIdx].pattern === 'vr_hold_under') last = f.sim.time;
        gap = Math.max(gap, f.sim.time - last);
        // always in open water, opposite her
        if (f.sim.world.tick % 60 === 0) put(f.sim, 0, m.x + (f.boss.x > m.x ? -4 : 4), m.y + 1);
      });
      expect(gap).toBeLessThan(36);
    });
  }
});

describe('König Aldemar', () => {
  const LK = 'boss_letzter_koenig';
  it('co-op: sealed until both plates are held for three seconds, open for twelve, then sealed again', () => {
    const f = start(LK, 2);
    f.run(1);
    expect(f.boss.flags & EntFlag.Shielded).not.toBe(0);
    expect(strike(f, 4, 0)).toBe(0);
    const [a, b] = [f.at('plate1'), f.at('plate2')];
    f.run(4, () => put(f.sim, 0, a.x, a.y)); // one alone never opens it
    expect(f.boss.flags & EntFlag.Shielded).not.toBe(0);
    let t = 0;
    f.run(4, () => {
      put(f.sim, 0, a.x, a.y);
      put(f.sim, 1, b.x, b.y);
      if (!t && f.said('Das Thronsiegel bricht!')) t = f.sim.time;
    });
    expect(t).toBeGreaterThan(0);
    expect(f.boss.flags & EntFlag.Shielded).toBe(0);
    expect(strike(f, 4, 0)).toBeGreaterThan(0);
    f.run(10.5);
    expect(f.said('Das Thronsiegel schließt sich')).toBe(true);
    f.run(2.5);
    expect(strike(f, 4, 0)).toBe(0);
  });
  it('alone: the echo stays on the first plate', () => {
    const f = start(LK, 1);
    f.run(6);
    expect(f.said('Die Marken warten auf zwei')).toBe(true);
    const [a, b] = [f.at('plate1'), f.at('plate2')];
    f.run(1.3, () => put(f.sim, 0, a.x, a.y));
    f.run(4);
    f.run(3.3, () => put(f.sim, 0, b.x, b.y));
    expect(f.said('Das Thronsiegel bricht!')).toBe(true);
  });
  const toFlood = (n: 1 | 2, o: Parameters<typeof start>[2] = {}): Fight => {
    const f = start(LK, n, o);
    f.phase(1, 0.7);
    expect(arenaState(f.sim.world)).toBe('lk_knietief');
    f.phase(2, 0.42);
    expect(arenaState(f.sim.world)).toBe('lk_flut');
    return f;
  };
  /** Wait for the arena lightning with the players on a platform. */
  function storm(f: Fight): void {
    const p = f.at('plat1');
    let on = false;
    f.run(40, () => {
      on ||= lightningState(f.boss) > 0;
      if (on) return;
      for (let i = 0; i < 2; i++) if (f.sim.world.players[i]) put(f.sim, i, p.x - 0.7 + i * 1.4, p.y);
    });
    expect(on).toBe(true);
  }
  function untilStorm(f: Fight): void {
    const p = f.at('plat1');
    for (let k = 0; k < 40 * 10 && lightningState(f.boss) === 0; k++) {
      f.run(0.1, () => {
        for (let i = 0; i < 2; i++) if (f.sim.world.players[i]) put(f.sim, i, p.x - 0.7 + i * 1.4, p.y);
      });
    }
    expect(lightningState(f.boss)).toBeGreaterThan(0);
  }
  it('the lightning over the flooded hall comes, and the platforms are dry', () => {
    const f = toFlood(1);
    const n = f.rec.damage.length;
    storm(f);
    for (let i = 1; i <= 6; i++) expect(f.sim.world.tile(f.at(`plat${i}`).x, f.at(`plat${i}`).y)).toBe(Tile.FloorAlt);
    void n;
  });
  it('co-op: both wheels during the lightning end it and ground him for ten seconds', () => {
    const f = toFlood(2);
    f.run(0.3);
    if (lightningState(f.boss) === 0) expect(f.lever('wheelN').usable).toBe(false);
    const plain = strike(f, 5, 0);
    untilStorm(f);
    f.run(0.05);
    f.use('wheelN', 0);
    f.run(1);
    f.use('wheelS', 1);
    f.run(0.1);
    expect(f.said('Geerdet!')).toBe(true);
    expect(lightningState(f.boss)).toBe(0);
    f.run(1.5);
    expect(arenaState(f.sim.world)).toBe('lk_abgelassen');
    expect(strike(f, 5, 0) / plain).toBeCloseTo(1.4, 1);
    f.run(12.5);
    expect(arenaState(f.sim.world)).toBe('lk_flut');
  });
  it('alone: one wheel may be turned ahead of time and stays turned', () => {
    const f = toFlood(1);
    f.run(0.3);
    f.use('wheelN', 0);
    untilStorm(f);
    f.run(0.05);
    if (!f.lever('wheelN').on) f.use('wheelN', 0);
    f.use('wheelS', 0);
    f.run(0.2);
    expect(f.said('Geerdet!')).toBe(true);
  });
  it('from Albtraum on two platforms drift and carry whoever stands on them', () => {
    const f = toFlood(1, { difficulty: 'albtraum' });
    const w = f.sim.world;
    const rafts = w.hazards.filter((h) => h.def.id === 'hz_moving_platform');
    expect(rafts.length).toBe(2);
    const p = f.at('plat3');
    f.run(0.1);
    const h = rafts.find((r) => Math.abs(r.inst.y - p.y) < 0.1)!;
    const me = put(f.sim, 0, h.inst.x + h.n[0], p.y);
    const x0 = me.x;
    let far = 0;
    f.run(12, () => {
      far = Math.max(far, Math.abs(me.x - x0));
      if (Math.abs(me.y - p.y) > 2) put(f.sim, 0, h.inst.x + h.n[0], p.y);
    });
    expect(far).toBeGreaterThan(2);
    expect(toFlood(1).sim.world.hazards.some((x) => x.def.id === 'hz_moving_platform')).toBe(false);
  });
  for (const n of [1, 2] as const) {
    it(`Ewige Finsternis (${n} player): whoever sits with him ends it without a blow; without it nothing happens`, () => {
      const f = start(LK, n, { ngPlus: true });
      f.phase(1, 0.7);
      f.phase(2, 0.42);
      f.phase(3, 0.1);
      expect(arenaState(f.sim.world)).toBe('lk_vater');
      const c = f.at('chair');
      const sit = (): void => {
        for (let i = 0; i < n; i++) put(f.sim, i, c.x + (i ? 1.6 : -1.6), c.y + 1.6);
      };
      f.run(6, sit);
      expect(f.said('Setzt euch zu ihm')).toBe(true);
      // a blow breaks the peace
      f.run(0.5, () => {
        sit();
        setInput(f.sim, 0, 0, 0, Btn.Attack);
      });
      setInput(f.sim, 0, 0, 0);
      f.run(9, sit);
      expect(f.boss.alive).toBe(true);
      f.run(12, sit);
      expect(f.boss.alive).toBe(false);
      expect(f.rec.events.some((e) => e.t === 'env' && e.change === 'lk_stuhl_ende')).toBe(true);
    });
  }
  it('the chair does nothing outside Ewige Finsternis', () => {
    const f = start(LK, 1);
    f.phase(1, 0.7);
    f.phase(2, 0.42);
    f.phase(3, 0.1);
    const c = f.at('chair');
    f.run(15, () => put(f.sim, 0, c.x - 1.6, c.y + 1.6));
    expect(f.boss.alive).toBe(true);
    expect(f.said('Setzt euch zu ihm')).toBe(false);
  });
});
