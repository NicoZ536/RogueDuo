/** Exits of a room: shown once it is cleared, chosen by standing in one together. */
import { collectRemaining } from '../interact';
import { finishFinale } from './finale';
import { enableFinds, spawnExit } from './passages';
import type { ExpeditionScene } from './scene';

export const DOOR_RADIUS = 1.7;
export const DOOR_HOLD = 1;

/** Remove the exits (a fight starts). */
export function closeDoors(s: ExpeditionScene): void {
  const w = s.w;
  for (const e of s.rt.exits) e.active = false;
  s.rt.exits.length = 0;
  const map = w.run.expedition!.map;
  if (map.choices.length > 0) {
    map.choices = [];
    w.touchRun();
  }
  w.run.votes[0] = w.run.votes[1] = -1;
  s.rt.doorT = 0;
}

/** Show the exits for the reachable map nodes; phase 'choice'. In the finale room this ends the expedition. */
export function openDoors(s: ExpeditionScene): void {
  const w = s.w;
  if (s.done) return;
  if (s.isFinale) {
    finishFinale(s);
    return;
  }
  const ex = w.run.expedition!;
  const map = ex.map;
  closeDoors(s);
  const node = s.rt.node;
  const meta = s.rt.meta;
  const choices: number[] = [];
  let k = 0;
  for (const id of node.next) {
    const n = map.nodes[id];
    if (n.hidden || n.type === 'secret') continue;
    const at = meta.exits[k++] ?? meta.exits[0] ?? w.layout.tags.center;
    spawnExit(s, id, at.x, at.y);
    choices.push(id);
  }
  for (const secret of s.rt.secrets) {
    if (!secret.open || secret.def.kind !== 'exit') continue;
    const id = node.next.find((x) => map.nodes[x].type === 'secret');
    if (id === undefined || choices.includes(id)) continue;
    spawnExit(s, id, secret.def.inside.x, secret.def.inside.y);
    choices.push(id);
  }
  map.choices = choices;
  enableFinds(s);
  s.stage = 'choice';
  w.setPhase('choice');
  w.setObjective('Wählt euren Weg');
  w.touchRun();
}

/** Everybody who can still walk stands in the same door for DOOR_HOLD seconds: on to the next room. */
export function stepDoors(s: ExpeditionScene, dt: number): void {
  const w = s.w;
  const exits = s.rt.exits;
  let target = -2;
  let any = false;
  for (let i = 0; i < 2; i++) {
    const p = w.players[i];
    let v = -1;
    if (p && p.up) {
      for (let k = 0; k < exits.length; k++) {
        const e = exits[k];
        const dx = p.actor.x - e.x;
        const dy = p.actor.y - e.y;
        if (dx * dx + dy * dy <= DOOR_RADIUS * DOOR_RADIUS) {
          v = k;
          break;
        }
      }
    }
    if (w.run.votes[i] !== v) {
      w.run.votes[i] = v;
      w.touchRun();
    }
    // every connected player who can still walk has to stand in the door
    if (!p || !p.connected || p.dead) continue;
    any = true;
    if (target === -2) target = v;
    else if (target !== v) target = -1;
  }
  if (!any || target < 0) {
    s.rt.doorT = 0;
    return;
  }
  s.rt.doorT += dt;
  if (s.rt.doorT < DOOR_HOLD) return;
  const ex = w.run.expedition!;
  const next = exits[target].n0;
  ex.map.current = next;
  ex.map.visited.push(next);
  ex.map.choices = [];
  ex.roomIndex++;
  if (s.logic.leave) s.logic.leave(s);
  collectRemaining(w);
  s.enterRoom(next);
}
