/** Per-room runtime state of the ExpeditionScene. */
import type { MapNode } from '../api';
import type { Interactable } from '../core/entities';
import type { MetaSecret, RoomMeta } from '../world/roomgen';
import type { NodeInfo } from './map';
import type { ExpeditionScene } from './scene';

/** Per-room runtime, replaced on every room change. Room logic keeps its state in the scratch fields. */
export class RoomRt {
  readonly its = new Map<string, Interactable>();
  readonly secrets: { def: MetaSecret; open: boolean; tag: string }[] = [];
  readonly gates = new Map<string, { cells: number[]; open: boolean }>();
  readonly exits: Interactable[] = [];
  /** Called once when the running encounter is defeated. */
  fightDone: ((s: ExpeditionScene) => void) | null = null;
  /** Free scratch for the room logic. */
  readonly n = new Float64Array(12);
  state = 0;
  /** Seconds everybody has been standing in the same door. */
  doorT = 0;
  flag = false;
  /** Entity id of the boss / warden of this room. */
  bossId = 0;
  /** Things that should happen only once per room (keys chosen by the room logic). */
  readonly once = new Set<string>();
  constructor(
    readonly node: MapNode,
    readonly info: NodeInfo,
    readonly meta: RoomMeta,
    readonly variant: string,
  ) {}
}
