/**
 * Phase V of Nharos, „Die Schwelle“: nobody is struck down any more. Two stones on the ring of the corona have to be
 * held at the same time; the ring, the pull of the disc and the ones who press on try to prevent it.
 */
import type { EnemyAttackDef } from '../../../data/types';
import { spot } from '../../ai/patterns/lib';
import { mechState, setBossSpecial } from '../../bosses/framework';
import { killActor } from '../../combat/damage';
import { findFreeSpot, pullTowards, teleportActor } from '../../core/collision';
import { TEAM_ENEMY, type Actor, type Interactable } from '../../core/entities';
import type { World } from '../../core/world';
import { Btn, Tile } from '../../api';
import { fiRoom, soloEchoAt } from './room';
import { hide, num, removeProp, reveal, strength, type NharosState } from './nharos_state';
import { callUp } from './patterns_boss';
import { TAU, able, alone, centerOf, diffOrder, dist2, echoTime, piece, roomSpell, say } from './util';

const HOLD = num('fi_tuer_halten', 'holdTime');
const DECAY = num('fi_tuer_halten', 'decayPerSec');
const DECAY_HARD = num('fi_tuer_halten', 'decayPerSecAlbtraum');
const LOSS = num('fi_tuer_halten', 'lossPerHit');
const LOSS_CAP = num('fi_tuer_halten', 'maxLossPerSec');
const LATCHES = num('fi_tuer_halten', 'latches');
const STONE_LIGHT = num('fi_tuer_halten', 'stoneLightRadius');
const ECHO = num('fi_schwellensteine', 'soloEchoDuration');
/** The black disc: everything closer to the centre than this is gone; the ring reaches to `RIM`. */
export const DISC_R = 17;
export const RIM = 22;
const RING_MID = 19.5;
const TAGS = ['rune1', 'rune2'] as const;
const STONE = 'rune_stone';

// ── the floor falls, from the middle outwards ────────────────────────────────────────────────────────────────
const FALL_TIME = 2.5;
export function dropFloor(w: World, s: NharosState): void {
  s.floorT = 0;
  for (let i = w.actors.length - 1; i >= 0; i--) {
    const a = w.actors[i];
    if (a.team !== TEAM_ENEMY || a.boss || !a.alive) continue;
    w.vfx('burst_shadow', a.x, a.y, 0, 1.5);
    w.despawnActor(a);
  }
  for (const z of w.zones) if (z.active && z.team === TEAM_ENEMY) z.life = 0;
  for (const a of s.anchors) removeProp(w, 'fi_chain_anchor', a.x, a.y);
  const south = w.layout.tags.anchor7;
  const c = centerOf(w);
  const x = south ? south.x : c.x;
  const y = south ? south.y : c.y + 18;
  const ang = Math.atan2(y - c.y, x - c.x);
  for (let i = 0; i < 2; i++) {
    const p = w.players[i];
    if (!p || !p.connected) continue;
    const t = ang + (w.playerCount() > 1 ? (i === 0 ? -0.08 : 0.08) : 0);
    const f = findFreeSpot(w, c.x + Math.cos(t) * RING_MID, c.y + Math.sin(t) * RING_MID, p.actor.radius, 2);
    w.vfx('fi_swap_flash', p.actor.x, p.actor.y, 0, 1.5, p.actor.id);
    teleportActor(w, p.actor, f.x, f.y);
    p.actor.invulnT = Math.max(p.actor.invulnT, FALL_TIME + 1);
  }
}
function stepFloor(w: World, s: NharosState, dt: number): void {
  if (s.floorT < 0) return;
  const c = centerOf(w);
  const from = (s.floorT / FALL_TIME) * DISC_R;
  s.floorT += dt;
  const done = s.floorT >= FALL_TIME;
  const to = done ? DISC_R : (s.floorT / FALL_TIME) * DISC_R;
  // whoever stands next to the edge keeps his footing
  const n = Math.ceil(to) + 1;
  for (let j = -n; j <= n; j++) {
    for (let i = -n; i <= n; i++) {
      const cx = Math.floor(c.x) + i;
      const cy = Math.floor(c.y) + j;
      const d = Math.sqrt(dist2(cx + 0.5, cy + 0.5, c.x, c.y));
      if (d < from - 0.01 || d >= to) continue;
      const t = w.tile(cx + 0.5, cy + 0.5);
      if (t !== Tile.Void && t !== Tile.Pit) w.setTile(cx, cy, Tile.Pit);
    }
  }
  if (!done) return;
  s.floorT = -1;
  // everything that stood on the disc went with it
  for (let i = w.layout.props.length - 1; i >= 0; i--) {
    const q = w.layout.props[i];
    if (dist2(q.x, q.y, c.x, c.y) < DISC_R * DISC_R && !(q.ent !== 0 && w.deadProps.has(q.ent))) removeProp(w, q.def, q.x, q.y);
  }
  w.emit({ t: 'shake', amount: 0.6, dur: 0.6 });
}

