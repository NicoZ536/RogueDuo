/**
 * Aschelande dressing of the calm rooms: what the shared stations (world/staging.ts) stand in. Called from
 * ThemeLook.solids, after the stations have been placed. Staging ids of story beats and events: section f of
 * docs/regions/aschelande.md.
 */
import { Tile } from '../../api';
import { placeCluster } from '../../world/dressing';
import type { RoomBuilder } from '../../world/roomgen';
import { hitsAny, isWalkable } from '../../world/toolkit';
import { ASH_CAMP, F, addLight, addProp, lit, part, rank, roomFor } from './kit';
import { EMBER } from './util';

/** Station point by tag (all calm rooms have exactly one main station). */
function stationOf(b: RoomBuilder): { x: number; y: number } {
  const a = b.meta.anchors;
  return a.story ?? a.altar ?? a.shrine ?? a.chest ?? a.merchant ?? a.rest ?? a.portal ?? b.l.tags.center;
}
function put(b: RoomBuilder, def: string, x: number, y: number, r: number, o: { rot?: number; scale?: number } = {}): boolean {
  if (!roomFor(b, x, y, r, 0.5)) return false;
  addProp(b.l, def, x, y, { rot: o.rot ?? b.rng.range(0, 6.28), scale: o.scale, variant: b.rng.int(0, 255) });
  b.keepOut.push({ x, y, r: r + 1 });
  return true;
}
function soft(b: RoomBuilder, def: string, x: number, y: number, rot?: number): void {
  if (isWalkable(b.l, Math.floor(x), Math.floor(y)) && b.l.tiles[Math.floor(y) * b.l.w + Math.floor(x)] !== Tile.Lava) addProp(b.l, def, x, y, { rot: rot ?? b.rng.range(0, 6.28), variant: b.rng.int(0, 255) });
}
function hiltRing(b: RoomBuilder, x: number, y: number, n: number, r: number): void {
  for (let i = 0; i < n; i++) soft(b, 'al_sword_hilt', x + Math.cos((i / n) * Math.PI * 2) * r, y + Math.sin((i / n) * Math.PI * 2) * r * 0.9);
}
/** Gutter of lava cells along a row; leaves fair pads and stations alone. */
function gutter(b: RoomBuilder, x0: number, x1: number, y: number, gapX: number, gap: number): void {
  for (let x = Math.floor(x0); x <= x1; x++) {
    const i = Math.floor(y) * b.l.w + x;
    if (Math.abs(x + 0.5 - gapX) < gap / 2 || !b.mask[i] || hitsAny(b.fair, x + 0.5, y, 0.9) || hitsAny(b.keepOut, x + 0.5, y, -0.6)) continue;
    b.l.tiles[i] = Tile.Lava;
  }
}

function forgeHall(b: RoomBuilder, p: { x: number; y: number }): void {
  // seven empty moulds in two rows; the king's seal lies between them (tag 'seal')
  const s = 0.42;
  const r = 4 * s;
  let n = 0;
  for (let row = 0; row < 2; row++) {
    const count = row === 0 ? 4 : 3;
    for (let i = 0; i < count; i++) {
      const x = p.x + (i - (count - 1) / 2) * 5.2;
      const y = p.y + (row === 0 ? -4.6 : 5.4);
      // a mould may lean into the wall: only the way has to stay free
      if (hitsAny(b.keepOut, x, y, r - 0.4)) {
        const y2 = y + (row === 0 ? -1.2 : 1.4);
        if (hitsAny(b.keepOut, x, y2, r - 0.6)) continue;
        addProp(b.l, 'al_chain_mold', x, y2, { rot: F, scale: s, variant: n * 30 });
        b.keepOut.push({ x, y: y2, r: r + 0.9 });
      } else {
        addProp(b.l, 'al_chain_mold', x, y, { rot: F, scale: s, variant: n * 30 });
        b.keepOut.push({ x, y, r: r + 0.9 });
      }
      n++;
    }
  }
  b.meta.anchors.seal = { x: p.x, y: p.y };
  addLight(b.l, p.x, p.y - 4, EMBER, 1.1, 9, 2, 0.2);
}

