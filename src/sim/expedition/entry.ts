/** Entering a map node: build the room, place what belongs to it and reset the per-room part of the RunState. */
import { ROOM_TYPE_NAMES } from '../../shared/ids';
import { revivePlayer } from '../coop/revive';
import { spawnInteractable } from '../interact';
import { loadRoom } from '../scenes/common';
import { generateRoom, roomMeta, type RoomRequest } from '../world/roomgen';
import { ROOM_LOGIC } from './rooms';
import { RoomRt } from './runtime';
import type { ExpeditionScene } from './scene';

export const DEAD_REVIVE_HP = 0.4;
/** A run is split into this many equal stretches; enemies gain one level with each (+2 at the finale). */
export const RUN_LEVEL_STEPS = 3;

export function buildNodeRoom(s: ExpeditionScene, nodeId: number): void {
  const w = s.w;
  const ex = w.run.expedition!;
  const map = ex.map;
  const node = map.nodes[nodeId];
  const info = s.gen.info[nodeId];
  s.enc.stop();
  const req: RoomRequest = {
    scene: s.setup.regionId,
    region: s.region,
    roomType: node.type,
    seed: info.seed,
    roomId: ex.roomIndex,
    // secret rooms are only ever entered through a secret exit
    exits: Math.max(1, node.next.filter((id) => map.nodes[id].type !== 'secret').length),
    secretExit: node.next.some((id) => map.nodes[id].type === 'secret'),
    expeditionId: s.setup.expeditionId,
    layer: node.layer,
    layers: s.gen.layers.length,
    flags: s.flags,
  };
  const logic = ROOM_LOGIC[node.type] ?? ROOM_LOGIC.combat;
  if (info.variant) req.variant = info.variant;
  if (info.theme) req.theme = info.theme;
  if (logic.request) logic.request(s, node, info, req);
  const layout = generateRoom(req);
  const meta = roomMeta(layout);
  for (const m of meta.warnings) if (m.startsWith('unreachable')) s.warn(`room ${ex.roomIndex} (${node.type}): ${m}`);
  s.layer = node.layer;
  s.level = w.enemyLevel = s.baseLevel + Math.floor((node.layer * RUN_LEVEL_STEPS) / s.gen.layers.length);
  loadRoom(w, layout);
  for (let i = 0; i < 2; i++) {
    const p = w.players[i];
    if (p && p.dead) revivePlayer(w, p, DEAD_REVIVE_HP, -1);
  }
  s.rt = new RoomRt(node, info, meta, meta.variant);
  s.logic = logic;
  for (const m of meta.interactables) {
    const it = spawnInteractable(w, m.def, m.x, m.y, null, m.tag);
    if (!it) {
      s.warn(`interactable "${m.def}" is not registered`);
      continue;
    }
    it.usable = false;
    s.rt.its.set(m.tag, it);
  }
  meta.secretWalls.forEach((def, i) => {
    const tag = `secret_wall${i}`;
    s.rt.secrets.push({ def, open: false, tag });
    const it = s.rt.its.get(tag);
    if (it) {
      it.usable = true;
      it.hidden = !w.run.revealSecrets;
    }
  });
  const chest = s.rt.its.get('secret_chest');
  if (chest) chest.hidden = true;
  for (const g of meta.gates) s.rt.gates.set(g.tag, { cells: g.cells, open: false });
  ex.roomType = node.type;
  w.counters.rooms++;
  w.run.votes[0] = w.run.votes[1] = -1;
  w.run.voteResult = null;
  w.run.shop = null;
  w.run.event = null;
  w.run.challenge = null;
  w.run.boonChoice[0] = w.run.boonChoice[1] = null;
  w.rules.combat = true;
  w.setWave(0, 0);
  w.setObjective(ROOM_TYPE_NAMES[node.type]);
  w.touchRun();
  w.emit({ t: 'progress', ev: { p: 'room', roomType: node.type, region: s.setup.regionId } });
}
