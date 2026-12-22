/** Boss mechanics of the Aschelande in the real arenas: what they do together and what replaces the partner alone. */
import { describe, expect, it } from 'vitest';
import type { BossDef } from '../../../../../src/data/types';
import { Btn, Tile } from '../../../../../src/sim/api';
import { S } from '../../../../../src/sim/core/stats';
import type { Actor } from '../../../../../src/sim/core/entities';
import type { GameSimImpl } from '../../../../../src/sim';
import { enrageBoss } from '../../../../../src/sim/bosses/framework';
import { killActor } from '../../../../../src/sim/combat/damage';
import { cellsNamed } from '../../../../../src/sim/regions/aschelande/util';
import { BRAZIER_TAGS, WINCH_TAGS, shelterOf, yardOf } from '../../../../../src/sim/regions/aschelande/yard';
import { Recorder, arenaOf, loadout, mkRoom, put, setInput, spawn, sturdy, type RoomOpts } from './kit';

interface Stage {
  sim: GameSimImpl;
  boss: Actor;
  def: BossDef;
  rec: Recorder;
  p: Actor[];
  at(tag: string): { x: number; y: number };
  /** Only this attack may start (null: none). */
  force(suffix: string | null): void;
  texts(): string[];
}
function stage(bossId: string, players: number, opts: RoomOpts = {}): Stage {
  const layout = arenaOf(bossId);
  const sim = mkRoom((['vernichter', 'arkanistin'] as const).slice(0, players).map((c) => loadout(c)), layout, { level: 10, downed: 'coop', ...opts });
  const p = Array.from({ length: players }, (_, i) => sturdy(sim, i));
  const boss = spawn(sim.world, bossId, layout.tags.boss.x, layout.tags.boss.y);
  const def = boss.enemyDef as BossDef;
  const rec = new Recorder(sim);
  return {
    sim,
    boss,
    def,
    rec,
    p,
    at: (tag) => layout.tags[tag],
    force(suffix) {
      const ai = boss.ai!;
      const idx = suffix ? def.attacks.findIndex((a) => a.id === `${bossId}_${suffix}`) : -1;
      for (let i = 0; i < ai.cds.length; i++) if (i !== idx) ai.cds[i] = 9;
      if (idx >= 0 && ai.state === 0) ai.cds[idx] = 0;
    },
    texts: () => rec.events.flatMap((e) => (e.t === 'announce' || e.t === 'float' ? [e.text] : [])),
  };
}
const lava = (s: Stage, name: string): number => {
  const l = s.sim.world.layout;
  return cellsNamed(l, name).filter((i) => l.tiles[i] === Tile.Lava).length;
};
const lost = (s: Stage, i: number): number => s.rec.damage.filter((d) => d.target === s.p[i].id && !d.dot).reduce((n, d) => n + d.amount, 0);

describe('Schlackenbestie', () => {
  for (const players of [1, 2]) {
    it(`a geyser under her cracks the armour and stuns her (${players} player)`, () => {
      const s = stage('al_mb_schlackenbestie', players);
      const g = s.at('geyser1');
      const armor = s.boss.stats[S.armor];
      let opened = -1;
      for (let i = 0; i < 60 * 20 && opened < 0; i++) {
        s.rec.run(1 / 60, () => {
          s.force(null);
          s.boss.x = g.x;
          s.boss.y = g.y;
        });
        if (s.texts().includes('Panzer gebrochen!')) opened = s.sim.time;
      }
      expect(opened).toBeGreaterThan(0);
      s.rec.run(0.1, () => s.force(null));
      expect(armor).toBeGreaterThan(100);
      expect(s.boss.stats[S.armor]).toBeLessThan(armor * 0.1);
      // the eruption was shown before
      expect(s.rec.teles.some((t) => Math.hypot(t.x - g.x, t.y - g.y) < 1 && t.hostile && t.t < opened - 0.5)).toBe(true);
      s.boss.x = s.at('center').x;
      s.boss.y = s.at('center').y;
      s.rec.run(7.5, () => s.force(null));
      expect(s.boss.stats[S.armor]).toBeCloseTo(armor, 0);
    });
  }
  it('both pools swell in phase II, after a warning', () => {
    const s = stage('al_mb_schlackenbestie', 1);
    s.rec.run(1, () => s.force(null));
    expect(lava(s, 'pool1') + lava(s, 'pool2')).toBe(0);
    s.boss.hp = s.boss.maxHp * 0.45;
    s.rec.run(1.5, () => s.force(null));
    expect(lava(s, 'pool1') + lava(s, 'pool2')).toBe(0);
    expect(s.rec.teles.some((t) => t.style === 'hazard' && t.hostile && Math.hypot(t.x - s.at('pool1').x, t.y - s.at('pool1').y) < 0.1)).toBe(true);
    s.rec.run(4, () => s.force(null));
    const all = cellsNamed(s.sim.world.layout, 'pool1').length + cellsNamed(s.sim.world.layout, 'pool2').length;
    expect(all).toBeGreaterThan(8);
    expect(lava(s, 'pool1') + lava(s, 'pool2')).toBe(all);
  });
});