// ── the stones ───────────────────────────────────────────────────────────────────────────────────────────────
const stones: [Interactable | null, Interactable | null] = [null, null];
function bindStones(w: World): boolean {
  for (let k = 0; k < 2; k++) stones[k] = piece(w, TAGS[k], STONE);
  return stones[0] !== null && stones[1] !== null;
}
export function gateBegin(w: World, s: NharosState): void {
  s.bar = 0;
  s.lossT = 0;
  const room = fiRoom(w);
  room.extraLight = (q, x, y) => {
    for (let k = 0; k < 2; k++) {
      const it = stones[k];
      if (it && s.held[k] && q === w && dist2(it.x, it.y, x, y) <= STONE_LIGHT * STONE_LIGHT) return true;
    }
    return false;
  };
  // the ones who press on go for whoever holds a stone
  room.shadeTarget = (q, e) => {
    let best: Actor | null = null;
    let bd = Infinity;
    for (let k = 0; k < 2; k++) {
      const p = s.holder[k] >= 0 ? q.players[s.holder[k]] : null;
      if (!able(p)) continue;
      const d = dist2(p.actor.x, p.actor.y, e.x, e.y);
      if (d < bd) {
        bd = d;
        best = p.actor;
      }
    }
    return best;
  };
}
export function gateEnd(w: World, s: NharosState): void {
  const room = fiRoom(w);
  room.extraLight = null;
  room.shadeTarget = null;
  for (let i = 0; i < 2; i++) {
    const p = w.players[i];
    if (p && s.goneT[i] > 0) returnToRing(w, s, i);
  }
  for (let k = 0; k < 2; k++) {
    const it = stones[k];
    if (it) it.usable = it.highlight = it.on = false;
  }
  setBossSpecial(w, -1);
}
/** The door gives way a little, but never behind the last bolt that fell. */
function slip(s: NharosState, by: number): void {
  s.bar = Math.max(Math.floor(s.bar * LATCHES + 1e-9) / LATCHES, s.bar - by);
}
/** Players hit by the pulse or while channelling shake the bar. */
export function shakeBar(s: NharosState, hits: number): void {
  slip(s, LOSS * hits);
}

