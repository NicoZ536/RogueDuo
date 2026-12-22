/**
 * Hazard scripts of the Aschelande (docs/regions/aschelande.md, section d):
 *   al_lava             one room-wide instance per room: Tile.Lava (enter hit + ticks, fireproof enemies wade through),
 *                       Tile.Cracked breaks into lava, water / frost quench fire zones, prop hp follow the room level
 *   al_geysir           'eruption' cycle; instances with phase −1 are fired by the Schlackenbestie's mechanic
 *   al_brechende_bruecke  bridge in segments: cracks under a step, falls into the lava, cools down again
 *   al_fire_spread      ember nest whose fire creeps outwards in patches (Zone entities: what you see is what burns)
 * State lives in HazardRuntime / typed arrays; nothing is allocated per tick (new patches are pooled zones).
 */
import { Tile } from '../../api';
import { removeZone, spawnZone } from '../../abilities/zones';
import { DB } from '../../../data/registry';
import { EntKind } from '../../api';
import { TEAM_ENEMY, TEAM_PLAYER, type Actor, type Zone } from '../../core/entities';
import type { World } from '../../core/world';
import { enemyHpLevelMul } from '../../enemies/scaling';
import { teleportActor } from '../../core/collision';
import { hazardStrike } from '../../world/hazard_scripts';
import { cellsOf } from '../../world/hazard_util';
import { registerHazardScript, type HazardRuntime } from '../../world/hazards';
import { REGION_ID, dist2, hasTag } from './util';

const CHECK = 0.1;
const scratch: Actor[] = [];

function dashing(a: Actor): boolean {
  return a.player !== null && a.player.dashT > 0;
}

// ── al_lava ──────────────────────────────────────────────────────────────────

interface LavaData {
  /** actor id → sim time of its next lava tick */
  burning: Map<number, number>;
  /** cell → seconds until the crust breaks */
  cracking: Map<number, number>;
  quenchT: number;
}
const CRUST_DELAY = 0.9;

function lavaTouch(w: World, h: HazardRuntime, d: LavaData): void {
  const p = h.def.params;
  const l = w.layout;
  const tick = p.tick ?? 0.5;
  const enter = (p.enterDmg ?? 0.9) / Math.max(0.01, p.dmg ?? 0.45);
  for (let i = 0; i < w.actors.length; i++) {
    const a = w.actors[i];
    if (!a.alive || a.flying || a.z > 0.2 || dashing(a)) continue;
    const cx = Math.floor(a.x);
    const cy = Math.floor(a.y);
    if (cx < 0 || cy < 0 || cx >= l.w || cy >= l.h) continue;
    const cell = cy * l.w + cx;
    const t = l.tiles[cell];
    if (t !== Tile.Lava) {
      if (d.burning.size > 0) d.burning.delete(a.id);
      if (t === Tile.Cracked && a.kind === EntKind.Player && !d.cracking.has(cell)) {
        d.cracking.set(cell, CRUST_DELAY);
        w.vfx('ground_crack_lava', cx + 0.5, cy + 0.5);
        w.telegraph({ k: 'rect', len: 1, width: 1 }, cx, cy + 0.5, 0, CRUST_DELAY, true, undefined, 'hazard');
      }
      continue;
    }
    if (a.boss || (a.team === TEAM_ENEMY && ((p.respectFireproof ?? 1) > 0 && hasTag(a, 'fireproof')))) continue;
    const next = d.burning.get(a.id);
    if (next === undefined) {
      hazardStrike(w, h, a, a.team === TEAM_ENEMY ? 1 : enter);
      d.burning.set(a.id, w.time + tick);
    } else if (w.time >= next) {
      hazardStrike(w, h, a);
      d.burning.set(a.id, next + tick);
    }
  }
}

function quenches(z: Zone): boolean {
  return z.tags.includes('water') || z.tags.includes('ice_field');
}
/** Water and frost put out fire zones they touch (trails, oil fires, ember patches). */
function quenchZones(w: World): void {
  for (let i = 0; i < w.zones.length; i++) {
    const q = w.zones[i];
    if (!q.active || !quenches(q)) continue;
    for (let k = 0; k < w.zones.length; k++) {
      const f = w.zones[k];
      if (!f.active || f.team !== TEAM_ENEMY || !f.tags.includes('fire_field')) continue;
      const r = q.radius + f.radius * 0.5;
      if (dist2(q.x, q.y, f.x, f.y) > r * r) continue;
      w.vfx('burst_water', f.x, f.y, 0, f.radius);
      removeZone(w, f);
    }
  }
}

