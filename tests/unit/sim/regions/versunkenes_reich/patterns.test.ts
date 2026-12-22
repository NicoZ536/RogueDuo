/**
 * The region's own attack patterns with the data the game uses: every one announces itself first and hits only inside
 * its announced shape (probes all over the room check the second half).
 */
import { describe, expect, it } from 'vitest';
import type { EnemyAttackDef } from '../../../../../src/data/types';
import { Tile, type RoomLayout } from '../../../../../src/sim/api';
import { aiDamaged, initBrain } from '../../../../../src/sim/ai/brain';
import { pickAttack } from '../../../../../src/sim/ai/select';
import { getAttackPattern, registerAiArchetype } from '../../../../../src/sim/enemies/ai';
import { hasStatus } from '../../../../../src/sim/combat/status';
import { getEnemyScript, registerEnemyScript } from '../../../../../src/sim/enemies/scripts';
import { endAudience, stepAudience } from '../../../../../src/sim/regions/versunkenes_reich/patterns_boss';
import type { Actor } from '../../../../../src/sim/core/entities';
import { fillRect } from '../../../../../src/sim/world/grid';
import { DB, Recorder, attack, enemy, loadout, mkRoom, openRoom, probe, put, setInput, spawn, sturdy } from './kit';
import { Btn } from '../../../../../src/sim/api';

registerAiArchetype('t_vr_stand' as never, {
  init(c) {
    initBrain(c);
  },
  pickTarget: (c) => c.w.playerActor(0),
  onDamaged: aiDamaged,
  think(c) {
    if (c.target) pickAttack(c);
  },
});

let serial = 0;
function caster(atk: EnemyAttackDef, params: Record<string, number> = {}): string {
  const id = `t_vr_${serial++}`;
  enemy(id, 't_vr_stand', [attack(atk.id, atk.pattern, { ...atk, minDifficulty: undefined, ngPlus: undefined, cooldown: Math.max(3, atk.cooldown), range: [0, 40], params: { needsLos: 0, ...atk.params } })], { speed: 0, hp: 1e6, ccResist: 1, radius: 0.6 });
  const def = DB.enemies.get(id);
  def.ai.params = { ...params };
  // the grab counts its hits in the script of Dame Irmeline
  if (atk.pattern === 'vr_hold_under') registerEnemyScript(id, { onDamaged: getEnemyScript('vr_mb_ertrunkene_hofdame')!.onDamaged });
  if (atk.pattern === 'vr_eternal_audience') registerEnemyScript(id, { tick: stepAudience });
  return id;
}
function of(enemyId: string, atkId: string): EnemyAttackDef {
  const a = DB.enemies.get(enemyId).attacks.find((x) => x.id === atkId);
  if (!a) throw new Error(`${enemyId} has no attack ${atkId}`);
  return a;
}
interface Run {
  rec: Recorder;
  e: Actor;
  p: Actor;
  w: ReturnType<typeof mkRoom>['world'];
  sim: ReturnType<typeof mkRoom>;
}
function run(atk: EnemyAttackDef, dist: number, seconds: number, o: { layout?: RoomLayout; probes?: boolean; duo?: boolean; params?: Record<string, number>; each?: (r: Run) => void } = {}): Run {
  const sim = mkRoom(o.duo ? [loadout('vernichter'), loadout('arkanistin')] : [loadout('vernichter')], o.layout ?? openRoom(40, 30));
  const w = sim.world;
  const p = sturdy(sim, 0);
  put(sim, 0, 20 + dist, 15, Math.PI);
  if (o.duo) {
    sturdy(sim, 1);
    put(sim, 1, 20 + dist, 19, Math.PI);
  }
  const e = spawn(w, caster(atk, o.params), 20, 15);
  if (o.probes !== false) {
    for (let y = 4; y <= 26; y += 1.9) {
      for (let x = 6; x <= 34; x += 1.9) {
        if (Math.hypot(x - 20, y - 15) < 1.4 || Math.hypot(x - p.x, y - p.y) < 1.2 || w.layout.tiles[Math.floor(y) * w.layout.w + Math.floor(x)] === Tile.Pit) continue;
        probe(w, x, y);
      }
    }
  }
  const r: Run = { rec: new Recorder(sim), e, p, w, sim };
  r.rec.run(seconds, () => o.each?.(r));
  return r;
}
/** Room with a large shallow pool and two anchors. */
function pool(deep = false): RoomLayout {
  const l = openRoom(40, 30);
  fillRect(l, 6, 4, 28, 22, Tile.Water);
  if (deep) fillRect(l, 23, 12, 2, 6, Tile.Pit);
  l.tags.court1 = { x: 6, y: 5 };
  l.tags.court2 = { x: 34, y: 5 };
  return l;
}

