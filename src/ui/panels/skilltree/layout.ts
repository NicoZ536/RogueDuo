/**
 * Tree geometry: TalentNode.pos (abstract grid) → world pixels, prerequisite edges, tier bands and
 * exclusive-group brackets. Pure functions — no DOM.
 *
 * World space is what the canvas pans / zooms: at zoom 1 one world unit is one CSS pixel.
 */
import type { TalentNode, TalentTreeDef } from '@/data/types';

/** Diameter of a node's icon frame at zoom 1 (touch target of the whole node button is larger). */
export const NODE = 64;
/** Node button box (frame + rank pips + two-line name). */
export const NODE_BOX_W = 100;
export const NODE_BOX_H = 112;
export const CELL_W = 108;
export const CELL_H = 124;
/** Left gutter that holds the tier labels. */
export const GUTTER = 84;
const PAD_TOP = 26;
const PAD_RIGHT = 28;
const PAD_BOTTOM = 18;
/** Space above the frame inside the node box (requirement / cost tag sits here). */
export const NODE_TOP = 12;

export interface NodeGeo {
  id: string;
  /** Centre of the icon frame. */
  x: number;
  y: number;
  col: number;
  row: number;
}

export interface EdgeGeo {
  from: string;
  to: string;
  /** One of several alternatives (TalentNode.requiresAny with more than one entry). */
  any: boolean;
  /** SVG path data. */
  d: string;
}

export interface BandGeo {
  row: number;
  top: number;
  height: number;
  /** Points that must be spent in the tree for this tier; null when the row is not uniform. */
  requiredPoints: number | null;
  /** Upper bound when the nodes of the row need different amounts (label "20–25"). */
  requiredPointsMax: number | null;
}

export interface GroupGeo {
  id: string;
  members: string[];
  /** Bracket around the members when they sit in one row with nothing else in between. */
  rect: { x: number; y: number; w: number; h: number } | null;
  /** Links between consecutive members (used when no bracket can be drawn). */
  links: { a: string; b: string; d: string }[];
  /** Position of the "1 aus n" label. */
  label: { x: number; y: number };
}

export interface TreeLayout {
  treeId: string;
  width: number;
  height: number;
  nodes: NodeGeo[];
  byId: Map<string, NodeGeo>;
  edges: EdgeGeo[];
  bands: BandGeo[];
  groups: GroupGeo[];
}

function r1(n: number): number {
  return Math.round(n * 10) / 10;
}

/** Orthogonal connector with rounded corners from the bottom of `a` to the top of `b` (or sideways in one row). */
export function edgePath(a: NodeGeo, b: NodeGeo): string {
  const half = NODE / 2;
  if (a.row === b.row) {
    const dir = b.x >= a.x ? 1 : -1;
    return `M${r1(a.x + dir * half)} ${r1(a.y)}H${r1(b.x - dir * half)}`;
  }
  const down = b.y > a.y;
  const y0 = a.y + (down ? half : -half);
  const y1 = b.y + (down ? -half : half);
  if (Math.abs(a.x - b.x) < 0.5) return `M${r1(a.x)} ${r1(y0)}V${r1(y1)}`;
  // horizontal run in the free gap right before the child row
  const my = y1 + (down ? -12 : 12);
  const rad = Math.min(8, Math.abs(b.x - a.x) / 2, Math.abs(my - y0));
  const sx = b.x > a.x ? 1 : -1;
  const sy = down ? 1 : -1;
  return (
    `M${r1(a.x)} ${r1(y0)}V${r1(my - sy * rad)}` +
    `Q${r1(a.x)} ${r1(my)} ${r1(a.x + sx * rad)} ${r1(my)}` +
    `H${r1(b.x - sx * rad)}` +
    `Q${r1(b.x)} ${r1(my)} ${r1(b.x)} ${r1(my + sy * Math.min(rad, Math.abs(y1 - my)))}` +
    `V${r1(y1)}`
  );
}

