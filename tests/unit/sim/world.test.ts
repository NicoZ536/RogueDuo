import { describe, expect, it } from 'vitest';
import { DB, drain, loadout, mkSim, place, stepSec } from './helpers';
import { Rng } from '../../../src/shared/rng';
import { EntKind, Tile, createSnapshot } from '../../../src/sim/api';
import { hasStatus } from '../../../src/sim/combat/status';
import { FlowField } from '../../../src/sim/core/nav';
import { dropPickup, spawnInteractable } from '../../../src/sim/interact';
import { PickupKind } from '../../../src/sim/api';
import { loadRoom } from '../../../src/sim/scenes/common';
import { registerHazardScript } from '../../../src/sim/world/hazards';
import * as grid from '../../../src/sim/world/grid';

describe('grid utilities', () => {
  it('creates layouts, fills shapes and builds border walls', () => {
    const l = grid.createLayout(20, 12, 'fluesterwald', 'combat', { theme: 't', seed: 3, fill: Tile.Void });
    expect(l.tiles.length).toBe(240);
    expect(grid.countTiles(l, Tile.Void)).toBe(240);
    grid.carveRect(l, 2, 2, 6, 4);
    expect(grid.countTiles(l, Tile.Floor)).toBe(24);
    grid.carveCircle(l, 14, 6, 3);
    expect(grid.getTile(l, 14, 6)).toBe(Tile.Floor);
    expect(grid.getTile(l, 18, 10)).toBe(Tile.Void);
    grid.fillEllipse(l, 14, 6, 1.2, 0.6, Tile.Water);
    expect(grid.getTile(l, 14, 6)).toBe(Tile.Water);
    grid.outline(l, Tile.Void, Tile.Wall);
    expect(grid.getTile(l, 1, 3)).toBe(Tile.Wall);
    expect(grid.getTile(l, 0, 0)).toBe(Tile.Void);
    const room = grid.simpleRoom(10, 8, 'hub', 'start');
    expect(grid.countTiles(room, Tile.Wall)).toBe(2 * 10 + 2 * 6);
    expect(grid.layoutToAscii(room).split('\n')[0]).toBe('##########');
    grid.setTile(room, 99, 99, Tile.Wall); // out of bounds: ignored
    expect(grid.getTile(room, 99, 99)).toBe(Tile.Void);
  });

  it('flood fill, connectivity checks and corridor repair', () => {
    const l = grid.createLayout(20, 10, 'fluesterwald', 'combat', { fill: Tile.Wall });
    grid.carveRect(l, 1, 1, 5, 5);
    grid.carveRect(l, 12, 3, 5, 5);
    const a = { x: 3, y: 3 };
    const b = { x: 14, y: 5 };
    expect(grid.floodFill(l, a.x, a.y).count).toBe(25);
    expect(grid.isConnected(l, [a, b])).toBe(false);
    expect(grid.reachableFraction(l, a.x, a.y)).toBeCloseTo(0.5);
    expect(grid.ensureConnected(l, [a, b], 2)).toBe(1);
    expect(grid.isConnected(l, [a, b])).toBe(true);
    expect(grid.reachableFraction(l, a.x, a.y)).toBe(1);
    // pits block walking but not flying
    grid.fillRect(l, 8, 0, 2, 10, Tile.Pit);
    expect(grid.isConnected(l, [a, b])).toBe(false);
    expect(grid.isConnected(l, [a, b], true)).toBe(true);
  });

  it('random free cells respect spacing, margins, avoid zones and are deterministic', () => {
    const l = grid.simpleRoom(30, 20, 'fluesterwald', 'combat');
    grid.fillRect(l, 10, 5, 10, 10, Tile.Wall);
    const pts = grid.randomFreeCells(l, new Rng(7), 12, 3, { margin: 2, avoid: [{ x: 5, y: 5, r: 4 }] });
    expect(pts.length).toBe(12);
    for (let i = 0; i < pts.length; i++) {
      expect(grid.isFreePoint(l, pts[i].x, pts[i].y, 0.6)).toBe(true);
      expect(Math.hypot(pts[i].x - 5, pts[i].y - 5)).toBeGreaterThanOrEqual(4);
      for (let k = 0; k < i; k++) expect(Math.hypot(pts[i].x - pts[k].x, pts[i].y - pts[k].y)).toBeGreaterThanOrEqual(3);
    }
    expect(grid.randomFreeCells(l, new Rng(7), 12, 3, { margin: 2, avoid: [{ x: 5, y: 5, r: 4 }] })).toEqual(pts);
    expect(grid.randomFreeCell(l, new Rng(1), { area: { x: 11, y: 6, w: 8, h: 8 } })).toBeNull(); // inside the wall block
  });

  it('places props, lights, hazards, tags and spawns', () => {
    const l = grid.simpleRoom(24, 16, 'fluesterwald', 'combat');
    const props = grid.scatterProps(l, new Rng(3), ['a', 'b'], 10, { spacing: 2.5, scale: [0.8, 1.2] });
    expect(props.length).toBe(10);
    expect(l.props.length).toBe(10);
    for (const p of props) for (const s of l.spawns) expect(Math.hypot(p.x - s.x, p.y - s.y)).toBeGreaterThanOrEqual(2.5);
    grid.addLight(l, 5, 5, 0xffaa55, 1.2, 7);
    const h1 = grid.addHazard(l, 'hz_x', 'circle', 6, 6, 2);
    const h2 = grid.addHazard(l, 'hz_x', 'rect', 10, 6, 2, { h: 1 });
    expect([h1.id, h2.id]).toEqual([1, 2]);
    grid.setTag(l, 'boss', 12, 4);
    grid.setSpawns(l, { x: 3, y: 3 });
    expect(l.tags.boss).toEqual({ x: 12, y: 4 });
    expect(l.spawns.length).toBe(2);
    expect(l.lights.length).toBe(1);
  });
});

