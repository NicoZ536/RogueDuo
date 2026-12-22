/**
 * No sealed pockets: every place of a room a player can stand on is connected to the start for a 0.45 m circle.
 * Props are obstacles, but they never close a nook that the tiles leave open (a player pushed or dashed into it
 * would be stuck, an enemy spawned in it could not come out).
 */
import { describe, expect, it } from 'vitest';
import '../../../../src/data/content/core';
import '../../../../src/data/content/world';
import { DB, finalizeRegistry } from '../../../../src/data/registry';
import { ROOM_LOGIC } from '../../../../src/sim/expedition/rooms';
import type { RoomType } from '../../../../src/shared/ids';
import '../../../../src/sim/world';
import { generateRoom, roomMeta } from '../../../../src/sim/world/roomgen';
import { sealedPockets } from '../../../../src/sim/world/validate';

finalizeRegistry();

describe('sealed pockets', () => {
  for (const region of DB.regions.all()) {
    it(`${region.id}: none in any theme and room type`, () => {
      const bad: string[] = [];
      let rooms = 0;
      for (const theme of region.themes) {
        for (const type of Object.keys(ROOM_LOGIC) as RoomType[]) {
          for (let s = 1; s <= 12; s++) {
            const l = generateRoom({ scene: region.id, region, roomType: type, seed: (s * 7919 + type.length) >>> 0, roomId: s, exits: 1 + (s % 3), theme });
            const meta = roomMeta(l);
            const open: number[] = [];
            for (const g of [...(meta?.gates ?? []), ...(meta?.secretWalls ?? [])]) for (const c of g.cells) open.push(c);
            rooms++;
            const p = sealedPockets(l, open);
            if (p.length > 0) bad.push(`${theme}/${type}#${s}: ${p.map((q) => `${q.size}@${q.x},${q.y}`).join(' ')}`);
          }
        }
      }
      expect(rooms).toBeGreaterThan(100);
      expect(bad, `${bad.length} of ${rooms} rooms`).toEqual([]);
    });
  }
});
