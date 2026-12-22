/**
 * Expedition map view model: lays the layered node graph of RunState.expedition.map out on a canvas (layers
 * left to right, lanes top to bottom) and classifies nodes / edges (visited, current, choice, open, missed).
 */
import { DB } from '@/data/registry';
import type { ExpeditionModifierDef } from '@/data/types';
import type { ExpeditionMap, MapNode, RunState } from '@/sim/api';
import { ROOM_TYPE_NAMES, type RoomType } from '@/shared/ids';

export const NODE_SIZE = 44;
export const COL_W = 76;
export const ROW_H = 58;
export const PAD_X = 34;
export const PAD_Y = 30;

/** Icon id per room type (glyph:tint from the shared icon vocabulary). */
export const ROOM_ICONS: Record<RoomType, string> = {
  combat: 'sword:bone',
  elite: 'skull:blood',
  treasure: 'chest:gold',
  merchant: 'coins:gold',
  event: 'dice:arcane',
  shrine: 'halo:holy',
  secret: 'eye:shadow',
  challenge: 'hourglass:fire',
  boss: 'crown:blood',
  miniboss: 'seal:void',
  story: 'scroll:bone',
  rest: 'campfire:fire',
  puzzle: 'link:soul',
  start: 'gate:gold',
};

export const ROOM_DESCRIPTIONS: Record<RoomType, string> = {
  combat: 'Wellen gewöhnlicher Gegner. Der Raum öffnet sich, wenn alle besiegt sind.',
  elite: 'Ein Elitegegner mit besonderen Fähigkeiten – gefährlicher, aber mit besserer Beute.',
  treasure: 'Eine Truhe ohne Kampf. Manche brauchen einen Schlüssel.',
  merchant: 'Ein Händler tauscht eure Seelenscherben dieser Expedition gegen Ausrüstung, Tränke und Segen.',
  event: 'Eine Begegnung mit Entscheidung. Der Ausgang ist ungewiss.',
  shrine: 'Ein Schrein gewährt jedem von euch einen Segen zur Wahl.',
  secret: 'Ein verborgener Raum – wer ihn findet, wird belohnt.',
  challenge: 'Eine Prüfung auf Zeit oder unter besonderen Regeln. Bestehen lohnt sich.',
  boss: 'Der Herr dieses Gebiets erwartet euch am Ende des Weges.',
  miniboss: 'Ein Siegelwächter versperrt den Weg zum Ziel der Expedition.',
  story: 'Ein Ort, der etwas über die verfinsterte Welt erzählt.',
  rest: 'Ein Lagerfeuer: Hier heilt ihr eure Wunden.',
  puzzle: 'Ein Seelenrätsel, das ihr nur gemeinsam löst.',
  start: 'Hier habt ihr das Portal verlassen.',
};

const HINT_TEXT: Record<string, string> = {
  elite: 'Gefahr: Elitegegner auf diesem Weg',
  rich: 'Reiche Beute',
  safe: 'Ruhiger Weg',
  unknown: 'Ungewisser Pfad',
  danger: 'Gefährlicher Weg',
  cursed: 'Ein Fluch liegt auf diesem Weg',
};

/** German text for a MapNode.hint (unknown hint ids get a neutral wording). */
export function hintText(hint: string | undefined): string | null {
  if (!hint) return null;
  if (HINT_TEXT[hint]) return HINT_TEXT[hint] as string;
  const room = (ROOM_TYPE_NAMES as Record<string, string>)[hint];
  return room ? `Hinweis: ${room}` : 'Etwas ist hier anders als sonst';
}

export type NodeState = 'current' | 'visited' | 'choice' | 'open' | 'missed';

export interface MapNodeView {
  node: MapNode;
  /** Centre on the canvas in px. */
  x: number;
  y: number;
  state: NodeState;
  /** Undiscovered secret, or too far ahead to be known (RunState.expedition.revealLayers): drawn as '?'. */
  concealed: boolean;
  icon: string;
  name: string;
  desc: string;
  hint: string | null;
  /** Player indices voting for this node while the doors are open. */
  voters: number[];
}

export type EdgeState = 'walked' | 'choice' | 'open' | 'missed';

export interface MapEdgeView {
  from: number;
  to: number;
  x1: number;
  y1: number;
  x2: number;
  y2: number;
  state: EdgeState;
  /** Leads to / from a concealed node. */
  dashed: boolean;
}

export interface MapLayout {
  width: number;
  height: number;
  layers: number;
  nodes: MapNodeView[];
  edges: MapEdgeView[];
  current: MapNodeView | null;
}

/** Node ids reachable from `start` (inclusive) by following `next`. */
export function reachableFrom(map: ExpeditionMap, start: number): Set<number> {
  const byId = new Map<number, MapNode>();
  for (const n of map.nodes) byId.set(n.id, n);
  const seen = new Set<number>();
  const stack = [start];
  while (stack.length) {
    const id = stack.pop() as number;
    if (seen.has(id)) continue;
    seen.add(id);
    const n = byId.get(id);
    if (n) for (const next of n.next) if (!seen.has(next)) stack.push(next);
  }
  return seen;
}

/**
 * Last layer whose room types are known: the layer of the current node + `revealLayers`. Absent = everything is known.
 */
export function knownLayer(map: ExpeditionMap, revealLayers: number | undefined): number {
  if (revealLayers === undefined) return Infinity;
  const cur = map.nodes.find((n) => n.id === map.current);
  return (cur ? cur.layer : 0) + revealLayers;
}

