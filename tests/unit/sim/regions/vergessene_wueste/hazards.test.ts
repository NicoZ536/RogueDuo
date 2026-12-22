/** Hazard scripts, effect scripts and expedition modifiers of the desert. */
import { describe, expect, it } from 'vitest';
import { Tile, type HazardInst, type RoomLayout } from '../../../../../src/sim/api';
import type { GameSimImpl } from '../../../../../src/sim';
import { hasStatus, statusStacks } from '../../../../../src/sim/combat/status';
import { getModifierScript } from '../../../../../src/sim/enemies/modifiers';
import { spawnInteractable } from '../../../../../src/sim/interact';
import { sinkDepth } from '../../../../../src/sim/regions/vergessene_wueste/ground';
import { ENDLESS, stormDir } from '../../../../../src/sim/regions/vergessene_wueste/storm';
import { Btn } from '../../../../../src/sim/api';
import { DB, Recorder, loadout, mkRoom, openRoom, put, setInput, spawn, sturdy } from './kit';

const hz = (def: string, x: number, y: number, r: number, over: Partial<HazardInst> = {}): HazardInst => ({ id: 0, def, shape: 'circle', x, y, r, ...over });
function build(hazards: HazardInst[], players = 1, paint: (l: RoomLayout) => void = () => {}): GameSimImpl {
  const l = openRoom(40, 30);
  paint(l);
  hazards.forEach((h, i) => l.hazards.push({ ...h, id: i + 1 }));
  const sim = mkRoom(players === 2 ? [loadout('vernichter'), loadout('arkanistin')] : [loadout('vernichter')], l);
  for (let i = 0; i < players; i++) sturdy(sim, i);
  return sim;
}
const prop = (l: RoomLayout, def: string, x: number, y: number): void => void l.props.push({ def, x, y, rot: 0, scale: 1, variant: 0, ent: 0 });

describe('vw_quicksand', () => {
  it('slows, swallows after three seconds and lets a dash out; light enemies walk on top', () => {
    const sim = build([hz('hz_quicksand', 12, 15, 4)]);
    const p = put(sim, 0, 12, 15);
    const beetle = spawn(sim.world, 'vw_buchkaefer', 13, 14);
    beetle.ai = null;
    const rec = new Recorder(sim);
    rec.run(2.6);
    expect(sinkDepth(sim.world, p)).toBeGreaterThan(0.7);
    expect(rec.damage.length).toBe(0);
    rec.run(0.8);
    expect(sinkDepth(sim.world, p)).toBe(1);
    expect(rec.damage.filter((d) => d.target === p.id).length).toBe(1);
    expect(sinkDepth(sim.world, beetle)).toBe(0);
    const x = p.x;
    rec.run(0.6, () => setInput(sim, 0, 1, 0, 0));
    expect(Math.abs(p.x - x)).toBeLessThan(0.6); // stuck
    rec.run(0.1, () => setInput(sim, 0, 1, 0, Btn.Dash));
    rec.run(1.2, () => setInput(sim, 0, 1, 0, 0));
    expect(p.x).toBeGreaterThan(x + 3);
  });
  it('the partner pulls a stuck player out by the rope; the stuck one cannot use it himself', () => {
    const sim = build([hz('hz_quicksand', 12, 15, 3)], 2);
    const w = sim.world;
    put(sim, 0, 12, 15);
    put(sim, 1, 16, 15);
    const rec = new Recorder(sim);
    rec.run(3.3);
    const rope = w.interactables.find((i) => i.active && i.tag === 'vw_seil');
    expect(rope?.exceptPlayer).toBe(0);
    put(sim, 1, 13.4, 15);
    rec.run(0.8, () => {
      setInput(sim, 0, 0, 0, Btn.Interact);
      setInput(sim, 1, 0, 0, Btn.Interact);
    });
    expect(sinkDepth(w, w.players[0]!.actor)).toBe(0);
    expect(w.interactables.some((i) => i.active && i.tag === 'vw_seil')).toBe(false);
  });
  it('a stuck player is free again by himself after a while', () => {
    const sim = build([hz('hz_quicksand', 12, 15, 3)]);
    const p = put(sim, 0, 12, 15);
    const rec = new Recorder(sim);
    rec.run(3.2);
    expect(sinkDepth(sim.world, p)).toBe(1);
    rec.run(4.2);
    expect(sinkDepth(sim.world, p)).toBeLessThan(1);
  });
});

