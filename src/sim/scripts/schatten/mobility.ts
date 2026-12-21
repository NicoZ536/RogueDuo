/** Schattenschritt (with its variants), Klingenfächer and Verschwinden. */
import type { StatMod } from '../../../data/types';
import { PROJ_KNIFE, ZONE_SHADOW_FIELD } from '../../../data/content/classes/schatten/helpers';
import { angleDiff } from '../../../shared/math';
import { projDef, hitCircle, hitLine } from '../../abilities/prims';
import { fireFan } from '../../abilities/lib';
import { registerAbilityScript } from '../../abilities/registry';
import { effectiveRange } from '../../abilities/targeting';
import type { CastCtx } from '../../abilities/types';
import { addBuff, removeBuff } from '../../combat/buffs';
import { registerAbilityFlags } from '../../combat/flags';
import { applyStatus, cleanse } from '../../combat/status';
import { hasLos, isFree, sweepFree, teleportActor } from '../../core/collision';
import { CC, TEAM_ENEMY, type Actor, type Delayed } from '../../core/entities';
import type { World } from '../../core/world';
import type { PlayerState } from '../../players/player';
import { VANISH_BUFF, readyAmbush } from './ambush';
import { STEALTH, areaOf, aura, delayed, param, placeZone, shadow, streak, strike } from './common';

const STEP = 'sc_schattenschritt';
const RECALL_BUFF = 'sc_schattenwechsel';
/** Presses within this time after the step are swallowed instead of jumping straight back (double taps). */
const RECALL_GRACE = 0.25;
const CHAIN_DELAY = 0.12;
/** Manual aim: an enemy within this angle of the aim direction / this distance of the aim point is meant. */
const AIM_CONE = 0.6;
const AIM_SNAP = 1.8;
const NO_STATS: readonly StatMod[] = [];
const VANISH_STATS: readonly StatMod[] = [{ stat: 'moveSpeed', op: 'add', value: 0.01 }];
const found: Actor[] = [];

/** Can the player get to (x, y) without passing through walls: line of sight, or a walkable way that is not too long. */
function reachable(w: World, p: PlayerState, x: number, y: number, range: number): boolean {
  if (hasLos(w, p.actor.x, p.actor.y, x, y)) return true;
  const d = w.nav.toPlayer[p.index].distance(x, y);
  return d >= 0 && d <= range * 2;
}

/** Enemy meant by the cast: the auto target, or the best match of a manual aim. */
function stepTarget(c: CastCtx, p: PlayerState, range: number): Actor | null {
  const { w, actor: a } = c;
  const t = c.target;
  if (!c.manual && t && t.targetable && t.team === TEAM_ENEMY && reachable(w, p, t.x, t.y, range)) return t;
  const n = w.queryTargets(a.x, a.y, range, TEAM_ENEMY, found);
  let best: Actor | null = null;
  let bs = Infinity;
  const point = c.flag('phantom');
  for (let i = 0; i < n; i++) {
    const e = found[i];
    const dx = e.x - a.x;
    const dy = e.y - a.y;
    const d = Math.sqrt(dx * dx + dy * dy);
    let s = d;
    if (c.manual) {
      const off = Math.sqrt((e.x - c.tx) * (e.x - c.tx) + (e.y - c.ty) * (e.y - c.ty)) - e.radius;
      const ang = Math.abs(angleDiff(c.dir, Math.atan2(dy, dx)));
      if (off > AIM_SNAP && (point || ang > AIM_CONE)) continue;
      s = Math.min(off, d * 0.3 + ang * 6);
    }
    if (s >= bs || !reachable(w, p, e.x, e.y, range)) continue;
    bs = s;
    best = e;
  }
  return best;
}

/** Teleport behind `t` (relative to its facing); the nearest free side of it when that spot is blocked. */
function appearBehind(w: World, a: Actor, t: Actor, dist: number): void {
  const d = Math.max(dist, t.radius + a.radius + 0.1);
  for (let i = 0; i <= 12; i++) {
    const ang = t.facing + Math.PI + (i & 1 ? 1 : -1) * ((i + 1) >> 1) * (Math.PI / 6);
    const x = t.x + Math.cos(ang) * d;
    const y = t.y + Math.sin(ang) * d;
    if (!isFree(w, x, y, a.radius) || !hasLos(w, t.x, t.y, x, y)) continue;
    teleportActor(w, a, x, y);
    break;
  }
  a.facing = Math.atan2(t.y - a.y, t.x - a.x);
}
export { appearBehind };

