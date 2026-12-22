/**
 * Wind of Die vergessene Wüste: the weather hazard hz_sandstorm (waves with announcement and lee), the shared
 * wind-shadow marking that the boss attack `sturm` uses as well, and the wandering dust devils.
 */
import { DB } from '../../../data/registry';
import { spawnZone } from '../../abilities/zones';
import { applyStatusId } from '../../combat/status';
import { pushDir } from '../../core/collision';
import { TEAM_ENEMY, type Actor, type Zone } from '../../core/entities';
import type { World } from '../../core/world';
import { Tile } from '../../api';
import { registerHazardScript, type HazardRuntime } from '../../world/hazards';
import { DEG, dist2, pctHit, propAlive, windShadow } from './util';

/** At most this many safe strips are marked at once. */
const MAX_MARKS = 14;
/** Mark the lee of every standing tall prop near the players: that is where the storm cannot reach them. */
export function markLee(w: World, dir: number, length: number, width: number, dur: number): void {
  let left = MAX_MARKS;
  const props = w.layout.props;
  for (let i = 0; i < props.length && left > 0; i++) {
    const p = props[i];
    const def = DB.props.find(p.def);
    if (!def || !def.tall || def.radius <= 0 || !propAlive(w, i)) continue;
    let near = false;
    for (let k = 0; k < 2 && !near; k++) {
      const pl = w.players[k];
      near = !!pl && dist2(pl.actor.x, pl.actor.y, p.x, p.y) < 15 * 15;
    }
    if (!near) continue;
    const r = def.radius * p.scale;
    left--;
    w.telegraph({ k: 'rect', len: r + length, width: r * 2 * width }, p.x, p.y, dir, dur, false, undefined, 'soul');
  }
}
export function sheltered(w: World, a: Actor, dir: number, length: number, width: number): boolean {
  return windShadow(w, a.x, a.y, dir, length, width, true);
}

// ── hz_sandstorm ─────────────────────────────────────────────────────────────

/** HazardInst.phase of the storm room 'Windschatten': the next wave follows at once. */
export const ENDLESS = 99;
const CALM = 0;
const WARN = 1;
const WAVE = 2;
interface Storm {
  /** Effective numbers: the hazard's own, overridden by the expedition modifier. */
  p: Record<string, number>;
  dir: number;
  first: boolean;
  /** Seconds since each player's last crust of sand. */
  sand: [number, number];
}
/** Numbers of the hazard, replaced one by one by those of the expedition modifier 'vw_mod_sandstorm'. */
function stormParams(w: World, h: HazardRuntime): Record<string, number> {
  const p = { ...h.def.params };
  for (const m of w.modifiers) if (m.def.script === 'vw_mod_sandstorm' && m.def.params) Object.assign(p, m.def.params);
  return p;
}
/** Direction of a storm blowing right now, or null. */
export function stormDir(w: World): number | null {
  for (let i = 0; i < w.hazards.length; i++) {
    const h = w.hazards[i];
    if (h.def.script === 'vw_sandstorm' && h.state === WAVE) return (h.data as Storm).dir;
  }
  return null;
}