describe('vw_glass_shards', () => {
  it('walking is safe, a dash cuts and bleeds', () => {
    const sim = build([hz('hz_glass_shards', 12, 15, 4)]);
    const p = put(sim, 0, 9, 15);
    const rec = new Recorder(sim);
    rec.run(1, () => setInput(sim, 0, 1, 0, 0));
    expect(rec.damage.length).toBe(0);
    put(sim, 0, 9, 15);
    rec.run(0.1, () => setInput(sim, 0, 1, 0, Btn.Dash));
    rec.run(0.6, () => setInput(sim, 0, 0, 0, 0));
    expect(rec.damage.filter((d) => d.target === p.id && !d.dot).length).toBe(1);
    expect(hasStatus(p, 'bleed')).toBe(true);
  });
});

describe('vw_sandstorm', () => {
  it('announces itself, hurts in the open and spares the lee of a tall prop', () => {
    const sim = build([hz('hz_sandstorm', 20, 15, 20, { shape: 'rect', h: 15, phase: ENDLESS })], 2, (l) => {
      prop(l, 'vw_bookshelf', 20, 15);
    });
    const w = sim.world;
    spawn(w, 'core_dummy', 36, 4);
    put(sim, 0, 8, 8);
    put(sim, 1, 10, 24);
    const rec = new Recorder(sim);
    rec.run(2.5);
    expect(rec.events.some((e) => e.t === 'hazard' && e.state === 'warn')).toBe(true);
    const lee = rec.teles.filter((t) => !t.hostile);
    expect(lee.length).toBeGreaterThan(0);
    // player 1 steps into the marked strip
    const s = lee[0];
    put(sim, 1, s.x + Math.cos(s.dir) * 2.6, s.y + Math.sin(s.dir) * 2.6);
    rec.run(3);
    expect(rec.damage.length).toBe(0);
    rec.run(5);
    expect(stormDir(w)).not.toBeNull();
    expect(rec.damage.filter((d) => d.target === w.players[0]!.actor.id).length).toBeGreaterThan(3);
    expect(rec.damage.filter((d) => d.target === w.players[1]!.actor.id).length).toBe(0);
    expect(statusStacks(w.players[0]!.actor, 'sanded')).toBeGreaterThan(0);
  });
});

describe('vw_hidden_trap', () => {
  for (const [def, dir] of [['hz_hidden_trap', 0], ['hz_hidden_trap_blade', 0], ['hz_hidden_trap_floor', 0]] as const) {
    it(`${def}: telegraphed before it hurts, asleep while somebody holds the lever`, () => {
      const inst = def === 'hz_hidden_trap_floor' ? hz(def, 14.5, 15.5, 1.5, { shape: 'rect', h: 1.5, dir }) : hz(def, 14.5, 15.5, 0.8, { dir });
      const sim = build([inst]);
      const w = sim.world;
      const p = put(sim, 0, 14.5, 15.5);
      const rec = new Recorder(sim);
      rec.run(3);
      const hits = rec.damage.filter((d) => d.target === p.id && !d.dot);
      expect(hits.length).toBeGreaterThan(0);
      expect(hits[0].t).toBeGreaterThan(rec.teles[0].t + 0.6);
      expect(hits.every((d) => rec.announced(d, 0.6, 0.5, 2.5))).toBe(true);
      if (def === 'hz_hidden_trap_floor') expect(Math.hypot(p.x - 14.5, p.y - 15.5)).toBeGreaterThan(1.4);

      const calm = build([inst]);
      const lever = spawnInteractable(calm.world, 'lever', 14.5, 17, null, 'disarm')!;
      const rec2 = new Recorder(calm);
      put(calm, 0, 20, 25);
      rec2.run(0.3);
      lever.onUse!(calm.world, lever, 0);
      put(calm, 0, 14.5, 15.5);
      rec2.run(3);
      expect(rec2.damage.length).toBe(0);
    });
  }
  it('the trapdoor closes again', () => {
    const sim = build([hz('hz_hidden_trap_floor', 14.5, 15.5, 1.5, { shape: 'rect', h: 1.5 })]);
    const w = sim.world;
    put(sim, 0, 14.5, 15.5);
    const rec = new Recorder(sim);
    rec.run(1.2);
    expect(w.layout.tiles[15 * w.layout.w + 14]).toBe(Tile.Pit);
    put(sim, 0, 24, 24);
    rec.run(11);
    expect(w.layout.tiles[15 * w.layout.w + 14]).toBe(Tile.Floor);
  });
});