describe('Aschepriester', () => {
  const marked = (players: number, act: (s: Stage, m: number) => void): { s: Stage; m: number } => {
    const s = stage('al_mb_aschepriester', players);
    s.boss.hp = s.boss.maxHp * 0.45;
    const c = s.at('center');
    s.p.forEach((_, i) => put(s.sim, i, c.x + (i ? 5 : -5), c.y + 3));
    let m = -1;
    for (let i = 0; i < 60 * 30 && m < 0; i++) {
      s.rec.run(1 / 60, () => s.force(null));
      const t = s.rec.teles.find((q) => q.style === 'soul' && q.follow > 0);
      if (t) m = s.p.findIndex((q) => q.id === t.follow);
    }
    expect(m).toBeGreaterThanOrEqual(0);
    s.rec.damage.length = 0;
    act(s, m);
    s.rec.run(6.5, () => s.force(null));
    return { s, m };
  };
  it('split mark together: standing in it at two costs each far less than standing in it alone', () => {
    const alone = marked(2, () => undefined);
    const shared = marked(2, (s, m) => put(s.sim, 1 - m, s.p[m].x + 0.8, s.p[m].y));
    const a = lost(alone.s, alone.m);
    expect(a).toBeGreaterThan(0);
    expect(lost(shared.s, shared.m)).toBeGreaterThan(0);
    expect(lost(shared.s, 1 - shared.m)).toBeGreaterThan(0);
    expect(lost(shared.s, shared.m)).toBeLessThan(a * 0.6);
  });
  it('split mark alone: a slag heap puts it out, without a heap it hurts', () => {
    const heap = marked(1, (s) => put(s.sim, 0, s.at('heap1').x, s.at('heap1').y + 1.4));
    expect(heap.s.texts()).toContain('Mal erloschen');
    expect(lost(heap.s, 0)).toBe(0);
    expect(lost(marked(1, () => undefined).s, 0)).toBeGreaterThan(0);
  });
  it('phase II: lava creeps along both walls after a warning, the way to seal and exit stays open', () => {
    const s = stage('al_mb_aschepriester', 2);
    s.boss.hp = s.boss.maxHp * 0.45;
    s.rec.run(2, () => s.force(null));
    expect(lava(s, 'overflow_n') + lava(s, 'overflow_s')).toBe(0);
    s.rec.run(4, () => s.force(null));
    const l = s.sim.world.layout;
    for (const n of ['overflow_n', 'overflow_s']) expect(lava(s, n)).toBe(cellsNamed(l, n).length);
    const c = s.at('center');
    expect(l.tiles[Math.floor(c.y) * l.w + Math.floor(c.x)]).not.toBe(Tile.Lava);
  });
});

