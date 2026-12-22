/**
 * Expedition map: a layered DAG (GAME_DESIGN §4). Layer 0 is the start room, the last layer the finale
 * (seal warden or boss); in between 2–3 nodes per layer, edges only to neighbouring lanes of the next layer and
 * never crossing.
 *
 * Guarantees (checked by `validateMap`, tested over many seeds):
 *  - every node is reachable from the start and reaches the finale
 *  - the layer right before the finale consists of merchant / rest rooms only
 *  - at least one shrine; no path can avoid it (a full shrine layer in the middle of the run)
 *  - `elites` elite rooms on distinct layers (as many as the layer count allows)
 *  - one single-node story layer per open story beat (every path passes through it)
 *  - no path leads through three ordinary fights in a row (`varyFights`): a longer run brings change, not filler
 *  - optionally one hidden secret node: reachable through a secret exit of one room, rejoining the next layer
 */
import type { RoomType } from '../../shared/ids';
import { Rng } from '../../shared/rng';
import type { ExpeditionMap, MapNode } from '../api';

export interface MapGenOptions {
  seed: number;
  /** Total number of layers including start and finale (clamped to 6..14). */
  layers: number;
  finale: 'miniboss' | 'boss';
  /** Number of elite rooms. */
  elites: number;
  /** Story beats to stage in story rooms, in order. */
  storyBeats: readonly string[];
  /** Chance for a hidden secret node (default 0.5). */
  secretChance?: number;
}

export interface NodeInfo {
  /** Seed of the room layout and its rolls. */
  seed: number;
  /** StoryBeatDef id staged in this (story) room. */
  beat?: string;
  /** Force the room variant (puzzle / challenge / treasure / rest); default: seeded pick of the generator. */
  variant?: string;
  /** Force the theme (RegionDef.themes entry); default: picked by the region generator. */
  theme?: string;
}

export interface GeneratedMap {
  map: ExpeditionMap;
  info: NodeInfo[]; // index = node id
  /** Layer index of every node list, for convenience: layers[l] = node ids. */
  layers: number[][];
}

export const FREE_EXPEDITION_LAYERS = 9;

/** Filler room types and weights for ordinary nodes. */
const FILL: readonly (readonly [RoomType, number])[] = [
  ['combat', 46],
  ['event', 13],
  ['treasure', 9],
  ['challenge', 8],
  ['puzzle', 7],
  ['rest', 4],
  ['merchant', 4],
];
/** What takes the place of a third ordinary fight in a row. */
const CHANGE = FILL.filter((f) => f[0] === 'event' || f[0] === 'treasure' || f[0] === 'challenge' || f[0] === 'puzzle');
/** Longest row of ordinary fights on any path. */
export const MAX_FIGHT_ROW = 2;
const HINTS: Partial<Record<RoomType, string>> = { elite: 'elite', treasure: 'rich', rest: 'safe', merchant: 'safe', shrine: 'safe', event: 'unknown', challenge: 'danger', miniboss: 'danger', boss: 'danger' };
/** Types that may hide a secret exit. */
const SECRET_HOSTS: readonly RoomType[] = ['combat', 'elite', 'treasure', 'event'];

