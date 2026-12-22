/**
 * "Die Letzte Zuflucht" — the hub layout: the broken inner ward of a keep. Seven yards, one per building, lie
 * around the fire plaza and are joined by paths; the portal stands on a terrace in the north, two quiet corners
 * (a memorial and an overlook) in the south. Size and dressing grow with the hub building levels
 * (CampaignView.hubLevels, keyed by HubBuildingId, 0..5 each): rubble, tents and one fire at level 0, a paved,
 * lantern-lit refuge with banners at the maximum. The levels are passed on in RoomLayout.hubLevels so the
 * renderer can grow the buildings themselves.
 *
 * Tags: 'center', 'portal', one per building interactable id ('hub_smith' …) and one per NPC id ('npc_brannok' …).
 */
import { HUB_BUILDING_IDS, type HubBuildingId } from '../../shared/ids';
import { Rng } from '../../shared/rng';
import { Tile, type RoomLayout } from '../api';
import { carvePlan, emptyPlan } from './compose';
import { FRONT, depthField, edgeField } from './dressing';
import { addLight, addProp, createLayout, setTag, type Point } from './grid';
import { Noise } from './noise';
import { compact } from './roomgen';
import { isWalkable } from './toolkit';
import { propRadius } from './validate';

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
  { id: 'hub_portal', building: 'portal', npc: 'npc_ilm', fx: 0.5, fy: 0.15, nx: 3.4, ny: 1.6 },
  { id: 'hub_smith', building: 'smith', npc: 'npc_brannok', fx: 0.14, fy: 0.36, nx: 2.8, ny: 1.2 },
  { id: 'hub_alchemist', building: 'alchemist', npc: 'npc_ysolde', fx: 0.27, fy: 0.17, nx: 1.2, ny: 2.7 },
  { id: 'hub_artifact', building: 'artifact', npc: 'npc_orrin', fx: 0.73, fy: 0.17, nx: -1.2, ny: 2.7 },
  { id: 'hub_library', building: 'library', npc: 'npc_selma', fx: 0.86, fy: 0.36, nx: -2.8, ny: 1.2 },
  { id: 'hub_training', building: 'training', npc: 'npc_reva', fx: 0.17, fy: 0.7, nx: 2.8, ny: 0.6 },
  { id: 'hub_trophy', building: 'trophy', npc: 'npc_fenn', fx: 0.83, fy: 0.7, nx: -2.8, ny: 0.6 },
];
/** Guests of the gate yard in the south: the story brings them here and may take them away again (story bible §17.6). */
export interface HubVisitor {
  npc: string;
  /** Campaign flag that brings the guest to the refuge. */
  flag: string;
  /** Campaign flag that sends the guest on their way again. */
  until?: string;
  /** Offset from the middle of the gate yard in metres. */
  dx: number;
  dy: number;
}
export const HUB_VISITORS: readonly HubVisitor[] = [
  { npc: 'npc_schoessling', flag: 'decision_wald_welken', dx: -2.1, dy: 0.7 },
  { npc: 'npc_emmerich', flag: 'decision_herold_dienst', dx: 2.2, dy: 0.2 },
  { npc: 'npc_maren', flag: 'story_joss_gefunden', until: 'story_maren_brief', dx: 0.3, dy: 1.7 },
];
export const HUB_NPCS: readonly string[] = HUB_BUILDINGS.map((b) => b.npc);

export const HUB_MAX_LEVEL = 5;
export const HUB_BASE_W = 40;
export const HUB_BASE_H = 28;
export const HUB_MAX_W = 48;
export const HUB_MAX_H = 36;

export function hubLevel(levels: Record<string, number> | undefined, id: HubBuildingId): number {
  const v = levels ? levels[id] : 0;
  return Math.max(0, Math.min(HUB_MAX_LEVEL, Math.floor(Number.isFinite(v) ? (v as number) : 0)));
}

export function hubTotalLevel(levels: Record<string, number> | undefined): number {
  let n = 0;
  for (const id of HUB_BUILDING_IDS) n += hubLevel(levels, id);
  return n;
}