function paradeGround(b: RoomBuilder, p: { x: number; y: number }): void {
  // hollow men in rank and file, one lane left open to the door
  for (let row = 0; row < 4; row++) {
    for (const side of [-1, 1]) {
      for (let k = 0; k < 2; k++) put(b, 'al_hollow_rank', p.x + side * (4.4 + k * 3.6), p.y - 4 + row * 3.7, 1.5, { rot: F });
    }
  }
}

function stageStory(b: RoomBuilder, hint: string, p: { x: number; y: number }): boolean {
  switch (hint) {
    case 'battlefield_ash': {
      for (const s of [-1, 1]) for (let k = 0; k < 3; k++) rank(b, p.x + s * 8.4, p.y - 2.5 + k * 3.8, 0, 3.6, []);
      put(b, 'al_tally_stone', p.x - 2.6, p.y - 2.2, 0.5, { rot: F, scale: 1.5 });
      addLight(b.l, p.x - 2.6, p.y - 2, 0xffb070, 0.9, 6, 1.4);
      hiltRing(b, p.x, p.y, 11, 4.2);
      return true;
    }
    case 'camp_merchant': {
      const s = b.rng.chance(0.5) ? 1 : -1;
      put(b, 'al_siege_wreck', p.x + s * 5, p.y - 2.2, 2, { rot: F });
      placeCluster(b, ASH_CAMP, p.x - s * 5.2, p.y + 1.6);
      return true;
    }
    case 'camp_hidden': {
      // a niche behind a crescent of basalt columns
      for (let i = 0; i < 7; i++) {
        const a = Math.PI * (0.1 + (0.8 * i) / 6);
        if (i === 3) continue; // the way in
        put(b, i % 2 === 0 ? 'al_basalt_column' : 'al_basalt_column_broken', p.x + Math.cos(a) * 4.4, p.y + Math.sin(a) * 3.9, 0.8);
      }
      put(b, 'campfire', p.x + 2.3, p.y + 0.9, 0.3);
      soft(b, 'tent', p.x - 2.6, p.y - 1.9, 0.4);
      addLight(b.l, p.x + 2.3, p.y + 0.9, 0xff9a4a, 1, 6, 0.8, 0.3);
      return true;
    }
    case 'forge_hall':
      forgeHall(b, p);
      return true;
    case 'parade_ground':
      paradeGround(b, p);
      return true;
    case 'pyre_court': {
      put(b, 'al_pyre', p.x, p.y - 4, 1.9, { scale: 1.35 });
      addLight(b.l, p.x, p.y - 4, EMBER, 1.6, 11, 1.8, 0.3);
      for (const s of [-1, 1]) for (const k of [-1, 1]) put(b, 'al_ember_brazier', p.x + s * 5, p.y - 1 + k * 3.4, 0.6);
      return true;
    }
    case 'queue_pyre': {
      // the queue: rank behind rank towards the pyre
      const s = b.rng.chance(0.5) ? 1 : -1;
      put(b, 'al_pyre', p.x + s * 5.4, p.y - 2.4, 1.4);
      addLight(b.l, p.x + s * 5.4, p.y - 2.4, EMBER, 1.5, 9, 1.6, 0.3);
      for (let k = 0; k < 4; k++) put(b, 'al_hollow_rank', p.x + s * (5.4 - 0.4 * k), p.y + 1.6 + k * 3.4, 1.5, { rot: -F });
      return true;
    }
    case 'tally_stone':
    case 'tally_stone_lantern': {
      for (let i = 0; i < 5; i++) {
        const a = Math.PI * (1.12 + (0.76 * i) / 4);
        put(b, 'al_tally_stone', p.x + Math.cos(a) * 3.4, p.y + Math.sin(a) * 2.9, 0.5, { rot: F, scale: i === 2 ? 1.6 : 1.1 });
      }
      if (hint === 'tally_stone_lantern') {
        put(b, 'al_ember_brazier', p.x + 2.8, p.y + 0.8, 0.6);
        addLight(b.l, p.x + 2.8, p.y + 0.8, 0xffc27a, 1.1, 6, 1.4, 0.2);
      }
      return true;
    }
    case 'forge_altar': {
      put(b, 'al_forge_furnace', p.x, p.y - 4.4, 1.6, { rot: F });
      addLight(b.l, p.x, p.y - 3.4, EMBER, 1.5, 9, 1.5, 0.3);
      put(b, 'al_anvil', p.x - 3.2, p.y - 0.6, 0.6);
      put(b, 'al_anvil', p.x + 3.2, p.y - 0.6, 0.6);
      put(b, 'al_cooling_trough', p.x + 4.4, p.y - 2.8, 1);
      return true;
    }
    case 'mail_sack': {
      placeCluster(b, { r: 2.4, light: lit(0xffb070, 0.9, 6), parts: [part('crate', 0, 0), part('crate', 1, 0.4), part('crate', 0.4, -0.9), part('urn', -0.9, 0.5), part('al_war_banner', -1.4, -0.9, { rot: F })] }, p.x + 4.4, p.y - 1.4);
      soft(b, 'tent', p.x - 4.4, p.y - 2, 0.4);
      hiltRing(b, p.x, p.y, 9, 3.8);
      return true;
    }
    default:
      return false;
  }
}

