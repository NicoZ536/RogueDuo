/**
 * Generic hazard script library. Region hazards are (mostly) data: a HazardDef picks one of these scripts and
 * tunes it through `params`. Shared parameter vocabulary (all optional):
 *
 *   dmgPctMaxHp | pctMaxHp   damage per hit as a fraction of the victim's max hp (bosses 1/10)
 *   dmg                      damage per hit in multiples of a standard enemy hit of the room level
 *   flat                     flat damage (scaled with the room's enemy level)
 *   enemyPctMaxHp            damage to enemies instead of the above (only with HazardDef.affectsEnemies)
 *   statusDuration, statusStacks, statusChance      for HazardDef.status
 *   tick | interval          seconds between hits while something is active
 *   period, warn, active     cycle lengths (seconds); `warn` is the telegraph time
 *
 * Scripts here: eruption, periodic_zone, current, quicksand, snare, darkness, cloud, teleporter, gravity_well,
 * electrified_water, random_strike. Ground-changing ones (collapse, tile_toggle, shifting_walls, freezing,
 * slippery) live in ./hazard_tiles.ts, 'damage_zone' / 'periodic' in ./hazards.ts.
 * Full parameter lists: docs/WORLD_GUIDE.md.
 *
 * State lives in HazardRuntime (t, state, acc, n[0..3], data). Nothing is allocated per tick.
 */
import type { StatMod } from '../../data/types';
import { STATUS_IDS } from '../../shared/ids';
import { Tile } from '../api';
import { addBuff } from '../combat/buffs';
import { applyStatus, hasStatus } from '../combat/status';
import { moveActor, pullTowards, teleportActor } from '../core/collision';
import { TEAM_ENEMY, TEAM_PLAYER, type Actor } from '../core/entities';
import type { World } from '../core/world';
import { tileBlocksMove } from '../movement';
import { hazardStrike, strikeAll, telegraphShape } from './hazard_util';
import { actorsInHazard, hazardContains, registerHazardScript, type HazardRuntime, type HazardScript } from './hazards';

export { hazardStrike } from './hazard_util';

const inside: Actor[] = [];

// ── eruption: delayed burst with telegraph (geysers, poison blossoms) ────────
// params: period, warn, active, tick (optional re-hit interval while active)
const ERUPTION: HazardScript = {
  step(w, h, dt) {
    const p = h.def.params;
    const period = p.period ?? 5;
    const warn = p.warn ?? 1;
    const active = p.active ?? 0.4;
    const idle = Math.max(0.1, period - warn - active);
    h.t += dt;
    if (h.state === 0) {
      if (h.t < idle) return;
      h.t -= idle;
      h.state = 1;
      telegraphShape(w, h, warn);
      w.emit({ t: 'hazard', id: h.inst.id, state: 'warn', dur: warn });
    } else if (h.state === 1) {
      if (h.t < warn) return;
      h.t -= warn;
      h.state = 2;
      h.acc = 0;
      w.emit({ t: 'hazard', id: h.inst.id, state: 'on', dur: active });
      strikeAll(w, h);
    } else {
      if (p.tick) {
        h.acc += dt;
        if (h.acc >= p.tick) {
          h.acc -= p.tick;
          strikeAll(w, h);
        }
      }
      if (h.t < active) return;
      h.t -= active;
      h.state = 0;
      w.emit({ t: 'hazard', id: h.inst.id, state: 'off' });
    }
  },
};
registerHazardScript('eruption', ERUPTION);

// ── periodic_zone: permanent damage area ─────────────────────────────────────
// params: tick, enterDmg (multiplier for the first hit after entering), + shared damage / status vocabulary;
// with `period` it pulses like 'eruption' (period, warn, active) instead of hurting all the time
registerHazardScript('periodic_zone', {
  step(w, h, dt) {
    if (h.def.params.period) {
      ERUPTION.step(w, h, dt);
      return;
    }
    h.acc += dt;
    const tick = h.def.params.tick ?? h.def.params.interval ?? 0.5;
    if (h.acc < tick) return;
    h.acc -= tick;
    const n = strikeAll(w, h, h.state === 0 && h.def.params.enterDmg ? h.def.params.enterDmg / Math.max(0.01, h.def.params.dmg ?? 1) : 1);
    h.state = n > 0 ? 1 : 0;
  },
});

