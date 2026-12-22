/** Shared state of the fight against Nharos: one record per boss actor, plain numbers, no content rules. */
import { DB } from '../../../data/registry';
import type { BossDef, EnemyAttackDef } from '../../../data/types';
import { NHAROS_ANCHORS } from '../../../data/content/enemies/finsternis/nharos_attacks';
import { EntFlag, EntKind } from '../../api';
import { S } from '../../core/stats';
import { teleportActor } from '../../core/collision';
import type { Actor, PropEnt } from '../../core/entities';
import type { World } from '../../core/world';
import { soloEchoAt } from './room';
import { able, alone, centerOf, dist2, mechNum } from './util';

export const NHAROS = 'boss_nharos';
export const num = (mechanic: string, name: string): number => mechNum(NHAROS, mechanic, name);

export interface AnchorState {
  /** 1 … 6 as in the layout tags; `actor` = its body while it can be struck (phase III). */
  n: number;
  x: number;
  y: number;
  actor: number;
  broken: boolean;
  attack: string;
}
export class NharosState {
  bossId = 0;
  readonly anchors: AnchorState[] = [];
  /** Cooldowns of the background attacks by attack index; engine cooldowns only cover the first 24. */
  readonly cds = new Float32Array(32);
  phase = -1;
  /** Damage dealt to him by each player since the fight began (watcher). */
  readonly dealt: [number, number] = [0, 0];
  /** Player inside the maw (−1 = nobody). */
  swallowed = -1;
  // ── eclipse pulse ──
  pulseT = 0;
  pulseTele = 0;
  // ── bond ──
  strain: 0 | 1 | 2 = 0;
  strainT = 0;
  strainTick = 0;
  /** true = the running (or announced) mode punishes distance, false = closeness. */
  far = false;
  readonly strainTele: [number, number] = [0, 0];
  swapT = 0;
  readonly swapTele: [number, number] = [0, 0];
  fillWarn = 0;
  fillT = 0;
  /** A soul act after this moment discharges the bond. */
  fillFrom = 0;
  /** World time since when the coming burst is marked on the players; 0 = not yet. */
  fillMark = 0;
  // ── false echo ──
  wallWarn = 0;
  wallT = 0;
  wallX = 0;
  wallY = 0;
  wallDir = 0;
  wallTele = 0;
  readonly shadows: [number, number] = [0, 0];
  // ── the pair of an earlier time ──
  readonly pair: [number, number] = [0, 0];
  pairT = 0;
  pairTick = 0;
  // ── borrowed spark ──
  tokens = 0;
  sparks = 0;
  lent = false;
  // ── soft enrage ──
  fightT = 0;
  pressed = false;
  // ── the threshold ──
  bar = 0;
  lossT = 0;
  readonly lossUsed: [number, number] = [0, 0];
  /** Seconds each stone is held / until when an echo holds it / until when both are locked. */
  readonly held: [boolean, boolean] = [false, false];
  readonly holder: [number, number] = [-1, -1];
  readonly echoUntil: [number, number] = [0, 0];
  readonly holdT: [number, number] = [0, 0];
  readonly pinX: [number, number] = [0, 0];
  readonly pinY: [number, number] = [0, 0];
  readonly pinned: [boolean, boolean] = [false, false];
  readonly hurtAt: [number, number] = [0, 0];
  lockUntil = 0;
  callWarn = 0;
  callT = 0;
  readonly goneT: [number, number] = [0, 0];
  readonly deadSegments: number[] = [];
  segmentT = 0;
  segmentWarn = 0;
  floorT = -1;
  resonanceAsked = false;
  won = false;
}
const states = new WeakMap<World, NharosState>();
/** State of the current fight; a new boss actor gets a fresh one. */
export function nharos(w: World, boss: Actor): NharosState {
  let s = states.get(w);
  if (!s || s.bossId !== boss.id) {
    s = new NharosState();
    s.bossId = boss.id;
    const c = centerOf(w);
    const cx = c.x;
    const cy = c.y;
    for (const a of NHAROS_ANCHORS) {
      const t = w.layout.tags[`anchor${a.anchor}`];
      // bare fights: clockwise from the south, as in arena_nharos
      const ang = Math.PI / 2 + (a.anchor * Math.PI * 2) / 7;
      s.anchors.push({ n: a.anchor, x: t ? t.x : cx + Math.cos(ang) * 18, y: t ? t.y : cy + Math.sin(ang) * 18, actor: 0, broken: w.campaign.flags.includes(a.freedByFlag), attack: a.attack });
    }
    states.set(w, s);
  }
  return s;
}
export function nharosOf(w: World): NharosState | undefined {
  return states.get(w);
}

