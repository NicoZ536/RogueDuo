/**
 * The fairness ledger: it keeps every hostile warning exactly as it is drawn (render/fx/telegraphs.ts: a warning with
 * `follow` sits on its bearer, its direction is fixed) and judges every hit a hero takes by what the player saw *before*
 * it: an avoidable hit has to come out of a warning that covered the hero and had been on the ground long enough, out
 * of a visible zone, or from a shot that was in the air.
 */
import type { SimEvent, TelegraphShape } from '../../../../src/sim/api';
import type { GameSimImpl } from '../../../../src/sim';
import { HF } from '../../../../src/sim/combat/flags';
import { EntKind } from '../../../../src/sim/api';
import { TEAM_ENEMY, type Actor, type Zone } from '../../../../src/sim/core/entities';
import { zoneContains } from '../../../../src/sim/abilities/zones';
import { shapeContains } from '../ai/shapes';

/** Slack around the drawn shape: the hero's body (0.4 m) and what he walks between two glances. */
export const PAD = 1;
/** Seconds a warning has to be visible before it may hurt. */
export const LEAD = 0.3;
/** The same for the next beat of an attack that is running already and announced itself long enough (beams, volleys). */
export const BEAT = 0.2;
/** A strike lands when its warning ends (three ticks of slack). */
export const GRACE = 0.05;
/** Shock waves and beams run through the ground that was marked for them after the mark is gone (as long as this) … */
export const TRAVEL = 4;
/** … charges and swung blades as well, but they are quicker. */
export const SWING = 1.5;

export interface Warning {
  id: number;
  shape: TelegraphShape;
  x: number;
  y: number;
  dir: number;
  from: number;
  /** When it left the ground (planned, or earlier by telegraphEnd). */
  to: number;
  follow: number;
  hostile: boolean;
  style: string;
}
export interface Hit {
  t: number;
  /** '<enemy id>:<attack id>' of the source at that moment, 'hazard' without one. */
  by: string;
  state: number;
  amount: number;
  x: number;
  y: number;
  hf: number;
  /**
   * Fair because of a 'warning', the ground a wave or a charge was marked for ('travel'), a 'zone', a 'shot' in the air,
   * the 'muzzle' of an announced shooter, the announced 'storm', the hero's own shot coming back ('returned'), a spark
   * that jumped over from the struck partner ('spark'), a status ('dot') or because nobody is meant to avoid it ('unavoidable') — or '' (out of the blue).
   */
  why: string;
  /** Diagnosis for the message of a failing test. */
  note: string;
}

const BODY = 0.4;
/** Whoever stands this close to the shooter is hit as the shot leaves: his windup is the warning. */
const MUZZLE = 2.5;
/** Reach of a reaction that jumps from one victim to the next (combat/effects.ts). */
const SPARK = 7.5;
/** A hero's own shot, thrown back by a mirror (regions/abgrund/mirrors.ts). */
const RETURNED = 'ab_frontspiegel';
/** The sandstorm that fills the whole arena (regions/vergessene_wueste/patterns_arena.ts): its signal and its end. */
const STORM = { warn: 'wind_warn_sand', off: 'vw_storm_off' };

export class Ledger {
  readonly hits: Hit[] = [];
  readonly events: SimEvent[] = [];
  private warnings: Warning[] = [];
  private readonly buf: SimEvent[] = [];
  private readonly zoneSeen = new Map<number, number>();
  /** Hostile shots as they stood after the last tick: place, reach of one tick, first sight. */
  private shots = new Map<number, { x: number; y: number; r: number; from: number }>();
  /** When the running attack of an enemy began to announce itself. */
  private readonly began = new Map<number, { t: number; atk: number; state: number }>();
  private storm = -1;

  constructor(private readonly sim: GameSimImpl) {
    const w = sim.world;
    w.damageWatchers.push({
      onDamage: (_w, src, tgt, amount, hf) => {
        if (tgt.kind === EntKind.Player && (!src || src.team === TEAM_ENEMY)) this.judge(src, tgt, amount, hf);
      },
    });
  }

  /** Warnings on the ground right now (what a player can react to). */
  live(): readonly Warning[] {
    return this.warnings;
  }
  covers(q: Warning, x: number, y: number, pad: number): boolean {
    return shapeContains(q.shape, q.x, q.y, q.dir, x, y, pad);
  }

  /** Call after every sim step. */
  feed(): void {
    const w = this.sim.world;
    const now = w.time;
    this.buf.length = 0;
    this.sim.drainEvents(this.buf);
    for (const ev of this.buf) {
      if (ev.t === 'telegraph') this.warnings.push({ id: ev.id, shape: ev.shape, x: ev.x, y: ev.y, dir: ev.dir, from: now, to: now + ev.dur, follow: ev.follow ?? 0, hostile: ev.hostile, style: ev.style ?? 'danger' });
      else if (ev.t === 'telegraphEnd') {
        for (const q of this.warnings) if (q.id === ev.id && q.to > now) q.to = now;
      } else if (ev.t !== 'damage') this.events.push(ev);
      if (ev.t === 'vfx' && ev.fx === STORM.warn && this.storm < 0) this.storm = now;
      else if (ev.t === 'env' && ev.change === STORM.off) this.storm = -1;
    }
    this.warnings = this.warnings.filter((q) => now < q.to + TRAVEL);
    for (const q of this.warnings) {
      if (!q.follow || now > q.to) continue;
      const f = w.getActor(q.follow);
      if (f) {
        q.x = f.x;
        q.y = f.y;
      }
    }
    for (const a of w.actors) {
      if (!a.alive || a.team !== TEAM_ENEMY || !a.ai) continue;
      const b = this.began.get(a.id);
      if (!b) this.began.set(a.id, { t: now, atk: a.ai.atkIdx, state: a.ai.state });
      else {
        if (a.ai.state === 1 && (b.state !== 1 || b.atk !== a.ai.atkIdx)) b.t = now;
        b.state = a.ai.state;
        b.atk = a.ai.atkIdx;
      }
    }
    for (const z of w.zones) if (z.active && z.team === TEAM_ENEMY && !this.zoneSeen.has(z.id)) this.zoneSeen.set(z.id, now);
    const next = new Map<number, { x: number; y: number; r: number; from: number }>();
    for (const p of w.projectiles) {
      if (!p.active || p.team !== TEAM_ENEMY) continue;
      next.set(p.id, { x: p.x, y: p.y, r: p.radius + Math.hypot(p.vx, p.vy) / 60, from: this.shots.get(p.id)?.from ?? now });
    }
    this.shots = next;
  }