/** Malgrath in phase III, about to begin the pyre; `each` runs every tick from then on. */
function pyre(players: number, each: (s: Stage, cast: number) => void, opts: RoomOpts = {}): Stage {
  const s = stage('boss_malgrath', players, opts);
  s.boss.immortal = true;
  s.boss.hp = s.boss.maxHp * 0.25;
  const y = yardOf(s.boss);
  s.rec.run(5, () => s.force(null)); // phase change
  // time to prepare before he starts to count
  s.rec.run(2, () => {
    s.force(null);
    each(s, -1);
  });
  let since = -1;
  for (let i = 0; i < 60 * 16; i++) {
    s.rec.run(1 / 60, () => {
      s.force(since < 0 ? 'scheiterhaufen' : null);
      each(s, since);
    });
    if (y.casting && since < 0) {
      since = 0;
      s.rec.damage.length = 0;
    } else if (since >= 0) {
      since += 1 / 60;
      if (!y.casting && since > 1) break;
    }
  }
  expect(since).toBeGreaterThan(0);
  s.rec.run(0.6, () => s.force(null));
  return s;
}
const blasted = (s: Stage, i: number): boolean => s.rec.events.some((e) => e.t === 'damage' && e.target === s.p[i].id && !e.dot && e.amount > s.boss.stats[S.weaponDamage] * 1.2);
const hold = (s: Stage, i: number, tag: string): void => {
  const p = s.at(tag);
  const c = s.at('center');
  const d = Math.hypot(p.x - c.x, p.y - c.y);
  put(s.sim, i, p.x - ((p.x - c.x) / d) * 1.1, p.y - ((p.y - c.y) / d) * 1.1);
  setInput(s.sim, i, 0, 0, Btn.Interact);
};

describe('Malgrath: the pyre', () => {
  it('together: both winches within the window drop the bell, he takes more damage and nobody burns', () => {
    const s = pyre(2, (q, t) => {
      if (t >= 0) for (const i of [0, 1]) hold(q, i, WINCH_TAGS[i]);
    });
    expect(s.texts()).toContain('Die Glocke fällt!');
    expect(blasted(s, 0) || blasted(s, 1)).toBe(false);
    expect(s.boss.stats[S.damageTaken]).toBeGreaterThan(0.2);
  });
  it('together: one winch alone is not enough and slips back', () => {
    const s = pyre(2, (q, t) => {
      put(q.sim, 1, q.at('center').x + 7, q.at('center').y + 1);
      if (t >= 0) hold(q, 0, 'lever1');
    });
    expect(s.texts()).not.toContain('Die Glocke fällt!');
    expect(s.texts()).toContain('Kette rutscht zurück');
    expect(blasted(s, 1)).toBe(true);
  });
  it('alone: the soul echo holds the first winch, the player pulls the second', () => {
    const s = pyre(1, (q, t) => {
      if (t < 0) hold(q, 0, 'lever1');
      else if (t < 0.1) setInput(q.sim, 0, 0, 0, 0); // the button is pressed anew
      else hold(q, 0, 'lever2');
    });
    expect(s.texts()).toContain('Seelenecho');
    expect(s.texts()).toContain('Die Glocke fällt!');
    expect(blasted(s, 0)).toBe(false);
  });
  for (const players of [1, 2]) {
    it(`a burning brazier shelters, the open yard does not (${players} player)`, () => {
      const shelter = (q: Stage, i: number): void => {
        const c = q.at('center');
        const b = q.at(BRAZIER_TAGS[0]);
        const k = 11.6 / Math.hypot(b.x - c.x, b.y - c.y);
        put(q.sim, i, c.x + (b.x - c.x) * k, c.y + (b.y - c.y) * k);
      };
      const safe = pyre(players, (q) => {
        shelter(q, 0);
        if (players > 1) put(q.sim, 1, q.at('center').x + 7, q.at('center').y + 1);
      });
      expect(shelterOf(safe.sim.world, safe.boss, yardOf(safe.boss), safe.p[0].x, safe.p[0].y)).toBe(0);
      expect(blasted(safe, 0)).toBe(false);
      if (players > 1) expect(blasted(safe, 1)).toBe(true);
      else {
        const open = pyre(1, (q) => put(q.sim, 0, q.at('center').x + 7, q.at('center').y + 1));
        expect(blasted(open, 0)).toBe(true);
      }
    });
  }
  it('Verdammnis: he douses a brazier, holding the interaction lights it again', () => {
    const s = stage('boss_malgrath', 1, { difficulty: 'verdammnis' });
    s.boss.immortal = true;
    s.boss.hp = s.boss.maxHp * 0.25;
    s.rec.run(5, () => s.force(null));
    const y = yardOf(s.boss);
    let out = -1;
    for (let i = 0; i < 60 * 14 && out < 0; i++) {
      s.rec.run(1 / 60, () => s.force('becken_loeschen'));
      out = y.lit.indexOf(0);
    }
    expect(out).toBeGreaterThanOrEqual(0);
    const t0 = s.sim.time;
    for (let i = 0; i < 60 * 8 && !y.lit[out]; i++) s.rec.run(1 / 60, () => {
      s.force(null);
      s.p[0].lastDamagedT = -9;
      hold(s, 0, BRAZIER_TAGS[out]);
    });
    expect(y.lit[out]).toBe(1);
    expect(s.sim.time - t0).toBeLessThan(8); // not its own clock (20 s)
  });
});