export function generateExpeditionMap(o: MapGenOptions): GeneratedMap {
  const rng = new Rng((o.seed ^ 0x3c6ef372) >>> 0);
  const L = Math.max(6, Math.min(14, Math.round(o.layers)));
  const last = L - 1;
  const nodes: MapNode[] = [];
  const info: NodeInfo[] = [];
  const layers: number[][] = [];
  const add = (layer: number, lane: number, type: RoomType): MapNode => {
    const n: MapNode = { id: nodes.length, layer, lane, type, next: [] };
    if (HINTS[type]) n.hint = HINTS[type];
    nodes.push(n);
    info.push({ seed: (rng.u32() ^ Math.imul(n.id + 1, 0x9e3779b1)) >>> 0 });
    return n;
  };

  // ── layer plan ─────────────────────────────────────────────────────────────
  // fixed layers: 0 start, last finale, last-1 merchant/rest, one shrine layer, one layer per story beat
  const plan: (RoomType | null)[] = new Array(L).fill(null);
  plan[0] = 'start';
  plan[last] = o.finale;
  plan[last - 1] = 'rest'; // marker: merchant / rest layer
  const free = (): number[] => {
    const out: number[] = [];
    for (let i = 2; i < last - 1; i++) if (plan[i] === null) out.push(i);
    return out;
  };
  // story beats: spread over the run, the last one close to the finale
  const beats = o.storyBeats.slice(0, Math.max(0, L - 5));
  const beatLayer: number[] = [];
  for (let b = 0; b < beats.length; b++) {
    const want = beats.length === 1 ? Math.round(last * 0.5) : Math.round(2 + ((b + 0.5) / beats.length) * (last - 4));
    const cand = free();
    if (cand.length === 0) break;
    let best = cand[0];
    for (const c of cand) if (Math.abs(c - want) < Math.abs(best - want)) best = c;
    plan[best] = 'story';
    beatLayer.push(best);
  }
  beatLayer.sort((a, b) => a - b);
  // shrine layer: around the middle of what is left
  {
    const cand = free();
    if (cand.length > 0) {
      const want = Math.round(last * 0.45);
      let best = cand[0];
      for (const c of cand) if (Math.abs(c - want) < Math.abs(best - want)) best = c;
      plan[best] = 'shrine';
    } else {
      // very short maps: the shrine shares the pre-finale layer's predecessor
      plan[1] = 'shrine';
    }
  }
  // elite layers (one elite node each)
  const eliteLayers = new Set<number>();
  {
    const cand = rng.shuffle(free().filter((i) => i >= 2));
    for (let i = 0; i < cand.length && eliteLayers.size < o.elites; i++) eliteLayers.add(cand[i]);
  }

  // ── nodes ──────────────────────────────────────────────────────────────────
  let merchants = 0;
  let beatIdx = 0;
  for (let layer = 0; layer < L; layer++) {
    const ids: number[] = [];
    const p = plan[layer];
    if (p === 'start' || p === o.finale || p === 'story') {
      const n = add(layer, 0, p);
      if (p === 'story') info[n.id].beat = beats[beatIdx++];
      ids.push(n.id);
    } else if (layer === last - 1) {
      const count = rng.int(2, 3);
      // at least one of each kind when there is room for it
      const first = rng.chance(0.5) ? 'merchant' : 'rest';
      for (let i = 0; i < count; i++) ids.push(add(layer, i, i === 0 ? first : i === 1 ? (first === 'merchant' ? 'rest' : 'merchant') : rng.chance(0.5) ? 'merchant' : 'rest').id);
    } else if (p === 'shrine') {
      const count = rng.int(2, 3);
      for (let i = 0; i < count; i++) ids.push(add(layer, i, 'shrine').id);
    } else {
      const count = layer === 1 ? 2 : rng.int(2, 3);
      const used = new Set<RoomType>();
      const eliteLane = eliteLayers.has(layer) ? rng.int(0, count - 1) : -1;
      for (let i = 0; i < count; i++) {
        let type: RoomType = 'combat';
        if (i === eliteLane) type = 'elite';
        else if (layer > 1) {
          for (let tries = 0; tries < 6; tries++) {
            const pick = rng.weighted(FILL, (f) => f[1]) ?? FILL[0];
            type = pick[0];
            const early = layer < L * 0.35;
            if ((type === 'rest' || type === 'merchant') && (early || merchants >= 1)) continue;
            if (type !== 'combat' && used.has(type)) continue;
            break;
          }
          if ((type === 'rest' || type === 'merchant') && (layer < L * 0.35 || merchants >= 1)) type = 'combat';
        }
        if (type === 'merchant' || type === 'rest') merchants++;
        used.add(type);
        ids.push(add(layer, i, type).id);
      }
    }
    layers.push(ids);
  }

  // ── edges (neighbouring lanes, never crossing) ─────────────────────────────
  for (let layer = 0; layer < last; layer++) {
    const a = layers[layer];
    const b = layers[layer + 1];
    const n = a.length;
    const m = b.length;
    const base = (i: number): number => (n === 1 ? 0 : Math.round((i * (m - 1)) / (n - 1)));
    const link = (i: number, j: number): void => {
      const from = nodes[a[i]];
      if (!from.next.includes(b[j])) from.next.push(b[j]);
    };
    if (n === 1) for (let j = 0; j < m; j++) link(0, j);
    else {
      for (let i = 0; i < n; i++) {
        const j = base(i);
        link(i, j);
        // optional diagonal to the right neighbour (stays left of the next node's base → no crossing)
        if (j + 1 < m && j + 1 <= (i + 1 < n ? base(i + 1) : m - 1) && rng.chance(0.45)) link(i, j + 1);
      }
      // every node of the next layer needs an incoming edge
      for (let j = 0; j < m; j++) {
        let covered = false;
        for (let i = 0; i < n && !covered; i++) covered = nodes[a[i]].next.includes(b[j]);
        if (covered) continue;
        let i = 0;
        for (let k = 0; k < n; k++) if (base(k) <= j) i = k;
        link(i, j);
      }
    }
    for (const id of a) nodes[id].next.sort((x, y) => nodes[x].lane - nodes[y].lane);
  }

  varyFights(nodes, layers, (o.seed ^ 0x51ab7e3d) >>> 0);

  // ── hidden secret node ─────────────────────────────────────────────────────
  if (rng.chance(o.secretChance ?? 0.5)) {
    // the skipped layer must be an ordinary one, so that no guaranteed room (shrine, story) can be bypassed
    const hosts = nodes.filter((n) => SECRET_HOSTS.includes(n.type) && n.layer >= 1 && n.layer <= last - 3 && plan[n.layer + 1] === null);
    if (hosts.length > 0) {
      const host = rng.pick(hosts);
      const s = add(host.layer + 1, layers[host.layer + 1].length, 'secret');
      s.hidden = true;
      layers[host.layer + 1].push(s.id);
      // rejoin: the right-most ordinary successor's successors (keeps the "neighbour" character)
      const via = nodes[host.next[host.next.length - 1]];
      s.next = via.next.filter((id) => !nodes[id].hidden).slice(-1);
      host.next.push(s.id);
    }
  }

  return { map: { nodes, current: 0, visited: [0], choices: [] }, info, layers };
}