/** Which stone does this player hold right now (−1 none)? Interaction held, feet still, hands empty. */
function holding(w: World, s: NharosState, i: number): number {
  const p = w.players[i];
  if (!able(p) || s.goneT[i] > 0 || w.time < s.lockUntil) return -1;
  if ((p.input.buttons & Btn.Interact) === 0 || p.dashT > 0 || p.cast.state !== 0) return -1;
  for (let k = 0; k < 2; k++) {
    const it = stones[k];
    if (!it) continue;
    const r = it.def.range + it.def.radius + 0.4;
    if (dist2(it.x, it.y, p.actor.x, p.actor.y) <= r * r) return k;
  }
  return -1;
}
function stepStones(w: World, s: NharosState, dt: number): void {
  s.held[0] = s.held[1] = false;
  s.holder[0] = s.holder[1] = -1;
  const lone = alone(w);
  for (let i = 0; i < 2; i++) {
    const k = holding(w, s, i);
    const p = w.players[i];
    if (!p) continue;
    const a = p.actor;
    if (k < 0) {
      s.pinned[i] = false;
      s.holdT[i] = 0;
      continue;
    }
    if (!s.pinned[i]) {
      s.pinned[i] = true;
      s.pinX[i] = a.x;
      s.pinY[i] = a.y;
      s.hurtAt[i] = a.lastDamagedT;
    }
    // rooted, not stunned: a dash or a spell lets go of the stone
    a.x = s.pinX[i];
    a.y = s.pinY[i];
    a.vx = a.vy = a.kx = a.ky = 0;
    s.holdT[i] += dt;
    s.held[k] = true;
    s.holder[k] = i;
    if (a.lastDamagedT !== s.hurtAt[i]) {
      s.hurtAt[i] = a.lastDamagedT;
      const take = Math.min(LOSS, LOSS_CAP - s.lossUsed[i]);
      if (take > 0) {
        s.lossUsed[i] += take;
        slip(s, take);
      }
    }
    // alone: whoever takes one stone leaves his echo at the other
    if (lone && s.holdT[i] >= 0.6 && s.echoUntil[1 - k] < w.time && s.echoUntil[k] <= w.time) callEcho(w, s, 1 - k);
    else if (lone && s.holdT[i] >= 0.6 && s.echoUntil[k] > w.time) {
      // he relieves the echo at this stone; it goes over to the other one
      s.echoUntil[k] = 0;
      callEcho(w, s, 1 - k);
    }
  }
  if (!lone) s.echoUntil[0] = s.echoUntil[1] = 0;
  for (let k = 0; k < 2; k++) {
    const it = stones[k] as Interactable;
    if (s.echoUntil[k] > w.time && w.time >= s.lockUntil) {
      s.held[k] = true;
      soloEchoAt(w, it.x, it.y);
    }
    it.on = s.held[k];
    it.usable = w.time >= s.lockUntil;
    it.highlight = it.usable && !s.held[k];
    it.state = Math.round(255 * Math.min(1, s.bar));
  }
}
function callEcho(w: World, s: NharosState, k: number): void {
  const it = stones[k] as Interactable;
  const t = echoTime(w, ECHO);
  s.echoUntil[k] = w.time + t;
  w.vfx('soul_echo', it.x, it.y, undefined, undefined, it.id, t);
  w.emit({ t: 'float', text: 'Das Echo hält mit', x: it.x, y: it.y - 1, style: 'synergy' });
}

// ── falling into the disc ────────────────────────────────────────────────────────────────────────────────────
export function nearestRing(w: World, s: NharosState, x: number, y: number): { x: number; y: number } {
  const c = centerOf(w);
  const cx = c.x;
  const cy = c.y;
  const a0 = Math.atan2(y - cy, x - cx);
  for (let k = 0; k < 32; k++) {
    const a = a0 + (Math.ceil(k / 2) * (k % 2 === 0 ? 1 : -1) * TAU) / 32;
    if (s.deadSegments.includes(segmentOf(a))) continue;
    const f = findFreeSpot(w, cx + Math.cos(a) * RING_MID, cy + Math.sin(a) * RING_MID, 0.5, 1.5);
    const d = Math.sqrt(dist2(f.x, f.y, cx, cy));
    if (d > DISC_R + 0.4 && d < RIM) return f;
  }
  return findFreeSpot(w, cx, cy + RING_MID, 0.5, 6);
}
function swallow(w: World, boss: Actor, s: NharosState, i: number, atk: EnemyAttackDef): void {
  const p = w.players[i];
  if (!able(p) || p.actor.invulnT > 0) return;
  roomSpell(w, boss, p.actor, strength(boss, atk), 'soul', atk.id);
  w.vfx('burst_void', p.actor.x, p.actor.y, 0, 2);
  if (!able(p)) return;
  s.goneT[i] = atk.params.discRespawnDelay ?? 1.5;
  s.pinX[i] = p.actor.x;
  s.pinY[i] = p.actor.y;
  hide(p.actor);
}
function returnToRing(w: World, s: NharosState, i: number): void {
  s.goneT[i] = 0;
  const p = w.players[i];
  if (!p) return;
  const f = nearestRing(w, s, s.pinX[i], s.pinY[i]);
  reveal(w, p.actor, f.x, f.y, 1);
  w.vfx('fi_swap_flash', f.x, f.y, 0, 1.5, p.actor.id);
}