describe('announced first, damage only inside the announced shape', () => {
  const cases: [string, EnemyAttackDef, number, number, (() => RoomLayout)?][] = [
    ['vr_harpoon', of('vr_harpunier', 'harpune'), 8, 6],
    ['vr_discharge (jellyfish)', of('vr_laternenqualle', 'stromstoss'), 3, 6],
    ['vr_discharge (eel)', of('vr_aalschatten', 'entladung'), 2.5, 6],
    ['vr_rise (eel)', of('vr_aalschatten', 'auftauchen'), 7, 6, pool],
    ['vr_rise (Knicks)', of('vr_mb_ertrunkene_hofdame', 'knicks'), 7, 6],
    ['vr_rise (Doppelter Knicks)', of('vr_mb_ertrunkene_hofdame', 'doppelknicks'), 7, 7],
    ['vr_rise (Gnadenstoß)', of('boss_letzter_koenig', 'gnadenstoss'), 8, 6],
    ['vr_crown_ring', of('boss_letzter_koenig', 'kronenklingen'), 7, 7],
    ['vr_maelstrom', of('boss_letzter_koenig', 'strudel'), 8, 8],
    ['vr_tide_wave', of('boss_letzter_koenig', 'flutwelle'), 8, 8],
    ['vr_decree', of('boss_letzter_koenig', 'erlass'), 8, 9],
    ['vr_arena_lightning', of('boss_letzter_koenig', 'blitzleitung'), 8, 9, pool],
  ];
  for (const [name, atk, dist, seconds, layout] of cases) {
    it(name, () => {
      expect(getAttackPattern(atk.pattern)).toBeDefined();
      // dry ground for lightning (wet neighbours conduct) and no status: a shock jumps on to neighbours, too
      const { rec, e } = run({ ...atk, status: undefined }, dist, seconds, { layout: layout?.() });
      const mine = rec.damage.filter((d) => d.source === e.id && !d.dot);
      const hostile = rec.teles.filter((t) => t.hostile);
      expect(hostile.length).toBeGreaterThan(0);
      expect(mine.length).toBeGreaterThan(0);
      expect(mine[0].t).toBeGreaterThan(hostile[0].t + 0.35);
      const pad = 0.4 + 0.35 + (atk.proj ? 0.5 : 0);
      const outside = mine.filter((d) => !rec.announced(d, pad, 0.2, 7));
      expect(outside.map((d) => `${d.x.toFixed(1)},${d.y.toFixed(1)}@${d.t.toFixed(2)}`)).toEqual([]);
    });
  }

  it('the summons put their adds on anchors or into water, announced by the caller, and respect the caps', () => {
    let r = run(of('boss_letzter_koenig', 'hofknicks'), 8, 60, { layout: pool(), probes: false });
    let adds = r.w.actors.filter((a) => a.alive && a.spawnedBy === r.e.id);
    expect(adds.length).toBeGreaterThan(0);
    expect(adds.length).toBeLessThanOrEqual(3); // alone: at most three
    expect(adds.reduce((n, a) => n + a.xp, 0)).toBeLessThanOrEqual(r.e.xp); // nobody farms a bell
    r = run(of('vr_glockenlaeuter', 'laeuten_kriecher'), 12, 2.2, { layout: pool(), probes: false });
    adds = r.w.actors.filter((a) => a.alive && a.spawnedBy === r.e.id);
    expect(adds.length).toBe(2);
    // no water, no bell
    r = run(of('vr_glockenlaeuter', 'laeuten_kriecher'), 8, 6, { probes: false });
    expect(r.w.actors.some((a) => a.alive && a.spawnedBy === r.e.id)).toBe(false);
  });
});

