/** Nekromant: the summoning abilities (skeletons, mages, golem, spirit army) and Leichenexplosion. */
import type { SummonDef } from '../../../data/types';
import { applyStatus, refreshStats } from '../../combat/status';
import { killActor } from '../../combat/damage';
import { registerAbilityFlags } from '../../combat/flags';
import { hit, hitCircle } from '../../abilities/prims';
import { registerAbilityScript } from '../../abilities/registry';
import { expireSummon, notifySummoned, spawnSummon } from '../../abilities/summons';
import type { CastCtx } from '../../abilities/types';
import type { Actor, Delayed } from '../../core/entities';
import { S } from '../../core/stats';
import { World } from '../../core/world';
import { GOLEM, RUNNER, adoptVariant, armyDef, golemDef, mageDef, minionDef, warriorDef } from './minions';
import { FEAR, STUN, areaHit, hasTag, isOwnMinion } from './state';

const scratch: Actor[] = [];
const struck: number[] = [];

/** Raise `count` units in a ring around (x, y); `impactCoeff` hits every enemy near the group once. */
function raise(c: CastCtx, def: SummonDef, x: number, y: number, count: number, ring: number, cap: number): void {
  const w = c.w;
  const a = c.actor;
  const impact = c.p('impactCoeff');
  const r = c.area(c.p('impactRadius', 2));
  let first: Actor | null = null;
  struck.length = 0;
  adoptVariant(w, a, def);
  for (let i = 0; i < count; i++) {
    const ang = c.dir + ((i + 0.5) / count) * Math.PI * 2;
    const m = spawnSummon(w, def, a, x + Math.cos(ang) * ring, y + Math.sin(ang) * ring, c.p('duration'), false, 0, 0, cap);
    m.facing = c.dir;
    if (!first) first = m;
    w.vfx(c.ab.def.vfx?.impact ?? 'spawn_shadow', m.x, m.y, 0, impact > 0 ? r : undefined, m.id);
    if (impact <= 0) continue;
    const n = w.queryTargets(m.x, m.y, r, World.enemyTeam(a.team), scratch);
    for (let k = 0; k < n; k++) {
      const t = scratch[k];
      if (struck.includes(t.id)) continue;
      struck.push(t.id);
      hit(c, t, impact);
    }
  }
  if (first) notifySummoned(w, a, first);
}

registerAbilityScript('ne_skelettbeschwoerung', {
  fire(c) {
    const runners = c.flag('sk_kamikaze');
    const def = minionDef(c.ab, warriorDef);
    raise(c, def, c.tx, c.ty, Math.max(1, c.p('count', 2)), 0.9, runners ? def.cap : Math.max(1, c.p('cap', 4)));
    if (c.flag('sk_elite')) c.w.vfx('ground_crack_physical_big', c.tx, c.ty, 0, c.p('impactRadius', 2));
    if (c.flag('sk_soulbound')) c.w.vfx('spawn_soul', c.tx, c.ty);
  },
});
registerAbilityFlags('ne_skelettbeschwoerung', {
  sk_archers: 'warriors shoot bone arrows from archerRange',
  sk_kamikaze: 'raises exploding runners instead of warriors (explodeCoeff, explodeRadius; the cap param does not apply)',
  sk_soulbound: 'soul damage, tag spirit, hitResource Seelenkraft per hit',
  sk_elite: 'Grabwächter: larger, sweeping attacks (cleaveRadius); archers pierce one enemy; runners explode wider',
});

registerAbilityScript('ne_skelettmagier', {
  fire(c) {
    raise(c, minionDef(c.ab, mageDef), c.tx, c.ty, Math.max(1, c.p('count', 1)), 0.8, Math.max(1, c.p('cap', 2)));
  },
});
registerAbilityFlags('ne_skelettmagier', { sm_curse_bolts: 'mage bolts curse for curseDuration seconds (applied by the owner)' });

// ── Knochengolem ──────────────────────────────────────────────────────────────

registerAbilityScript('ne_knochengolem', {
  begin(c) {
    c.w.telegraph({ k: 'circle', r: c.area(c.p('slamRadius', 5)) }, c.tx, c.ty, 0, c.ab.windup, false, undefined, 'soul');
  },
  fire(c) {
    const w = c.w;
    const a = c.actor;
    // only one golem, whatever minionCount says: the old one falls apart first (with its death explosion)
    for (let i = 0; i < w.actors.length; i++) {
      const m = w.actors[i];
      if (isOwnMinion(m, a) && m.summonDef?.id === GOLEM) killActor(w, m, null);
    }
    const r = c.area(c.p('slamRadius', 5));
    hitCircle(c, c.tx, c.ty, r, c.p('slamCoeff', 3.5));
    const n = w.queryTargets(c.tx, c.ty, r, World.enemyTeam(a.team), scratch);
    for (let i = 0; i < n; i++) applyStatus(w, scratch[i], STUN, 1, c.p('stun', 1.5), a);
    w.vfx('ground_crack_physical_big', c.tx, c.ty, 0, r);
    w.emit({ t: 'shake', amount: 0.55, dur: 0.35 });
    const g = spawnSummon(w, minionDef(c.ab, golemDef), a, c.tx, c.ty, c.p('duration', 25), false, 0, 0, 1);
    g.facing = c.dir;
    notifySummoned(w, a, g);
  },
});
registerAbilityFlags('ne_knochengolem', { kg_taunt_pulse: 'the golem taunts everything in pulseRadius every pulseInterval seconds and takes less damage meanwhile' });

// ── Geisterarmee ──────────────────────────────────────────────────────────────