export function layoutMap(map: ExpeditionMap, votes?: readonly number[] | null, revealLayers?: number): MapLayout {
  const known = knownLayer(map, revealLayers);
  const byLayer = new Map<number, MapNode[]>();
  let maxLayer = 0;
  let maxPerLayer = 1;
  for (const n of map.nodes) {
    const list = byLayer.get(n.layer) ?? [];
    list.push(n);
    byLayer.set(n.layer, list);
    if (n.layer > maxLayer) maxLayer = n.layer;
  }
  for (const list of byLayer.values()) {
    list.sort((a, b) => a.lane - b.lane || a.id - b.id);
    if (list.length > maxPerLayer) maxPerLayer = list.length;
  }
  const width = PAD_X * 2 + maxLayer * COL_W + NODE_SIZE;
  const height = PAD_Y * 2 + (maxPerLayer - 1) * ROW_H + NODE_SIZE;
  const midY = height / 2;

  const visited = new Set(map.visited);
  const choices = new Set(map.choices);
  const reachable = reachableFrom(map, map.current);
  const voters = new Map<number, number[]>();
  if (votes) {
    votes.forEach((choice, player) => {
      const id = choice >= 0 ? map.choices[choice] : undefined;
      if (id === undefined) return;
      const list = voters.get(id) ?? [];
      list.push(player);
      voters.set(id, list);
    });
  }

  const views = new Map<number, MapNodeView>();
  const nodes: MapNodeView[] = [];
  for (const [layer, list] of byLayer) {
    list.forEach((node, i) => {
      const state: NodeState = node.id === map.current ? 'current' : visited.has(node.id) ? 'visited' : choices.has(node.id) ? 'choice' : reachable.has(node.id) ? 'open' : 'missed';
      const walked = state === 'current' || state === 'visited';
      const far = !node.hidden && !walked && node.layer > known;
      const concealed = far || (!!node.hidden && !walked);
      const view: MapNodeView = {
        node,
        x: PAD_X + NODE_SIZE / 2 + layer * COL_W,
        y: midY + (i - (list.length - 1) / 2) * ROW_H,
        state,
        concealed,
        icon: concealed ? 'question:shadow' : ROOM_ICONS[node.type],
        name: concealed ? 'Unbekannter Raum' : ROOM_TYPE_NAMES[node.type],
        desc: far ? 'Noch zu weit entfernt. Was hier wartet, zeigt sich, wenn ihr näher kommt.' : concealed ? 'Was hier wartet, zeigt sich erst, wenn ihr den Raum entdeckt.' : ROOM_DESCRIPTIONS[node.type],
        hint: hintText(node.hint),
        voters: voters.get(node.id) ?? [],
      };
      views.set(node.id, view);
      nodes.push(view);
    });
  }
  nodes.sort((a, b) => a.node.layer - b.node.layer || a.y - b.y);

  const edges: MapEdgeView[] = [];
  for (const from of nodes) {
    for (const id of from.node.next) {
      const to = views.get(id);
      if (!to) continue;
      const fromWalked = from.state === 'visited' || from.state === 'current';
      const state: EdgeState =
        fromWalked && (to.state === 'visited' || to.state === 'current') ? 'walked' : from.state === 'current' && to.state === 'choice' ? 'choice' : from.state === 'missed' || to.state === 'missed' || (from.state === 'visited' && to.state !== 'visited') ? 'missed' : 'open';
      edges.push({ from: from.node.id, to: id, x1: from.x, y1: from.y, x2: to.x, y2: to.y, state, dashed: from.concealed || to.concealed });
    }
  }
  return { width, height, layers: maxLayer + 1, nodes, edges, current: views.get(map.current) ?? null };
}

export const NODE_STATE_TEXT: Record<NodeState, string> = {
  current: 'Ihr seid hier',
  visited: 'Bereits besucht',
  choice: 'Als Nächstes wählbar',
  open: 'Noch erreichbar',
  missed: 'Nicht mehr erreichbar',
};

/** Room types that occur on the map (in a stable display order), for the legend. */
export function legendTypes(map: ExpeditionMap, revealLayers?: number): RoomType[] {
  const known = knownLayer(map, revealLayers);
  const order = Object.keys(ROOM_ICONS) as RoomType[];
  const present = new Set<RoomType>();
  for (const n of map.nodes) if ((!n.hidden && n.layer <= known) || map.visited.includes(n.id)) present.add(n.type);
  return order.filter((t) => present.has(t));
}

/** Active modifier definitions of the run (unknown ids are skipped). */
export function activeModifiers(run: RunState): ExpeditionModifierDef[] {
  const out: ExpeditionModifierDef[] = [];
  for (const id of run.expedition?.modifiers ?? []) {
    const def = DB.modifiers.find(id);
    if (def) out.push(def);
  }
  return out;
}

/** Changes whenever the drawn map must be rebuilt. */
export function mapKey(run: RunState): string {
  const ex = run.expedition;
  if (!ex) return `none:${run.scene}`;
  const m = ex.map;
  const hidden = m.nodes.reduce((n, x) => n + (x.hidden ? 1 : 0), 0);
  return [m.nodes.length, hidden, m.current, m.visited.length, m.choices.join(','), run.phase === 'choice' ? run.votes.join(',') : '', ex.modifiers.join(','), ex.revealLayers ?? ''].join(';');
}