// ── Heimruf ──────────────────────────────────────────────────────────────────────────────────────────────────
export function startCall(w: World, s: NharosState, atk: EnemyAttackDef): void {
  s.callWarn = atk.windup;
  const c = centerOf(w);
  w.telegraph({ k: 'ring', r: RIM, inner: DISC_R }, c.x, c.y, 0, atk.windup, true, undefined, 'boss');
  w.vfx(atk.vfx ?? 'fi_heimruf', c.x, c.y, 0, RIM);
  if (atk.audio) w.emit({ t: 'sfx', id: atk.audio });
  say(w, 'Heimruf', 'Lasst die Steine los und lauft gegen den Sog');
}
function stepCall(w: World, boss: Actor, s: NharosState, atk: EnemyAttackDef, dt: number): void {
  const c = centerOf(w);
  const cx = c.x;
  const cy = c.y;
  if (s.callWarn > 0) {
    s.callWarn -= dt;
    if (s.callWarn > 0) return;
    s.callWarn = 0;
    s.callT = atk.params.duration ?? 8;
    s.lockUntil = w.time + s.callT;
    s.echoUntil[0] = s.echoUntil[1] = 0;
    slip(s, atk.params.barLoss ?? 0.08);
  }
  if (s.callT <= 0) return;
  s.callT -= dt;
  const pull = (atk.params.pullForce ?? 4.2) * dt;
  for (let i = 0; i < 2; i++) {
    const p = w.players[i];
    if (!able(p) || s.goneT[i] > 0 || p.actor.invulnT > 0.5) continue;
    pullTowards(w, p.actor, cx, cy, pull);
    // the edge gives way under whoever is dragged onto it
    if (Math.sqrt(dist2(p.actor.x, p.actor.y, cx, cy)) < DISC_R + p.actor.radius + 0.35) swallow(w, boss, s, i, atk);
  }
}

// ── the ones who press on ────────────────────────────────────────────────────────────────────────────────────
/** A place on the ring, away from the players and never on a dark segment (result in `spot`). */
let ringState: NharosState | null = null;
function ringPlace(w: World, _k: number, _n: number): boolean {
  const c = centerOf(w);
  const cx = c.x;
  const cy = c.y;
  for (let tries = 0; tries < 10; tries++) {
    const a = w.rng.ai.next() * TAU;
    if (ringState && ringState.deadSegments.includes(segmentOf(a))) continue;
    const x = cx + Math.cos(a) * RING_MID;
    const y = cy + Math.sin(a) * RING_MID;
    let free = true;
    for (let i = 0; i < 2; i++) {
      const p = w.playerActor(i);
      if (p && p.alive && dist2(p.x, p.y, x, y) < 36) free = false;
    }
    if (!free) continue;
    spot.x = x;
    spot.y = y;
    return true;
  }
  return false;
}
export function pressOn(w: World, boss: Actor, s: NharosState, atk: EnemyAttackDef): void {
  ringState = s;
  if (atk.audio) w.emit({ t: 'sfx', id: atk.audio });
  callUp(w, boss, atk, ringPlace);
}