describe('Malgrath: the yard', () => {
  it('phase II opens the main channels after a warning, slabs keep every quarter connected', () => {
    const s = stage('boss_malgrath', 2);
    s.rec.run(1, () => s.force(null));
    expect(lava(s, 'channel')).toBe(0);
    s.boss.hp = s.boss.maxHp * 0.6;
    s.rec.run(2, () => s.force(null));
    expect(lava(s, 'channel')).toBe(0);
    expect(s.rec.teles.filter((t) => t.style === 'hazard' && t.shape.k === 'rect').length).toBeGreaterThanOrEqual(4);
    s.rec.run(4, () => s.force(null));
    const l = s.sim.world.layout;
    expect(lava(s, 'channel')).toBe(cellsNamed(l, 'channel').length);
    // flood fill over cold ground from the boss spot reaches every gate and winch
    const seen = new Uint8Array(l.w * l.h);
    const q = [Math.floor(s.at('boss').y) * l.w + Math.floor(s.at('boss').x)];
    seen[q[0]] = 1;
    for (let h = 0; h < q.length; h++) for (const o of [-1, 1, -l.w, l.w]) {
      const i = q[h] + o;
      if (seen[i] || !([Tile.Floor, Tile.FloorAlt, Tile.Bridge, Tile.Cracked] as number[]).includes(l.tiles[i])) continue;
      seen[i] = 1;
      q.push(i);
    }
    for (const tag of [...WINCH_TAGS, ...BRAZIER_TAGS]) {
      const t = s.at(tag);
      let near = false;
      for (let oy = -2; oy <= 2; oy++) for (let ox = -2; ox <= 2; ox++) near ||= seen[Math.floor(t.y + oy) * l.w + Math.floor(t.x + ox)] === 1;
      expect(near, tag).toBe(true);
    }
  });
  it('phase III burns down from the rim to 13 m and no further; his death cools everything', () => {
    const s = stage('boss_malgrath', 1);
    s.boss.immortal = true;
    s.boss.hp = s.boss.maxHp * 0.25;
    s.rec.run(12, () => s.force(null));
    const early = lava(s, 'rim');
    const outer = yardOf(s.boss).outer;
    expect(outer).toBeLessThan(18);
    s.rec.run(110, () => s.force(null));
    expect(lava(s, 'rim')).toBeGreaterThan(early);
    expect(yardOf(s.boss).outer).toBe(13);
    const l = s.sim.world.layout;
    const c = s.at('center');
    for (const i of cellsNamed(l, 'rim')) if (l.tiles[i] === Tile.Lava) expect(Math.hypot((i % l.w) + 0.5 - c.x, Math.floor(i / l.w) + 0.5 - c.y)).toBeGreaterThanOrEqual(13);
    expect(s.rec.teles.filter((t) => t.shape.k === 'ring' && t.style === 'hazard').length).toBe(5);
    s.boss.immortal = false;
    s.boss.hp = 1;
    killActor(s.sim.world, s.boss, s.p[0]);
    s.rec.run(3);
    expect(s.boss.alive).toBe(false);
    expect(lava(s, 'rim') + lava(s, 'channel') + lava(s, 'side')).toBe(0);
  }, 20000);
  it('enrage: the side channels open as well, after a warning', () => {
    const s = stage('boss_malgrath', 1);
    s.boss.immortal = true;
    s.boss.hp = s.boss.maxHp * 0.6;
    s.rec.run(6, () => s.force(null));
    expect(lava(s, 'side')).toBe(0);
    enrageBoss(s.sim.world, s.boss, s.def);
    s.rec.run(1, () => s.force(null));
    expect(lava(s, 'side')).toBe(0);
    s.rec.run(4, () => s.force(null));
    expect(lava(s, 'side')).toBe(cellsNamed(s.sim.world.layout, 'side').length);
    expect(s.rec.events.some((e) => e.t === 'env' && e.change === 'channels_all')).toBe(true);
  });
  it('New Game Plus: soldiers march into the pyre without fighting, every log shortens the next cast', () => {
    const s = stage('boss_malgrath', 1);
    s.sim.world.ngPlus = true;
    s.boss.immortal = true;
    s.boss.hp = s.boss.maxHp * 0.25;
    s.rec.run(5, () => s.force(null));
    const y = yardOf(s.boss);
    const first = s.def.attacks.find((a) => a.id === 'boss_malgrath_scheiterhaufen')!.windup;
    let seen = 0;
    for (let t = 0; t < 60 * 14 && y.logs < 4; t++) s.rec.run(1 / 60, () => {
      s.force(seen > 0 ? null : 'appell_ef');
      put(s.sim, 0, s.at('gate2').x + 2, s.at('gate2').y); // out of their way
      seen = Math.max(seen, s.sim.world.actors.filter((a) => a.alive && a.spawnedBy === s.boss.id).length);
    });
    expect(seen).toBe(4);
    expect(y.logs).toBe(4);
    expect(s.sim.world.actors.filter((a) => a.alive && a.spawnedBy === s.boss.id).length).toBe(0);
    // cast time now: from the start of the wind-up to the end of the cast
    let from = -1;
    let took = -1;
    for (let t = 0; t < 60 * 16 && took < 0; t++) {
      s.rec.run(1 / 60, () => s.force(from < 0 ? 'scheiterhaufen' : null));
      if (y.casting && from < 0) from = s.sim.time;
      if (!y.casting && from >= 0) took = s.sim.time - from;
    }
    expect(took).toBeGreaterThan(2.5);
    expect(took).toBeLessThan(first - 1.5);
    expect(y.logs).toBe(0);
  });
  it('Brandmal: burns the partner who stays close, the trail lies behind the runner', () => {
    const s = stage('boss_malgrath', 2);
    s.boss.immortal = true;
    s.boss.hp = s.boss.maxHp * 0.6;
    const c = s.at('center');
    s.rec.run(6, () => s.force(null));
    let mark = -1;
    let done = -1;
    for (let i = 0; i < 60 * 14; i++) {
      s.rec.run(1 / 60, () => {
        s.force(mark < 0 ? 'brandmal' : null);
        if (done < 0) {
          put(s.sim, 0, c.x + 9, c.y + 3);
          put(s.sim, 1, c.x + 10, c.y + 3);
        } else {
          // the marked one walks away at an attacking pace (2.5 m/s), inside his quarter of the yard
          put(s.sim, 1 - mark, c.x - 9, c.y - 4);
          s.p[mark].x = c.x + 9;
          s.p[mark].y = Math.min(c.y + 14, c.y + 3 + (s.sim.time - done) * 2.5);
        }
      });
      const t = s.rec.teles.find((q) => q.follow > 0 && q.style === 'boss');
      if (t && mark < 0) {
        mark = s.p.findIndex((p) => p.id === t.follow);
        s.rec.damage.length = 0;
      }
      if (done < 0 && s.rec.events.some((e) => e.t === 'vfx' && e.fx === 'al_brandmal_mark')) done = s.sim.time;
      if (done > 0 && s.sim.time > done + 4.8) break;
    }
    expect(done).toBeGreaterThan(0);
    expect(s.rec.damage.some((d) => d.target === s.p[1 - mark].id)).toBe(true);
    expect(s.sim.world.zones.filter((z) => z.active && z.def.id === 'al_brandspur').length).toBeGreaterThan(4);
    expect(s.rec.damage.filter((d) => d.target === s.p[mark].id && d.t < done + 4.6).map((d) => `${(d.t - done).toFixed(2)} src=${d.source === s.boss.id} dot=${d.dot} zone=${d.inZone} ${d.x.toFixed(1)},${d.y.toFixed(1)}`)).toEqual([]);
  });
});
