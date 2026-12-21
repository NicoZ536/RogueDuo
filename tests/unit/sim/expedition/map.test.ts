/** Expedition map: structure and guarantees over many seeds. */
import { describe, expect, it } from 'vitest';
import { everyPathHas, generateExpeditionMap, validateMap, type MapGenOptions } from '../../../../src/sim/expedition/map';

const SEEDS = 320;

function opts(seed: number): MapGenOptions {
  const variants: Omit<MapGenOptions, 'seed'>[] = [
    { layers: 8, finale: 'miniboss', elites: 1, storyBeats: ['sb_fw_1', 'sb_fw_2'] },
    { layers: 9, finale: 'miniboss', elites: 2, storyBeats: ['sb_fw_3', 'sb_fw_4'] },
    { layers: 10, finale: 'boss', elites: 3, storyBeats: ['sb_fw_5'] },
    { layers: 9, finale: 'miniboss', elites: 4, storyBeats: [] }, // free expedition
    { layers: 12, finale: 'boss', elites: 5, storyBeats: ['a', 'b', 'c'] },
    { layers: 8, finale: 'miniboss', elites: 2, storyBeats: [], secretChance: 1 },
  ];
  return { seed, ...variants[seed % variants.length] };
}

describe('expedition map', () => {
  it(`satisfies every structural rule and guarantee for ${SEEDS} seeds`, () => {
    const errs: string[] = [];
    let secrets = 0;
    for (let s = 1; s <= SEEDS; s++) {
      const o = opts(s * 7919);
      const g = generateExpeditionMap(o);
      for (const e of validateMap(g, o)) errs.push(`seed ${o.seed} (${o.layers} layers): ${e}`);
      expect(g.layers.length).toBe(o.layers);
      expect(g.map.current).toBe(0);
      expect(g.map.visited).toEqual([0]);
      // guaranteed rooms cannot be avoided
      if (!everyPathHas(g, 'shrine')) errs.push(`seed ${o.seed}: a path avoids every shrine`);
      if (o.storyBeats.length > 0 && !everyPathHas(g, 'story')) errs.push(`seed ${o.seed}: a path avoids the story rooms`);
      const pre = g.layers[o.layers - 2].map((id) => g.map.nodes[id].type);
      expect(pre.every((t) => t === 'merchant' || t === 'rest')).toBe(true);
      expect(g.map.nodes.filter((n) => n.type === 'elite').length).toBeGreaterThanOrEqual(Math.min(o.elites, o.layers - 5 - o.storyBeats.length));
      if (g.map.nodes.some((n) => n.hidden)) secrets++;
      // node ids are their indices, seeds are set, hints only use known ids
      g.map.nodes.forEach((n, i) => {
        expect(n.id).toBe(i);
        expect(g.info[i].seed).toBeGreaterThanOrEqual(0);
        if (n.hint) expect(['elite', 'rich', 'safe', 'unknown', 'danger', 'cursed']).toContain(n.hint);
      });
    }
    expect(errs).toEqual([]);
    expect(secrets).toBeGreaterThan(SEEDS / 5);
    expect(secrets).toBeLessThan(SEEDS);
  });

  it('is deterministic per seed and differs between seeds', () => {
    const o = opts(12);
    const a = JSON.stringify(generateExpeditionMap(o).map);
    expect(JSON.stringify(generateExpeditionMap(o).map)).toBe(a);
    expect(JSON.stringify(generateExpeditionMap({ ...o, seed: 13 }).map)).not.toBe(a);
  });

  it('offers a varied mix of room types across seeds', () => {
    const count: Record<string, number> = {};
    for (let s = 1; s <= 200; s++) for (const n of generateExpeditionMap({ seed: s, layers: 10, finale: 'boss', elites: 2, storyBeats: [] }).map.nodes) count[n.type] = (count[n.type] ?? 0) + 1;
    for (const t of ['combat', 'elite', 'treasure', 'merchant', 'event', 'shrine', 'challenge', 'rest', 'puzzle', 'secret', 'boss', 'start']) expect(count[t] ?? 0, t).toBeGreaterThan(20);
    expect(count.combat).toBeGreaterThan(count.event);
  });

  it('clamps extreme layer counts', () => {
    expect(generateExpeditionMap({ seed: 1, layers: 2, finale: 'boss', elites: 9, storyBeats: ['x', 'y', 'z'] }).layers.length).toBe(6);
    expect(generateExpeditionMap({ seed: 1, layers: 99, finale: 'boss', elites: 1, storyBeats: [] }).layers.length).toBe(14);
    for (let s = 1; s <= 50; s++) {
      const o: MapGenOptions = { seed: s, layers: 6, finale: 'miniboss', elites: 3, storyBeats: ['x', 'y'] };
      expect(validateMap(generateExpeditionMap(o), o)).toEqual([]);
    }
  });
});