// ── current: directional push (water currents, wind tunnels, conveyor sand) ──
// params: speed (m/s along HazardInst.dir), dashImmune
registerHazardScript('current', {
  step(w, h, dt) {
    const n = actorsInHazard(w, h, inside);
    if (n === 0) return;
    const p = h.def.params;
    const dir = h.inst.dir ?? 0;
    const step = (p.speed ?? 3) * dt;
    const dx = Math.cos(dir) * step;
    const dy = Math.sin(dir) * step;
    for (let i = 0; i < n; i++) {
      const a = inside[i];
      if (a.kbFactor <= 0 || (a.player && a.player.dashT > 0 && (p.dashImmune ?? 1) > 0)) continue;
      moveActor(w, a, dx * a.kbFactor, dy * a.kbFactor);
    }
  },
});

// ── quicksand: slow + pull towards the centre; core damage or sinking ────────
// params: pull | pullToCentre (m/s), slow (seconds of 'slow' refreshed while inside), tick
//   without sinkTime: damage per tick inside coreRadius
//   with sinkTime:    whoever stays that long sinks in — one hit + HazardDef.status for rootMax seconds; a dash
//                     or leaving the sand starts over. lightThreatMax: enemies up to this threat walk on top
const SLOW = STATUS_IDS.indexOf('slow');
/** Seconds after the root of a swallowed actor during which the sand lets go. */
const SINK_GRACE = 2.5;
registerHazardScript('quicksand', {
  init(_w, h) {
    h.data = new Map<number, number>(); // actor id → seconds in the sand
  },
  step(w, h, dt) {
    const sink = h.data as Map<number, number>;
    const n = actorsInHazard(w, h, inside);
    if (n === 0) {
      if (sink.size > 0) sink.clear();
      return;
    }
    const p = h.def.params;
    h.acc += dt;
    const tick = p.tick ?? 0.5;
    const pulse = h.acc >= tick;
    if (pulse) h.acc -= tick;
    const core = p.coreRadius ?? h.inst.r * 0.35;
    const pull = p.pull ?? p.pullToCentre ?? 1.2;
    const slow = Math.max(1, p.slow ?? 1);
    for (let i = 0; i < n; i++) {
      const a = inside[i];
      if (a.enemyDef && p.lightThreatMax !== undefined && a.enemyDef.threat <= p.lightThreatMax) continue;
      if (a.player && a.player.dashT > 0) {
        sink.delete(a.id);
        continue;
      }
      // whoever has just been swallowed gets a grace period to wade out (no pull, no slow)
      const depth = sink.get(a.id) ?? 0;
      if (depth >= 0) pullTowards(w, a, h.inst.x, h.inst.y, pull * dt);
      if (!pulse) continue;
      if (depth >= 0) applyStatus(w, a, SLOW, 1, slow, null);
      if (p.sinkTime) {
        const t = depth + tick;
        if (t >= p.sinkTime) {
          hazardStrike(w, h, a);
          sink.set(a.id, -(p.rootMax ?? 2) - SINK_GRACE);
        } else sink.set(a.id, t);
        continue;
      }
      const dx = a.x - h.inst.x;
      const dy = a.y - h.inst.y;
      if (dx * dx + dy * dy <= core * core) hazardStrike(w, h, a);
    }
    if (pulse && sink.size > 0) {
      for (const id of sink.keys()) {
        let here = false;
        for (let i = 0; i < n && !here; i++) here = inside[i].id === id;
        if (!here) sink.delete(id);
      }
    }
  },
});

