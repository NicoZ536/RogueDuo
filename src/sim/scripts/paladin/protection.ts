/** Schutz: Schildwurf (bouncing shield, forms richter / hueter) and Göttlicher Schutz (dome). */
import { hitCircle, projDef, shoot, zoneAt, zoneDef } from '../../abilities/prims';
import { registerAbilityScript } from '../../abilities/registry';
import { removeProjectile } from '../../abilities/projectiles';
import { removeZone } from '../../abilities/zones';
import type { ResolvedAbility } from '../../build/ability';
import { addShield } from '../../combat/damage';
import { registerAbilityFlags } from '../../combat/flags';
import { applyStatus } from '../../combat/status';
import { knockback } from '../../core/collision';
import { TEAM_PLAYER, type Actor, type Projectile } from '../../core/entities';
import type { World } from '../../core/world';
import type { PlayerState } from '../../players/player';
import { ID, PUSH_PER_METRE, SHIELD, STATUS, type PaState, dist2, dropList, foesIn, grabList, link, partnerUp, sfx, stateOf } from './state';

// ── Schildwurf ───────────────────────────────────────────────────────────────
// projectile scratch: n0 = bounces left, n1 = enemies hit, n2 = 1 on the way home (harmless), n3 = rebound timer
/** Upper limit of the shield a throw can stack up on the paladin (fraction of max hp). */
const THROW_CAP = 0.2;
/** Hitting the same enemy again off the ground: bounces it costs, seconds in the air. */
const REBOUND_COST = 2;
const REBOUND_TIME = 0.22;
const TURN = 16;

function countHit(st: PaState, id: number): void {
  for (let i = 0; i < st.throwN; i++) {
    if (st.throwIds[i] !== id) continue;
    st.throwHits[i]++;
    return;
  }
  if (st.throwN >= st.throwIds.length) return;
  st.throwIds[st.throwN] = id;
  st.throwHits[st.throwN++] = 1;
}
function hitsOf(st: PaState, id: number): number {
  for (let i = 0; i < st.throwN; i++) if (st.throwIds[i] === id) return st.throwHits[i];
  return 0;
}

function goHome(pr: Projectile): void {
  pr.n2 = 1;
  pr.amount = 0;
  pr.homing = 0;
  pr.returns = true;
  pr.returning = true;
  pr.life = pr.maxLife = 3;
}
function flyTo(pr: Projectile, x: number, y: number): void {
  pr.dir = Math.atan2(y - pr.y, x - pr.x);
  pr.vx = Math.cos(pr.dir) * pr.speed;
  pr.vy = Math.sin(pr.dir) * pr.speed;
}

/** Schild des Hüters: the partner and the Lichtwächter get a shield, each once per throw. */
function serveAllies(w: World, p: PlayerState, ab: ResolvedAbility, pr: Projectile): void {
  const st = stateOf(p);
  const range = ab.params.bounceRange ?? 7;
  const amount = p.actor.maxHp * (ab.params.allyShieldPct ?? 0.06);
  const dur = ab.params.shieldDuration ?? 4;
  const o = partnerUp(w, p);
  const guard = w.getAlive(st.guardId);
  for (let i = 0; i < 2; i++) {
    const t = i === 0 ? (o ? o.actor : null) : guard;
    if (!t || (st.throwAllies & (1 << i)) !== 0 || dist2(t, pr) > range * range) continue;
    st.throwAllies |= 1 << i;
    shieldAlly(w, p, t, amount, dur, pr);
  }
  // nobody to protect: the paladin keeps the shield
  if (!w.partnerOf(p.index) && !guard && st.throwAllies === 0) {
    st.throwAllies |= 4;
    shieldAlly(w, p, p.actor, amount, dur, pr);
  }
}
function shieldAlly(w: World, p: PlayerState, t: Actor, amount: number, dur: number, pr: Projectile): void {
  addShield(w, p.actor, t, amount, dur);
  link(w, 'chain_holy', pr.x, pr.y, t.x, t.y);
  w.vfx('shield_holy_small', t.x, t.y, undefined, undefined, t.id);
}

function throwHit(w: World, pr: Projectile, e: Actor, _dealt: number, avoided: boolean): void {
  const p = pr.ownerPlayer >= 0 ? w.players[pr.ownerPlayer] : null;
  const ab = p ? p.build.ability(ID.wurf) : null;
  if (!p || !ab || pr.n2 === 1) return;
  const a = p.actor;
  pr.n1++;
  if (e.alive && !avoided) applyStatus(w, e, STATUS.weaken, 1, ab.params.weakenDuration ?? 3, a);
  if (!avoided) addShield(w, a, a, a.maxHp * (ab.params.shieldPctPerHit ?? 0.02), ab.params.shieldDuration ?? 4, SHIELD.throw, a.maxHp * THROW_CAP);
  if (pr.n1 > 1) w.vfx('hit_holy', e.x, e.y);
  if (ab.flags.has('richter')) {
    if (pr.n1 === 1 && e.alive && !avoided) applyStatus(w, e, STATUS.stun, 1, ab.params.stunDuration ?? 0.5, a);
    return;
  }
  const keeper = ab.flags.has('hueter');
  if (keeper && pr.n1 === 1) serveAllies(w, p, ab, pr);
  const st = stateOf(p);
  countHit(st, e.id);
  // next enemy: the one hit least often, then the nearest
  const list = grabList();
  const n = foesIn(w, pr.x, pr.y, ab.params.bounceRange ?? 7, list);
  let next: Actor | null = null;
  let bh = Infinity;
  let bd = Infinity;
  for (let i = 0; i < n && pr.n0 > 0; i++) {
    const o = list[i];
    if (o === e) continue;
    const h = hitsOf(st, o.id);
    const d = dist2(o, pr);
    if (h > bh || (h === bh && (d > bd || (d === bd && next !== null && o.id > next.id)))) continue;
    bh = h;
    bd = d;
    next = o;
  }
  dropList();
  pr.hitIds[0] = e.id;
  pr.hitCount = 1;
  pr.life = pr.maxLife = 3;
  if (next) {
    pr.n0--;
    pr.homeId = next.id;
    pr.homing = TURN;
    flyTo(pr, next.x, next.y);
  } else if (e.alive && pr.n0 >= REBOUND_COST) {
    pr.n0 -= REBOUND_COST;
    pr.n3 = REBOUND_TIME;
    pr.homing = 0;
    pr.homeId = e.id;
    flyTo(pr, a.x, a.y); // bounces back a little and drops onto the same enemy
  } else {
    if (keeper) serveAllies(w, p, ab, pr);
    goHome(pr);
  }
}
function throwTick(_w: World, pr: Projectile, dt: number): void {
  if (pr.n2 === 1) return;
  if (pr.returning) {
    goHome(pr); // wall or nobody in reach
    return;
  }
  if (pr.n3 > 0) {
    pr.n3 -= dt;
    if (pr.n3 <= 0) {
      pr.hitCount = 0;
      pr.homing = 40;
    }
  }
}