export function dressCalm(b: RoomBuilder): void {
  const p = stationOf(b);
  const type = b.req.roomType;
  switch (type) {
    case 'start': {
      // a small camp beside the way
      const s = b.rng.chance(0.5) ? 1 : -1;
      placeCluster(b, ASH_CAMP, p.x + s * 6, p.y - 6);
      put(b, 'al_tally_stone', p.x - s * 3.6, p.y - 4.6, 0.5, { rot: F, scale: 1.3 });
      break;
    }
    case 'treasure': {
      // casting chamber: the chest between two anvils, a gutter with one crossing before it
      put(b, 'al_anvil', p.x - 2.7, p.y + 0.2, 0.6, { rot: F });
      put(b, 'al_anvil', p.x + 2.7, p.y + 0.2, 0.6, { rot: F });
      gutter(b, p.x - 7, p.x + 7, p.y + 4.2, p.x + b.rng.range(-3, 3), 3.4);
      put(b, 'al_powder_keg', p.x + (b.rng.chance(0.5) ? 5 : -5), p.y + 0.8, 0.5);
      put(b, 'al_forge_furnace', p.x, p.y - 4.2, 1.6, { rot: F });
      break;
    }
    case 'shrine': {
      for (let y = Math.floor(p.y - 3); y <= p.y + 3; y++) for (let x = Math.floor(p.x - 3); x <= p.x + 3; x++) if ((x + 0.5 - p.x) ** 2 + (y + 0.5 - p.y) ** 2 < 10 && b.l.tiles[y * b.l.w + x] === Tile.Floor) b.l.tiles[y * b.l.w + x] = Tile.FloorAlt;
      hiltRing(b, p.x, p.y, 13, 3.1);
      hiltRing(b, p.x, p.y, 19, 5.2);
      break;
    }
    case 'secret': {
      // the counting chamber: rows of tally stones, five by five
      for (let row = 0; row < 2; row++) for (let i = -2; i <= 2; i++) put(b, 'al_tally_stone', p.x + i * 2.1, p.y - 2.6 + row * 6, 0.5, { rot: F });
      break;
    }
    case 'merchant':
    case 'rest': {
      const n = 9;
      for (let i = 0; i < n; i++) {
        const a = Math.PI * (1.02 + (0.96 * i) / (n - 1));
        soft(b, 'al_ash_dune', p.x + Math.cos(a) * 6.4, p.y + Math.sin(a) * 4.4);
      }
      put(b, b.rng.chance(0.5) ? 'al_siege_wreck' : 'al_charred_tree', p.x + (b.rng.chance(0.5) ? 6.4 : -6.4), p.y - 1.5, 2);
      break;
    }
    case 'event':
    case 'story': {
      if (!stageStory(b, b.req.staging ?? '', p) && type === 'event') hiltRing(b, p.x, p.y, 10, 4);
      break;
    }
    default:
      break;
  }
}