registerHazardScript('al_lava', {
  init(w, h) {
    h.data = { burning: new Map(), cracking: new Map(), quenchT: 0 } satisfies LavaData;
    w.room.ownGround = true;
    // kegs stay a one-hit affair and heaps a three-hit one on every level
    const mul = enemyHpLevelMul(w.enemyLevel);
    for (const p of w.props) if (p.def.region === REGION_ID) p.hp = p.maxHp = p.maxHp * mul;
  },
  step(w, h, dt) {
    const d = h.data as LavaData;
    if (d.cracking.size > 0) {
      const l = w.layout;
      for (const [cell, t] of d.cracking) {
        if (t > dt) d.cracking.set(cell, t - dt);
        else {
          d.cracking.delete(cell);
          if (l.tiles[cell] === Tile.Cracked) w.setTile(cell % l.w, (cell / l.w) | 0, Tile.Lava);
        }
      }
    }
    h.acc += dt;
    if (h.acc < CHECK) return;
    h.acc -= CHECK;
    lavaTouch(w, h, d);
    d.quenchT -= CHECK;
    if (d.quenchT > 0) return;
    d.quenchT = 0.25;
    quenchZones(w);
  },
});

// ── al_geysir ────────────────────────────────────────────────────────────────

const G_IDLE = 0;
const G_WARN = 1;
export const GEYSER_ACTIVE = 2;

/** Is this geyser fired by a boss mechanic instead of its own clock? */
export function geyserControlled(h: HazardRuntime): boolean {
  return h.inst.phase === -1;
}
/** Start the warning of a geyser now (no effect while it is already warning or erupting). */
export function triggerGeyser(w: World, h: HazardRuntime): boolean {
  if (h.state !== G_IDLE) return false;
  const warn = h.def.params.warn ?? 1.2;
  h.state = G_WARN;
  h.t = 0;
  w.telegraph({ k: 'circle', r: h.inst.r }, h.inst.x, h.inst.y, 0, warn, true, undefined, 'hazard');
  w.emit({ t: 'hazard', id: h.inst.id, state: 'warn', dur: warn });
  return true;
}
registerHazardScript('al_geysir', {
  init(_w, h) {
    h.state = G_IDLE;
    if (geyserControlled(h)) h.t = 0;
  },
  step(w, h, dt) {
    const p = h.def.params;
    const warn = p.warn ?? 1.2;
    const active = p.active ?? 0.4;
    h.t += dt;
    if (h.state === G_IDLE) {
      if (geyserControlled(h) || h.t < Math.max(0.1, (p.period ?? 3.5) - warn - active)) return;
      triggerGeyser(w, h);
    } else if (h.state === G_WARN) {
      if (h.t < warn) return;
      h.state = GEYSER_ACTIVE;
      h.t = 0;
      w.emit({ t: 'hazard', id: h.inst.id, state: 'on', dur: active });
      w.vfx('explosion_lava', h.inst.x, h.inst.y, 0, h.inst.r);
      const n = w.queryTargets(h.inst.x, h.inst.y, h.inst.r, h.def.affectsEnemies ? -1 : TEAM_PLAYER, scratch);
      for (let i = 0; i < n; i++) {
        const a = scratch[i];
        // the warden's armour is a matter of its own mechanic (al_geysir_panzerbruch)
        if (a.flying || a.miniboss || dashing(a)) continue;
        hazardStrike(w, h, a);
      }
    } else {
      if (h.t < active) return;
      h.state = G_IDLE;
      h.t = 0;
      w.emit({ t: 'hazard', id: h.inst.id, state: 'off' });
    }
  },
});

// ── al_brechende_bruecke ─────────────────────────────────────────────────────

interface Segment {
  cells: number[];
  x: number;
  y: number;
  len: number;
  width: number;
  rot: number;
  /** 0 whole, 1 cracking, 2 gone, 3 gone and about to return */
  state: number;
  t: number;
}
interface BridgeData {
  segs: Segment[];
  /** last solid ground per player: x0, y0, x1, y1 */
  safe: Float64Array;
}