// ── Ringbruch ────────────────────────────────────────────────────────────────────────────────────────────────
const SEGMENTS = 8;
/** Segment k is centred on k · 45°, so both stones (west and east) lie in the middle of one. */
export function segmentOf(a: number): number {
  return ((Math.round((a / TAU) * SEGMENTS) % SEGMENTS) + SEGMENTS) % SEGMENTS;
}
export function startCollapse(w: World, s: NharosState, atk: EnemyAttackDef): void {
  if (s.segmentT > 0 || s.segmentWarn > 0) return;
  const c = centerOf(w);
  const spare: number[] = [];
  for (const t of TAGS) {
    const q = w.layout.tags[t];
    if (q) spare.push(segmentOf(Math.atan2(q.y - c.y, q.x - c.x)));
  }
  s.deadSegments.length = 0;
  const free: number[] = [];
  for (let k = 0; k < SEGMENTS; k++) if (!spare.includes(k)) free.push(k);
  w.rng.ai.shuffle(free);
  for (const k of free) {
    if (s.deadSegments.length >= (atk.params.count ?? 2)) break;
    if (s.deadSegments.some((q) => q === (k + 1) % SEGMENTS || k === (q + 1) % SEGMENTS)) continue;
    s.deadSegments.push(k);
  }
  // on opposite sides of the stones the ring would be cut in two: keep both gaps on one arc
  if (s.deadSegments.length > 1 && spare.length === 2 && cutsRing(s.deadSegments[0], s.deadSegments[1], spare[0], spare[1])) s.deadSegments.length = 1;
  s.segmentWarn = atk.windup;
  if (atk.audio) w.emit({ t: 'sfx', id: atk.audio });
  for (const k of s.deadSegments) {
    // an arc made of short rectangles from the disc to the rim
    for (let q = -2; q <= 2; q++) {
      const a = (k * TAU) / SEGMENTS + (q * TAU) / SEGMENTS / 5;
      w.telegraph({ k: 'rect', len: RIM - DISC_R, width: 3.4 }, c.x + Math.cos(a) * DISC_R, c.y + Math.sin(a) * DISC_R, a, atk.windup, true, undefined, 'hazard');
    }
  }
}
/** Do gaps in segments a and b leave no way between the stones? */
function cutsRing(a: number, b: number, s0: number, s1: number): boolean {
  const between = (k: number): boolean => (((k - s0) % SEGMENTS) + SEGMENTS) % SEGMENTS < (((s1 - s0) % SEGMENTS) + SEGMENTS) % SEGMENTS;
  return between(a) !== between(b);
}
function paint(w: World, s: NharosState, tile: number): void {
  const c = centerOf(w);
  const cx = c.x;
  const cy = c.y;
  for (let y = 0; y < w.layout.h; y++) {
    for (let x = 0; x < w.layout.w; x++) {
      const d = Math.sqrt(dist2(x + 0.5, y + 0.5, cx, cy));
      if (d < DISC_R || d > RIM || !s.deadSegments.includes(segmentOf(Math.atan2(y + 0.5 - cy, x + 0.5 - cx)))) continue;
      const t = w.tile(x + 0.5, y + 0.5);
      if (tile === Tile.Pit ? t === Tile.Wall || t === Tile.Void : t !== Tile.Pit) continue;
      w.setTile(x, y, tile);
    }
  }
}
function stepCollapse(w: World, boss: Actor, s: NharosState, atk: EnemyAttackDef, dt: number): void {
  if (s.segmentWarn > 0) {
    s.segmentWarn -= dt;
    if (s.segmentWarn > 0) return;
    s.segmentWarn = 0;
    s.segmentT = atk.params.duration ?? 6;
    const c = centerOf(w);
    const cx = c.x;
    const cy = c.y;
    paint(w, s, Tile.Pit);
    for (let i = 0; i < w.actors.length; i++) {
      const a = w.actors[i];
      if (!a.alive || a.boss || !s.deadSegments.includes(segmentOf(Math.atan2(a.y - cy, a.x - cx)))) continue;
      const f = nearestRing(w, s, a.x, a.y);
      const x = f.x;
      const y = f.y;
      if (a.player && !a.downed && a.invulnT <= 0) roomSpell(w, boss, a, strength(boss, atk), 'shadow', atk.id);
      teleportActor(w, a, x, y);
    }
    return;
  }
  if (s.segmentT <= 0) return;
  s.segmentT -= dt;
  if (s.segmentT > 0) return;
  paint(w, s, Tile.FloorAlt);
  s.deadSegments.length = 0;
}