export function layoutTree(tree: TalentTreeDef): TreeLayout {
  let minX = Infinity;
  let maxX = -Infinity;
  let minY = Infinity;
  let maxY = -Infinity;
  for (const n of tree.nodes) {
    minX = Math.min(minX, n.pos.x);
    maxX = Math.max(maxX, n.pos.x);
    minY = Math.min(minY, n.pos.y);
    maxY = Math.max(maxY, n.pos.y);
  }
  if (tree.nodes.length === 0) minX = maxX = minY = maxY = 0;

  const nodes: NodeGeo[] = [];
  const byId = new Map<string, NodeGeo>();
  for (const n of tree.nodes) {
    const geo: NodeGeo = {
      id: n.id,
      col: n.pos.x,
      row: n.pos.y,
      x: GUTTER + (n.pos.x - minX) * CELL_W + CELL_W / 2,
      y: PAD_TOP + (n.pos.y - minY) * CELL_H + NODE_TOP + NODE / 2,
    };
    nodes.push(geo);
    byId.set(n.id, geo);
  }
  const width = GUTTER + (maxX - minX + 1) * CELL_W + PAD_RIGHT;
  const height = PAD_TOP + (maxY - minY + 1) * CELL_H + PAD_BOTTOM;

  const edges: EdgeGeo[] = [];
  for (const n of tree.nodes) {
    const reqs = n.requires ?? [];
    const any = !!n.requiresAny && reqs.length > 1;
    const to = byId.get(n.id) as NodeGeo;
    for (const id of reqs) {
      const from = byId.get(id);
      if (!from) continue; // requirement outside this tree: listed in the detail sheet only
      edges.push({ from: id, to: n.id, any, d: edgePath(from, to) });
    }
  }

  // tier bands: one per grid row that holds at least one node
  const rows = new Map<number, TalentNode[]>();
  for (const n of tree.nodes) {
    const list = rows.get(n.pos.y);
    if (list) list.push(n);
    else rows.set(n.pos.y, [n]);
  }
  const bands: BandGeo[] = [];
  for (const row of Array.from(rows.keys()).sort((a, b) => a - b)) {
    const list = rows.get(row) as TalentNode[];
    let lo = Infinity;
    let hi = 0;
    for (const n of list) {
      lo = Math.min(lo, n.requiredPoints ?? 0);
      hi = Math.max(hi, n.requiredPoints ?? 0);
    }
    const uniform = lo > 0;
    bands.push({ row, top: PAD_TOP + (row - minY) * CELL_H - 6, height: CELL_H, requiredPoints: uniform ? lo : null, requiredPointsMax: uniform && hi > lo ? hi : null });
  }

  // exclusive groups
  const groupMembers = new Map<string, TalentNode[]>();
  for (const n of tree.nodes) {
    if (!n.exclusiveGroup) continue;
    const list = groupMembers.get(n.exclusiveGroup);
    if (list) list.push(n);
    else groupMembers.set(n.exclusiveGroup, [n]);
  }
  const groups: GroupGeo[] = [];
  for (const [id, list] of groupMembers) {
    if (list.length < 2) continue;
    list.sort((a, b) => a.pos.y - b.pos.y || a.pos.x - b.pos.x);
    const geos = list.map((n) => byId.get(n.id) as NodeGeo);
    const first = geos[0] as NodeGeo;
    const last = geos[geos.length - 1] as NodeGeo;
    const sameRow = geos.every((g) => g.row === first.row);
    const ids = new Set(list.map((n) => n.id));
    const foreign = sameRow && tree.nodes.some((n) => !ids.has(n.id) && n.pos.y === first.row && n.pos.x > first.col && n.pos.x < last.col);
    const links: GroupGeo['links'] = [];
    for (let i = 1; i < geos.length; i++) {
      const a = geos[i - 1] as NodeGeo;
      const b = geos[i] as NodeGeo;
      const d = a.row === b.row ? `M${r1(a.x + NODE / 2 + 4)} ${r1(a.y)}H${r1(b.x - NODE / 2 - 4)}` : `M${r1(a.x)} ${r1(a.y)}L${r1(b.x)} ${r1(b.y)}`;
      links.push({ a: a.id, b: b.id, d });
    }
    const rect = sameRow && !foreign ? { x: first.x - NODE / 2 - 12, y: first.y - NODE / 2 - 10, w: last.x - first.x + NODE + 24, h: NODE + 20 } : null;
    groups.push({ id, members: list.map((n) => n.id), rect, links, label: rect ? { x: rect.x + rect.w / 2, y: rect.y } : { x: (first.x + last.x) / 2, y: (first.y + last.y) / 2 - NODE / 2 - 10 } });
  }

  return { treeId: tree.id, width, height, nodes, byId, edges, bands, groups };
}