registerAbilityScript('ne_geisterarmee', {
  begin(c) {
    c.w.telegraph({ k: 'circle', r: c.area(c.p('novaRadius', 6)) }, c.actor.x, c.actor.y, 0, c.ab.windup, false, c.actor.id, 'soul');
  },
  fire(c) {
    const w = c.w;
    const a = c.actor;
    const r = c.area(c.p('novaRadius', 6));
    hitCircle(c, a.x, a.y, r, c.p('novaCoeff', 1.5));
    const n = w.queryTargets(a.x, a.y, r, World.enemyTeam(a.team), scratch);
    for (let i = 0; i < n; i++) applyStatus(w, scratch[i], FEAR, 1, c.p('fear', 1.5), a);
    w.vfx(c.ab.def.vfx?.cast ?? 'nova_soul_big', a.x, a.y, 0, r, a.id);
    w.emit({ t: 'shake', amount: 0.4, dur: 0.3 });
    // the army is a pool of its own: leftovers of the last one vanish silently
    for (let i = 0; i < w.actors.length; i++) {
      const m = w.actors[i];
      if (isOwnMinion(m, a) && !m.extraSummon && m.summonDef?.id === 'summon_geist') expireSummon(w, m);
    }
    const count = Math.max(1, c.p('count', 6));
    raise(c, minionDef(c.ab, armyDef), a.x, a.y, count, 1.5, count);
  },
});
registerAbilityFlags('ne_geisterarmee', { ga_explode_end: 'army spirits detonate when they fade (endCoeff, endRadius)' });

// ── Leichenexplosion ──────────────────────────────────────────────────────────

/** Blow up one minion: n0 = minion id. */
function burstMinion(w: World, d: Delayed): void {
  const a = w.getAlive(d.srcId);
  const m = w.getAlive(d.n0);
  const p = a ? a.player : null;
  const ab = p ? p.build.ability('ne_leichenexplosion') : null;
  if (!a || !p || !ab || !m || !m.summonDef) return;
  const x = m.x;
  const y = m.y;
  const r = ab.params.radius * (1 + a.stats[S.areaSize]);
  if (m.summonDef.id !== RUNNER) {
    const back = w.schedule(Math.max(0.5, ab.params.reviveDelay), riseAgain);
    back.srcId = a.id;
    back.x = x;
    back.y = y;
    back.ref = m.summonDef;
    back.n0 = Math.max(10, m.life);
    back.n1 = m.dmgCoeffMul;
    back.n2 = m.extraSummon ? 1 : 0;
    back.n3 = ab.params.reviveHpPct;
  }
  areaHit(w, a, ab, x, y, r, d.amount);
  w.vfx('explosion_shadow', x, y, 0, r);
  w.emit({ t: 'shake', amount: 0.3, dur: 0.18 });
  if (m.alive) killActor(w, m, null);
}

/** The blown up minion gets up again — unless its place in the pool is taken by now. No onSummon. */
function riseAgain(w: World, d: Delayed): void {
  const a = w.getAlive(d.srcId);
  const def = d.ref as SummonDef;
  const p = a ? a.player : null;
  if (!a || !p || !p.up) return;
  const extra = d.n2 > 0;
  let have = 0;
  for (let i = 0; i < w.actors.length; i++) {
    const m = w.actors[i];
    if (isOwnMinion(m, a) && m.summonDef?.id === def.id && m.extraSummon === extra) have++;
  }
  const ab = p.build.ability(def.id === 'summon_skelettmagier' ? 'ne_skelettmagier' : 'ne_skelettbeschwoerung');
  const cap = extra || !ab ? def.cap : Math.max(1, ab.params.cap + Math.round(a.stats[S.minionCount]));
  if (have >= cap) return;
  const m = spawnSummon(w, def, a, d.x, d.y, 1, extra, 0, 0, 99);
  m.life = d.n0;
  m.dmgCoeffMul = d.n1;
  if (m.statsDirty) refreshStats(m);
  m.hp = Math.max(1, m.maxHp * d.n3);
  w.vfx('spawn_shadow', m.x, m.y, undefined, undefined, m.id);
}

registerAbilityScript('ne_leichenexplosion', {
  fire(c) {
    const w = c.w;
    const a = c.actor;
    const max = Math.max(1, c.p('maxMinions', 2));
    const pick = c.p('pickRadius', 5);
    struck.length = 0;
    for (let k = 0; k < max; k++) {
      let best: Actor | null = null;
      let bd = pick * pick;
      for (let i = 0; i < w.actors.length; i++) {
        const m = w.actors[i];
        if (!isOwnMinion(m, a) || !hasTag(m, 'skeleton') || hasTag(m, 'golem') || struck.includes(m.id)) continue;
        const dx = m.x - c.tx;
        const dy = m.y - c.ty;
        const dd = dx * dx + dy * dy;
        if (dd < bd || (dd === bd && best !== null && m.id < best.id)) {
          bd = dd;
          best = m;
        }
      }
      if (!best) break;
      struck.push(best.id);
      const d = w.schedule(k * c.p('stagger', 0.15), burstMinion);
      d.srcId = a.id;
      d.n0 = best.id;
      d.amount = c.wd * c.p('coeff', 2.2);
      w.vfx('cast_shadow', best.x, best.y, undefined, undefined, best.id);
    }
    w.vfx('cast_shadow', a.x, a.y, c.dir, undefined, a.id);
    if (struck.length > 0) return;
    // nobody to blow up: a heap of bones breaks out of the ground
    const r = c.area(c.p('radius', 3.5));
    hitCircle(c, c.tx, c.ty, r, c.p('fallbackCoeff', 1.1));
    w.vfx('explosion_shadow', c.tx, c.ty, 0, r);
  },
});