describe('vr_harpoon', () => {
  const harpoon = of('vr_harpunier', 'harpune');
  it('reels the victim in after the rope was taut for a moment', () => {
    const r = run(harpoon, 9, 3.2, { probes: false });
    expect(r.rec.damage.length).toBeGreaterThan(0);
    expect(r.p.x).toBeLessThan(20 + 9 - 2.5);
    expect(r.rec.events.some((e) => e.t === 'vfx' && e.fx === 'chain_physical_rope')).toBe(true);
  });
  it('over the edge of a quay the victim goes under: 12 % of its health and back to the bank', () => {
    const l = pool(true);
    l.hazards.push({ id: 1, def: 'hz_deep_water', shape: 'rect', x: 20, y: 15, r: 0, h: 0 });
    const r = run(harpoon, 6.5, 3.5, { layout: l, probes: false });
    const lost = (r.p.maxHp - r.p.hp) / r.p.maxHp;
    expect(lost).toBeGreaterThan(0.1);
    expect(lost).toBeLessThan(0.14);
    expect(r.w.tile(r.p.x, r.p.y)).not.toBe(Tile.Pit);
  });
  it('alone, the victim tears the rope with a dash; the harpooner reels', () => {
    let caught = false;
    const r = run(harpoon, 9, 3, {
      probes: false,
      each: ({ sim, rec, w }) => {
        caught ||= rec.damage.length > 0;
        setInput(sim, 0, 0, caught ? 1 : 0, caught && w.tick % 20 < 10 ? Btn.Dash : 0);
      },
    });
    expect(r.rec.events.some((e) => e.t === 'float' && e.text === 'Seil gekappt!')).toBe(true);
    expect(r.p.x).toBeGreaterThan(20 + 6);
  });
  it('together, the partner cuts it with a blow through the rope', () => {
    let hits = 0;
    const r = run(harpoon, 9, 3, {
      probes: false,
      duo: true,
      each: ({ sim, rec }) => {
        if (rec.damage.length > 0 && hits++ === 0) put(sim, 1, 24.5, 15.6, -Math.PI / 2);
        setInput(sim, 1, 0, 0, hits > 0 ? Btn.Attack : 0);
      },
    });
    expect(r.rec.events.some((e) => e.t === 'float' && e.text === 'Seil gekappt!')).toBe(true);
  });
});

describe('king', () => {
  const chair = (): RoomLayout => {
    const l = pool();
    l.tags.chair = { x: 28, y: 15 };
    return l;
  };
  it('nothing is aimed at the small chair', () => {
    for (const id of ['gnadenstoss', 'strudel', 'erlass', 'flutwelle']) {
      const r = run(of('boss_letzter_koenig', id), 8, 9, { layout: chair(), probes: false, params: { chair_avoidRadius: 3 } });
      for (const t of r.rec.teles) {
        if (!t.hostile || t.follow) continue; // markers that still follow a player go where he goes
        if (t.shape.k === 'circle' && t.shape.r <= 3) expect(Math.hypot(t.x - 28, t.y - 15), id).toBeGreaterThan(2.9);
        if (t.shape.k === 'rect') {
          const cx = t.x + (Math.cos(t.dir) * t.shape.len) / 2;
          const cy = t.y + (Math.sin(t.dir) * t.shape.len) / 2;
          const vertical = Math.abs(Math.sin(t.dir)) > 0.5;
          const hx = vertical ? t.shape.width / 2 : t.shape.len / 2;
          const hy = vertical ? t.shape.len / 2 : t.shape.width / 2;
          expect(Math.abs(28 - cx) > hx + 0.9 || Math.abs(15 - cy) > hy + 0.9, `${id} rect ${cx},${cy}`).toBe(true);
        }
      }
    }
  });
  it('the arena lightning spares dry ground and needs a flooded hall', () => {
    const l = pool();
    fillRect(l, 26, 13, 5, 5, Tile.FloorAlt);
    const r = run(of('boss_letzter_koenig', 'blitzleitung'), 8, 9, { layout: l, probes: false });
    expect(r.rec.damage.filter((d) => d.target === r.p.id)).toEqual([]);
    const dry = run(of('boss_letzter_koenig', 'blitzleitung'), 8, 6, { probes: false });
    expect(dry.rec.teles.length).toBe(0);
  });
  it('the eternal audience: hurts outside the lane only, and the lane is reachable in time', () => {
    const l = pool();
    const r = run(of('boss_letzter_koenig', 'ewige_audienz'), 8, 4, { layout: l });
    expect(r.rec.damage.filter((d) => d.target === r.p.id && d.t < 3)).toEqual([]); // opens around the player
    const r2 = run(of('boss_letzter_koenig', 'ewige_audienz'), 8, 12, { layout: pool(), probes: false, each: ({ sim, w }) => w.time > 2 && put(sim, 0, 8, 24) });
    expect(r2.rec.damage.some((d) => d.target === r2.p.id)).toBe(true);
  });
  it('the eternal audience: the room remembers it while it lasts, not longer', () => {
    const held = (r: Run): string | undefined => r.w.layout.holds?.find((h) => h.key === 'audience')?.change;
    const seen: (string | undefined)[] = [];
    const r = run({ ...of('boss_letzter_koenig', 'ewige_audienz'), cooldown: 60 }, 8, 20, { layout: pool(), probes: false, each: (x) => {
      const now = held(x);
      if (now !== seen[seen.length - 1]) seen.push(now);
    } });
    expect(seen.filter((x) => x !== undefined)).toEqual(['lk_ewige_audienz', 'lk_ewige_audienz_ende']);
    expect(held(r)).toBe('lk_ewige_audienz_ende');
    // cut short before the court has closed its rows, twice: told once
    const cut = run({ ...of('boss_letzter_koenig', 'ewige_audienz'), cooldown: 60 }, 8, 1, { layout: pool(), probes: false });
    expect(held(cut)).toBe('lk_ewige_audienz');
    endAudience(cut.w, cut.e);
    expect(held(cut)).toBe('lk_ewige_audienz_ende');
    cut.w.layout.holds!.length = 0;
    endAudience(cut.w, cut.e);
    expect(cut.w.layout.holds).toEqual([]);
  });
  it('the whirlpool pulls and the slam ends it; whoever walks out is safe', () => {
    const still = run(of('boss_letzter_koenig', 'strudel'), 8, 6, { probes: false });
    expect(still.rec.damage.length).toBeGreaterThan(0);
    const away = run(of('boss_letzter_koenig', 'strudel'), 8, 5, { probes: false, each: ({ sim }) => setInput(sim, 0, 0, 1) });
    expect(away.rec.damage).toEqual([]);
  });
});

