/** Giftmeister (Giftklingen, Giftwolke, Seuchensturm) and the smoke bomb of the Trickster: thrown flasks and clouds. */
import type { StatMod } from '../../../data/types';
import { PROJ_POISON_FLASK, PROJ_SMOKE_BOMB, ZONE_PLAGUE_STORM, ZONE_POISON_CLOUD, ZONE_SMOKE } from '../../../data/content/classes/schatten/helpers';
import { projDef, shootAt, zoneDef } from '../../abilities/prims';
import { registerAbilityScript } from '../../abilities/registry';
import { removeZone } from '../../abilities/zones';
import { addBuff } from '../../combat/buffs';
import { HF } from '../../combat/flags';
import { applyStatus } from '../../combat/status';
import { TEAM_ENEMY, type Actor, type Delayed, type Projectile, type Zone } from '../../core/entities';
import { S } from '../../core/stats';
import type { World } from '../../core/world';
import type { PlayerState } from '../../players/player';
import { COAT_BUFF } from './ambush';
import { POISON, STEALTH, areaHit, aura, delayed, param, placeZone, sfx, strike } from './common';

const NO_STATS: readonly StatMod[] = [];
const found: Actor[] = [];

registerAbilityScript('sc_giftklingen', {
  fire(c) {
    const a = c.actor;
    const dur = c.dur(c.p('duration', 8));
    addBuff(a, COAT_BUFF, 'Giftklingen', 'dagger:poison', NO_STATS, dur, 1); // effect per hit: ambush.ts (coat)
    c.w.vfx(c.ab.def.vfx?.cast ?? 'cast_poison', a.x, a.y, c.dir, undefined, a.id);
    aura(c.w, c.ab.def.vfx?.trail ?? 'aura_poison_trail', a, a.id, dur);
  },
});

/** Owner of a flask that just landed; its ability is resolved again (talents apply). */
function flaskOwner(w: World, b: Projectile): PlayerState | null {
  return b.ownerPlayer >= 0 ? w.players[b.ownerPlayer] : null;
}

function poisonFlask(w: World, b: Projectile): void {
  const p = flaskOwner(w, b);
  const ab = p ? p.build.ability('sc_giftwolke') : null;
  if (!p || !ab) return;
  const radius = param(ab, 'radius', 3.2);
  sfx(w, ab.def.audio?.impact, b.x, b.y);
  areaHit(w, p, ab, b.x, b.y, radius * (1 + p.actor.stats[S.areaSize]), p.actor.stats[S.weaponDamage] * param(ab, 'impactCoeff', 0.5), ab.dtype, ab.hf, ab.tags);
  const z = placeZone(w, p, ab, ZONE_POISON_CLOUD, b.x, b.y, radius, param(ab, 'duration', 6), param(ab, 'tickCoeff', 0.12), ab.dtype);
  if (z) z.tickInterval = param(ab, 'tickInterval', z.tickInterval);
}
function smokeFlask(w: World, b: Projectile): void {
  const p = flaskOwner(w, b);
  const ab = p ? p.build.ability('sc_rauchbombe') : null;
  if (!p || !ab) return;
  sfx(w, ab.def.audio?.impact, b.x, b.y);
  placeZone(w, p, ab, ZONE_SMOKE, b.x, b.y, param(ab, 'radius', 3.5), param(ab, 'duration', 5), param(ab, 'tickCoeff', 0.1), ab.dtype);
}

registerAbilityScript('sc_giftwolke', {
  fire(c) {
    const def = projDef(PROJ_POISON_FLASK);
    if (!def) return;
    const b = shootAt(c, def, c.tx, c.ty, 0); // the flask itself does nothing, the landing does (poisonFlask)
    b.explodeRadius = c.area(c.p('radius', 3.2));
    b.onEnd = poisonFlask;
    c.w.vfx(c.ab.def.vfx?.cast ?? 'cast_poison_small', c.actor.x, c.actor.y, c.dir, undefined, c.actor.id);
  },
});

