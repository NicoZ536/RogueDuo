/** Sprengbolzen and Schattenfalle: explosives and traps of the Schatten. */
import { PROJ_BLAST_BOLT, ZONE_POISON_CLOUD, ZONE_POISON_TRAP, ZONE_SHADOW_FIELD, ZONE_TRAP } from '../../../data/content/classes/schatten/helpers';
import { SIM_DT } from '../../../shared/ids';
import { projDef, shoot, zoneAt, zoneDef } from '../../abilities/prims';
import { registerAbilityScript } from '../../abilities/registry';
import { removeZone } from '../../abilities/zones';
import { registerAbilityFlags } from '../../combat/flags';
import { applyStatus } from '../../combat/status';
import { pullTowards } from '../../core/collision';
import { TEAM_ENEMY, type Actor, type Delayed, type Projectile, type Zone } from '../../core/entities';
import { S } from '../../core/stats';
import type { World } from '../../core/world';
import type { PlayerState } from '../../players/player';
import { DEG, POISON, ROOT, SLOW, areaHit, areaOf, aura, delayed, param, placeZone, refundCooldown, sfx, shadow } from './common';

const BOLT = 'sc_sprengbolzen';
const TRAP = 'sc_schattenfalle';
const VORTEX_TIME = 0.25;
const VORTEX_CORE = 0.8;
const found: Actor[] = [];

// ── Sprengbolzen ─────────────────────────────────────────────────────────────

function countBoltHit(w: World, p: PlayerState, t: Actor): void {
  const ids = shadow(w, p).boltHits;
  if (!ids.includes(t.id)) ids.push(t.id);
}

/** Detonate one bolt of activation `seq` and settle the refund once the last one is gone. */
function blowUp(w: World, p: PlayerState, x: number, y: number, seq: number, sticky: boolean): void {
  const ab = p.build.ability(BOLT);
  if (!ab) return;
  const st = shadow(w, p);
  const r = areaOf(p.actor, param(ab, 'radius', 2.8));
  w.vfx(sticky ? 'explosion_shadow_big' : (ab.def.vfx?.impact ?? 'explosion_shadow'), x, y, 0, r);
  sfx(w, ab.def.audio?.impact, x, y);
  if (sticky) w.emit({ t: 'shake', amount: 0.2, dur: 0.15 });
  const mine = st.boltSeq === seq;
  delayed.on = sticky;
  areaHit(w, p, ab, x, y, r, p.actor.stats[S.weaponDamage] * param(ab, 'coeff', 1.5), ab.dtype, ab.hf, ab.tags, mine ? countBoltHit : null);
  delayed.on = false;
  if (!mine || --st.boltOpen > 0) return;
  const pct = param(ab, 'refundPct');
  if (pct > 0 && st.boltHits.length >= param(ab, 'refundMinTargets', 3)) refundCooldown(p, BOLT, pct);
}

/** Burning charge: follows its carrier, blows up after the fuse or as soon as the carrier dies. */
function fuseTick(w: World, d: Delayed): void {
  const p = d.ownerPlayer >= 0 ? w.players[d.ownerPlayer] : null;
  if (!p) return;
  const carrier = d.srcId ? w.getAlive(d.srcId) : null;
  if (carrier) {
    d.x = carrier.x;
    d.y = carrier.y;
  }
  if (w.time >= d.n0 - 1e-6 || (d.srcId !== 0 && !carrier)) {
    blowUp(w, p, d.x, d.y, d.n1, true);
    return;
  }
  d.t = 0; // every tick: the charge moves with its carrier
  d.fn = fuseTick;
}

function boltDirect(w: World, b: Projectile, t: Actor): void {
  const p = b.ownerPlayer >= 0 ? w.players[b.ownerPlayer] : null;
  if (p && shadow(w, p).boltSeq === b.n0) countBoltHit(w, p, t);
}
function boltEnd(w: World, b: Projectile, hit: Actor | null): void {
  const p = b.ownerPlayer >= 0 ? w.players[b.ownerPlayer] : null;
  const ab = p ? p.build.ability(BOLT) : null;
  if (!p || !ab) return;
  const fuse = ab.flags.has('sticky') ? param(ab, 'fuse') : 0;
  if (fuse <= 0) {
    blowUp(w, p, b.x, b.y, b.n0, false);
    return;
  }
  const d = w.schedule(0, fuseTick);
  d.ownerPlayer = p.index;
  d.srcId = hit && hit.alive ? hit.id : 0;
  d.x = b.x;
  d.y = b.y;
  d.n0 = hit && !hit.alive ? 0 : w.time + fuse; // sim time of the detonation
  d.n1 = b.n0;
  if (d.srcId && hit) applyStatus(w, hit, SLOW, 1, fuse, p.actor);
  aura(w, 'aura_shadow_fuse', b, d.srcId, fuse);
}

registerAbilityScript(BOLT, {
  fire(c) {
    const p = c.player;
    const def = projDef(PROJ_BLAST_BOLT);
    if (!p || !def) return;
    const st = shadow(c.w, p);
    st.boltSeq = (st.boltSeq + 1) & 0xffff;
    st.boltHits.length = 0;
    const count = Math.max(1, Math.round(c.p('count', 1) + c.actor.stats[S.projCount]));
    const spread = Math.max(c.p('spreadDeg'), count > 1 ? 10 * (count - 1) : 0) * DEG;
    st.boltOpen = count;
    for (let i = 0; i < count; i++) {
      const b = shoot(c, def, count === 1 ? c.dir : c.dir - spread / 2 + (spread * i) / (count - 1), c.p('directCoeff', 0.6));
      b.explodeRadius = 0; // the blast has its own coefficient and includes the enemy hit directly (boltEnd)
      b.vfxImpact = 'hit_shadow';
      b.n0 = st.boltSeq;
      b.onHitFn = boltDirect;
      b.onEnd = boltEnd;
    }
    c.w.vfx(c.ab.def.vfx?.cast ?? 'cast_shadow_small', c.actor.x, c.actor.y, c.dir, undefined, c.actor.id);
  },
});

