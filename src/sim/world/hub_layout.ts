/**
 * "Die Letzte Zuflucht" — the hub layout. Size and dressing grow with the hub building levels
 * (CampaignView.hubLevels, keyed by HubBuildingId, 0..5 each): a camp between ruins at level 0, a paved,
 * lantern-lit refuge with banners at the maximum. The levels are passed on in RoomLayout.hubLevels so the
 * renderer can grow the buildings themselves.
 *
 * Tags: 'center', 'portal', one per building interactable id ('hub_smith' …) and one per NPC id ('npc_brannok' …).
 */
import { HUB_BUILDING_IDS, type HubBuildingId } from '../../shared/ids';
import { Tile, type RoomLayout } from '../api';
import { addLight, addProp, createLayout, fillRect, setTag } from './grid';
import { frame } from './toolkit';

export interface HubSpot {
  /** InteractableDef id. */
  id: string;
  building: HubBuildingId;
  /** Hub NPC standing next to the building (docs/CONTENT_IDS.md). */
  npc: string;
  /** Position as a fraction of the room size. */
  fx: number;
  fy: number;
  /** Offset of the NPC spot from the building in metres. */
  nx: number;
  ny: number;
}

export const HUB_BUILDINGS: readonly HubSpot[] = [
  { id: 'hub_portal', building: 'portal', npc: 'npc_ilm', fx: 0.5, fy: 0.16, nx: 3.4, ny: 1.4 },
  { id: 'hub_smith', building: 'smith', npc: 'npc_brannok', fx: 0.17, fy: 0.3, nx: 2.6, ny: 1.2 },
  { id: 'hub_alchemist', building: 'alchemist', npc: 'npc_ysolde', fx: 0.31, fy: 0.19, nx: 1.4, ny: 2.6 },
  { id: 'hub_artifact', building: 'artifact', npc: 'npc_orrin', fx: 0.69, fy: 0.19, nx: -1.4, ny: 2.6 },
  { id: 'hub_library', building: 'library', npc: 'npc_selma', fx: 0.83, fy: 0.3, nx: -2.6, ny: 1.2 },
  { id: 'hub_training', building: 'training', npc: 'npc_reva', fx: 0.19, fy: 0.72, nx: 2.6, ny: -1.2 },
  { id: 'hub_trophy', building: 'trophy', npc: 'npc_fenn', fx: 0.81, fy: 0.72, nx: -2.6, ny: -1.2 },
];
export const HUB_NPCS: readonly string[] = HUB_BUILDINGS.map((b) => b.npc);

export const HUB_MAX_LEVEL = 5;
export const HUB_BASE_W = 34;
export const HUB_BASE_H = 24;
export const HUB_MAX_W = 44;
export const HUB_MAX_H = 32;

export function hubLevel(levels: Record<string, number> | undefined, id: HubBuildingId): number {
  const v = levels ? levels[id] : 0;
  return Math.max(0, Math.min(HUB_MAX_LEVEL, Math.floor(Number.isFinite(v) ? (v as number) : 0)));
}

export function hubTotalLevel(levels: Record<string, number> | undefined): number {
  let n = 0;
  for (const id of HUB_BUILDING_IDS) n += hubLevel(levels, id);
  return n;
}

