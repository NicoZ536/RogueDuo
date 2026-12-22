/** What the enemies and hazards of the Aschelande do beyond their archetypes (docs/regions/aschelande.md, d and e). */
import { enemyHpLevelMul } from '../../../../../src/sim/enemies/scaling';
import { describe, expect, it } from 'vitest';
import { Btn, Tile, type RoomLayout } from '../../../../../src/sim/api';
import { damageProp, dealDamage, killActor } from '../../../../../src/sim/combat/damage';
import { HF } from '../../../../../src/sim/combat/flags';
import { applyStatusId, hasStatus } from '../../../../../src/sim/combat/status';
import { TEAM_ENEMY, type Actor } from '../../../../../src/sim/core/entities';
import { DTYPE_INDEX, S } from '../../../../../src/sim/core/stats';
import type { GameSimImpl } from '../../../../../src/sim';
import { spawnZone } from '../../../../../src/sim/abilities/zones';
import { FUSE_LIT, FUSE_OUT } from '../../../../../src/sim/regions/aschelande/enemies';
import { hostileZone } from '../../../../../src/sim/regions/aschelande/util';
import { addHazard, addProp, fillRect } from '../../../../../src/sim/world/grid';
import { DB, Recorder, loadout, mkRoom, openRoom, put, setInput, spawn, sturdy } from './kit';

function field(build?: (l: RoomLayout) => void, players = 1): { sim: GameSimImpl; rec: Recorder; p: Actor } {
  const l = openRoom(40, 30);
  build?.(l);
  const sim = mkRoom((['vernichter', 'arkanistin'] as const).slice(0, players).map((c) => loadout(c)), l, { level: 10 });
  const p = sturdy(sim, 0);
  if (players > 1) sturdy(sim, 1);
  return { sim, rec: new Recorder(sim), p };
}
/** Damage of one plain physical hit of 100 from a point. */
function hit(sim: GameSimImpl, src: Actor, e: Actor, x: number, y: number): number {
  put(sim, 0, x, y);
  const hp = e.hp;
  dealDamage(sim.world, src, e, 100, DTYPE_INDEX.physical, HF.NoCrit | HF.Proc, null, null);
  return hp - e.hp;
}
const tough = (e: Actor): Actor => {
  e.base.add[S.maxHp] = 1e6;
  e.maxHp = e.hp = 1e6;
  return e;
};

