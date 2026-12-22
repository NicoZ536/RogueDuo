/**
 * What has already happened to a room when it is built: the events that lead from its beginning to its present state,
 * read from the layout (HazardInst.state, RoomLayout.holds). The renderer plays them once before anything new, so a
 * player who joins late and a renderer that was restored show the room as it is. Limited sight needs no event: it is a
 * number in the layout (`sightOf`).
 */
import type { RoomLayout, SimEvent } from '../../../sim/api';

export function lastingEvents(l: RoomLayout): SimEvent[] {
  const out: SimEvent[] = [];
  for (const h of l.holds ?? []) out.push({ t: 'env', change: h.change, hold: h.key, dir: h.dir });
  for (const h of l.hazards) if (h.state !== undefined) out.push({ t: 'hazard', id: h.id, state: h.state, dir: h.stateDir });
  return out;
}

/**
 * Darkness the shared limited sight draws, 0..1. The mood of a room counts with the share its art leaves to it; sight
 * limited as a rule always counts in full, or two players would play by different rules.
 */
export function sightOf(mood: number, share: number, rule: number): number {
  return Math.max(mood * share, rule);
}