/** Turns every ordinary fight that would be the third in a row on some path into something else (its own random stream). */
function varyFights(nodes: MapNode[], layers: number[][], seed: number): void {
  const rng = new Rng(seed);
  const row = new Array<number>(nodes.length).fill(0); // longest row of fights that ends in this node
  for (const ids of layers)
    for (const id of ids) {
      const n = nodes[id];
      if (n.type !== 'combat') continue;
      for (const m of nodes) if (m.next.includes(id) && row[m.id] > row[id]) row[id] = row[m.id];
      if (++row[id] <= MAX_FIGHT_ROW) continue;
      const taken = ids.map((i) => nodes[i].type);
      const fresh = CHANGE.filter((f) => !taken.includes(f[0]));
      n.type = (rng.weighted(fresh.length > 0 ? fresh : CHANGE, (f) => f[1]) ?? CHANGE[0])[0];
      delete n.hint;
      if (HINTS[n.type]) n.hint = HINTS[n.type];
      row[id] = 0;
    }
}

/** Rule check used by the tests (and as a debug aid). Returns a list of violations. */
export function validateMap(g: GeneratedMap, o: MapGenOptions): string[] {
  const errs: string[] = [];
  const nodes = g.map.nodes;
  const L = g.layers.length;
  const last = L - 1;
  if (nodes[0].type !== 'start' || g.layers[0].length !== 1) errs.push('layer 0 must be the single start node');
  if (g.layers[last].length !== 1 || nodes[g.layers[last][0]].type !== o.finale) errs.push('last layer must be the single finale node');
  for (const id of g.layers[last - 1]) if (nodes[id].type !== 'merchant' && nodes[id].type !== 'rest') errs.push(`node ${id} before the finale is ${nodes[id].type}`);
  for (let l = 1; l < last; l++) {
    const visible = g.layers[l].filter((id) => !nodes[id].hidden);
    const single = nodes[visible[0]].type === 'story';
    if (single ? visible.length !== 1 : visible.length < 2 || visible.length > 3) errs.push(`layer ${l} has ${visible.length} nodes`);
  }
  // edges: next layer only, neighbouring, no crossing
  for (const n of nodes) {
    if (n.layer === last) {
      if (n.next.length !== 0) errs.push('finale has successors');
      continue;
    }
    if (n.next.length === 0) errs.push(`node ${n.id} is a dead end`);
    for (const id of n.next) {
      const t = nodes[id];
      if (!t) errs.push(`node ${n.id} links to a missing node`);
      else if (t.layer !== n.layer + 1) errs.push(`edge ${n.id}→${id} skips layers`);
    }
  }
  for (let l = 0; l < last; l++) {
    const a = g.layers[l].filter((id) => !nodes[id].hidden);
    for (let i = 0; i < a.length; i++) {
      for (let k = i + 1; k < a.length; k++) {
        const ni = nodes[a[i]].next.filter((id) => !nodes[id].hidden).map((id) => nodes[id].lane);
        const nk = nodes[a[k]].next.filter((id) => !nodes[id].hidden).map((id) => nodes[id].lane);
        if (ni.length > 0 && nk.length > 0 && Math.max(...ni) > Math.min(...nk)) errs.push(`edges cross between layer ${l} and ${l + 1}`);
      }
    }
  }
  // reachability both ways
  const fwd = new Set<number>([0]);
  const queue = [0];
  while (queue.length > 0) for (const id of nodes[queue.pop() as number].next) if (!fwd.has(id)) (fwd.add(id), queue.push(id));
  for (const n of nodes) if (!fwd.has(n.id)) errs.push(`node ${n.id} unreachable`);
  const canFinish = (id: number, seen: Set<number>): boolean => {
    if (nodes[id].layer === last) return true;
    if (seen.has(id)) return false;
    seen.add(id);
    return nodes[id].next.some((x) => canFinish(x, seen));
  };
  for (const n of nodes) if (!canFinish(n.id, new Set())) errs.push(`node ${n.id} cannot reach the finale`);
  // guarantees
  if (!nodes.some((n) => n.type === 'shrine')) errs.push('no shrine');
  const wantElites = Math.min(o.elites, Math.max(0, L - 5 - Math.min(o.storyBeats.length, L - 5)));
  const elites = nodes.filter((n) => n.type === 'elite');
  if (elites.length < wantElites) errs.push(`only ${elites.length} elite rooms (want ${wantElites})`);
  if (new Set(elites.map((n) => n.layer)).size !== elites.length) errs.push('two elite rooms share a layer');
  const beats = nodes.filter((n) => n.type === 'story').map((n) => g.info[n.id].beat);
  const wantBeats = o.storyBeats.slice(0, Math.max(0, L - 5));
  if (beats.join(',') !== wantBeats.join(',')) errs.push(`story beats ${beats.join(',')} != ${wantBeats.join(',')}`);
  const row = (n: MapNode): number => (n.type === 'combat' ? 1 + Math.max(0, ...nodes.filter((m) => m.next.includes(n.id)).map(row)) : 0);
  for (const n of nodes) if (row(n) > MAX_FIGHT_ROW) errs.push(`node ${n.id} is ordinary fight number ${row(n)} in a row`);
  const hidden = nodes.filter((n) => n.hidden);
  if (hidden.length > 1) errs.push('more than one hidden node');
  for (const h of hidden) {
    if (h.type !== 'secret') errs.push('hidden node is not a secret room');
    if (nodes.filter((n) => n.next.includes(h.id)).length !== 1) errs.push('secret node needs exactly one entrance');
    if (h.next.length !== 1) errs.push('secret node needs exactly one way on');
  }
  if (nodes.some((n) => n.type === 'secret' && !n.hidden)) errs.push('visible secret room');
  return errs;
}

/** Every path from the start passes through a room of `type` (used for the shrine / story guarantees). */
export function everyPathHas(g: GeneratedMap, type: RoomType): boolean {
  const nodes = g.map.nodes;
  const last = g.layers.length - 1;
  const walk = (id: number, seen: boolean): boolean => {
    const n = nodes[id];
    const has = seen || n.type === type;
    if (n.layer === last) return has;
    return n.next.every((x) => walk(x, has));
  };
  return walk(0, false);
}