describe('enemies', () => {
  it('Aschling: wet ash is brittle', () => {
    const { sim, rec, p } = field();
    const e = tough(spawn(sim.world, 'al_aschling', 20, 15));
    rec.run(0.1);
    const dry = hit(sim, p, e, 26, 15);
    applyStatusId(sim.world, e, 'wet', 1, 5);
    rec.run(0.1);
    expect(hit(sim, p, e, 26, 15) / dry).toBeGreaterThan(1.35);
  });
  it('Glutsoldaten: three of them advance in a line across the way to the player', () => {
    const { sim, rec } = field();
    put(sim, 0, 34, 15);
    const s = [0, 1, 2, 3].map((i) => spawn(sim.world, 'al_glutsoldat', 6 + (i % 2) * 1.5, 13 + i));
    rec.run(6.5); // two seconds to notice him, then the rank closes up on the march
    const spread = (k: 'x' | 'y'): number => Math.max(...s.map((e) => e[k])) - Math.min(...s.map((e) => e[k]));
    expect(s[0].x).toBeGreaterThan(15);
    expect(spread('y')).toBeGreaterThan(3);
    expect(spread('x')).toBeLessThan(0.7);
  });
  it('Schlackenschild: strong front, open back; frost cracks the shield', () => {
    const { sim, rec, p } = field();
    const e = tough(spawn(sim.world, 'al_schlackenschild', 20, 15));
    applyStatusId(sim.world, e, 'root', 1, 20);
    rec.run(0.1);
    e.facing = 0;
    const front = hit(sim, p, e, 23, 15);
    e.facing = 0;
    const back = hit(sim, p, e, 17, 15);
    expect(back).toBeGreaterThan(front * 3);
    applyStatusId(sim.world, e, 'chill', 1, 1);
    rec.run(0.1);
    e.facing = 0;
    expect(hit(sim, p, e, 23, 15)).toBeGreaterThan(front * 3);
    expect(rec.events.some((q) => q.t === 'float' && q.text === 'Schild gesprungen!')).toBe(true);
  });
  it('Schlackenschild: his shield wall covers the allies around him', () => {
    const { sim, rec } = field();
    put(sim, 0, 8, 15);
    const bearer = tough(spawn(sim.world, 'al_schlackenschild', 14, 15));
    const ally = tough(spawn(sim.world, 'al_funkenschleuderer', 17, 15));
    const far = tough(spawn(sim.world, 'al_funkenschleuderer', 36, 26));
    const i = bearer.enemyDef!.attacks.findIndex((a) => a.pattern === 'shield_allies');
    let best = 0;
    rec.run(5, () => {
      const ai = bearer.ai!;
      for (let k = 0; k < ai.cds.length; k++) if (k !== i) ai.cds[k] = 9;
      best = Math.max(best, ally.shield);
    });
    expect(best).toBeGreaterThan(0);
    expect(far.shield).toBe(0);
  });
  it('Zunderträger: frost puts the fuse out and he relights it; killed with a lit fuse the keg blows up after a warning', () => {
    const { sim, rec, p } = field();
    put(sim, 0, 22, 15);
    const e = tough(spawn(sim.world, 'al_zundertraeger', 20, 15));
    applyStatusId(sim.world, e, 'freeze', 1, 1);
    rec.run(0.2);
    expect(e.s0).toBe(FUSE_OUT);
    rec.run(3);
    expect(rec.damage.filter((d) => d.target === p.id)).toEqual([]);
    rec.run(4.5);
    expect([FUSE_LIT, 3]).toContain(e.s0);

    for (const frozen of [false, true]) {
      const f = field();
      put(f.sim, 0, 21.5, 15);
      const k = spawn(f.sim.world, 'al_zundertraeger', 20, 15);
      f.rec.run(0.05);
      if (frozen) {
        applyStatusId(f.sim.world, k, 'freeze', 1, 3);
        f.rec.run(0.05);
      }
      const t = f.sim.time;
      killActor(f.sim.world, k, f.p);
      f.rec.run(1.2);
      const hits = f.rec.damage.filter((d) => d.target === f.p.id && !d.dot);
      if (frozen) expect(hits).toEqual([]);
      else {
        expect(hits.length).toBeGreaterThan(0);
        expect(hits[0].t - t).toBeGreaterThan(0.5);
        expect(f.rec.announced(hits[0], 0.5)).toBe(true);
      }
    }
  });
  it('Aschenseherin: a stun during the cast breaks it', () => {
    const { sim, rec } = field();
    put(sim, 0, 27, 15);
    const e = tough(spawn(sim.world, 'al_aschenseherin', 20, 15));
    for (let i = 0; i < 600 && e.ai!.state !== 1; i++) rec.run(1 / 60);
    expect(e.ai!.state).toBe(1);
    const idx = e.ai!.atkIdx;
    applyStatusId(sim.world, e, 'stun', 1, 0.5);
    rec.run(0.1);
    expect(e.ai!.state).not.toBe(1);
    expect(e.ai!.cds[idx]).toBeGreaterThan(1);
    expect(rec.events.some((q) => q.t === 'float' && q.text === 'Unterbrochen!')).toBe(true);
  });
  it('Glutrufer: wakes Aschlinge only out of standing slag heaps', () => {
    const count = (heap: boolean, smash: boolean): number => {
      const { sim, rec } = field((l) => heap && addProp(l, 'al_slag_heap', 18, 12, {}));
      put(sim, 0, 30, 15);
      spawn(sim.world, 'al_glutrufer', 20, 15);
      let most = 0;
      for (let i = 0; i < 60 * 12; i++) {
        rec.run(1 / 60);
        if (smash) for (const q of sim.world.props) q.active = false;
        most = Math.max(most, sim.world.actors.filter((a) => a.alive && a.enemyDef?.id === 'al_aschling').length);
      }
      return most;
    };
    expect(count(true, false)).toBeGreaterThan(0);
    expect(count(false, false)).toBe(0);
    expect(count(true, true)).toBe(0);
  });
  it('Rußklinge: burning ground tears her out of the smoke', () => {
    const { sim, rec } = field();
    put(sim, 0, 34, 15);
    const e = tough(spawn(sim.world, 'al_russklinge', 14, 15));
    applyStatusId(sim.world, e, 'root', 1, 9);
    applyStatusId(sim.world, e, 'stealth', 1, 9);
    rec.run(0.3);
    expect(hasStatus(e, 'stealth')).toBe(true);
    hostileZone(sim.world, 'al_feuerfeld', null, e.x, e.y, 0, 3, 1, null);
    rec.run(0.3);
    expect(hasStatus(e, 'stealth')).toBe(false);
  });
  it('Magmakoloss: after his charge he does not turn and the open back takes more', () => {
    const { sim, rec, p } = field();
    put(sim, 0, 27, 15);
    const e = tough(spawn(sim.world, 'al_magmakoloss', 17, 15));
    const idx = e.enemyDef!.attacks.findIndex((a) => a.pattern === 'charge');
    let open = false;
    for (let i = 0; i < 60 * 12 && !open; i++) {
      rec.run(1 / 60, () => {
        for (let k = 0; k < e.ai!.cds.length; k++) if (k !== idx) e.ai!.cds[k] = 5;
        if (e.ai!.state === 0) e.ai!.cds[idx] = 0;
      });
      open = rec.events.some((q) => q.t === 'float' && q.text === 'Rücken offen!');
    }
    expect(open).toBe(true);
    const f = e.facing;
    const front = hit(sim, p, e, e.x + Math.cos(f) * 5, e.y + Math.sin(f) * 5);
    const back = hit(sim, p, e, e.x - Math.cos(f) * 5, e.y - Math.sin(f) * 5);
    expect(back).toBeGreaterThan(front * 1.3);
    rec.run(1);
    expect(Math.abs(Math.atan2(Math.sin(e.facing - f), Math.cos(e.facing - f)))).toBeLessThan(0.05);
  });
});