/** Split the Bridge cells of the hazard's rectangle into slabs of `segment` metres along its long side. */
function segments(w: World, h: HazardRuntime): Segment[] {
  const l = w.layout;
  const cells = cellsOf(w, h, (t) => t === Tile.Bridge);
  const along = h.inst.r >= (h.inst.h ?? h.inst.r); // rect: r = half width (x), h = half height (y)
  const size = Math.max(1, Math.round(h.def.params.segment ?? 2));
  const start = Math.floor(along ? h.inst.x - h.inst.r : h.inst.y - (h.inst.h ?? h.inst.r));
  const by = new Map<number, number[]>();
  for (const c of cells) {
    const k = Math.floor(((along ? c % l.w : (c / l.w) | 0) - start) / size);
    const list = by.get(k);
    if (list) list.push(c);
    else by.set(k, [c]);
  }
  const out: Segment[] = [];
  for (const k of [...by.keys()].sort((a, b) => a - b)) {
    const list = by.get(k) as number[];
    let x0 = Infinity;
    let x1 = 0;
    let y0 = Infinity;
    let y1 = 0;
    for (const c of list) {
      x0 = Math.min(x0, c % l.w);
      x1 = Math.max(x1, (c % l.w) + 1);
      y0 = Math.min(y0, (c / l.w) | 0);
      y1 = Math.max(y1, ((c / l.w) | 0) + 1);
    }
    out.push({ cells: list, x: x0, y: (y0 + y1) / 2, len: x1 - x0, width: y1 - y0, rot: 0, state: 0, t: 0 });
  }
  return out;
}

/** Both plates of a puzzle room pressed: the slabs hold (docs: "die Platten halten eine Brücke starr"). */
function rigid(w: World): boolean {
  let down = 0;
  for (let i = 0; i < w.interactables.length; i++) {
    const it = w.interactables[i];
    if (it.active && it.on && (it.tag === 'plate1' || it.tag === 'plate2')) down++;
  }
  return down >= 2;
}

function dropSegment(w: World, h: HazardRuntime, d: BridgeData, s: Segment): void {
  const p = h.def.params;
  const lw = w.layout.w;
  s.state = 2;
  s.t = p.respawn ?? 8;
  for (let i = 0; i < 2; i++) {
    const pl = w.players[i];
    if (!pl || !pl.actor.alive || dashing(pl.actor) || pl.actor.flying) continue;
    const a = pl.actor;
    if (s.cells.indexOf(Math.floor(a.y) * lw + Math.floor(a.x)) < 0) continue;
    hazardStrike(w, h, a);
    if ((p.resetToSafe ?? 1) > 0) {
      teleportActor(w, a, d.safe[i * 2], d.safe[i * 2 + 1]);
      if (a.invulnT < (p.resetInvuln ?? 1)) a.invulnT = p.resetInvuln ?? 1;
    }
  }
  for (const c of s.cells) w.setTile(c % lw, (c / lw) | 0, Tile.Lava);
  w.vfx('ground_crack_lava', s.x + s.len / 2, s.y, 0, 2);
  w.emit({ t: 'hazard', id: h.inst.id, state: 'on' });
}

