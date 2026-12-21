/**
 * Hazard runtime: RoomLayout.hazards + HazardDef.script. Scripts implement the behaviour; two generic scripts
 * are built in so that simple hazards are pure data:
 *   'damage_zone' — permanent area: every `interval` s deals `pctMaxHp` × max hp + `flat` × enemy level scaling
 *                   and applies HazardDef.status (params: interval, pctMaxHp, flat, statusDuration, slow)
 *   'periodic'    — cycles off (`off` s) → warn (`warn` s) → on (`on` s); deals the same damage while on
 * Hazards hurt players (and summons); enemies only if HazardDef.affectsEnemies.
 */
import { DB } from '../../data/registry';
import type { HazardDef } from '../../data/types';
import { STATUS_IDS } from '../../shared/ids';
import type { HazardInst } from '../api';
import { dealDamage } from '../combat/damage';
import { HF } from '../combat/flags';
import { applyStatus } from '../combat/status';
import { TEAM_PLAYER, type Actor } from '../core/entities';
import { DTYPE_INDEX } from '../core/stats';
import type { World } from '../core/world';
import { enemyDmgLevelMul } from '../enemies/scaling';

export interface HazardRuntime {
  inst: HazardInst;
  def: HazardDef;
  script: HazardScript;
  /** Script timers / state. */
  t: number;
  state: number;
  acc: number;
  n: Float64Array;
  /** Optional script-owned data (cell lists, peers, per-actor timers); allocated in `init`, never per tick. */
  data?: unknown;
}

export interface HazardScript {
  init?(w: World, h: HazardRuntime): void;
  step(w: World, h: HazardRuntime, dt: number): void;
}

const scripts = new Map<string, HazardScript>();
export function registerHazardScript(id: string, impl: HazardScript): void {
  scripts.set(id, impl);
}
export function getHazardScript(id: string): HazardScript | undefined {
  return scripts.get(id);
}

/** Build hazard runtimes for the current layout (call after World.setLayout). */
export function initHazards(w: World): void {
  w.hazards.length = 0;
  for (const inst of w.layout.hazards) {
    const def = DB.hazards.find(inst.def);
    if (!def) continue;
    const script = scripts.get(def.script);
    if (!script) continue;
    const h: HazardRuntime = { inst, def, script, t: inst.phase ?? 0, state: 0, acc: 0, n: new Float64Array(4) };
    w.hazards.push(h);
  }
  // init after all runtimes exist so that scripts can pair up (teleporters)
  for (let i = 0; i < w.hazards.length; i++) {
    const h = w.hazards[i];
    if (h.script.init) h.script.init(w, h);
  }
}

export function stepHazards(w: World, dt: number): void {
  for (let i = 0; i < w.hazards.length; i++) {
    const h = w.hazards[i];
    h.script.step(w, h, dt);
  }
}

/** Is a point (with padding) inside the hazard's shape? */
export function hazardContains(inst: HazardInst, x: number, y: number, pad = 0): boolean {
  const dx = x - inst.x;
  const dy = y - inst.y;
  if (inst.shape === 'circle') {
    const r = inst.r + pad;
    return dx * dx + dy * dy <= r * r;
  }
  const rot = inst.rot ?? 0;
  const c = Math.cos(rot);
  const s = Math.sin(rot);
  const lx = dx * c + dy * s;
  const ly = -dx * s + dy * c;
  return Math.abs(lx) <= inst.r + pad && Math.abs(ly) <= (inst.h ?? inst.r) + pad;
}

const scratch: Actor[] = [];
/** Collect the actors a hazard affects that are currently inside it. */
export function actorsInHazard(w: World, h: HazardRuntime, out: Actor[]): number {
  const inst = h.inst;
  const bound = inst.shape === 'circle' ? inst.r : Math.sqrt(inst.r * inst.r + (inst.h ?? inst.r) * (inst.h ?? inst.r));
  const n = w.queryTargets(inst.x, inst.y, bound, h.def.affectsEnemies ? -1 : TEAM_PLAYER, scratch);
  let k = 0;
  for (let i = 0; i < n; i++) {
    const a = scratch[i];
    if (a.flying || a.z > 0.3) continue;
    if (hazardContains(inst, a.x, a.y, a.radius * 0.5)) out[k++] = a;
  }
  out.length = k;
  return k;
}

/** Standard hazard hit: `pctMaxHp` of the victim's max hp plus `flat` scaled by the room's enemy level. */
export function hazardHit(w: World, h: HazardRuntime, a: Actor, pctMaxHp: number, flat: number): void {
  const amount = pctMaxHp * a.maxHp * (a.boss ? 0.1 : 1) + flat * enemyDmgLevelMul(w.enemyLevel);
  if (amount > 0) dealDamage(w, null, a, amount, DTYPE_INDEX[h.def.dtype ?? 'physical'], HF.Unavoidable | HF.NoReact | HF.Proc, null, null);
  if (h.def.status && a.alive) applyStatus(w, a, STATUS_IDS.indexOf(h.def.status), 1, h.def.params.statusDuration ?? 0, null);
}

const inside: Actor[] = [];
function pulse(w: World, h: HazardRuntime): void {
  const n = actorsInHazard(w, h, inside);
  const p = h.def.params;
  for (let i = 0; i < n; i++) hazardHit(w, h, inside[i], p.pctMaxHp ?? 0, p.flat ?? 0);
}

registerHazardScript('damage_zone', {
  step(w, h, dt) {
    h.acc += dt;
    const interval = h.def.params.interval ?? 0.5;
    if (h.acc < interval) return;
    h.acc -= interval;
    pulse(w, h);
  },
});

registerHazardScript('periodic', {
  init(w, h) {
    h.state = 0;
    void w;
  },
  step(w, h, dt) {
    const p = h.def.params;
    h.t += dt;
    if (h.state === 0 && h.t >= (p.off ?? 3)) {
      h.state = 1;
      h.t = 0;
      w.emit({ t: 'hazard', id: h.inst.id, state: 'warn', dur: p.warn ?? 1 });
    } else if (h.state === 1 && h.t >= (p.warn ?? 1)) {
      h.state = 2;
      h.t = 0;
      h.acc = p.interval ?? 0.5; // hit immediately when it turns on
      w.emit({ t: 'hazard', id: h.inst.id, state: 'on', dur: p.on ?? 1.5 });
    } else if (h.state === 2) {
      h.acc += dt;
      const interval = p.interval ?? 0.5;
      if (h.acc >= interval) {
        h.acc -= interval;
        pulse(w, h);
      }
      if (h.t >= (p.on ?? 1.5)) {
        h.state = 0;
        h.t = 0;
        w.emit({ t: 'hazard', id: h.inst.id, state: 'off' });
      }
    }
  },
});