// ── snare: armed trap that grabs whoever is still inside after a short tell ──
// params: delay (tell), rearm
registerHazardScript('snare', {
  step(w, h, dt) {
    const p = h.def.params;
    if (h.state === 0) {
      // armed: poll a few times per second
      h.acc += dt;
      if (h.acc < 0.1) return;
      h.acc = 0;
      if (actorsInHazard(w, h, inside) === 0) return;
      h.state = 1;
      h.t = 0;
      telegraphShape(w, h, p.delay ?? 0.7);
      w.emit({ t: 'hazard', id: h.inst.id, state: 'warn', dur: p.delay ?? 0.7 });
    } else if (h.state === 1) {
      h.t += dt;
      if (h.t < (p.delay ?? 0.7)) return;
      h.state = 2;
      h.t = 0;
      w.emit({ t: 'hazard', id: h.inst.id, state: 'on', dur: 0.4 });
      strikeAll(w, h);
    } else {
      h.t += dt;
      if (h.t < (p.rearm ?? 5)) return;
      h.state = 0;
      h.acc = 0;
      w.emit({ t: 'hazard', id: h.inst.id, state: 'off' });
    }
  },
});

// ── darkness: vision zone; ranged reach is cut while standing inside ─────────
// params: rangeCut (fraction), sight (metres, renderer), interval
const darkStats = new Map<number, StatMod[]>();
function rangeCut(v: number): StatMod[] {
  let s = darkStats.get(v);
  if (!s) {
    s = [{ stat: 'range', op: 'more', value: -v }];
    darkStats.set(v, s);
  }
  return s;
}
registerHazardScript('darkness', {
  init(w, h) {
    w.emit({ t: 'hazard', id: h.inst.id, state: 'on' });
  },
  step(w, h, dt) {
    h.acc += dt;
    const interval = h.def.params.interval ?? 0.25;
    if (h.acc < interval) return;
    h.acc -= interval;
    const n = actorsInHazard(w, h, inside);
    const cut = h.def.params.rangeCut ?? 0;
    for (let i = 0; i < n; i++) {
      const a = inside[i];
      if (cut > 0 && a.team === TEAM_PLAYER) addBuff(a, 'hz_darkness', h.def.name, 'eye:shadow', rangeCut(cut), interval * 2 + 0.05, 1, 1, true);
      if (h.def.status) applyStatus(w, a, STATUS_IDS.indexOf(h.def.status), 1, h.def.params.statusDuration ?? interval * 2, null);
    }
  },
});

// ── cloud: lingering cloud that drifts on a circle around its origin ─────────
// params: tick, drift (m/s), driftRadius. Centre(t) = origin + driftRadius·(cos, sin)(phase + drift/driftRadius·t);
// the renderer reproduces the motion from the same formula with Snapshot.time (FrameView.simTime).
export function cloudCentre(h: HazardRuntime, time: number, out: { x: number; y: number }): void {
  const p = h.def.params;
  const R = p.driftRadius ?? 0;
  if (R <= 0) {
    out.x = h.inst.x;
    out.y = h.inst.y;
    return;
  }
  const ang = (h.inst.phase ?? 0) + ((p.drift ?? 0.5) / R) * time;
  out.x = h.inst.x + Math.cos(ang) * R;
  out.y = h.inst.y + Math.sin(ang) * R;
}
const cloudPos = { x: 0, y: 0 };
registerHazardScript('cloud', {
  init(w, h) {
    h.n[0] = w.time; // the clock of the snapshots
  },
  step(w, h, dt) {
    h.n[0] += dt;
    h.acc += dt;
    const tick = h.def.params.tick ?? 0.75;
    if (h.acc < tick) return;
    h.acc -= tick;
    cloudCentre(h, h.n[0], cloudPos);
    const r = h.inst.r;
    const n = w.queryTargets(cloudPos.x, cloudPos.y, r, h.def.affectsEnemies ? -1 : TEAM_PLAYER, inside);
    for (let i = 0; i < n; i++) if (!inside[i].flying) hazardStrike(w, h, inside[i]);
  },
});