// ── Schattenfalle ────────────────────────────────────────────────────────────

let poisonTrap = false;
function snare(w: World, p: PlayerState, t: Actor): void {
  if (!t.alive) return;
  const ab = p.build.ability(TRAP);
  if (!ab) return;
  const root = param(ab, 'rootDuration');
  if (root > 0) applyStatus(w, t, ROOT, 1, root, p.actor);
  const stacks = poisonTrap ? param(ab, 'poisonStacks') : 0;
  if (stacks > 0) applyStatus(w, t, POISON, stacks, 0, p.actor);
}

/** Damage, root / poison and the lingering zone of a sprung trap. */
function spring(w: World, p: PlayerState, x: number, y: number): void {
  const ab = p.build.ability(TRAP);
  if (!ab) return;
  const poison = ab.flags.has('poison');
  const dtype = poison ? 'poison' : ab.dtype;
  const radius = param(ab, 'radius', 2.5);
  const r = areaOf(p.actor, radius);
  w.vfx(poison ? 'explosion_poison' : (ab.def.vfx?.impact ?? 'explosion_shadow'), x, y, 0, r);
  sfx(w, ab.def.audio?.impact, x, y);
  delayed.on = true;
  poisonTrap = poison;
  areaHit(w, p, ab, x, y, r, p.actor.stats[S.weaponDamage] * param(ab, 'coeff', 1.2), dtype, ab.hf, ab.tags, snare);
  delayed.on = false;
  const dur = param(ab, 'fieldDuration', 4);
  if (dur <= 0) return;
  if (poison) placeZone(w, p, ab, ZONE_POISON_CLOUD, x, y, radius, dur, 0, 'poison');
  else placeZone(w, p, ab, ZONE_SHADOW_FIELD, x, y, radius, dur, param(ab, 'fieldTickCoeff', 0.15), ab.dtype);
}

/** Sogfalle: drag everyone to the centre for VORTEX_TIME, then spring. */
function vortexTick(w: World, d: Delayed): void {
  const p = d.ownerPlayer >= 0 ? w.players[d.ownerPlayer] : null;
  if (!p) return;
  const n = w.queryTargets(d.x, d.y, d.radius, TEAM_ENEMY, found);
  const step = (d.radius / VORTEX_TIME) * SIM_DT;
  for (let i = 0; i < n; i++) {
    const e = found[i];
    const dist = Math.sqrt((e.x - d.x) * (e.x - d.x) + (e.y - d.y) * (e.y - d.y));
    if (dist > VORTEX_CORE) pullTowards(w, e, d.x, d.y, Math.min(step, dist - VORTEX_CORE));
  }
  d.n0 -= SIM_DT;
  if (d.n0 <= 0) {
    spring(w, p, d.x, d.y);
    return;
  }
  d.t = 0;
  d.fn = vortexTick;
}

function trapTriggered(w: World, z: Zone): void {
  const p = z.ownerPlayer >= 0 ? w.players[z.ownerPlayer] : null;
  const ab = p ? p.build.ability(TRAP) : null;
  if (!p || !ab) return;
  const pull = ab.flags.has('vortex') ? param(ab, 'pullRadius') : 0;
  if (pull <= 0) {
    spring(w, p, z.x, z.y);
    return;
  }
  const d = w.schedule(0, vortexTick);
  d.ownerPlayer = p.index;
  d.x = z.x;
  d.y = z.y;
  d.radius = areaOf(p.actor, pull);
  d.n0 = VORTEX_TIME;
  w.vfx('nova_shadow_pull', z.x, z.y, 0, d.radius);
}

const isTrap = (z: Zone): boolean => z.def.id === ZONE_TRAP || z.def.id === ZONE_POISON_TRAP;

registerAbilityScript(TRAP, {
  fire(c) {
    const def = zoneDef(c.flag('poison') ? ZONE_POISON_TRAP : ZONE_TRAP);
    if (!def) return;
    const w = c.w;
    const max = Math.max(1, c.p('maxTraps', 2));
    for (let guard = 0; guard < 16; guard++) {
      let n = 0;
      let oldest: Zone | null = null;
      for (let i = 0; i < w.zones.length; i++) {
        const z = w.zones[i];
        if (!z.active || z.ownerId !== c.actor.id || !isTrap(z)) continue;
        n++;
        if (!oldest || z.life < oldest.life) oldest = z;
      }
      if (n < max || !oldest) break;
      removeZone(w, oldest, false);
    }
    // the armed trap is as large as its trigger area; the blast radius comes from the params when it springs
    const z = zoneAt(c, def, c.tx, c.ty, c.p('triggerRadius', 1.2), c.p('duration', 20));
    z.armT = c.p('armTime', 0.6);
    z.onTrigger = trapTriggered;
    if (c.flag('poison')) z.dtype = 'poison';
    w.vfx(c.ab.def.vfx?.cast ?? 'cast_shadow_small', c.tx, c.ty, c.dir);
  },
});

registerAbilityFlags(BOLT, { sticky: 'the bolt sticks to the first enemy (or the ground) and blows up after `fuse` s' });
registerAbilityFlags(TRAP, {
  vortex: 'the sprung trap first drags enemies within `pullRadius` to its centre',
  poison: 'poison damage, `poisonStacks` and a poison cloud instead of root and shadow field',
});