registerAbilityScript(ID.wurf, {
  fire(c) {
    const p = c.player;
    const judge = c.flag('richter');
    const def = projDef(judge ? 'pa_schildwurf_richter' : 'pa_schildwurf_proj');
    if (!def || !p) return;
    const st = stateOf(p);
    st.throwN = 0;
    st.throwAllies = 0;
    const pr = shoot(c, def, c.dir, c.p('coeff', 1.3));
    pr.onHitFn = throwHit;
    if (!judge) {
      pr.n0 = c.p('bounces', 4);
      pr.onTickFn = throwTick;
      if (c.target && !c.manual) {
        pr.homeId = c.target.id;
        pr.homing = TURN;
      }
    }
    c.w.vfx(c.ab.def.vfx?.cast ?? 'slash_holy', c.actor.x, c.actor.y, c.dir, 1, c.actor.id);
  },
});
registerAbilityFlags(ID.wurf, {
  richter: 'no bounces: pierces in a line, returns and hits again; stuns the first enemy (stunDuration)',
  hueter: 'also shields the partner and the Lichtwächter (allyShieldPct), each once per throw; alone: the paladin',
});

// ── Göttlicher Schutz ────────────────────────────────────────────────────────
registerAbilityScript(ID.schutz, {
  begin(c) {
    applyStatus(c.w, c.actor, STATUS.unstoppable, 1, c.ab.windup + 0.3, c.actor);
  },
  fire(c) {
    const w = c.w;
    const a = c.actor;
    const p = c.player;
    const def = zoneDef('pa_goettlicher_schutz_zone');
    if (!def || !p) return;
    const st = stateOf(p);
    for (let i = 0; i < w.zones.length; i++) if (w.zones[i].active && w.zones[i].id === st.domeId && w.zones[i].abilityId === ID.schutz) removeZone(w, w.zones[i]);
    const z = zoneAt(c, def, a.x, a.y, c.p('radius', 6), c.p('duration', 6));
    st.domeId = z.id;
    const r = z.radius;
    hitCircle(c, a.x, a.y, r, c.p('coeff', 1.5));
    const list = grabList();
    let n = foesIn(w, a.x, a.y, r, list);
    for (let i = 0; i < n; i++) {
      const e = list[i];
      const out = r - Math.sqrt(dist2(e, a)) + e.radius + 0.3;
      knockback(e, a.x, a.y, Math.max(c.p('pushDist', 6), out) * PUSH_PER_METRE);
    }
    n = w.queryTargets(a.x, a.y, r, TEAM_PLAYER, list);
    for (let i = 0; i < n; i++) {
      applyStatus(w, list[i], STATUS.invulnerable, 1, c.p('invulnDuration', 1.5), a);
      w.vfx(c.ab.def.vfx?.impact ?? 'shield_holy', list[i].x, list[i].y, undefined, undefined, list[i].id);
    }
    dropList();
    w.vfx(c.ab.def.vfx?.cast ?? 'nova_holy_big', a.x, a.y, 0, r);
    if (!w.eventsSaturated) w.emit({ t: 'shake', amount: 0.4, dur: 0.25 });
  },
});

/** Hostile projectiles that enter a dome from outside shatter (guard step, every tick). */
export function domeStep(w: World, p: PlayerState): void {
  const st = stateOf(p);
  if (st.domeId === 0) return;
  let dome = null;
  for (let i = 0; i < w.zones.length; i++) {
    const z = w.zones[i];
    if (z.active && z.id === st.domeId && z.abilityId === ID.schutz) dome = z;
  }
  if (!dome) {
    st.domeId = 0;
    return;
  }
  const r2 = dome.radius * dome.radius;
  for (let i = 0; i < w.projectiles.length; i++) {
    const pr = w.projectiles[i];
    if (!pr.active || pr.team === TEAM_PLAYER || dist2(pr, dome) > r2) continue;
    const sx = pr.sx - dome.x;
    const sy = pr.sy - dome.y;
    if (sx * sx + sy * sy <= r2) continue; // fired inside
    w.vfx('shield_holy', pr.x, pr.y, pr.dir);
    sfx(w, 'sfx_divine_protection_block', pr.x, pr.y);
    removeProjectile(pr);
  }
}