describe('objects', () => {
  it('powder keg: one blow sets it off, it hits friend and foe nearby and nobody farther away', () => {
    const { sim, p } = field((l) => addProp(l, 'al_powder_keg', 20, 15));
    put(sim, 0, 18.5, 15);
    const near = tough(spawn(sim.world, 'al_glutsoldat', 21.5, 15));
    const far = tough(spawn(sim.world, 'al_glutsoldat', 27, 15));
    const keg = sim.world.props.find((q) => q.active && q.def.id === 'al_powder_keg')!;
    const hp = p.hp;
    damageProp(sim.world, keg, 30 * enemyHpLevelMul(sim.world.enemyLevel), p); // an ordinary blow on this level
    expect(keg.active).toBe(false);
    expect(p.hp).toBeLessThan(hp);
    expect(near.hp).toBeLessThan(near.maxHp);
    expect(far.hp).toBe(far.maxHp);
  });
});

describe('hazards', () => {
  const HZ = (l: RoomLayout, id: string, x: number, y: number, r: number, o: object = {}): void => void addHazard(l, id, 'circle', x, y, r, o);
  it('lava: hurts on entering and then in ticks, not in a dash; fireproof enemies wade through, others burn', () => {
    const { sim, rec, p } = field((l) => {
      fillRect(l, 18, 10, 6, 10, Tile.Lava);
      HZ(l, 'hz_lava', 20, 15, 0);
    });
    put(sim, 0, 20, 15);
    const wolf = tough(spawn(sim.world, 'core_dummy', 21, 12));
    const soldier = tough(spawn(sim.world, 'al_glutsoldat', 21, 17));
    rec.run(2, () => {
      for (const [e, y] of [[soldier, 17], [wolf, 12]] as const) {
        e.x = 21;
        e.y = y;
      }
      p.x = 20;
      p.y = 15;
    });
    const mine = rec.damage.filter((d) => d.target === p.id && !d.dot);
    expect(mine.length).toBeGreaterThanOrEqual(4);
    expect(mine[0].amount).toBeGreaterThan(mine[1].amount * 1.5);
    expect(rec.damage.some((d) => d.target === wolf.id)).toBe(true);
    expect(rec.damage.some((d) => d.target === soldier.id)).toBe(false);
    const d = field((l) => {
      fillRect(l, 19, 1, 2, 28, Tile.Lava);
      HZ(l, 'hz_lava', 20, 15, 0);
    });
    put(d.sim, 0, 18.2, 15);
    for (let i = 0; i < 40; i++) d.rec.run(1 / 60, () => setInput(d.sim, 0, 1, 0, i === 2 ? Btn.Dash : 0));
    expect(d.p.x).toBeGreaterThan(21);
    expect(d.rec.damage).toEqual([]);
  });
  it('brittle crust breaks into lava a moment after the first step', () => {
    const { sim, rec } = field((l) => {
      fillRect(l, 18, 13, 4, 4, Tile.Cracked);
      HZ(l, 'hz_lava', 20, 15, 0);
    });
    put(sim, 0, 19.5, 14.5);
    rec.run(0.5);
    expect(sim.world.tile(19.5, 14.5)).toBe(Tile.Cracked);
    rec.run(0.8);
    expect(sim.world.tile(19.5, 14.5)).toBe(Tile.Lava);
    expect(sim.world.tile(21.5, 16.5)).toBe(Tile.Cracked);
  });
  it('geyser: warns first, hits friend and foe', () => {
    const { sim, rec, p } = field((l) => HZ(l, 'hz_geyser', 20, 15, 2));
    put(sim, 0, 20.5, 15);
    const e = tough(spawn(sim.world, 'core_dummy', 19.4, 15));
    rec.run(5);
    const first = rec.damage.find((d) => d.target === p.id && !d.dot)!;
    expect(first).toBeDefined();
    expect(rec.announced(first, 0.5, 0.8)).toBe(true);
    expect(rec.damage.some((d) => d.target === e.id)).toBe(true);
  });
  it('collapsing slab: cracks, falls, throws the player back to solid ground and returns', () => {
    const { sim, rec, p } = field((l) => {
      fillRect(l, 16, 1, 8, 28, Tile.Lava);
      fillRect(l, 16, 14, 8, 3, Tile.Bridge);
      addHazard(l, 'hz_lava', 'circle', 20, 15, 0);
      addHazard(l, 'hz_collapsing_bridge', 'rect', 20, 15.5, 4, { h: 1.5 });
    });
    put(sim, 0, 14, 15.5);
    rec.run(0.2);
    put(sim, 0, 19, 15.5);
    rec.run(0.8);
    expect(sim.world.tile(19, 15.5)).toBe(Tile.Bridge);
    expect(rec.teles.some((t) => t.style === 'hazard' && t.hostile && t.shape.k === 'rect')).toBe(true);
    rec.run(1.2);
    expect(sim.world.tile(19, 15.5)).toBe(Tile.Lava);
    expect(p.x).toBeLessThan(16);
    rec.run(9);
    expect(sim.world.tile(19, 15.5)).toBe(Tile.Bridge);
  });
  it('fire field: creeps with a warning, frost puts it out', () => {
    const { sim, rec } = field((l) => {
      HZ(l, 'hz_lava', 20, 15, 0);
      HZ(l, 'hz_fire_field', 20, 15, 2);
    });
    put(sim, 0, 35, 25);
    const patches = (): number => sim.world.zones.filter((z) => z.active && z.def.id === 'al_glutfeld').length;
    rec.run(1);
    expect(patches()).toBe(1);
    rec.run(16);
    expect(patches()).toBeGreaterThan(2);
    expect(rec.teles.filter((t) => t.style === 'hazard').length).toBeGreaterThanOrEqual(patches() - 1);
    const ice = [...DB.zones.all()].find((z) => z.tags?.includes('ice_field') || z.tags?.includes('water'))!;
    const z = spawnZone(sim.world, ice, null, 20, 15, 7, 2);
    expect(z.team === TEAM_ENEMY && z.def.enemyTick !== undefined).toBe(false);
    rec.run(1);
    expect(patches()).toBe(0);
  });
});
