/**
 * The rim of the world (`ab_void_edge` → hz_void_edge). Walking ends at a Pit cell as everywhere; forced movement —
 * knockback, pulls, gravity — carries over it:
 *   players   lose `fallDamagePct` of their max hp (never the last point), lie dazed for `respawnDelay` seconds on
 *             their last safe spot and are invulnerable for `respawnInvuln` seconds
 *   enemies   die (full xp and loot, dropped at the rim); elites lose `eliteFallDamagePct` and are put back
 *   wardens, bosses and everything that flies never fall
 * One instance stands for the whole room: the rim itself is the border of the Pit cells of the layout.
 */
import { STATUS_IDS } from '../../../shared/ids';
import { dealDamage, killActor } from '../../combat/damage';
import { HF } from '../../combat/flags';
import { applyStatus } from '../../combat/status';
import { moveActor, registerPushStopHook } from '../../core/collision';
import { CC, TEAM_ENEMY, type Actor } from '../../core/entities';
import { DTYPE_INDEX } from '../../core/stats';
import type { World } from '../../core/world';
import { Tile } from '../../api';
import { registerHazardScript } from '../../world/hazards';
import { roomMeta } from '../../world/roomgen';
import { reach, walkMask } from '../../world/validate';
import { SAFE_EDGE, abRoom, firmGround, isVoidTile, trackPlayers, voidAhead } from './room';
import { stepSlabs } from './mirrors';
import { aiParam, isBossLike } from './util';

const STUN = STATUS_IDS.indexOf('stun');
const FALL_HIT = HF.Unavoidable | HF.NoReact | HF.Proc | HF.NoCrit | HF.True;
/** Marker in Actor.s3: this enemy fell (no split, no fizzle). */
export const FELL = 77;
/** A player who is dragged against the rim slips after this many seconds. */
const SLIP_TIME = 0.35;

/** Can this actor fall at all? */
export function canFall(a: Actor): boolean {
  return a.alive && !a.flying && !a.downed && !isBossLike(a) && a.baseSpeed > 0 && (a.cc & CC.Unstoppable) === 0;
}

/** Somebody goes over the rim or loses the floor under the feet. */
export function fall(w: World, a: Actor): void {
  const r = abRoom(w);
  const p = r.edge?.params;
  w.vfx('fall_pit', a.x, a.y, 0, a.radius * 2, a.id);
  a.vx = a.vy = a.kx = a.ky = 0;
  if (a.player) {
    const i = a.player.index;
    r.drag[i] = 0;
    if (r.comeBack && r.comeBack(w, a)) {
      a.x = r.spotX;
      a.y = r.spotY;
    } else {
      const s = r.safeSet[i] ? firmGround(w, r.safeX[i], r.safeY[i], a.radius, 1) : firmGround(w, a.x, a.y, a.radius, SAFE_EDGE);
      a.x = s.x;
      a.y = s.y;
    }
    const delay = p?.respawnDelay ?? 0.8;
    const amount = Math.min(a.maxHp * (p?.fallDamagePct ?? 0.15), a.hp + a.shield - 1);
    a.invulnT = 0;
    if (amount > 0) dealDamage(w, null, a, amount, DTYPE_INDEX.shadow, FALL_HIT, 'hz_void_edge', null);
    applyStatus(w, a, STUN, 1, delay, null, true);
    a.invulnT = Math.max(a.invulnT, delay + (r.comeBackIframes > 0 ? r.comeBackIframes : (p?.respawnInvuln ?? 1.5)));
    w.vfx('blink_in', a.x, a.y, 0, a.radius * 2, a.id);
    w.emit({ t: 'sfx', id: 'sfx_ab_fall', x: a.x, y: a.y });
    return;
  }
  if (a.team === TEAM_ENEMY && a.elite) {
    dealDamage(w, null, a, a.maxHp * (p?.eliteFallDamagePct ?? 0.35), DTYPE_INDEX.shadow, FALL_HIT, 'hz_void_edge', null);
    const s = firmGround(w, a.x, a.y, Math.min(a.radius, 1), SAFE_EDGE);
    a.x = s.x;
    a.y = s.y;
    if (a.alive) applyStatus(w, a, STUN, 1, 1.5, null);
    return;
  }
  if (a.team === TEAM_ENEMY) {
    a.s3 = FELL;
    const by = a.lastHitBy >= 0 ? w.players[a.lastHitBy] : null;
    killActor(w, a, by ? by.actor : null);
    return;
  }
  killActor(w, a, null); // summons
}

/** An enemy only goes over the rim below `ai.params.edgePushHpBelow` (default: always). */
function heavy(a: Actor): boolean {
  if (!a.enemyDef) return false;
  const below = aiParam(a.enemyDef, 'edgePushHpBelow', 1);
  return below < 1 && a.hp > a.maxHp * below;
}

registerPushStopHook((w, a, vx, vy) => {
  const r = abRoom(w);
  if (!r.edge || !canFall(a) || a.invulnT > 0 || heavy(a)) return;
  const v = Math.sqrt(vx * vx + vy * vy);
  if (v < 1.5 || (a.player && a.player.dashT > 0)) return;
  if (voidAhead(w, a.x, a.y, vx / v, vy / v, a.radius)) fall(w, a);
});