registerAbilityScript('sc_rauchbombe', {
  fire(c) {
    const { w, actor: a } = c;
    applyStatus(w, a, STEALTH, 1, c.p('stealthDuration', 1.5), a);
    w.vfx(c.ab.def.vfx?.cast ?? 'cast_shadow_small', a.x, a.y, c.dir, undefined, a.id);
    const def = projDef(PROJ_SMOKE_BOMB);
    if (!def) return;
    const b = shootAt(c, def, c.tx, c.ty, 0);
    b.explodeRadius = c.area(c.p('radius', 3.5));
    b.onEnd = smokeFlask;
  },
});

// ── Seuchensturm ─────────────────────────────────────────────────────────────

const STORM = 'sc_seuchensturm';

/** The plague breaks out: damage per poison stack on every enemy in the storm (stacks stay). */
function outbreak(w: World, z: Zone): void {
  const p = z.ownerPlayer >= 0 ? w.players[z.ownerPlayer] : null;
  const ab = p ? p.build.ability(STORM) : null;
  if (!p || !ab || !p.up) return;
  const n = w.queryTargets(z.x, z.y, z.radius, TEAM_ENEMY, found);
  const per = p.actor.stats[S.weaponDamage] * param(ab, 'burstCoeffPerStack', 0.5);
  const max = param(ab, 'burstMaxStacks', 10);
  sfx(w, ab.def.audio?.impact, z.x, z.y);
  w.emit({ t: 'shake', amount: 0.4, dur: 0.25 });
  delayed.on = true;
  for (let i = 0; i < n; i++) {
    const t = found[i];
    const stacks = Math.min(max, t.st[POISON].stacks);
    if (!t.alive || stacks <= 0) continue;
    w.vfx(ab.def.vfx?.impact ?? 'explosion_poison', t.x, t.y, 0, 1 + stacks * 0.1);
    strike(w, p, ab, t, per * stacks, ab.dtype, ab.hf | HF.Aoe, ab.tags);
  }
  delayed.on = false;
}
/** The storm dies without an outbreak when its owner goes down. */
function stormTick(w: World, z: Zone): void {
  const p = z.ownerPlayer >= 0 ? w.players[z.ownerPlayer] : null;
  if (!p || !p.up) removeZone(w, z, false);
}

function raiseStorm(w: World, p: PlayerState, duration: number): Zone | null {
  const ab = p.build.ability(STORM);
  if (!ab) return null;
  const a = p.actor;
  const z = placeZone(w, p, ab, ZONE_PLAGUE_STORM, a.x, a.y, param(ab, 'radius', 5.5), 0, param(ab, 'tickCoeff', 0.35), ab.dtype);
  if (!z) return null;
  z.life = z.dur = duration;
  z.tickInterval = param(ab, 'tickInterval', z.tickInterval);
  z.onTick = stormTick;
  z.onEnd = outbreak;
  return z;
}

const GUARD_POLL = 0.1;
/**
 * A synergy may consume the storm as a poison cloud ("Verpuffung"). An ultimate must not vanish because the partner
 * throws fire at it: it gathers again for its remaining time (the synergy's own cooldown limits the rate).
 * n0 = zone id, n1 = sim time at which the storm ends.
 */
function stormGuard(w: World, d: Delayed): void {
  const p = d.ownerPlayer >= 0 ? w.players[d.ownerPlayer] : null;
  if (!p || !p.up || w.time >= d.n1 - 0.2) return;
  let alive = false;
  for (let i = 0; i < w.zones.length; i++) if (w.zones[i].active && w.zones[i].id === d.n0) alive = true;
  if (!alive) {
    const z = raiseStorm(w, p, d.n1 - w.time);
    if (!z) return;
    d.n0 = z.id;
  }
  d.t = GUARD_POLL;
  d.fn = stormGuard;
}

registerAbilityScript(STORM, {
  fire(c) {
    const p = c.player;
    if (!p || !zoneDef(ZONE_PLAGUE_STORM)) return;
    const w = c.w;
    const dur = c.dur(c.p('duration', 8));
    const z = raiseStorm(w, p, dur);
    if (!z) return;
    const d = w.schedule(GUARD_POLL, stormGuard);
    d.ownerPlayer = p.index;
    d.n0 = z.id;
    d.n1 = w.time + dur;
    w.vfx(c.ab.def.vfx?.cast ?? 'nova_poison_big', c.actor.x, c.actor.y, 0, z.radius, c.actor.id);
    w.emit({ t: 'shake', amount: 0.3, dur: 0.25 });
  },
});