  /** Deep inside a drawn lee nobody may be hit by the storm. */
  private inLee(a: Actor): boolean {
    const now = this.sim.world.time;
    return this.warnings.some((q) => !q.hostile && now <= q.to && now - q.from >= LEAD && q.shape.k === 'rect' && this.covers(q, a.x, a.y, -0.35));
  }

  private judge(src: Actor | null, tgt: Actor, amount: number, hf: number): void {
    const w = this.sim.world;
    const now = w.time;
    const ai = src?.ai;
    const atk = ai && src?.enemyDef && ai.atkIdx >= 0 ? src.enemyDef.attacks[ai.atkIdx] : null;
    const h: Hit = { t: now, by: src ? `${src.enemyDef?.id ?? '?'}:${atk?.id ?? '-'}` : 'hazard', state: ai?.state ?? -1, amount, x: tgt.x, y: tgt.y, hf, why: '', note: '' };
    this.hits.push(h);
    if (hf & HF.Dot) return void (h.why = 'dot');
    const running = src !== null && now - (this.began.get(src.id)?.t ?? now) >= LEAD;
    const need = running ? BEAT : LEAD;
    let pad = Infinity;
    let lead = 0;
    let past = 0;
    let over = Infinity;
    for (const q of this.warnings) {
      if (!q.hostile || now - q.from < need - 1e-6 || now > q.to + TRAVEL) continue;
      if (q.follow === tgt.id || this.covers(q, tgt.x, tgt.y, PAD)) {
        if (now <= q.to + GRACE) return void (h.why = 'warning');
        if (now - q.to <= ((hf & HF.Melee) !== 0 ? SWING : TRAVEL)) over = Math.min(over, now - q.to);
      }
    }
    for (const p of w.projectiles) if (p.team === TEAM_ENEMY && p.abilityId === RETURNED && p.ownerId === src?.id && Math.hypot(p.x - tgt.x, p.y - tgt.y) <= p.radius + p.speed / 60 + BODY + 0.35) return void (h.why = 'returned');
    for (const s of this.shots.values()) if (Math.hypot(s.x - tgt.x, s.y - tgt.y) <= s.r + BODY + 0.35) {
      if (now - s.from >= 0.1) return void (h.why = 'shot');
      if (running && Math.hypot(src!.x - tgt.x, src!.y - tgt.y) <= src!.radius + BODY + MUZZLE) return void (h.why = 'muzzle');
      h.note = `shot ${(now - s.from).toFixed(2)} s in the air, ${src ? Math.hypot(src.x - tgt.x, src.y - tgt.y).toFixed(1) : '?'} m from the shooter`;
    }
    for (const z of w.zones) if (z.active && z.team === TEAM_ENEMY && inZone(z, tgt) && now - (this.zoneSeen.get(z.id) ?? now) >= LEAD) return void (h.why = 'zone');
    if (hf & HF.Unavoidable) return void (h.why = 'unavoidable');
    if (this.storm >= 0 && now - this.storm >= LEAD && (hf & HF.NoReact) !== 0 && (hf & HF.Aoe) !== 0 && !this.inLee(tgt)) return void (h.why = 'storm');
    if (over < Infinity) {
      h.note = `its warning left the ground ${over.toFixed(2)} s ago`;
      return void (h.why = 'travel');
    }
    if (this.hits.some((o) => o !== h && o.why !== '' && o.t === now && (o.x !== h.x || o.y !== h.y) && Math.hypot(o.x - h.x, o.y - h.y) <= SPARK)) return void (h.why = 'spark');
    if (h.note) return;
    // out of the blue: what was the closest thing on the ground?
    let near = '';
    for (const q of this.warnings) {
      if (!q.hostile || now > q.to + 1) continue;
      let p = 0;
      while (p < 9 && !this.covers(q, tgt.x, tgt.y, p)) p += 0.1;
      if (p >= pad && !(now - q.from > lead && p <= pad + 0.1)) continue;
      pad = p;
      lead = now - q.from;
      past = now - q.to;
      near = `${q.style} ${q.shape.k}, ${p.toFixed(1)} m off, lead ${lead.toFixed(2)} s, ended ${past.toFixed(2)} s ago`;
    }
    h.note = near || 'no warning at all';
  }
}

function inZone(z: Zone, a: Actor): boolean {
  return zoneContains(z, a.x, a.y, a.radius + 0.3);
}