// ── teleporter: pairs (instances of the same def are paired in layout order) ─
// params: radius (trigger radius, default inst.r), lockout (seconds per actor), enemiesUse
interface TeleData {
  peer: HazardRuntime | null;
  /** actor id → sim time until which the actor is ignored by this pair */
  lock: Map<number, number>;
}
registerHazardScript('teleporter', {
  init(w, h) {
    let peer: HazardRuntime | null = null;
    let index = 0;
    let self = -1;
    const same: HazardRuntime[] = [];
    for (const o of w.hazards) {
      if (o.def !== h.def) continue;
      if (o === h) self = index;
      same.push(o);
      index++;
    }
    if (self >= 0) peer = same[self ^ 1] ?? null;
    // share one lock map per pair
    const other = peer ? (peer.data as TeleData | undefined) : undefined;
    h.data = { peer, lock: other ? other.lock : new Map<number, number>() } satisfies TeleData;
  },
  step(w, h, dt) {
    const d = h.data as TeleData;
    if (!d || !d.peer) return;
    h.acc += dt;
    if (h.acc < 0.05) return;
    h.acc = 0;
    const p = h.def.params;
    const r = p.radius ?? h.inst.r;
    const n = w.queryTargets(h.inst.x, h.inst.y, r, (p.enemiesUse ?? 0) > 0 ? -1 : TEAM_PLAYER, inside);
    for (let i = 0; i < n; i++) {
      const a = inside[i];
      if (a.boss || (a.kbFactor <= 0 && !a.player)) continue; // builds that nothing can push still use the fields
      const until = d.lock.get(a.id) ?? 0;
      if (w.time < until) continue;
      if (a.team === TEAM_ENEMY && w.rng.world.next() > (p.enemyUseChance ?? 0.5)) {
        d.lock.set(a.id, w.time + (p.lockout ?? 1.5));
        continue;
      }
      d.lock.set(a.id, w.time + (p.lockout ?? 1.5));
      w.vfx('teleport_out', a.x, a.y);
      teleportActor(w, a, d.peer.inst.x, d.peer.inst.y);
      w.vfx('teleport_in', a.x, a.y, undefined, undefined, a.id);
    }
    if (d.lock.size > 64) d.lock.clear();
  },
});

// ── gravity_well: radial pull (force > 0) or push (force < 0), optionally pulsing
// params: force (m/s at the centre, falling off linearly to 0 at the rim), period, active, warn, coreRadius (+ damage at the core)
registerHazardScript('gravity_well', {
  step(w, h, dt) {
    const p = h.def.params;
    const period = p.period ?? 0;
    if (period > 0) {
      const active = p.active ?? period / 2;
      const warn = p.warn ?? 1;
      h.t += dt;
      if (h.state === 0) {
        if (h.t < period - active - warn) return;
        h.t = 0;
        h.state = 1;
        telegraphShape(w, h, warn);
        w.emit({ t: 'hazard', id: h.inst.id, state: 'warn', dur: warn });
        return;
      }
      if (h.state === 1) {
        if (h.t < warn) return;
        h.t = 0;
        h.state = 2;
        w.emit({ t: 'hazard', id: h.inst.id, state: 'on', dur: active });
      } else if (h.t >= active) {
        h.t = 0;
        h.state = 0;
        w.emit({ t: 'hazard', id: h.inst.id, state: 'off' });
        return;
      }
    }
    const n = actorsInHazard(w, h, inside);
    if (n === 0) return;
    const force = p.force ?? 3;
    h.acc += dt;
    const tick = p.tick ?? 0.5;
    const pulse = h.acc >= tick;
    if (pulse) h.acc -= tick;
    const core = p.coreRadius ?? 0;
    for (let i = 0; i < n; i++) {
      const a = inside[i];
      if (a.boss || (a.player && a.player.dashT > 0)) continue;
      const dx = h.inst.x - a.x;
      const dy = h.inst.y - a.y;
      const dist = Math.sqrt(dx * dx + dy * dy);
      const k = Math.max(0, 1 - dist / Math.max(0.1, h.inst.r));
      if (force > 0) pullTowards(w, a, h.inst.x, h.inst.y, force * k * dt);
      else if (dist > 0.05) moveActor(w, a, (-dx / dist) * -force * (0.3 + k) * dt * a.kbFactor, (-dy / dist) * -force * (0.3 + k) * dt * a.kbFactor);
      if (pulse && core > 0 && dist <= core) hazardStrike(w, h, a);
    }
  },
});

