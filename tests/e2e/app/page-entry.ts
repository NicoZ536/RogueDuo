/**
 * Injected into the finished app by hands.cjs: heroes and enemies fall by the rules of the game without a fight, the
 * names of the poses, and a way through the room for the thumb on the joystick.
 */
import { ANIM_IDS } from '../../../src/data/types';
import type { GameSimImpl } from '../../../src/sim';
import type { RoomLayout } from '../../../src/sim/api';
import { killActor } from '../../../src/sim/combat/damage';
import { TEAM_ENEMY } from '../../../src/sim/core/entities';
import { playerDowned } from '../../../src/sim/coop/revive';
import { walkMask } from '../../../src/sim/world/validate';
import '../../../src/data/content/hub';
import '../../../src/data/content/world';

interface Point {
  x: number;
  y: number;
}

/** Corners of the way from cell to cell (4 directions, open ground only); ends on the free cell nearest to the goal. */
function way(l: RoomLayout, from: Point, to: Point): Point[] {
  const mask = walkMask(l);
  const free = (p: Point): number => {
    let best = -1;
    let bd = Infinity;
    for (let y = 0; y < l.h; y++) {
      for (let x = 0; x < l.w; x++) {
        const d = (x + 0.5 - p.x) ** 2 + (y + 0.5 - p.y) ** 2;
        if (mask[y * l.w + x] && d < bd) {
          bd = d;
          best = y * l.w + x;
        }
      }
    }
    return best;
  };
  const start = free(from);
  const goal = free(to);
  const back = new Int32Array(l.w * l.h).fill(-1);
  back[goal] = goal;
  const queue = [goal];
  for (let i = 0; i < queue.length && back[start]! < 0; i++) {
    const c = queue[i]!;
    for (const n of [c - 1, c + 1, c - l.w, c + l.w]) {
      if (n < 0 || n >= back.length || !mask[n] || back[n]! >= 0) continue;
      back[n] = c;
      queue.push(n);
    }
  }
  const out: Point[] = [];
  if (back[start]! < 0) return out;
  for (let c = start; ; c = back[c]!) {
    out.push({ x: (c % l.w) + 0.5, y: Math.floor(c / l.w) + 0.5 });
    if (c === goal) return out;
  }
}

const page = window as unknown as {
  __fall(sim: GameSimImpl, player: number): void;
  __fell(sim: GameSimImpl): void;
  __way: typeof way;
  __anims: readonly string[];
};
page.__fall = (sim, player) => playerDowned(sim.world, sim.world.players[player]!);
page.__fell = (sim) => {
  for (const a of [...sim.world.actors]) if (a.alive && a.team === TEAM_ENEMY) killActor(sim.world, a, null);
};
page.__way = way;
page.__anims = ANIM_IDS;
