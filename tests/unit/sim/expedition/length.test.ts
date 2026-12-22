/**
 * Length and pacing of the 21 story expeditions on their maps: enough rooms for 15 to 30 minutes and no filler of the same
 * fight over and over. The minutes themselves are measured with bots (tests/integration/expedition-length.test.ts,
 * docs/BALANCE.md §7).
 */
import { describe, expect, it } from 'vitest';
import { DB } from './kit';
import type { RoomType } from '../../../../src/shared/ids';
import { generateExpeditionMap, validateMap, type MapGenOptions } from '../../../../src/sim/expedition/map';

const STORY = DB.regions.all().flatMap((r) => r.expeditions);
const map = (exp: (typeof STORY)[number], seed: number): MapGenOptions => ({ seed, layers: exp.layers + 2, finale: exp.finale, elites: 1 + (seed % 3), storyBeats: exp.storyBeats });

describe('length and pacing of the story expeditions', () => {
  it('there are 21; none is shorter than ten rooms or longer than thirteen, and no region gets shorter towards its boss', () => {
    expect(STORY.length).toBe(21);
    for (const e of STORY) {
      expect(e.layers + 2, e.id).toBeGreaterThanOrEqual(10);
      expect(e.layers + 2, e.id).toBeLessThanOrEqual(13);
    }
    for (const r of DB.regions.all()) for (let i = 1; i < r.expeditions.length; i++) expect(r.expeditions[i].layers, r.expeditions[i].id).toBeGreaterThanOrEqual(r.expeditions[i - 1].layers);
    // the bots measured these as the shortest ones: they have been given more rooms
    const layers = Object.fromEntries(STORY.map((e) => [e.id, e.layers]));
    expect(layers.fw_exp1).toBeGreaterThanOrEqual(10);
    expect(layers.fw_exp2).toBeGreaterThanOrEqual(11);
    expect(layers.al_exp1).toBeGreaterThanOrEqual(10);
  });

  it('no path leads through three ordinary fights in a row, every path sees at least five kinds of rooms', () => {
    for (const exp of STORY)
      for (let k = 1; k <= 60; k++) {
        const o = map(exp, k * 7919);
        const g = generateExpeditionMap(o);
        expect(validateMap(g, o), `${exp.id} seed ${o.seed}`).toEqual([]);
        const nodes = g.map.nodes;
        const walk = (id: number, row: number, kinds: ReadonlySet<RoomType>): void => {
          const n = nodes[id];
          const now = n.type === 'combat' ? row + 1 : 0;
          if (now > 2) throw new Error(`${exp.id} seed ${o.seed}: ${now} fights in a row at node ${id}`);
          const seen = new Set(kinds).add(n.type);
          if (n.next.length === 0) expect(seen.size, `${exp.id} seed ${o.seed}: ${[...seen].join(' ')}`).toBeGreaterThanOrEqual(5);
          for (const x of n.next) walk(x, now, seen);
        };
        walk(0, 0, new Set());
      }
  });

  it('most rooms before the finale are still fights: variety does not empty the run', () => {
    let fights = 0;
    let all = 0;
    for (const exp of STORY)
      for (let k = 1; k <= 60; k++) {
        const g = generateExpeditionMap(map(exp, k * 104729));
        for (const n of g.map.nodes) {
          if (['start', 'story', 'shrine', 'boss', 'miniboss', 'secret'].includes(n.type) || n.layer === g.layers.length - 2) continue;
          all++;
          if (n.type === 'combat' || n.type === 'elite' || n.type === 'challenge') fights++;
        }
      }
    expect(fights / all).toBeGreaterThan(0.6);
  });
});
