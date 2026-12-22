/**
 * Time bubbles (`ab_distortion` → hz_distortion) and echo zones (`ab_echo_zone` → hz_echo_zone, modifier
 * "Hallende Leere").
 *
 * In a bubble everything runs with a factor: movement and attack speed of units, flight of projectiles, cooldowns —
 * of players, summons and enemies alike. A running windup keeps its pace, so that the warning on the ground never
 * lies about the time that is left.
 */
import { DAMAGE_TYPES } from '../../../shared/ids';
import type { StatMod } from '../../../data/types';
import { dealDamage } from '../../combat/damage';
import { HF } from '../../combat/flags';
import { addBuff, findBuff } from '../../combat/buffs';
import type { Actor, Delayed } from '../../core/entities';
import { TEAM_ENEMY } from '../../core/entities';
import { DTYPE_INDEX } from '../../core/stats';
import type { World } from '../../core/world';
import { registerHazardScript, type HazardRuntime } from '../../world/hazards';
import { castGhost, newTake, record } from './ghost';
import { abRoom } from './room';
import { sidePlayer } from './util';

const inside: Actor[] = [];
const modsCache = new Map<number, StatMod[]>();
function timeMods(factor: number): StatMod[] {
  let m = modsCache.get(factor);
  if (!m) {
    m = [
      { stat: 'moveSpeed', op: 'more', value: factor - 1 },
      { stat: 'attackSpeed', op: 'more', value: factor - 1 },
    ];
    modsCache.set(factor, m);
  }
  return m;
}

registerHazardScript('ab_distortion', {
  init(w, h) {
    h.state = (h.inst.phase ?? 0) >= 1 ? 1 : 0;
    w.emit({ t: 'hazard', id: h.inst.id, state: h.state === 1 ? 'on' : 'warn' });
  },
  step(w, h, dt) {
    const p = h.def.params;
    const fast = h.state === 1;
    const f = fast ? (p.fastFactor ?? 1.3) : (p.slowFactor ?? 0.5);
    const { x, y, r } = h.inst;
    const id = fast ? 'ab_zeit_schnell' : 'ab_zeit_langsam';
    const n = w.queryTargets(x, y, r, -1, inside);
    for (let i = 0; i < n; i++) {
      const a = inside[i];
      if ((a.x - x) * (a.x - x) + (a.y - y) * (a.y - y) > r * r) continue; // the centre counts
      const b = findBuff(a, id) ?? addBuff(a, id, fast ? 'Eilende Zeit' : 'Zähe Zeit', fast ? 'hourglass:lightning' : 'hourglass:arcane', timeMods(f), 0.2, 1, 0.1, !fast);
      b.t = 0.2;
      if (b.scale < 1) {
        b.scale = Math.min(1, b.scale + dt / Math.max(0.05, p.blendTime ?? 0.4));
        a.statsDirty = true;
      }
      if ((p.affectsCooldowns ?? 1) <= 0) continue;
      const extra = dt * (f - 1) * b.scale;
      if (a.player) {
        const s = a.player.slots;
        for (let k = 0; k < s.length; k++) if (s[k].cd > 0) s[k].cd = Math.max(0.001, s[k].cd - extra);
      } else if (a.ai) {
        const cds = a.ai.cds;
        for (let k = 0; k < cds.length; k++) if (cds[k] > 0) cds[k] = Math.max(0, cds[k] - extra);
        if (a.ai.gcd > 0) a.ai.gcd = Math.max(0, a.ai.gcd - extra);
      }
    }
    if ((p.affectsProjectiles ?? 1) <= 0) return;
    for (let i = 0; i < w.projectiles.length; i++) {
      const q = w.projectiles[i];
      if (!q.active || q.lobbed || (q.x - x) * (q.x - x) + (q.y - y) * (q.y - y) > r * r) continue;
      const nx = q.x + q.vx * dt * (f - 1);
      const ny = q.y + q.vy * dt * (f - 1);
      if (q.hitsWalls && w.shotBlocked(nx, ny)) continue;
      q.x = nx;
      q.y = ny;
      q.life -= dt * (f - 1); // the same distance, only slower
    }
  },
});

// ── echoes ───────────────────────────────────────────────────────────────────

export interface EchoRule {
  delay: number;
  playerPct: number;
  enemyPct: number;
  bosses: boolean;
  cap: number;
  /** Zone the attacker has to stand in, null = the whole room. */
  h: HazardRuntime | null;
}
const rulesOf = new WeakMap<World, { layout: unknown; list: EchoRule[]; watcher: { onDamage: (w: World, src: Actor | null, tgt: Actor, amount: number, hf: number, killed: boolean) => void } | null; seen: Map<number, number> }>();
const take = newTake();
const NO_ECHO = HF.Dot | HF.Proc | HF.Thorns;