/** Build the hub for the given building levels. Deterministic (no Rng). */
export function buildHubLayout(levels: Record<string, number> | undefined): RoomLayout {
  const total = hubTotalLevel(levels);
  const max = HUB_BUILDING_IDS.length * HUB_MAX_LEVEL;
  const t = total / max;
  const w = HUB_BASE_W + Math.round((HUB_MAX_W - HUB_BASE_W) * t);
  const h = HUB_BASE_H + Math.round((HUB_MAX_H - HUB_BASE_H) * t);
  const l = createLayout(w, h, 'hub', 'start', { theme: total >= 24 ? 'zuflucht_bastion' : total >= 10 ? 'zuflucht_hof' : 'zuflucht_lager', fill: Tile.Floor, weather: 'ash' });
  frame(l, 1);
  // chamfered corners: the refuge is a round courtyard inside a ruined keep
  const ch = 4;
  for (let k = 0; k < ch; k++) {
    const len = ch - k;
    fillRect(l, 1, 1 + k, len, 1, Tile.Wall);
    fillRect(l, w - 1 - len, 1 + k, len, 1, Tile.Wall);
    fillRect(l, 1, h - 2 - k, len, 1, Tile.Wall);
    fillRect(l, w - 1 - len, h - 2 - k, len, 1, Tile.Wall);
  }
  const cx = w / 2;
  const cy = h * 0.52;
  // paving grows with the refuge: a trodden cross first, a full plaza later
  const pave = 1 + Math.floor(t * 3);
  fillRect(l, cx - pave, 2, pave * 2, h - 4, Tile.FloorAlt);
  fillRect(l, 3, cy - pave, w - 6, pave * 2, Tile.FloorAlt);
  if (total >= 10) {
    const r = 3 + Math.floor(t * 3);
    for (let y = Math.floor(cy - r); y <= Math.ceil(cy + r); y++) {
      for (let x = Math.floor(cx - r); x <= Math.ceil(cx + r); x++) {
        const dx = x + 0.5 - cx;
        const dy = y + 0.5 - cy;
        if (dx * dx + dy * dy <= r * r) l.tiles[y * w + x] = Tile.FloorAlt;
      }
    }
  }
  l.spawns = [
    { x: cx - 0.8, y: cy + 2.5 },
    { x: cx + 0.8, y: cy + 2.5 },
  ];
  l.hubLevels = { ...(levels ?? {}) };
  setTag(l, 'center', cx, cy);

  // the fire in the middle of the courtyard (north of the spawns, out of the walking line)
  addProp(l, 'campfire', cx, cy - 1.2);
  addLight(l, cx, cy - 1.2, 0xff9a4a, 1.3 + t * 0.5, 9 + t * 4, 1, 0.25);

  for (const b of HUB_BUILDINGS) {
    const x = Math.round(w * b.fx) + 0.5;
    const y = Math.round(h * b.fy) + 0.5;
    const lvl = hubLevel(levels, b.building);
    setTag(l, b.id, x, y);
    setTag(l, b.npc, x + b.nx, y + b.ny);
    if (b.building === 'portal') setTag(l, 'portal', x, y);
    addLight(l, x, y, b.building === 'portal' ? 0x6fe3e1 : 0xffc27a, 0.7 + lvl * 0.14, 5 + lvl * 0.8, 2.4, 0.08);
    // dressing per level: a tent while the building is a field post, banners and stores as it grows
    const side = b.fx < 0.5 ? -1 : 1;
    if (b.building !== 'portal') {
      if (lvl <= 1) addProp(l, 'tent', x + side * 3.6, y - 0.4, { rot: side > 0 ? -0.3 : 0.3 });
      if (lvl >= 1) addProp(l, 'crate', x - side * 2.4, y + 1.9, { variant: 11 * lvl });
      if (lvl >= 2) addProp(l, 'banner', x - side * 2.6, y - 1.6, { variant: lvl });
      if (lvl >= 3) addProp(l, 'crate', x - side * 3.3, y + 1.4, { variant: 17 * lvl });
      if (lvl >= 4) addProp(l, 'banner', x + side * 2.6, y - 1.6, { variant: lvl + 3 });
      if (lvl >= 5) addProp(l, 'urn', x + side * 2.4, y + 2, { variant: 5 });
    } else {
      if (lvl >= 1) addProp(l, 'banner', x - 3.4, y + 0.6, { variant: 1 });
      if (lvl >= 1) addProp(l, 'banner', x + 3.4, y + 0.6, { variant: 2 });
      if (lvl >= 3) addLight(l, x, y + 2.5, 0x6fe3e1, 0.8, 6, 1.2);
    }
  }
  // banners along the main path once the refuge is established
  const lane = Math.floor(total / 6);
  for (let i = 0; i < lane; i++) {
    const y = cy + 5 + i * 2.2;
    if (y > h - 3.5) break;
    addProp(l, 'banner', cx - pave - 1.2, y, { variant: 20 + i });
    addProp(l, 'banner', cx + pave + 1.2, y, { variant: 30 + i });
  }
  // remains of the keep in the corners (pure decoration)
  addProp(l, 'bones', 6.5, h - 5.5, { variant: 3 });
  addProp(l, 'bones', w - 6.5, h - 6.5, { variant: 9 });
  return l;
}