// ── the bar ──────────────────────────────────────────────────────────────────────────────────────────────────
export interface GateAttacks {
  call: EnemyAttackDef;
  collapse: EnemyAttackDef;
}
export function stepGate(w: World, boss: Actor, s: NharosState, atk: GateAttacks, dt: number): void {
  stepFloor(w, s, dt);
  if (s.won) return;
  boss.invulnT = Math.max(boss.invulnT, 1);
  boss.targetable = false;
  if (s.floorT >= 0 || !bindStones(w)) return;
  for (let i = 0; i < 2; i++) {
    if (s.goneT[i] <= 0) continue;
    s.goneT[i] -= dt;
    const a = w.playerActor(i);
    if (a) {
      a.x = s.pinX[i];
      a.y = s.pinY[i];
      a.targetable = false;
    }
    if (s.goneT[i] <= 0) returnToRing(w, s, i);
  }
  s.lossT -= dt;
  if (s.lossT <= 0) {
    s.lossT += 1;
    s.lossUsed[0] = s.lossUsed[1] = 0;
  }
  stepStones(w, s, dt);
  stepCall(w, boss, s, atk.call, dt);
  stepCollapse(w, boss, s, atk.collapse, dt);
  if (s.held[0] && s.held[1]) {
    const before = Math.floor(s.bar * LATCHES);
    s.bar = Math.min(1, s.bar + dt / HOLD);
    if (Math.floor(s.bar * LATCHES) > before && s.bar < 1) {
      w.emit({ t: 'shake', amount: 0.3, dur: 0.4 });
      say(w, 'Ein Riegel fällt', 'So weit geht die Tür nicht mehr auf', 'success');
    }
  } else if (s.bar < 1) slip(s, (diffOrder(w) >= 2 ? DECAY_HARD : DECAY) * dt);
  setBossSpecial(w, s.bar, 'Die Tür halten');
  // his own bar drains with it: what is left of him is what still has to be held
  boss.hp = Math.max(1, boss.maxHp * 0.12 * (1 - 0.98 * s.bar));
  if (s.bar < 1) {
    s.resonanceAsked = false;
    return;
  }
  if (w.ngPlus && !resonated(w, s)) return;
  s.won = true;
  gateEnd(w, s);
  for (let i = w.actors.length - 1; i >= 0; i--) {
    const a = w.actors[i];
    if (a.team !== TEAM_ENEMY || a === boss || !a.alive) continue;
    w.vfx('burst_holy', a.x, a.y, 0, 1.5);
    w.despawnActor(a);
  }
  boss.invulnT = 0;
  boss.hpFloor = 0;
  killActor(w, boss, null);
}
/** Ewige Finsternis: the door only closes with a resonance (alone: with the own soul act). */
function resonated(w: World, s: NharosState): boolean {
  if (!s.resonanceAsked) {
    s.resonanceAsked = true;
    s.hurtAt[0] = s.hurtAt[1] = -1;
    s.lossT = 1;
    mechState(w.getActor(s.bossId) as Actor, 'fi_tuer_halten').t = w.time;
    // the act must not fail for want of energy
    if (w.soulEnergy < w.soulEnergyMax) w.addSoulEnergy(w.soulEnergyMax - w.soulEnergy);
    say(w, 'Jetzt', w.playerCount() > 1 ? 'Beide Seelenakte – gemeinsam' : 'Euer Seelenakt', 'phase');
  }
  const since = mechState(w.getActor(s.bossId) as Actor, 'fi_tuer_halten').t;
  for (let i = 0; i < 2; i++) {
    const p = w.players[i];
    if (!p) continue;
    if (p.lastResonanceT > since) return true;
    if (alone(w) && p.lastSoulActT > since) return true;
  }
  return false;
}