registerHazardScript('vw_sandstorm', {
  init(w, h) {
    h.data = { p: stormParams(w, h), dir: 0, first: true, sand: [0, 0] } satisfies Storm;
    h.state = CALM;
    h.t = 0;
  },
  step(w, h, dt) {
    const s = h.data as Storm;
    const p = s.p;
    h.t += dt;
    if (h.state === CALM) {
      const wait = h.inst.phase === ENDLESS ? 2 : s.first ? p.firstDelay : p.interval - p.announce - p.waveDuration;
      if (h.t < Math.max(1, wait)) return;
      if (w.enemiesAlive === 0) return; // no new wave over an empty field
      s.first = false;
      h.state = WARN;
      h.t = 0;
      s.dir = (w.rng.world.int(0, 7) * Math.PI) / 4;
      w.emit({ t: 'hazard', id: h.inst.id, state: 'warn', dur: p.announce, dir: s.dir });
      w.emit({ t: 'announce', text: 'Ein Sandsturm zieht auf!', sub: 'Sucht den Windschatten hoher Hindernisse.', style: 'warning' });
      markLee(w, s.dir, p.shadowLength, p.shadowWidth, p.announce);
      return;
    }
    if (h.state === WARN) {
      if (h.t < p.announce) return;
      h.state = WAVE;
      h.t = 0;
      h.acc = 0;
      s.sand[0] = s.sand[1] = 0;
      w.emit({ t: 'hazard', id: h.inst.id, state: 'on', dur: p.waveDuration, dir: s.dir });
      w.emit({ t: 'env', change: 'vw_storm_on', hold: 'storm' });
      markLee(w, s.dir, p.shadowLength, p.shadowWidth, p.waveDuration);
      return;
    }
    h.acc += dt;
    if (h.acc >= p.tickInterval) {
      h.acc -= p.tickInterval;
      for (let i = 0; i < 2; i++) {
        const pl = w.players[i];
        if (!pl || !pl.up) continue;
        const a = pl.actor;
        if (sheltered(w, a, s.dir, p.shadowLength, p.shadowWidth)) continue;
        pctHit(w, a, p.dmgPctMaxHp);
        s.sand[i] += p.tickInterval;
        if (s.sand[i] < p.sandedEvery || !a.alive) continue;
        s.sand[i] = 0;
        applyStatusId(w, a, 'sanded', 1, 0, null);
      }
    }
    if (h.t < p.waveDuration) return;
    h.state = CALM;
    h.t = 0;
    w.emit({ t: 'hazard', id: h.inst.id, state: 'off' });
    w.emit({ t: 'env', change: 'vw_storm_off', hold: 'storm' });
  },
});

// ── hz_dust_devil ────────────────────────────────────────────────────────────

interface Devil {
  zone: Zone | null;
  zoneId: number;
  dir: number;
  last: Map<number, number>;
}
const scratch: Actor[] = [];
function blocked(w: World, x: number, y: number): boolean {
  const t = w.tile(x, y);
  return t === Tile.Wall || t === Tile.Void || t === Tile.Pit || x < 2 || y < 2 || x > w.layout.w - 2 || y > w.layout.h - 2;
}
registerHazardScript('vw_dust_devil', {
  init(w, h: HazardRuntime) {
    // its position lives in a zone, so that both devices see the same whirl wander
    const def = DB.zones.find('vw_zone_dust_devil');
    const z = def ? spawnZone(w, def, null, h.inst.x, h.inst.y, h.def.params.radius ?? 1.6, 9999) : null;
    if (z) z.team = TEAM_ENEMY;
    h.data = { zone: z, zoneId: z ? z.id : 0, dir: h.inst.dir ?? w.rng.world.next() * Math.PI * 2, last: new Map() } satisfies Devil;
  },
  step(w, h, dt) {
    const d = h.data as Devil;
    const p = h.def.params;
    const r = p.radius ?? 1.6;
    d.dir += (w.rng.world.next() * 2 - 1) * (p.turnDeg ?? 40) * DEG * dt * 4;
    const nx = h.inst.x + Math.cos(d.dir) * (p.speed ?? 2.2) * dt;
    const ny = h.inst.y + Math.sin(d.dir) * (p.speed ?? 2.2) * dt;
    const bx = blocked(w, nx + Math.sign(Math.cos(d.dir)) * r * 0.7, h.inst.y);
    const by = blocked(w, h.inst.x, ny + Math.sign(Math.sin(d.dir)) * r * 0.7);
    if (bx || by) d.dir = Math.atan2(by ? -Math.sin(d.dir) : Math.sin(d.dir), bx ? -Math.cos(d.dir) : Math.cos(d.dir));
    else {
      h.inst.x = nx;
      h.inst.y = ny;
    }
    if (d.zone && d.zone.active && d.zone.id === d.zoneId) {
      d.zone.x = h.inst.x;
      d.zone.y = h.inst.y;
      d.zone.dir = d.dir;
    }
    const n = w.queryTargets(h.inst.x, h.inst.y, r, -1, scratch);
    for (let i = 0; i < n; i++) {
      const a = scratch[i];
      if (a.flying) continue;
      const last = d.last.get(a.id);
      if (last !== undefined && w.time - last < (p.icd ?? 1.5)) continue;
      d.last.set(a.id, w.time);
      pushDir(a, Math.cos(d.dir), Math.sin(d.dir), (p.pushForce ?? 5) * 9);
      if (a.invulnT <= 0) applyStatusId(w, a, 'sanded', p.sandedStacks ?? 1, 0, null);
    }
  },
});