registerHazardScript('al_brechende_bruecke', {
  init(w, h) {
    const safe = new Float64Array(4);
    for (let i = 0; i < 2; i++) {
      const s = w.layout.spawns[i] ?? w.layout.spawns[0];
      safe[i * 2] = s.x;
      safe[i * 2 + 1] = s.y;
    }
    h.data = { segs: segments(w, h), safe } satisfies BridgeData;
  },
  step(w, h, dt) {
    const d = h.data as BridgeData;
    if (!d || d.segs.length === 0) return;
    const p = h.def.params;
    const l = w.layout;
    for (let k = 0; k < d.segs.length; k++) {
      const s = d.segs[k];
      if (s.state === 0) continue;
      s.t -= dt;
      if (s.state === 1) {
        if (s.t <= 0) dropSegment(w, h, d, s);
      } else if (s.state === 2) {
        if (s.t > (p.respawnWarn ?? 1)) continue;
        s.state = 3;
        w.telegraph({ k: 'rect', len: s.len, width: s.width }, s.x, s.y, 0, Math.max(0.1, s.t), false, undefined, 'hazard');
      } else if (s.t <= 0) {
        s.state = 0;
        for (const c of s.cells) w.setTile(c % l.w, (c / l.w) | 0, Tile.Bridge);
        w.emit({ t: 'hazard', id: h.inst.id, state: 'off' });
      }
    }
    h.acc += dt;
    if (h.acc < 0.05) return;
    h.acc = 0;
    let hold = -1;
    for (let i = 0; i < w.actors.length; i++) {
      const a = w.actors[i];
      if (!a.alive || a.flying || a.z > 0.2) continue;
      const heavy = a.team === TEAM_ENEMY && (p.heavyInstant ?? 1) > 0 && hasTag(a, 'heavy');
      if (!heavy && (!a.player || !a.player.up || dashing(a))) continue;
      const cell = Math.floor(a.y) * l.w + Math.floor(a.x);
      const t = l.tiles[cell];
      if (!heavy && (t === Tile.Floor || t === Tile.FloorAlt)) {
        const pi = a.ownerPlayer;
        d.safe[pi * 2] = a.x;
        d.safe[pi * 2 + 1] = a.y;
        continue;
      }
      if (t !== Tile.Bridge) continue;
      for (let k = 0; k < d.segs.length; k++) {
        const s = d.segs[k];
        if (s.cells.indexOf(cell) < 0) continue;
        if (heavy) {
          if (s.state <= 1) dropSegment(w, h, d, s);
        } else if (s.state === 0) {
          if (hold < 0) hold = rigid(w) ? 1 : 0;
          if (hold === 1) break;
          s.state = 1;
          s.t = p.delay ?? 1.5;
          w.telegraph({ k: 'rect', len: s.len, width: s.width }, s.x, s.y, 0, s.t, true, undefined, 'hazard');
          w.emit({ t: 'hazard', id: h.inst.id, state: 'warn', dur: s.t });
        }
        break;
      }
    }
  },
});

// ── al_fire_spread ───────────────────────────────────────────────────────────

const MAX_PATCHES = 7;
/** ZoneDef of one burning patch. */
export const PATCH_ZONE = 'al_glutfeld';
interface FireData {
  /** Zone entity ids of the burning patches (0 = free slot). */
  ids: Int32Array;
  /** Announced next patch: seconds until it catches fire (≤ 0 = none), position. */
  soon: number;
  nx: number;
  ny: number;
  /** Seconds until a quenched nest may burn again. */
  cool: number;
  scanT: number;
}

function patch(w: World, id: number): Zone | null {
  if (id === 0) return null;
  for (let i = 0; i < w.zones.length; i++) if (w.zones[i].id === id && w.zones[i].active) return w.zones[i];
  return null;
}
function ignite(w: World, h: HazardRuntime, d: FireData, x: number, y: number): void {
  const def = DB.zones.find(PATCH_ZONE);
  if (!def) return;
  for (let k = 0; k < d.ids.length; k++) {
    if (d.ids[k] !== 0) continue;
    const z = spawnZone(w, def, null, x, y);
    z.team = TEAM_ENEMY;
    z.amount = -1;
    d.ids[k] = z.id;
    return;
  }
  void h;
}
/** Announce the next patch next to a burning one: open floor inside the nest's reach, away from other patches. */
function plan(w: World, h: HazardRuntime, d: FireData): boolean {
  const rng = w.rng.world;
  const l = w.layout;
  const max = h.def.params.maxRadius ?? 5;
  let from: Zone | null = null;
  let n = 0;
  for (let k = 0; k < d.ids.length; k++) {
    const z = patch(w, d.ids[k]);
    if (z && rng.next() < 1 / ++n) from = z;
  }
  if (!from || n >= d.ids.length) return false;
  for (let t = 0; t < 6; t++) {
    const a = rng.next() * Math.PI * 2;
    const x = from.x + Math.cos(a) * 1.8;
    const y = from.y + Math.sin(a) * 1.8;
    if (dist2(x, y, h.inst.x, h.inst.y) > max * max) continue;
    const c = w.tile(x, y);
    if (c !== Tile.Floor && c !== Tile.FloorAlt) continue;
    if (w.shotBlocked(x, y)) continue;
    let free = true;
    for (let k = 0; k < d.ids.length && free; k++) {
      const z = patch(w, d.ids[k]);
      if (z && dist2(z.x, z.y, x, y) < 1.9) free = false;
    }
    // embers never creep onto doors and stations
    for (let i = 0; i < w.interactables.length && free; i++) if (w.interactables[i].active && dist2(w.interactables[i].x, w.interactables[i].y, x, y) < 6) free = false;
    if (!free) continue;
    d.nx = x;
    d.ny = y;
    d.soon = 1;
    w.telegraph({ k: 'circle', r: DB.zones.find(PATCH_ZONE)?.radius ?? 1.2 }, x, y, 0, 1, true, undefined, 'hazard');
    return true;
  }
  void l;
  return false;
}