/**
 * Move somebody by force (pulls, gravity): slides along walls and props like a step; where only void stops the way
 * the victim slips over the rim — enemies at once, players after a third of a second of being dragged against it.
 */
export function dragActor(w: World, a: Actor, dx: number, dy: number, dt: number): void {
  const want = Math.sqrt(dx * dx + dy * dy);
  if (want < 1e-6 || !a.alive || (a.cc & CC.Unstoppable) !== 0) return;
  if (a.player && a.player.dashT > 0) return;
  const x0 = a.x;
  const y0 = a.y;
  moveActor(w, a, dx, dy);
  const r = abRoom(w);
  if (!r.edge || !canFall(a) || a.invulnT > 0 || heavy(a)) return;
  const ux = dx / want;
  const uy = dy / want;
  if ((a.x - x0) * ux + (a.y - y0) * uy > want * 0.35 || !voidAhead(w, a.x, a.y, ux, uy, a.radius)) return;
  if (!a.player) {
    fall(w, a);
    return;
  }
  const i = a.player.index;
  if (w.time - r.dragT[i] > 0.15) r.drag[i] = 0;
  r.dragT[i] = w.time;
  r.drag[i] += dt;
  if (r.drag[i] >= SLIP_TIME) fall(w, a);
}

/** Everybody whose feet stand on void now falls (the floor under them is gone). Dashing players are still in the air. */
export function dropUnsupported(w: World): void {
  const l = w.layout;
  for (let i = 0; i < w.actors.length; i++) {
    const a = w.actors[i];
    if (!a.alive || a.flying || a.passive) continue;
    if (a.player && a.player.dashT > 0) continue;
    const cx = Math.floor(a.x);
    const cy = Math.floor(a.y);
    if (cx < 0 || cy < 0 || cx >= l.w || cy >= l.h || !isVoidTile(l.tiles[cy * l.w + cx])) continue;
    if (canFall(a)) fall(w, a);
    else {
      const s = firmGround(w, a.x, a.y, Math.min(a.radius, 1), 0);
      a.x = s.x;
      a.y = s.y;
    }
  }
}

/**
 * Brittle floor breaks between two of our steps, and the collision would only shove its victim aside: whoever stood
 * on a cell that is void now has fallen with it.
 */
function dropBroken(w: World): void {
  const l = w.layout;
  const r = abRoom(w);
  for (let i = 0; i < 2; i++) {
    const p = w.players[i];
    if (!p) continue;
    const a = p.actor;
    const was = r.feet[i];
    if (was >= 0 && was < l.tiles.length && isVoidTile(l.tiles[was]) && p.up && p.dashT <= 0 && a.invulnT <= 0 && canFall(a)) fall(w, a);
    r.feet[i] = !p.up || p.dashT > 0 ? -1 : Math.floor(a.y) * l.w + Math.floor(a.x);
  }
}

/** Cells a pickup may lie on: people get within arm's reach of them. Computed once per room. */
const reachable = new WeakMap<object, Uint8Array>();
function withinReach(w: World): Uint8Array {
  const l = w.layout;
  let f = reachable.get(l);
  if (f) return f;
  const meta = roomMeta(l);
  const open: number[] = [];
  for (const g of meta.gates) open.push(...g.cells);
  for (const s of meta.secretWalls) open.push(...s.cells);
  const seen = reach(l, walkMask(l, open), l.spawns[0]);
  f = seen.slice();
  for (let y = 1; y < l.h - 1; y++) for (let x = 1; x < l.w - 1; x++) {
    const i = y * l.w + x;
    if (seen[i - 1] || seen[i + 1] || seen[i - l.w] || seen[i + l.w]) f[i] = 1;
  }
  reachable.set(l, f);
  return f;
}
/** Nothing valuable falls into the void or lies where nobody gets to: such pickups drift to the next good place. */
function catchPickups(w: World): void {
  const l = w.layout;
  for (let i = 0; i < w.pickups.length; i++) {
    const p = w.pickups[i];
    if (!p.active) continue;
    const cx = Math.floor(p.x);
    const cy = Math.floor(p.y);
    if (cx < 0 || cy < 0 || cx >= l.w || cy >= l.h) continue;
    const c = cy * l.w + cx;
    const ok = withinReach(w);
    if (ok[c] && !isVoidTile(l.tiles[c])) continue;
    let bd = 144;
    let best = -1;
    for (let y = Math.max(0, cy - 11); y <= Math.min(l.h - 1, cy + 11); y++) for (let x = Math.max(0, cx - 11); x <= Math.min(l.w - 1, cx + 11); x++) {
      const k = y * l.w + x;
      const d = (x + 0.5 - p.x) ** 2 + (y + 0.5 - p.y) ** 2;
      if (d >= bd || !ok[k] || isVoidTile(l.tiles[k]) || l.tiles[k] === Tile.Wall) continue;
      bd = d;
      best = k;
    }
    if (best < 0) continue;
    p.x = (best % l.w) + 0.5;
    p.y = Math.floor(best / l.w) + 0.5;
  }
}

registerHazardScript('ab_void_edge', {
  init(w, h) {
    abRoom(w).edge = h.def;
  },
  step(w, _h, dt) {
    trackPlayers(w, dt);
    stepSlabs(w, dt);
    dropUnsupported(w); // a dash that ended over a gap, floor that faded
    dropBroken(w); // brittle rims
    catchPickups(w);
  },
});