describe('vw_shifting_room', () => {
  it('shelves ride along their rail after a warning, shove players and never crush them', () => {
    const sim = build([hz('hz_shifting_room', 15, 15.5, 8, { shape: 'rect', h: 1.5, dir: 0, phase: 14 })], 1, (l) => prop(l, 'vw_bookshelf_rail', 9, 15.5));
    const w = sim.world;
    const p = put(sim, 0, 12.5, 15.5);
    const rec = new Recorder(sim);
    rec.run(9);
    const moves = rec.events.filter((e) => e.t === 'propMove');
    expect(moves.length).toBeGreaterThan(3);
    const warn = rec.events.findIndex((e) => e.t === 'hazard' && e.state === 'warn');
    expect(warn).toBeGreaterThanOrEqual(0);
    expect(warn).toBeLessThan(rec.events.indexOf(moves[0]));
    expect(w.layout.props[0].x).toBeGreaterThan(18);
    expect(rec.damage.length).toBe(0);
    expect(Math.hypot(p.x - w.layout.props[0].x, p.y - w.layout.props[0].y)).toBeGreaterThan(1);
  });
});

describe('vw_dust_devil', () => {
  it('wanders and pushes', () => {
    const sim = build([hz('hz_dust_devil', 15, 15, 8)]);
    const w = sim.world;
    const p = put(sim, 0, 15.5, 15);
    const rec = new Recorder(sim);
    rec.run(1.5);
    expect(Math.hypot(p.x - 15.5, p.y - 15)).toBeGreaterThan(0.3);
    expect(statusStacks(p, 'sanded')).toBeGreaterThan(0);
    const z = w.zones.find((k) => k.active)!;
    const x0 = z.x;
    const y0 = z.y;
    rec.run(3);
    expect(Math.hypot(z.x - x0, z.y - y0)).toBeGreaterThan(1);
  });
});

describe('modifiers', () => {
  const combat = (id: string): { sim: GameSimImpl; def: ReturnType<typeof DB.modifiers.get> } => {
    const sim = build([], 1, (l) => {
      l.scene = 'vergessene_wueste';
      l.roomType = 'combat';
    });
    return { sim, def: DB.modifiers.get(id) };
  };
  it('the eternal storm brings a sandstorm into every fight', () => {
    const def = DB.modifiers.all().find((m) => m.script === 'vw_mod_sandstorm')!;
    const { sim } = combat(def.id);
    getModifierScript('vw_mod_sandstorm')!.onRoomStart!(sim.world, def);
    expect(sim.world.hazards.some((h) => h.def.script === 'vw_sandstorm')).toBe(true);
  });
  it('drifted names strike one boon for a while', () => {
    const def = DB.modifiers.all().find((m) => m.script === 'vw_mod_strike_boons')!;
    const { sim } = combat(def.id);
    const w = sim.world;
    const p = w.players[0]!;
    getModifierScript('vw_mod_strike_boons')!.onRoomStart!(w, def);
    expect(p.struckBoon).toBe('');
    const boon = DB.boons.all()[0].id;
    p.boons[boon] = 1;
    getModifierScript('vw_mod_strike_boons')!.onRoomStart!(w, def);
    expect(p.struckBoon).toBe(boon);
    expect(sim.hud(0).boonStruck).toBeTruthy();
    new Recorder(sim).run((def.params?.duration ?? 20) + 0.2);
    expect(p.struckBoon).toBe('');
    expect(p.boons[boon]).toBe(1);
  });
});