// ── electrified_water: Water cells inside the area carry current in pulses ───
// params: period, warn, active, tick, wetBonus (extra damage fraction against 'wet' targets)
registerHazardScript('electrified_water', {
  step(w, h, dt) {
    const p = h.def.params;
    const warn = p.warn ?? 1.5;
    const active = p.active ?? 1;
    const idle = Math.max(0.2, (p.period ?? 6) - warn - active);
    h.t += dt;
    if (h.state === 0) {
      if (h.t < idle) return;
      h.t = 0;
      h.state = 1;
      w.emit({ t: 'hazard', id: h.inst.id, state: 'warn', dur: warn });
      return;
    }
    if (h.state === 1) {
      if (h.t < warn) return;
      h.t = 0;
      h.state = 2;
      h.acc = p.tick ?? 0.5;
      w.emit({ t: 'hazard', id: h.inst.id, state: 'on', dur: active });
    }
    h.acc += dt;
    const tick = p.tick ?? 0.5;
    if (h.acc >= tick) {
      h.acc -= tick;
      const l = w.layout;
      const n = actorsInHazard(w, h, inside);
      for (let i = 0; i < n; i++) {
        const a = inside[i];
        if (l.tiles[Math.floor(a.y) * l.w + Math.floor(a.x)] !== Tile.Water) continue;
        hazardStrike(w, h, a, 1 + (hasStatus(a, 'wet') ? (p.wetBonus ?? 0.5) : 0));
      }
    }
    if (h.t >= active) {
      h.t = 0;
      h.state = 0;
      w.emit({ t: 'hazard', id: h.inst.id, state: 'off' });
    }
  },
});