/** Partner meant by a Phantomschritt without an enemy: aimed at, or roughly in the preferred direction. */
function phantomPartner(c: CastCtx, p: PlayerState, range: number): Actor | null {
  const other = c.w.partnerOf(p.index);
  if (!other || !other.actor.alive) return null;
  const a = c.actor;
  const b = other.actor;
  const d = Math.sqrt((b.x - a.x) * (b.x - a.x) + (b.y - a.y) * (b.y - a.y));
  if (d > range || d < 1.5 || !reachable(c.w, p, b.x, b.y, range)) return null;
  // a manual aim names a point: the partner is only meant when it stands there
  if (c.manual) return Math.sqrt((b.x - c.tx) * (b.x - c.tx) + (b.y - c.ty) * (b.y - c.ty)) <= AIM_SNAP ? b : null;
  return Math.abs(angleDiff(c.dir, Math.atan2(b.y - a.y, b.x - a.x))) <= AIM_CONE ? b : null;
}

/** One jump of Kettenschritt: next enemy that was not struck yet, then re-arm for the following one. */
function chainJump(w: World, d: Delayed): void {
  const p = d.ownerPlayer >= 0 ? w.players[d.ownerPlayer] : null;
  const ab = p ? p.build.ability(STEP) : null;
  if (!p || !ab || !p.up || p.dashT > 0) return; // a dash ends the chain
  const a = p.actor;
  const visited = shadow(w, p).chain;
  const range = param(ab, 'chainRange', 6);
  const n = w.queryTargets(a.x, a.y, range, TEAM_ENEMY, found);
  let next: Actor | null = null;
  let bd = Infinity;
  for (let i = 0; i < n; i++) {
    const e = found[i];
    if (visited.includes(e.id)) continue;
    const dd = (e.x - a.x) * (e.x - a.x) + (e.y - a.y) * (e.y - a.y);
    if (dd >= bd || !reachable(w, p, e.x, e.y, range)) continue;
    bd = dd;
    next = e;
  }
  if (!next) return;
  visited.push(next.id);
  const sx = a.x;
  const sy = a.y;
  appearBehind(w, a, next, param(ab, 'behindDist', 1.2));
  a.invulnT = Math.max(a.invulnT, CHAIN_DELAY + 0.1);
  streak(w, 'chain_shadow', sx, sy, a.x, a.y);
  w.vfx('teleport_shadow_small', a.x, a.y, a.facing, 1, a.id);
  w.vfx(ab.def.vfx?.impact ?? 'slash_shadow', next.x, next.y, a.facing, 1.2);
  delayed.on = true; // only the first strike of the activation may be an ambush
  strike(w, p, ab, next, d.amount, ab.dtype, ab.hf, ab.tags);
  delayed.on = false;
  if (--d.n0 <= 0) return;
  d.t = CHAIN_DELAY;
  d.fn = chainJump;
}