/** Base damage of an attack outside of the attack state machine. */
export const strength = (boss: Actor, atk: EnemyAttackDef): number => boss.stats[S.weaponDamage] * atk.dmg;
export const attackOf = (def: BossDef, id: string): EnemyAttackDef => {
  const a = def.attacks.find((q) => q.id === id);
  if (!a) throw new Error(`Nharos: Angriff ${id} fehlt`);
  return a;
};
export const nharosAttack = (id: string): EnemyAttackDef => attackOf(DB.enemies.get(NHAROS) as BossDef, id);

/** Point opposite of `a` with respect to the centre of the arena (the echo of a lone player in phase IV). */
export const mirror = { x: 0, y: 0 };
export function mirrorOf(w: World, a: Actor): { x: number; y: number } {
  const c = centerOf(w);
  mirror.x = 2 * c.x - a.x;
  mirror.y = 2 * c.y - a.y;
  return mirror;
}
/** The other end of the bond of player `i`: the partner, alone the mirror point. False = the bond carries nothing. */
export const other = { x: 0, y: 0 };
export function otherEnd(w: World, i: number): boolean {
  const p = w.players[i];
  if (!able(p)) return false;
  const q = w.players[i === 0 ? 1 : 0];
  if (able(q)) {
    other.x = q.actor.x;
    other.y = q.actor.y;
    return true;
  }
  if (!alone(w)) return false;
  mirrorOf(w, p.actor);
  other.x = mirror.x;
  other.y = mirror.y;
  return true;
}
/** Alone in phase IV the echo always stands at the mirror point. */
export function keepMirrorEcho(w: World): void {
  if (!alone(w)) return;
  for (let i = 0; i < 2; i++) {
    const p = w.players[i];
    if (!able(p)) continue;
    mirrorOf(w, p.actor);
    soloEchoAt(w, mirror.x, mirror.y);
  }
}

// ── hiding and showing bodies ────────────────────────────────────────────────
export function hide(a: Actor): void {
  a.flags |= EntFlag.Hidden;
  a.targetable = false;
  a.vx = a.vy = a.kx = a.ky = 0;
}
export function reveal(w: World, a: Actor, x: number, y: number, invuln: number): void {
  a.flags &= ~EntFlag.Hidden;
  teleportActor(w, a, x, y);
  if (a.downed) return;
  a.targetable = true;
  a.invulnT = Math.max(a.invulnT, invuln);
}

// ── props of the arena ───────────────────────────────────────────────────────
/** Take the nearest prop of this kind out of the room (clients see its destruction). */
export function removeProp(w: World, defId: string, x: number, y: number): void {
  const props = w.layout.props;
  let best = -1;
  let bd = 4;
  for (let i = 0; i < props.length; i++) {
    const q = props[i];
    if (q.def !== defId || (q.ent !== 0 && w.deadProps.has(q.ent))) continue;
    const d = dist2(q.x, q.y, x, y);
    if (d < bd) {
      bd = d;
      best = i;
    }
  }
  if (best < 0) return;
  const inst = props[best];
  let p: PropEnt | null = null;
  if (inst.ent !== 0) {
    for (let i = 0; i < w.props.length && !p; i++) if (w.props[i].id === inst.ent && w.props[i].active) p = w.props[i];
  } else {
    // scenery gets an entity only to leave the stage
    p = w.spawnProp();
    p.def = DB.props.get(defId);
    p.defIndex = DB.props.index(defId);
    p.x = inst.x;
    p.y = inst.y;
    p.radius = p.def.radius * inst.scale;
    p.passive = true;
    p.propIndex = best;
    inst.ent = p.id;
  }
  if (!p) return;
  p.active = false;
  w.deadProps.add(p.id);
  w.emit({ t: 'death', ent: p.id, kind: EntKind.Prop, def: p.defIndex, x: p.x, y: p.y, elite: false, boss: false });
  w.roomSerial++;
}