// ── random_strike: telegraphed strikes at random points (ember rain, lightning, falling rocks, cracks)
// params: interval (minus intervalPerEnemy per living enemy, at least minInterval), count, countCoop, radius, warn,
//   nearPlayers | aimAtPlayerChance (probability to aim near a player), nearRadius
//   shape 1 = a crack: rectangle length × width through the point in a random direction
// The hazard area limits where strikes land; an instance with r <= 0 covers the whole room.
const STRIKE_SLOTS = 6;
interface StrikeData {
  x: Float32Array;
  y: Float32Array;
  dir: Float32Array;
  t: Float32Array;
}
export function strikeAt(w: World, h: HazardRuntime, x: number, y: number, dir = 0): boolean {
  const d = h.data as StrikeData;
  const p = h.def.params;
  for (let k = 0; k < STRIKE_SLOTS; k++) {
    if (d.t[k] > 0) continue;
    const warn = p.warn ?? 1;
    d.x[k] = x;
    d.y[k] = y;
    d.dir[k] = dir;
    d.t[k] = warn;
    if (p.shape === 1) {
      const len = p.length ?? 10;
      w.telegraph({ k: 'rect', len, width: p.width ?? 1.4 }, x - Math.cos(dir) * len * 0.5, y - Math.sin(dir) * len * 0.5, dir, warn, true, undefined, 'hazard');
    } else w.telegraph({ k: 'circle', r: p.radius ?? 1.2 }, x, y, 0, warn, true, undefined, 'hazard');
    return true;
  }
  return false;
}
function landStrike(w: World, h: HazardRuntime, x: number, y: number, dir: number): void {
  const p = h.def.params;
  const line = p.shape === 1;
  const half = (p.length ?? 10) / 2;
  const side = (p.width ?? 1.4) / 2;
  const radius = line ? half + side : (p.radius ?? 1.2);
  w.vfx(h.def.visual, x, y, line ? dir : undefined, line ? half : radius);
  const n = w.queryTargets(x, y, radius, h.def.affectsEnemies ? -1 : TEAM_PLAYER, inside);
  const c = Math.cos(dir);
  const s = Math.sin(dir);
  for (let i = 0; i < n; i++) {
    const a = inside[i];
    if (a.flying) continue;
    if (line) {
      const dx = a.x - x;
      const dy = a.y - y;
      if (Math.abs(dx * c + dy * s) > half + a.radius || Math.abs(-dx * s + dy * c) > side + a.radius * 0.5) continue;
    }
    hazardStrike(w, h, a);
  }
}
registerHazardScript('random_strike', {
  init(_w, h) {
    h.data = { x: new Float32Array(STRIKE_SLOTS), y: new Float32Array(STRIKE_SLOTS), dir: new Float32Array(STRIKE_SLOTS), t: new Float32Array(STRIKE_SLOTS) } satisfies StrikeData;
    h.acc = -(h.inst.phase ?? 0);
  },
  step(w, h, dt) {
    const d = h.data as StrikeData;
    const p = h.def.params;
    // resolve pending strikes
    for (let k = 0; k < STRIKE_SLOTS; k++) {
      if (d.t[k] <= 0) continue;
      d.t[k] -= dt;
      if (d.t[k] > 0) continue;
      d.t[k] = 0;
      landStrike(w, h, d.x[k], d.y[k], d.dir[k]);
    }
    if (w.run.phase !== 'combat' && (p.always ?? 0) <= 0) return;
    h.acc += dt;
    const interval = Math.max(p.minInterval ?? 0.1, (p.interval ?? 2) + (p.intervalPerEnemy ?? 0) * w.enemiesAlive);
    if (h.acc < interval) return;
    h.acc = 0;
    const count = w.playerCount() > 1 ? (p.countCoop ?? p.count ?? 1) : (p.count ?? 1);
    const l = w.layout;
    const rng = w.rng.world;
    for (let c = 0; c < count; c++) {
      let x = 0;
      let y = 0;
      let ok = false;
      for (let tries = 0; tries < 6 && !ok; tries++) {
        const near = rng.next() < (p.nearPlayers ?? p.aimAtPlayerChance ?? 0.5);
        const pl = near ? (w.players[rng.next() < 0.5 ? 0 : 1] ?? w.players[0] ?? w.players[1]) : null;
        if (pl && pl.up) {
          const ang = rng.range(0, Math.PI * 2);
          const dist = rng.range(0, p.nearRadius ?? 5);
          x = pl.actor.x + Math.cos(ang) * dist;
          y = pl.actor.y + Math.sin(ang) * dist;
        } else if (h.inst.r > 0) {
          x = h.inst.x + rng.range(-h.inst.r, h.inst.r);
          y = h.inst.y + rng.range(-(h.inst.h ?? h.inst.r), h.inst.h ?? h.inst.r);
        } else {
          x = rng.range(2, l.w - 2);
          y = rng.range(2, l.h - 2);
        }
        const cx = Math.floor(x);
        const cy = Math.floor(y);
        ok = cx > 0 && cy > 0 && cx < l.w - 1 && cy < l.h - 1 && !tileBlocksMove(l.tiles[cy * l.w + cx], false) && (h.inst.r <= 0 || hazardContains(h.inst, x, y));
      }
      if (ok) strikeAt(w, h, x, y, p.shape === 1 ? rng.range(0, Math.PI) : 0);
    }
  },
});