registerAbilityScript(STEP, {
  fire(c) {
    const p = c.player;
    if (!p) return;
    const { w, actor: a, ab } = c;
    const st = shadow(w, p);
    const range = effectiveRange(a, ab);
    const sx = a.x;
    const sy = a.y;
    const castFx = ab.def.vfx?.cast ?? 'teleport_shadow';
    const target = stepTarget(c, p, range + 1.2);
    a.invulnT = Math.max(a.invulnT, c.p('iframes', 0.15));
    readyAmbush(p);
    if (c.flag('rift_line')) {
      if (target) c.dir = Math.atan2(target.y - a.y, target.x - a.x);
      const len = c.p('lineLength', 7) + Math.max(0, range - ab.def.range);
      const end = sweepFree(w, sx, sy, c.dir, len, a.radius, false);
      teleportActor(w, a, end.x, end.y);
      a.facing = c.dir;
      const gone = Math.sqrt((a.x - sx) * (a.x - sx) + (a.y - sy) * (a.y - sy));
      hitLine(c, sx, sy, c.dir, gone, c.p('lineWidth', 1.5) / 2, c.p('coeff', 1.6));
      streak(w, 'slash_shadow_line', sx, sy, a.x, a.y, gone);
    } else if (target) {
      appearBehind(w, a, target, c.p('behindDist', 1.2));
      c.dir = a.facing;
      const fx = c.flag('phantom') ? 'teleport_shadow_soft' : castFx;
      w.vfx(fx, sx, sy, c.dir);
      w.vfx(fx, a.x, a.y, c.dir, 1, a.id);
      const r = c.area(c.p('hitRadius', 1.6));
      w.vfx(ab.def.vfx?.impact ?? 'slash_shadow', target.x, target.y, c.dir, r);
      hitCircle(c, target.x, target.y, r, c.p('coeff', 1.6), 0);
      const jumps = c.flag('chain') ? c.p('chainCount') : 0;
      if (jumps > 0) {
        st.chain.length = 0;
        st.chain.push(target.id);
        a.invulnT = Math.max(a.invulnT, CHAIN_DELAY + 0.1);
        const d = w.schedule(CHAIN_DELAY, chainJump);
        d.ownerPlayer = p.index;
        d.n0 = jumps;
        d.amount = c.wd * c.p('coeff', 1.6) * c.p('chainCoeffMul', 0.6);
      }
    } else {
      const ally = c.flag('phantom') ? phantomPartner(c, p, range) : null;
      let dist = c.p('fallbackDist', 6);
      if (ally) {
        const dx = a.x - ally.x;
        const dy = a.y - ally.y;
        const l = Math.sqrt(dx * dx + dy * dy) || 1;
        teleportActor(w, a, ally.x + (dx / l) * 1.2, ally.y + (dy / l) * 1.2);
      } else {
        if (c.flag('phantom') && c.manual) dist = Math.min(range, Math.sqrt((c.tx - sx) * (c.tx - sx) + (c.ty - sy) * (c.ty - sy)));
        const end = sweepFree(w, sx, sy, c.dir, dist, a.radius, false);
        teleportActor(w, a, end.x, end.y);
      }
      a.facing = c.dir;
      const fx = c.flag('phantom') ? 'teleport_shadow_soft' : castFx;
      w.vfx(fx, sx, sy, c.dir);
      w.vfx(fx, a.x, a.y, c.dir, 1, a.id);
    }
    if (c.flag('leaves_field')) placeZone(w, p, ab, ZONE_SHADOW_FIELD, sx, sy, 0, c.p('fieldDuration', 3), 0, 'shadow');
    if (c.p('stealthDuration') > 0) applyStatus(w, a, STEALTH, 1, c.p('stealthDuration'), a);
    const recall = c.p('recallWindow');
    if (recall > 0) {
      st.recallAt = w.time;
      st.recallUntil = w.time + recall;
      st.recallX = sx;
      st.recallY = sy;
      addBuff(a, RECALL_BUFF, 'Schattenwechsel', 'swap:shadow', NO_STATS, recall, 1);
      if (!w.eventsSaturated) w.emit({ t: 'vfx', fx: 'aura_shadow', x: sx, y: sy, dur: recall });
    }
  },
  recastReady(w, p) {
    return (p.actor.cc & CC.Root) === 0 && shadow(w, p).recallUntil > w.time;
  },
  recast(w, p) {
    const st = shadow(w, p);
    if (w.time - st.recallAt < RECALL_GRACE) return;
    const a = p.actor;
    st.recallUntil = -1;
    removeBuff(a, RECALL_BUFF);
    w.vfx('teleport_shadow', a.x, a.y, a.facing);
    teleportActor(w, a, st.recallX, st.recallY);
    a.invulnT = Math.max(a.invulnT, 0.15);
    w.vfx('teleport_shadow', a.x, a.y, a.facing, 1, a.id);
  },
});

registerAbilityScript('sc_klingenfaecher', {
  fire(c) {
    const def = projDef(PROJ_KNIFE);
    if (!def || !c.player) return;
    shadow(c.w, c.player).volley.length = 0; // repeat hits of one volley: ambush.ts (multiHitMul)
    fireFan(c, def, c.p('coeff', 0.6));
  },
});

registerAbilityScript('sc_verschwinden', {
  fire(c) {
    const { w, actor: a } = c;
    if (c.p('cleanse') > 0) cleanse(w, a, Math.round(c.p('cleanse')));
    const dur = c.p('duration', 3);
    applyStatus(w, a, STEALTH, 1, dur, a);
    // ends together with the stealth (ambush.ts removes it on the first hit)
    addBuff(a, VANISH_BUFF, 'Verschwinden', 'speed:shadow', VANISH_STATS, c.dur(dur), 1, c.p('moveSpeed', 0.3) * 100);
    w.vfx(c.ab.def.vfx?.cast ?? 'burst_shadow', a.x, a.y, c.dir, areaOf(a, 1.5));
    aura(w, 'aura_shadow_trail', a, a.id, dur);
  },
});

registerAbilityFlags(STEP, {
  chain: 'jumps on to `chainCount` further enemies for `chainCoeffMul` of the damage',
  rift_line: 'blinks along a line and cuts everything on it instead of stepping behind a target',
  phantom: 'may also target a free point or the partner; short stealth afterwards (`stealthDuration`)',
  leaves_field: 'leaves a shadow field (synergy zone shadow_trap) at the starting point for `fieldDuration` s',
});
