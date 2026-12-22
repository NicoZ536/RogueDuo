/**
 * The training hall: the drill hall of the old keep (26×18 m). Unlike every other room it stays one open rectangle on
 * purpose — it is the measuring ground for abilities, ranges and the unit tests — but it is dressed as a place: a raked
 * sand ring for the dummies, banners behind them, stores and lanterns in the corners, two pillars to test lines of
 * sight. Solid things only stand in the outermost metre. Fixed layout, no Rng.
 */
import { Tile, type RoomLayout } from '../api';
import { FRONT } from './dressing';
import { addLight, addProp, fillEllipse, fillRect, setSpawns, setTag, simpleRoom } from './grid';

export function buildTrainingLayout(): RoomLayout {
  const l = simpleRoom(26, 18, 'training', 'start', { theme: 'training_hall' });
  // worn paving around the raked sand of the ring, a strip from the entrance
  fillEllipse(l, 13, 8.6, 10.5, 6.2, Tile.FloorAlt);
  fillEllipse(l, 13, 8.6, 8.6, 4.8, Tile.Floor);
  fillRect(l, 12, 13, 2, 4, Tile.FloorAlt);
  fillRect(l, 6, 11, 1, 1, Tile.Wall);
  fillRect(l, 19, 11, 1, 1, Tile.Wall);

  const p = (def: string, x: number, y: number, rot = FRONT, scale = 1): void => void addProp(l, def, x, y, { rot, scale, variant: Math.round(x * 13 + y * 7) & 255 });
  for (const x of [5, 9, 11, 15, 17, 21]) p('banner', x, 1.3);
  for (const s of [-1, 1]) {
    const x = (d: number): number => 13 + s * d;
    p('fw_lantern', x(11.4), 1.6, s > 0 ? Math.PI : 0);
    p('fw_lantern', x(11.4), 16.4, s > 0 ? Math.PI : 0);
    addLight(l, x(11.4), 1.6, 0xffc27a, 1, 7, 1.7, 0.12);
    addLight(l, x(11.4), 16.4, 0xffc27a, 0.8, 6, 1.7, 0.12);
    p('fw_fern', x(11.3), 6.4, 2);
    p('fw_bush', x(11.2), 13.8, 1);
    p('bones', x(8.2), 14.6, 1);
    p('fw_roots', x(10.8), 3.4, 0.5);
  }
  addLight(l, 13, 5, 0xffe0b0, 0.9, 10, 4);
  addLight(l, 13, 15.5, 0x6fe3e1, 0.7, 5, 1.4);
  setSpawns(l, { x: 12, y: 13.5 }, { x: 14, y: 13.5 });
  setTag(l, 'dummies', 13, 6);
  return l;
}