describe('vr_hold_under', () => {
  const grab = of('vr_mb_ertrunkene_hofdame', 'unter_wasser');
  it('announces the lunge, misses whoever steps aside and is stunned then', () => {
    const r = run(grab, 7, 3.4, { probes: false, each: ({ sim, w }) => setInput(sim, 0, 0, w.time > 0.75 ? 1 : 0) });
    expect(r.rec.teles.length).toBeGreaterThan(0);
    expect(r.rec.damage).toEqual([]);
    expect(r.rec.events.some((e) => e.t === 'announce' && e.text === 'Unter Wasser!')).toBe(false);
  });
  it('alone: three dashes tear loose, at the price of 15 % health', () => {
    const r = run(grab, 7, 4, { probes: false, each: ({ sim, w, p }) => setInput(sim, 0, 0, 0, p.cc !== 0 && w.tick % 20 < 10 ? Btn.Dash : 0) });
    expect(r.rec.events.some((e) => e.t === 'announce' && e.text === 'Befreit!')).toBe(true);
    expect((r.p.maxHp - r.p.hp) / r.p.maxHp).toBeGreaterThan(0.14);
    expect(r.p.cc).toBe(0);
  });
  it('together: the partner frees with five hits; dashes of the victim do not help', () => {
    let free = 0;
    const r = run(grab, 7, 5, {
      probes: false,
      duo: true,
      params: { unterWasser_freeDamagePct: 1 },
      each: ({ sim, w, e, p, rec }) => {
        const held = p.cc !== 0;
        if (held) put(sim, 1, e.x - 1.8, e.y, 0);
        setInput(sim, 0, 0, 0, held && w.tick % 20 < 10 ? Btn.Dash : 0);
        setInput(sim, 1, 0, 0, held ? Btn.Attack : 0);
        if (!free && rec.events.some((x) => x.t === 'announce' && x.text === 'Befreit!')) free = w.time;
      },
    });
    expect(free).toBeGreaterThan(1.7);
    expect(r.p.cc & 3).toBe(0);
  });
  it('nobody helps: it ends after four seconds with a last blow', () => {
    const r = run(grab, 7, 7, { probes: false, duo: true });
    expect(r.rec.damage.filter((d) => d.target === r.p.id).length).toBeGreaterThanOrEqual(8);
    expect(hasStatus(r.p, 'wet')).toBe(true);
    expect(r.p.cc).toBe(0);
  });
});