/** Dressing of a building yard: appears at `min`, disappears above `max` (building level). */
interface YardPart {
  def: string;
  /** Offset from the building (x away from the plaza side is positive, y south). */
  x: number;
  y: number;
  min?: number;
  max?: number;
  rot?: number;
  scale?: number;
}
const YARDS: Record<HubBuildingId, readonly YardPart[]> = {
  smith: [
    { def: 'tent', x: 3.2, y: -1.4, max: 1, rot: 0.6 },
    { def: 'crate', x: -2.2, y: -1.8, min: 1 },
    { def: 'crate', x: -3, y: -1.4, min: 2 },
    { def: 'fw_ruin_wall', x: 2.8, y: -2.6, min: 2, rot: FRONT },
    { def: 'crate', x: 3, y: 1.6, min: 3 },
    { def: 'banner', x: 2, y: -2.2, min: 4, rot: FRONT },
    { def: 'urn', x: 3.4, y: 0.7, min: 5 },
  ],
  alchemist: [
    { def: 'tent', x: 3.2, y: -0.8, max: 1, rot: 0.6 },
    { def: 'fw_glowshroom', x: 2.4, y: 1.2 },
    { def: 'urn', x: -2.2, y: -1, min: 1 },
    { def: 'urn', x: -2.7, y: -0.4, min: 1 },
    { def: 'fw_glowshroom', x: 3, y: 0.4, min: 2 },
    { def: 'fw_glowflower', x: -2.6, y: 0.7, min: 3 },
    { def: 'urn', x: 2.6, y: -1.4, min: 3 },
    { def: 'banner', x: -2, y: -1.8, min: 4, rot: FRONT },
    { def: 'fw_glowshroom', x: 2, y: 1.9, min: 5, scale: 1.5 },
  ],
  artifact: [
    { def: 'tent', x: 3.2, y: -0.8, max: 1, rot: 0.6 },
    { def: 'fw_ruin_pillar_broken', x: 2.8, y: 0.8, min: 1 },
    { def: 'crate', x: -2.4, y: -1.2, min: 1 },
    { def: 'fw_ruin_pillar', x: -2.6, y: -1.9, min: 3 },
    { def: 'fw_ruin_pillar', x: 2.6, y: -1.9, min: 3 },
    { def: 'banner', x: -1.6, y: -2.1, min: 4, rot: FRONT },
    { def: 'fw_statue', x: 3.4, y: -0.6, min: 5, rot: FRONT },
  ],
  library: [
    { def: 'tent', x: 3.2, y: -1.4, max: 1, rot: 0.6 },
    { def: 'fw_ruin_wall', x: 2.6, y: -2.6, min: 1, rot: FRONT },
    { def: 'urn', x: 3.1, y: 1, min: 2 },
    { def: 'crate', x: -2.4, y: -1.8, min: 2 },
    { def: 'fw_statue', x: -3, y: -2.4, min: 4, rot: FRONT },
    { def: 'banner', x: 1.4, y: -2.4, min: 3, rot: FRONT },
    { def: 'fw_glowflower', x: 2.6, y: 1.8, min: 5 },
  ],
  training: [
    { def: 'tent', x: 3.2, y: 1.6, max: 1, rot: 2.4 },
    { def: 'fw_log', x: 0.4, y: 2.6, rot: FRONT },
    { def: 'crate', x: 2.9, y: -1.5, min: 1 },
    { def: 'fw_stump', x: -2, y: 2.4, min: 1 },
    { def: 'banner', x: 2.2, y: -2, min: 2, rot: FRONT },
    { def: 'fw_log', x: 3.6, y: 0.6, min: 3, rot: 0 },
    { def: 'banner', x: -1.8, y: -2, min: 4, rot: FRONT },
    { def: 'fw_stump', x: 1.8, y: 3, min: 5 },
  ],
  trophy: [
    { def: 'tent', x: 3.2, y: 1.6, max: 1, rot: 2.4 },
    { def: 'bones', x: -1.8, y: 1.9 },
    { def: 'fw_ruin_pillar_broken', x: 2.8, y: -1.6, min: 1 },
    { def: 'fw_statue', x: 2.6, y: 2.2, min: 3, rot: FRONT },
    { def: 'banner', x: 1.8, y: -2, min: 2, rot: FRONT },
    { def: 'banner', x: -1.8, y: -2, min: 4, rot: FRONT },
    { def: 'fw_statue', x: -3.2, y: 0.4, min: 5, rot: FRONT },
  ],
  portal: [
    { def: 'fw_ruin_pillar_broken', x: -4, y: -0.6, max: 1 },
    { def: 'fw_ruin_pillar_broken', x: 4, y: -0.6, max: 1 },
    { def: 'fw_ruin_pillar', x: -4, y: -0.6, min: 2 },
    { def: 'fw_ruin_pillar', x: 4, y: -0.6, min: 2 },
    { def: 'banner', x: -2.9, y: 0.2, min: 1, rot: FRONT },
    { def: 'banner', x: 2.9, y: 0.2, min: 1, rot: FRONT },
    { def: 'fw_statue', x: -5.2, y: 1.4, min: 4, rot: FRONT },
    { def: 'fw_statue', x: 5.2, y: 1.4, min: 4, rot: FRONT },
    { def: 'fw_glowflower', x: -2.4, y: 1.6, min: 5 },
    { def: 'fw_glowflower', x: 2.4, y: 1.9, min: 5 },
  ],
};