function rules(w: World): NonNullable<ReturnType<typeof rulesOf.get>> {
  let r = rulesOf.get(w);
  if (!r) rulesOf.set(w, (r = { layout: null, list: [], watcher: null, seen: new Map() }));
  if (r.layout !== w.layout) {
    r.layout = w.layout;
    r.list.length = 0;
    r.seen.clear();
    r.watcher = null;
  }
  return r;
}
function within(rule: EchoRule, a: Actor): boolean {
  if (!rule.h) return true;
  const i = rule.h.inst;
  return (a.x - i.x) * (a.x - i.x) + (a.y - i.y) * (a.y - i.y) <= i.r * i.r;
}

/** The amount is what the original did after armour: nothing is taken off a second time. */
const ECHO_HIT = HF.Aoe | HF.Proc | HF.NoScale | HF.NoCrit | HF.True;
function echoHit(w: World, d: Delayed): void {
  const src = w.getAlive(d.srcId);
  w.vfx('ab_echo_hit', d.x, d.y, 0, d.radius);
  const n = w.queryTargets(d.x, d.y, d.radius, d.team, inside);
  for (let i = 0; i < n; i++) dealDamage(w, src, inside[i], d.amount, DTYPE_INDEX[d.dtype], ECHO_HIT, 'hz_echo_zone', null);
}
/** A player hit inside an echo rule strikes the same spot again a moment later. */
function onDamage(w: World, src: Actor | null, tgt: Actor, amount: number, hf: number): void {
  if ((hf & NO_ECHO) !== 0 || tgt.team !== TEAM_ENEMY) return;
  const i = sidePlayer(src);
  if (i < 0 || !src || !src.player) return;
  const r = rules(w);
  for (let k = 0; k < r.list.length; k++) {
    const rule = r.list[k];
    if (rule.playerPct <= 0 || !within(rule, src)) continue;
    const st = abRoom(w);
    if (w.time - st.echoWindow > 1) {
      st.echoWindow = w.time;
      st.echoes = 0;
    }
    if (st.echoes >= rule.cap * 2) return;
    st.echoes++;
    const d = w.schedule(rule.delay, echoHit);
    d.srcId = src.id;
    d.team = TEAM_ENEMY;
    d.x = tgt.x;
    d.y = tgt.y;
    d.radius = 0.9 + tgt.radius;
    d.amount = amount * rule.playerPct;
    d.dtype = DAMAGE_TYPES[0];
    return;
  }
}

/** Attacks that only move or call somebody are not repeated. */
const SILENT = new Set(['summon', 'charge', 'leap', 'teleport_strike', 'enrage', 'shield_allies', 'heal_allies', 'buff_allies']);
/** Repeat the attacks enemies release under this rule. Runs once per tick per rule. */
export function stepEchoRule(w: World, rule: EchoRule): void {
  const r = rules(w);
  if (r.list.indexOf(rule) < 0) r.list.push(rule);
  if (!r.watcher) {
    r.watcher = { onDamage };
    w.damageWatchers.push(r.watcher);
  }
  if (rule.enemyPct <= 0) return;
  for (let i = 0; i < w.actors.length; i++) {
    const e = w.actors[i];
    const ai = e.ai;
    if (!e.alive || !ai || e.noAi || e.team !== TEAM_ENEMY || !e.enemyDef) continue;
    if ((e.boss || e.miniboss) && !rule.bosses) continue;
    const was = r.seen.get(e.id) ?? 0;
    if (was !== ai.state) r.seen.set(e.id, ai.state);
    // released: the windup of the last tick is over
    if (was !== 1 || ai.state < 2) continue;
    const atk = e.enemyDef.attacks[ai.atkIdx];
    if (!atk || atk.dmg <= 0 || SILENT.has(atk.pattern) || atk.pattern.startsWith('ab_') || atk.telegraph === 'none' || !within(rule, e)) continue;
    record(e, take);
    castGhost(w, e, take, rule.enemyPct, rule.delay, true);
  }
}
export function echoRule(delay: number, playerPct: number, enemyPct: number, bosses: boolean, cap: number, h: HazardRuntime | null): EchoRule {
  return { delay, playerPct, enemyPct, bosses, cap, h };
}

registerHazardScript('ab_echo_zone', {
  init(_w, h) {
    const p = h.def.params;
    h.data = echoRule(p.echoDelay ?? 1.5, (p.affectsPlayers ?? 1) > 0 ? (p.echoDmgPct ?? 0.5) : 0, p.echoDmgPct ?? 0.5, false, p.maxEchoesPerUnitPerSec ?? 3, h);
  },
  step(w, h) {
    stepEchoRule(w, h.data as EchoRule);
  },
});