describe('navigation', () => {
  it('flow fields lead around walls', () => {
    const l = grid.simpleRoom(12, 9, 'fluesterwald', 'combat');
    grid.fillRect(l, 6, 0, 1, 6, Tile.Wall); // wall with a gap at the bottom
    const f = new FlowField();
    f.compute(l, 9.5, 2.5);
    const dir = { x: 0, y: 0 };
    expect(f.direction(3.5, 2.5, dir)).toBe(true);
    expect(dir.y).toBeGreaterThan(0); // walk down towards the gap first
    expect(f.distance(3.5, 2.5)).toBeGreaterThan(10);
    expect(f.direction(9.5, 2.5, dir)).toBe(false);
  });
});

describe('room runtime: tiles, hazards, props, pickups, interactables', () => {
  if (!DB.props.has('t_crate')) {
    DB.props.addAll([
      { id: 't_crate', visual: 'crate', radius: 0.5, destructible: { hp: 30, onDestroy: [{ op: 'damage', flat: 20, dtype: 'fire', target: 'aoeTarget', radius: 3 }] } },
      { id: 't_pillar', visual: 'pillar', radius: 0.6, tall: true },
    ]);
    DB.hazards.add({ id: 't_hz', name: 'Testgefahr', desc: '', script: 'damage_zone', params: { interval: 0.5, pctMaxHp: 0.05 }, dtype: 'poison', status: 'poison', visual: 'cloud_poison' });
    DB.hazards.add({ id: 't_hz_custom', name: 'Eigene Gefahr', desc: '', script: 't_hz_script', params: {}, visual: 'x' });
    DB.hazards.add({ id: 't_hz_periodic', name: 'Geysir', desc: '', script: 'periodic', params: { off: 0.5, warn: 0.5, on: 0.5, interval: 0.25, flat: 5 }, dtype: 'fire', visual: 'x' });
    DB.interactables.add({ id: 't_lever', kind: 'lever', name: 'Hebel', prompt: 'Ziehen', visual: 'lever', radius: 0.4, range: 1.5 });
    DB.interactables.add({ id: 't_chest', kind: 'chest', name: 'Truhe', prompt: 'Öffnen', visual: 'chest', radius: 0.5, range: 1.5, holdTime: 1 });
  }

  it('water makes wet, lava burns, cracked floor collapses, hazards and custom hazard scripts run', () => {
    let custom = 0;
    registerHazardScript('t_hz_script', { step: () => void custom++ });
    const sim = mkSim([loadout('vernichter')]);
    const w = sim.world;
    const l = grid.simpleRoom(20, 12, 'fluesterwald', 'combat');
    grid.fillRect(l, 3, 3, 2, 2, Tile.Water);
    grid.fillRect(l, 7, 3, 2, 2, Tile.Lava);
    grid.fillRect(l, 11, 3, 2, 2, Tile.Cracked);
    grid.addHazard(l, 't_hz', 'circle', 15, 8, 2);
    grid.addHazard(l, 't_hz_custom', 'circle', 2, 9, 1);
    grid.addHazard(l, 't_hz_periodic', 'rect', 6, 9, 1.5, { h: 1 });
    loadRoom(w, l);
    drain(sim);
    const p = place(sim, 0, 4, 4);
    stepSec(sim, 0.5);
    expect(hasStatus(p, 'wet')).toBe(true);
    place(sim, 0, 8, 4);
    const hp = p.hp;
    stepSec(sim, 0.6);
    expect(p.hp).toBeLessThan(hp);
    expect(hasStatus(p, 'burn')).toBe(true);
    place(sim, 0, 12.5, 4.5);
    stepSec(sim, 1.5);
    expect(w.tile(12.5, 4.5)).toBe(Tile.Pit);
    expect(drain(sim).some((e) => e.t === 'tile' && e.tile === Tile.Pit)).toBe(true);
    expect(w.tile(p.x, p.y)).not.toBe(Tile.Pit); // pushed back onto solid ground
    place(sim, 0, 15, 8);
    const hp2 = p.hp;
    stepSec(sim, 1.1);
    expect(p.hp).toBeLessThan(hp2 - p.maxHp * 0.08);
    expect(hasStatus(p, 'poison')).toBe(true);
    expect(custom).toBeGreaterThan(100);
    place(sim, 0, 6, 9);
    drain(sim);
    stepSec(sim, 3.2);
    const hz = drain(sim).filter((e) => e.t === 'hazard').map((e) => (e.t === 'hazard' ? e.state : ''));
    expect(hz.length).toBeGreaterThanOrEqual(5);
    expect(hz.join(',')).toContain('warn,on,off');
  });

  it('destructible props become entities, block movement until destroyed and run onDestroy', () => {
    const sim = mkSim([loadout('vernichter')]);
    const w = sim.world;
    const l = grid.simpleRoom(20, 12, 'fluesterwald', 'combat');
    grid.addProp(l, 't_crate', 10, 6);
    grid.addProp(l, 't_pillar', 14, 6);
    loadRoom(w, l);
    expect(w.props.length).toBe(1);
    expect(l.props[0].ent).toBe(w.props[0].id);
    expect(l.props[1].ent).toBe(0);
    expect(w.shotBlocked(14, 6)).toBe(true); // tall prop blocks shots
    expect(w.shotBlocked(10, 6)).toBe(false);
    const snap = createSnapshot();
    sim.writeSnapshot(snap);
    expect(snap.ents.filter((e) => e.kind === EntKind.Prop).length).toBe(1);
    const p = place(sim, 0, 8, 6, 0);
    sim.setInput(0, { seq: 1, mx: 1, my: 0, buttons: 0, ax: 0, ay: 0 });
    stepSec(sim, 1);
    expect(p.x).toBeLessThan(9.2); // blocked by the crate
    // smash it with basic attacks
    sim.setInput(0, { seq: 2, mx: 0, my: 0, buttons: 1, ax: 0, ay: 0 });
    drain(sim);
    const hp = p.hp;
    stepSec(sim, 3);
    expect(w.props.length).toBe(0);
    expect(w.deadProps.size).toBe(1);
    expect(drain(sim).some((e) => e.t === 'death' && e.kind === EntKind.Prop)).toBe(true);
    expect(p.hp).toBeLessThan(hp); // neutral explosion hurts everyone nearby
    sim.setInput(0, { seq: 3, mx: 1, my: 0, buttons: 0, ax: 0, ay: 0 });
    stepSec(sim, 1);
    expect(p.x).toBeGreaterThan(10.5);
  });

  it('pickups are collected in range and emit grants', () => {
    const sim = mkSim([loadout('vernichter'), loadout('arkanistin')]);
    const w = sim.world;
    const a = place(sim, 0, 5, 12);
    place(sim, 1, 20, 12);
    a.hp = a.maxHp * 0.5;
    dropPickup(w, PickupKind.Gold, 25, 5, 12);
    dropPickup(w, PickupKind.HealthOrb, 0, 5, 12);
    dropPickup(w, PickupKind.SoulOrb, 0, 5, 12);
    const far = dropPickup(w, PickupKind.Gold, 5, 14, 5);
    const bound = dropPickup(w, PickupKind.Item, 1, 5, 12, 1, { uid: 'i1', base: 'x', rarity: 'epic', ilvl: 1, implicit: [], affixes: [], upgrade: 0 });
    drain(sim);
    stepSec(sim, 0.6);
    const ev = drain(sim);
    expect(ev.some((e) => e.t === 'grant' && e.gold === 25 && e.player === -1 && e.gid > 0)).toBe(true);
    expect(ev.filter((e) => e.t === 'pickup').length).toBe(3);
    expect(a.hp).toBeGreaterThan(a.maxHp * 0.6);
    expect(w.soulEnergy).toBe(5);
    expect(w.counters.gold).toBe(25);
    expect(far.active).toBe(true);
    expect(bound.active).toBe(true); // bound to player 1
    place(sim, 1, 5, 12);
    stepSec(sim, 0.2);
    const ev2 = drain(sim);
    expect(ev2.some((e) => e.t === 'grant' && e.player === 1 && e.items?.[0].uid === 'i1')).toBe(true);
    expect(ev2.some((e) => e.t === 'progress' && e.ev.p === 'loot' && e.ev.rarity === 'epic')).toBe(true);
  });

  it('interact is routed to the nearest usable interactable (tap and hold)', () => {
    const sim = mkSim([loadout('vernichter')]);
    const w = sim.world;
    const used: string[] = [];
    const lever = spawnInteractable(w, 't_lever', 6, 12, (_w, it) => {
      used.push(it.def.id);
      it.on = true;
    })!;
    spawnInteractable(w, 't_chest', 20, 12, (_w, it) => {
      used.push(it.def.id);
      it.usable = false;
    });
    expect(spawnInteractable(w, 'not_registered', 1, 1)).toBeNull();
    place(sim, 0, 12, 12);
    sim.command(0, { c: 'interact' });
    stepSec(sim, 0.1);
    expect(used).toEqual([]); // nothing in range
    expect(sim.hud(0).interact).toBeNull();
    place(sim, 0, 6.8, 12);
    stepSec(sim, 0.1);
    expect(sim.hud(0).interact).toMatchObject({ ent: lever.id, prompt: 'Ziehen', hold: 0 });
    sim.command(0, { c: 'interact' });
    stepSec(sim, 0.1);
    expect(used).toEqual(['t_lever']);
    expect(drain(sim).some((e) => e.t === 'interact' && e.kind === 'lever' && e.player === 0)).toBe(true);
    const snap = createSnapshot();
    sim.writeSnapshot(snap);
    expect(snap.ents.find((e) => e.id === lever.id)!.flags & 512).toBeTruthy(); // EntFlag.Active
    // hold interaction
    place(sim, 0, 19.2, 12);
    sim.setInput(0, { seq: 1, mx: 0, my: 0, buttons: 64, ax: 0, ay: 0 });
    stepSec(sim, 0.5);
    expect(used.length).toBe(1);
    expect(sim.hud(0).interact?.progress).toBeCloseTo(0.5, 1);
    stepSec(sim, 0.6);
    expect(used).toEqual(['t_lever', 't_chest']);
    stepSec(sim, 0.1);
    expect(sim.hud(0).interact).toBeNull(); // chest no longer usable
  });
});