/** Build the hub for the given building levels. Deterministic (fixed seed, no caller Rng). */
export function buildHubLayout(levels: Record<string, number> | undefined): RoomLayout {
  const total = hubTotalLevel(levels);
  const t = total / (HUB_BUILDING_IDS.length * HUB_MAX_LEVEL);
  const w = HUB_BASE_W + Math.round((HUB_MAX_W - HUB_BASE_W) * t);
  const h = HUB_BASE_H + Math.round((HUB_MAX_H - HUB_BASE_H) * t);
  const l = createLayout(w, h, 'hub', 'start', { theme: total >= 24 ? 'zuflucht_bastion' : total >= 10 ? 'zuflucht_hof' : 'zuflucht_lager', fill: Tile.Wall, weather: 'ash', seed: 7717 });
  const cx = Math.floor(w / 2) + 0.5;
  const cy = Math.floor(h * 0.56) + 0.5;
  l.hubLevels = { ...(levels ?? {}) };
  setTag(l, 'center', cx, cy);

  // ── yards around the plaza ─────────────────────────────────────────────────
  const plan = emptyPlan('hub');
  plan.areas.push({ role: 'heart', x: cx, y: cy, rx: w * 0.17 + t * 1.5, ry: h * 0.18 + t });
  const at = new Map<HubBuildingId, Point>();
  for (const b of HUB_BUILDINGS) {
    const p = { x: Math.round(w * b.fx) + 0.5, y: Math.round(h * b.fy) + 0.5 };
    if (b.building === 'portal') p.x = cx;
    at.set(b.building, p);
    const portal = b.building === 'portal';
    plan.areas.push({ role: 'glade', x: p.x, y: p.y + (portal ? 1 : 0.4), rx: portal ? 6 : 3.9 + t * 1.2, ry: portal ? 3.4 : 3.1 + t * 0.9, square: portal || b.building === 'library' || b.building === 'artifact' });
    plan.links.push({ a: { x: p.x, y: p.y + 1.5 }, b: { x: cx + (p.x - cx) * 0.3, y: cy + (p.y - cy) * 0.3 }, width: portal ? 6 : 3.8 + t * 1.4, bend: portal ? 0 : (b.fx < 0.5 ? 0.6 : -0.6) * (b.fy < 0.5 ? 1 : -1) });
  }
  // a walk along the northern wall links the workshops, the southern yards share a promenade
  const link = (a: HubBuildingId, b: HubBuildingId, width: number): void => {
    const p = at.get(a) as Point;
    const q = at.get(b) as Point;
    plan.links.push({ a: { x: p.x, y: p.y + 1.5 }, b: { x: q.x, y: q.y + 1.5 }, width });
  };
  link('alchemist', 'smith', 4);
  link('artifact', 'library', 4);
  link('smith', 'training', 3.6);
  link('library', 'trophy', 3.6);
  const memorial = { x: cx - w * 0.17, y: h - 4.5 };
  const overlook = { x: cx + w * 0.17, y: h - 4.5 };
  for (const p of [memorial, overlook]) {
    plan.areas.push({ role: 'nook', x: p.x, y: p.y, rx: 3.6, ry: 2.6 });
    plan.links.push({ a: p, b: { x: cx, y: cy + h * 0.16 }, width: 4 });
  }
  plan.areas.push({ role: 'entry', x: cx, y: h - 5, rx: 3.4, ry: 3 });
  for (const v of HUB_VISITORS) setTag(l, v.npc, cx + v.dx, h - 5 + v.dy);
  carvePlan(l, plan, { seed: 7717, rough: 1.2 });

  // ── ground: trodden paths first, a paved plaza and paved yards later ───────
  const noise = new Noise(4242);
  const pave = (x0: number, y0: number, r: number, wear: number): void => {
    for (let y = Math.floor(y0 - r); y <= Math.ceil(y0 + r); y++) {
      for (let x = Math.floor(x0 - r); x <= Math.ceil(x0 + r); x++) {
        if (x < 1 || y < 1 || x >= w - 1 || y >= h - 1 || l.tiles[y * w + x] !== Tile.Floor) continue;
        const dx = x + 0.5 - x0;
        const dy = y + 0.5 - y0;
        if (dx * dx + dy * dy <= r * r && noise.fbm(x * 0.4, y * 0.4) > wear) l.tiles[y * w + x] = Tile.FloorAlt;
      }
    }
  };
  pave(cx, cy, 3.2 + t * 4.5, 0.1 - t * 1.2);
  for (const b of HUB_BUILDINGS) {
    const p = at.get(b.building) as Point;
    const lvl = hubLevel(levels, b.building);
    for (let k = 0; k <= 12; k++) pave(cx + ((p.x - cx) * k) / 12, cy + ((p.y + 1.5 - cy) * k) / 12, 0.9 + t * 0.7, -0.3);
    pave(p.x, p.y + 0.5, 2.2 + lvl * 0.35, 0.2 - lvl * 0.25);
  }

  // ── the fire in the middle, players arrive just south of it ────────────────
  addProp(l, 'campfire', cx, cy - 1.2);
  addLight(l, cx, cy - 1.2, 0xff9a4a, 1.3 + t * 0.5, 9 + t * 4, 1, 0.25);
  l.spawns = [
    { x: cx - 0.8, y: cy + 2.5 },
    { x: cx + 0.8, y: cy + 2.5 },
  ];
  addProp(l, 'fw_log', cx - 3.1, cy - 1, { rot: 0.3 });
  addProp(l, 'fw_log', cx + 3.1, cy - 1.4, { rot: -0.3 });

  for (const b of HUB_BUILDINGS) {
    const { x, y } = at.get(b.building) as Point;
    const lvl = hubLevel(levels, b.building);
    setTag(l, b.id, x, y);
    setTag(l, b.npc, x + b.nx, y + b.ny);
    if (b.building === 'portal') setTag(l, 'portal', x, y);
    addLight(l, x, y, b.building === 'portal' ? 0x6fe3e1 : 0xffc27a, 0.7 + lvl * 0.14, 5 + lvl * 0.8, 2.4, 0.08);
    const side = b.fx < 0.5 ? -1 : 1;
    YARDS[b.building].forEach((d, i) => {
      if (lvl < (d.min ?? 0) || lvl > (d.max ?? HUB_MAX_LEVEL)) return;
      const px = x + side * d.x;
      const py = y + d.y;
      if (!inRoom(l, px, py)) return;
      const rot = d.rot === undefined ? i * 1.3 : side > 0 ? d.rot : Math.PI - d.rot;
      addProp(l, d.def, px, py, { rot, scale: d.scale ?? 1, variant: (i * 37 + lvl) & 255 });
    });
    if (b.building === 'portal' && lvl >= 3) addLight(l, x, y + 2.5, 0x6fe3e1, 0.8, 6, 1.2);
  }

  // ── quiet corners ──────────────────────────────────────────────────────────
  addProp(l, 'fw_statue', memorial.x, memorial.y - 1.2, { rot: FRONT, scale: 1.2 });
  for (let i = 0; i < 3 + Math.floor(t * 5); i++) addProp(l, i % 2 === 0 ? 'fw_glowflower' : 'bones', memorial.x + Math.cos(i * 1.7) * 1.8, memorial.y + 0.3 + Math.sin(i * 1.7), { variant: i * 23 });
  addLight(l, memorial.x, memorial.y, 0x6fe3e1, 0.8, 5.5, 1);
  setTag(l, 'memorial', memorial.x, memorial.y);
  addProp(l, 'crate', overlook.x + 1.7, overlook.y - 1.3, { rot: 0.4 });
  addProp(l, 'fw_log', overlook.x - 0.4, overlook.y - 1.2, { rot: FRONT });
  if (t > 0.2) addProp(l, 'banner', overlook.x + 2.6, overlook.y - 1.4, { rot: FRONT, variant: 3 });
  addLight(l, overlook.x, overlook.y, 0xffc27a, 0.8, 5.5, 1.6, 0.12);
  setTag(l, 'overlook', overlook.x, overlook.y);

  // ── lanterns and banners along the main path ───────────────────────────────
  const lamps = 1 + Math.floor(t * 3);
  for (let i = 0; i < lamps; i++) {
    const y = cy - 5 - i * 2.8;
    for (const s of [-1, 1]) {
      const x = cx + s * 2.9;
      if (!inRoom(l, x, y)) continue;
      addProp(l, 'fw_lantern', x, y, { rot: s > 0 ? Math.PI : 0 });
      addLight(l, x, y, 0xffc27a, 0.8, 5.5, 1.7, 0.1);
    }
  }
  const flags = Math.floor(total / 7);
  for (let i = 0; i < flags; i++) {
    const a = Math.PI * (0.15 + (0.7 * i) / Math.max(1, flags - 1));
    for (const s of [-1, 1]) {
      const x = cx + s * Math.cos(a / 2) * w * 0.17;
      const y = cy + Math.sin(a) * h * 0.13;
      if (inRoom(l, x, y)) addProp(l, 'banner', x, y, { rot: FRONT, variant: 20 + i });
    }
  }

  ruins(l, t);
  clearSpots(l);
  compact(l);
  return l;
}