/** Element of whatever the players (or fire of anybody) bring to the point: 1 = quenches, 2 = ignites, 0 = nothing. */
function touchedBy(w: World, x: number, y: number, r: number): number {
  for (let i = 0; i < w.zones.length; i++) {
    const z = w.zones[i];
    if (!z.active || dist2(z.x, z.y, x, y) > (z.radius + r) * (z.radius + r)) continue;
    if (quenches(z)) return 1;
    if (z.team === TEAM_PLAYER && z.tags.includes('fire')) return 2;
  }
  for (let i = 0; i < w.projectiles.length; i++) {
    const p = w.projectiles[i];
    if (!p.active || dist2(p.x, p.y, x, y) > r * r) continue;
    if (p.dtype === 'frost' && p.team === TEAM_PLAYER) return 1;
    if (p.dtype === 'fire') return 2;
  }
  return w.tile(x, y) === Tile.Water ? 1 : 0;
}

registerHazardScript('al_fire_spread', {
  init(w, h) {
    const d: FireData = { ids: new Int32Array(MAX_PATCHES), soon: 0, nx: 0, ny: 0, cool: 0, scanT: 0 };
    h.data = d;
    h.t = 0;
    h.n[0] = 1; // speed of the spread (modifier al_mod_glutregen)
    ignite(w, h, d, h.inst.x, h.inst.y);
  },
  step(w, h, dt) {
    const d = h.data as FireData;
    const p = h.def.params;
    // burn whoever stands in any patch (once per tick, however many patches overlap)
    h.acc += dt;
    if (h.acc >= (p.tick ?? 1)) {
      h.acc -= p.tick ?? 1;
      for (let i = 0; i < w.actors.length; i++) {
        const a = w.actors[i];
        if (!a.alive || !a.targetable || a.flying || a.z > 0.3 || dashing(a) || dist2(a.x, a.y, h.inst.x, h.inst.y) > 64) continue;
        if (a.team === TEAM_ENEMY && (p.respectFireproof ?? 1) > 0 && hasTag(a, 'fireproof')) continue;
        for (let k = 0; k < d.ids.length; k++) {
          const z = patch(w, d.ids[k]);
          if (!z || dist2(z.x, z.y, a.x, a.y) > (z.radius + a.radius * 0.5) * (z.radius + a.radius * 0.5)) continue;
          hazardStrike(w, h, a);
          break;
        }
      }
    }
    d.scanT -= dt;
    if (d.scanT <= 0) {
      d.scanT = 0.15;
      let burning = 0;
      for (let k = 0; k < d.ids.length; k++) {
        if (d.ids[k] === 0) continue;
        const z = patch(w, d.ids[k]);
        if (!z) {
          d.ids[k] = 0; // put out by water or frost (al_lava / a zone touching it)
          d.cool = Math.max(d.cool, p.regrow ?? 10);
          continue;
        }
        z.life = z.dur; // burns until it is put out
        if (touchedBy(w, z.x, z.y, z.radius) === 1) {
          w.vfx('burst_water', z.x, z.y, 0, z.radius);
          removeZone(w, z);
          d.ids[k] = 0;
          d.cool = p.regrow ?? 10;
        } else burning++;
      }
      if (burning === 0 && (d.cool <= 0 || ((p.igniteByFire ?? 1) > 0 && touchedBy(w, h.inst.x, h.inst.y, p.quenchRadius ?? 2) === 2))) {
        ignite(w, h, d, h.inst.x, h.inst.y);
        d.cool = 0;
      }
    }
    if (d.cool > 0) d.cool -= dt;
    if (d.soon > 0) {
      d.soon -= dt;
      if (d.soon <= 0) ignite(w, h, d, d.nx, d.ny);
      return;
    }
    if (w.run.phase !== 'combat' || d.cool > 0) return;
    h.t += dt * h.n[0];
    if (h.t < (p.spreadInterval ?? 4)) return;
    h.t = 0;
    plan(w, h, d);
  },
});