function inRoom(l: RoomLayout, x: number, y: number): boolean {
  return isWalkable(l, Math.floor(x), Math.floor(y));
}

/** The broken keep around the yards; rubble and weeds along the walls that disappear as the refuge is repaired. */
function ruins(l: RoomLayout, t: number): void {
  const rng = new Rng(90210);
  const depth = depthField(l);
  const edge = edgeField(l);
  for (let y = 1; y < l.h - 1; y++) {
    for (let x = 1; x < l.w - 1; x++) {
      const i = y * l.w + x;
      const roll = rng.next();
      const kind = rng.next();
      const px = x + rng.range(0.25, 0.75);
      const py = y + rng.range(0.25, 0.75);
      const rot = rng.range(0, Math.PI * 2);
      const variant = rng.int(0, 255);
      if (l.tiles[i] === Tile.Wall) {
        if (depth[i] < 2 || depth[i] > 4) continue;
        let south = false;
        for (let k = 1; k <= 6 && !south; k++) south = isWalkable(l, x, y - k);
        if (roll > (south ? 0.12 : 0.22)) continue;
        const def = south ? (kind < 0.6 ? 'fw_rock' : 'fw_bush') : kind < 0.4 ? 'fw_ruin_wall' : kind < 0.7 ? 'fw_ruin_pillar_broken' : kind < 0.85 ? 'fw_ruin_pillar' : 'fw_tree_dead';
        addProp(l, def, px, py, { rot: def === 'fw_ruin_wall' ? FRONT : rot, scale: 0.9 + variant / 850, variant });
      } else if (edge[i] === 1 && roll < 0.3 - t * 0.16) {
        addProp(l, kind < 0.35 ? 'bones' : kind < 0.75 ? 'fw_fern' : 'fw_bush', px, py, { rot, variant });
      }
    }
  }
}

/** Nothing solid may stand on (or right in front of) buildings, NPCs and spawns. */
function clearSpots(l: RoomLayout): void {
  const spots: { x: number; y: number; r: number }[] = l.spawns.map((s) => ({ x: s.x, y: s.y, r: 1.2 }));
  for (const b of HUB_BUILDINGS) {
    spots.push({ ...l.tags[b.id], r: 1.7 });
    spots.push({ x: l.tags[b.id].x, y: l.tags[b.id].y + 2, r: 0.9 });
    spots.push({ ...l.tags[b.npc], r: 1.1 });
  }
  for (const v of HUB_VISITORS) spots.push({ ...l.tags[v.npc], r: 1.1 });
  for (let i = l.props.length - 1; i >= 0; i--) {
    const p = l.props[i];
    const r = propRadius(p.def) * p.scale;
    if (r <= 0) continue;
    for (const s of spots) {
      if ((p.x - s.x) * (p.x - s.x) + (p.y - s.y) * (p.y - s.y) >= (r + s.r) * (r + s.r)) continue;
      l.props.splice(i, 1);
      break;
    }
  }
}
