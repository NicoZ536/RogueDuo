/**
 * Ability scripts, bundle flags and effect scripts of the Arkanistin. Abilities not listed here are pure data and
 * use the generic primitives through AbilityDef.script (projectile, blink, nova, beam, ally_heal).
 *
 * Feuerball flags (set by the 'arkanistin_mods' talents):
 *   meteor        delayed impact at the target point (params meteorDelay / meteorRadius / meteorCoeff),
 *                 no projectile; vfx 'meteor_fire' + 'explosion_fire_big'
 *   homing        projectile def 'ar_feuerball_seelenflamme' (params homingTurn); impact vfx 'explosion_soul'
 *   flame_vortex  the impact leaves the rotating zone 'ar_flammenwirbel' (vortexRadius / vortexDuration / vortexTickCoeff)
 *   leaves_fire   the impact leaves a 'fire_field' zone (fieldDuration / fieldTickCoeff)
 *   elemental     hits on chilled / frozen / wet targets deal bonus damage (elemBonus) and chain lightning
 *                 (elemChains jumps of elemChainCoeff)
 * The two big forms have a heavier cast than the ordinary throw ('cast1'): meteor 'cast_ground', flame_vortex 'cast2'.
 * Params: count (+ projCount stat), explodeRadius, explodeMul, critBonus, critDmgBonus, st_burn …
 *
 * Talent trees ('arkanistin_trees', spec: docs/classes/arkanistin.md § 5):
 *   ar_flammenwand · ring    closed ring around the caster instead of a wall across the aim direction
 *   ar_blizzard · follow     the storm starts on the caster and moves with her
 *   bundle ar_surge          five stacks of the class passive buy a free cast with half its cooldown
 *   bundle ar_burn_spread    burns of this player jump to nearby enemies when their victim dies
 *   effect ar_burn_detonate  critical fire hits consume the burn of the target in an explosion
 */
import { DB } from '../../data/registry';
import type { EffectOp } from '../../data/types';
import { STATUS_IDS } from '../../shared/ids';
import { groundAoe } from '../abilities/lib';
import { applyZoneParams, castAnim, projDef, scheduleBlast, shoot, zoneAt, zoneDef } from '../abilities/prims';
import { registerAbilityScript } from '../abilities/registry';
import type { CastCtx } from '../abilities/types';
import { spawnZone } from '../abilities/zones';
import type { ResolvedAbility } from '../build/ability';
import { buffStacks, removeBuff } from '../combat/buffs';
import { dealDamage } from '../combat/damage';
import { registerEffectScript, runEffects } from '../combat/effects';
import { HF, registerAbilityFlags, registerKnownFlags } from '../combat/flags';
import { registerCastTermsHook, registerPreDeathHook } from '../combat/hooks';
import { applyStatus, removeStatus } from '../combat/status';
import { synergyOnAbilityAt } from '../coop/synergy';
import type { Actor, Delayed, Projectile, Zone } from '../core/entities';
import { DTYPE_INDEX, S } from '../core/stats';
import { World } from '../core/world';

const DEG = Math.PI / 180;
const FEUERBALL = 'ar_feuerball';
const ELEM_MASK = (1 << STATUS_IDS.indexOf('chill')) | (1 << STATUS_IDS.indexOf('freeze')) | (1 << STATUS_IDS.indexOf('wet'));
const scratch: Actor[] = [];

// ── basic attacks ──────────────────────────────────────────────────────────────
registerAbilityScript('ar_basic_zauberstab', {
  fire(c) {
    const def = projDef('ar_basic_zauberstab');
    if (!def) return;
    const n = (c.step === 2 ? Math.round(c.p('count3', 2)) : 1) + Math.round(c.actor.stats[S.projCount]);
    const coeff = c.step === 2 ? c.p('coeff3', 0.42) : c.step === 1 ? c.p('coeff2', 0.55) : c.p('coeff', 0.55);
    const spread = n > 1 ? 7 * (n - 1) * DEG : 0;
    for (let i = 0; i < n; i++) shoot(c, def, n === 1 ? c.dir : c.dir - spread / 2 + (spread * i) / (n - 1), coeff);
    c.w.vfx('cast_arcane', c.actor.x, c.actor.y, c.dir, 1, c.actor.id);
  },
});

registerAbilityScript('ar_basic_runenbuch', {
  fire(c) {
    const a = c.actor;
    const big = c.step === 2;
    const r = c.area(big ? c.p('radius3', 2.4) : c.p('radius', 1.6));
    const coeff = big ? c.p('coeff3', 1.4) : c.step === 1 ? c.p('coeff2', 0.85) : c.p('coeff', 0.85);
    let x = c.tx;
    let y = c.ty;
    if (!c.target && !c.manual) {
      // no enemy in range: place the rune a few metres ahead instead of at maximum range
      x = a.x + Math.cos(c.dir) * 5;
      y = a.y + Math.sin(c.dir) * 5;
    }
    scheduleBlast(c, c.p('delay', 0.25), x, y, r, coeff, 'explosion_arcane');
    c.w.vfx('cast_arcane', a.x, a.y, c.dir, 1, a.id);
  },
});

// ── Feuerball ──────────────────────────────────────────────────────────────────
const ELEM_CHAIN: EffectOp & { op: 'damage' } = { op: 'damage', coeff: 0.6, dtype: 'lightning', target: 'target', chains: 2, tags: ['spell'], vfx: 'chain_lightning' };
const ELEM_OPS: EffectOp[] = [ELEM_CHAIN];

function feuerballOf(w: World, ownerId: number): { owner: Actor; ab: ResolvedAbility } | null {
  const owner = w.getAlive(ownerId);
  const ab = owner && owner.player ? owner.player.build.ability(FEUERBALL) : null;
  return owner && ab ? { owner, ab } : null;
}

function elementalReaction(w: World, owner: Actor, ab: ResolvedAbility, tgt: Actor, baseAmount: number): void {
  if ((tgt.statusMask & ELEM_MASK) === 0 || !tgt.alive) return;
  dealDamage(w, owner, tgt, baseAmount * (ab.params.elemBonus ?? 0.3), DTYPE_INDEX.fire, ab.hf | HF.Proc, FEUERBALL, ab.tags);
  ELEM_CHAIN.coeff = ab.params.elemChainCoeff ?? 0.6;
  ELEM_CHAIN.chains = Math.round(ab.params.elemChains ?? 2);
  runEffects(w, ELEM_OPS, owner, tgt, tgt.x, tgt.y, 1, HF.Spell | HF.NoReact, FEUERBALL);
}

/** Zones left behind by an impact (Flammenwirbel / Verbrannte Erde). */
function feuerballGround(w: World, owner: Actor, ab: ResolvedAbility, x: number, y: number): void {
  const wd = owner.stats[S.weaponDamage];
  if (ab.flags.has('flame_vortex')) {
    const def = DB.zones.find('ar_flammenwirbel');
    if (def) {
      const z = spawnZone(w, def, owner, x, y, ab.params.vortexRadius ?? 2.6, ab.params.vortexDuration ?? 4);
      z.amount = wd * (ab.params.vortexTickCoeff ?? 0.35);
      z.dtype = 'fire';
      z.hf = HF.Spell | HF.Aoe | HF.Skill | HF.Proc;
      z.abilityId = FEUERBALL;
      z.spin = 2.6;
      w.vfx('nova_fire', x, y, 0, z.radius);
    }
  }
  if (ab.flags.has('leaves_fire')) {
    const def = DB.zones.find('fire_field');
    if (def) {
      const z = spawnZone(w, def, owner, x, y, ab.params.explodeRadius ?? 2.2, ab.params.fieldDuration ?? 4);
      z.amount = wd * (ab.params.fieldTickCoeff ?? 0.15);
      z.dtype = 'fire';
      z.hf = HF.Spell | HF.Aoe | HF.Skill | HF.Proc;
      z.abilityId = FEUERBALL;
    }
  }
}

function feuerballHit(w: World, p: Projectile, hit: Actor, _dealt: number, avoided: boolean): void {
  if (avoided) return;
  const f = feuerballOf(w, p.ownerId);
  if (f && f.ab.flags.has('elemental')) elementalReaction(w, f.owner, f.ab, hit, p.amount);
}
function feuerballEnd(w: World, p: Projectile): void {
  const f = feuerballOf(w, p.ownerId);
  if (f) feuerballGround(w, f.owner, f.ab, p.x, p.y);
}
function meteorLanded(w: World, d: Delayed): void {
  const f = feuerballOf(w, d.srcId);
  if (!f) return;
  feuerballGround(w, f.owner, f.ab, d.x, d.y);
  if (f.ab.flags.has('elemental')) {
    const n = w.queryTargets(d.x, d.y, d.radius, World.enemyTeam(d.team), scratch);
    for (let i = 0; i < n; i++) {
      if ((scratch[i].statusMask & ELEM_MASK) === 0) continue;
      elementalReaction(w, f.owner, f.ab, scratch[i], d.amount);
      break;
    }
  }
}

registerAbilityScript(FEUERBALL, {
  begin(c) {
    if (c.flag('meteor')) castAnim(c, 'cast_ground');
    else if (c.flag('flame_vortex')) castAnim(c, 'cast2');
  },
  fire(c) {
    const a = c.actor;
    const count = Math.max(1, Math.round(c.p('count', 1) + a.stats[S.projCount]));
    if (c.flag('meteor')) {
      const delay = c.p('meteorDelay', 1);
      const r = c.area(c.p('meteorRadius', 3.6));
      for (let i = 0; i < count; i++) {
        // additional meteors land in a ring around the first one
        const ang = c.dir + (i / Math.max(1, count - 1)) * Math.PI * 2;
        const off = i === 0 ? 0 : r * 0.9;
        const x = c.tx + Math.cos(ang) * off;
        const y = c.ty + Math.sin(ang) * off;
        const d = scheduleBlast(c, delay + i * 0.15, x, y, r, c.p('meteorCoeff', 3.4), 'explosion_fire_big');
        d.ref = meteorLanded;
        if (!c.w.eventsSaturated) c.w.emit({ t: 'vfx', fx: 'meteor_fire', x, y, scale: r, dur: delay + i * 0.15 });
      }
      c.w.vfx('cast_fire', a.x, a.y, c.dir, 1.4, a.id);
      return;
    }
    const homing = c.flag('homing');
    const def = projDef(homing ? 'ar_feuerball_seelenflamme' : 'ar_feuerball');
    if (!def) return;
    const spread = count > 1 ? Math.min(50, 12 * (count - 1)) * DEG : 0;
    const explodeRadius = c.area(c.p('explodeRadius', 2.2));
    const needsEnd = c.flag('flame_vortex') || c.flag('leaves_fire');
    const elemental = c.flag('elemental');
    for (let i = 0; i < count; i++) {
      const dir = count === 1 ? c.dir : c.dir - spread / 2 + (spread * i) / (count - 1);
      const p = shoot(c, def, dir, c.p('coeff', 1.8));
      p.explodeRadius = explodeRadius;
      p.explodeMul = c.p('explodeMul', 0.7);
      if (homing) {
        p.homing = c.p('homingTurn', 7);
        if (c.target) p.homeId = c.target.id;
        p.vfxImpact = 'explosion_soul';
      }
      if (needsEnd) p.onEnd = feuerballEnd;
      if (elemental) p.onHitFn = feuerballHit;
    }
    c.w.vfx(homing ? 'cast_soul' : 'cast_fire', a.x, a.y, c.dir, 1, a.id);
  },
});

// ── Feuer ──────────────────────────────────────────────────────────────────────
registerAbilityScript('ar_meteor', groundAoe({ zone: 'fire_field' }));

/** Width of the burning band of the Feuerring (outer radius = param `radius` × areaSize). */
const RING_BAND = 1.4;

/** Centre self-anchored variants of ground abilities on the caster (also for cast-based synergies). */
function aimAtSelf(c: CastCtx): void {
  c.tx = c.actor.x;
  c.ty = c.actor.y;
}
/** A placed field counts as the "ability half" of zone synergies (e.g. fire wall in a partner's wind zone). */
function reactField(c: CastCtx, x: number, y: number, r: number): void {
  if (c.player) synergyOnAbilityAt(c.w, c.player.index, c.actor, c.ab.tags, x, y, r, null, c.ab.id);
}

registerAbilityScript('ar_flammenwand', {
  fire(c) {
    const ring = c.flag('ring');
    const def = zoneDef(ring ? 'ar_flammenwand_ring' : 'ar_flammenwand');
    if (!def) return;
    if (ring) aimAtSelf(c);
    const z = zoneAt(c, def, c.tx, c.ty, c.p('radius', 4), c.p('duration', 6), c.p('tickCoeff', 0.28));
    if (ring) z.width = Math.max(0, z.radius - RING_BAND);
    else z.dir = c.dir + Math.PI / 2; // the wall stands across the aim direction
    if (c.ab.statuses.length > 0) z.statuses = c.ab.statuses;
    c.w.vfx('cast_fire', c.actor.x, c.actor.y, c.dir, 1, c.actor.id);
    if (ring) c.w.vfx('nova_fire', c.tx, c.ty, 0, z.radius);
    reactField(c, c.tx, c.ty, ring ? z.radius : 1.5);
  },
});

registerAbilityScript('ar_inferno', {
  fire(c) {
    const count = Math.max(1, Math.round(c.p('count', 8)));
    const spread = c.p('spread', 5);
    const r = c.area(c.p('radius', 3));
    const rng = c.w.rng.combat;
    for (let i = 0; i < count; i++) {
      const ang = rng.range(0, Math.PI * 2);
      const dist = i === 0 ? 0 : Math.sqrt(rng.next()) * spread;
      const delay = 0.5 + i * c.p('interval', 0.35);
      const x = c.tx + Math.cos(ang) * dist;
      const y = c.ty + Math.sin(ang) * dist;
      scheduleBlast(c, delay, x, y, r, c.p('coeff', 1.6), 'explosion_fire_big');
      if (!c.w.eventsSaturated) c.w.emit({ t: 'vfx', fx: 'meteor_fire', x, y, scale: r, dur: delay });
    }
    c.w.vfx('cast_fire', c.actor.x, c.actor.y, c.dir, 2, c.actor.id);
  },
});

// ── Frost ──────────────────────────────────────────────────────────────────────
/** Auge des Sturms: a caster who goes down leaves the storm behind (it runs out where it stands). */
function stormTick(w: World, z: Zone): void {
  const owner = w.getAlive(z.attachId);
  if (owner && owner.downed) z.attachId = 0;
}

registerAbilityScript('ar_blizzard', {
  fire(c) {
    const def = zoneDef('ar_blizzard');
    if (!def) return;
    const follow = c.flag('follow');
    if (follow) aimAtSelf(c);
    const z = zoneAt(c, def, c.tx, c.ty, c.p('radius', 5), c.p('duration', 6), c.p('tickCoeff', 0.4));
    applyZoneParams(c, z);
    if (c.ab.statuses.length > 0) z.statuses = c.ab.statuses;
    if (follow) {
      z.attachId = c.actor.id;
      z.onTick = stormTick;
    }
    c.w.vfx('cast_frost', c.actor.x, c.actor.y, c.dir, 1, c.actor.id);
    c.w.vfx('nova_frost', c.tx, c.ty, 0, z.radius);
    reactField(c, c.tx, c.ty, z.radius);
  },
});

// ── Arkan: rifts that pull enemies in and explode when they collapse ───────────
function riftCollapse(w: World, z: Zone): void {
  const owner = w.getAlive(z.ownerId);
  const n = w.queryTargets(z.x, z.y, z.radius, World.enemyTeam(z.team), scratch);
  for (let i = 0; i < n; i++) dealDamage(w, owner, scratch[i], z.n0, DTYPE_INDEX[z.dtype], (z.hf & ~HF.Proc) | HF.Aoe, z.abilityId, z.tags);
  w.vfx(z.n1 > 0 ? 'explosion_arcane_big' : 'explosion_arcane', z.x, z.y, 0, z.radius);
  w.emit({ t: 'shake', amount: z.n1 > 0 ? 0.6 : 0.3, dur: 0.25 });
}
function rift(zoneId: string, big: boolean): { fire(c: CastCtx): void } {
  return {
    fire(c) {
      const def = zoneDef(zoneId);
      if (!def) return;
      const z = zoneAt(c, def, c.tx, c.ty, c.p('radius', 4), c.p('duration', 3), c.p('tickCoeff', 0.3));
      z.pull = c.p('pull', 3.5);
      z.spin = 1.5;
      z.n0 = c.wd * c.p('explodeCoeff', 2.5);
      z.n1 = big ? 1 : 0;
      z.onEnd = riftCollapse;
      c.w.vfx('cast_arcane', c.actor.x, c.actor.y, c.dir, big ? 2 : 1, c.actor.id);
    },
  };
}
registerAbilityScript('ar_dimensionsriss', rift('ar_dimensionsriss', false));
registerAbilityScript('ar_arkane_singularitaet', rift('ar_arkane_singularitaet', true));

// behaviour flags read by the Feuerball script (talent-effect test: a flag without a reader fails)
registerAbilityFlags('ar_feuerball', {
  meteor: 'delayed impact at the target point instead of a projectile (also set by the item flag on tag:fire)',
  homing: 'the fireball tracks its target',
  flame_vortex: 'leaves a pulling flame vortex at the impact',
  leaves_fire: 'leaves a fire field at the impact',
  elemental: 'elemental reactions on hit',
});
registerAbilityFlags('ar_flammenwand', { ring: 'closed ring around the caster (zone ar_flammenwand_ring), the aim point is ignored' });
registerAbilityFlags('ar_blizzard', { follow: 'the storm is centred on the caster and attached to her' });

// ── Arkane Entladung (bundle flag ar_surge) ────────────────────────────────────
const CHARGE_BUFF = 'ar_arkane_aufladung';
const CHARGE_STACKS = 5;

registerCastTermsHook({
  flag: 'ar_surge',
  apply(p, ab, terms) {
    // free abilities neither need nor consume the charge
    if (ab.def.slot !== 'skill' || ab.cost <= 0 || buffStacks(p.actor, CHARGE_BUFF) < CHARGE_STACKS) return false;
    terms.cost = 0;
    terms.drainMul = 0;
    terms.cdMul *= 0.5;
    return true;
  },
  commit(w, p) {
    const a = p.actor;
    removeBuff(a, CHARGE_BUFF); // the passive's onCast trigger adds the first stack of the next charge right after
    w.vfx('burst_arcane', a.x, a.y, a.facing, 1.6, a.id);
  },
});

// ── Lauffeuer (bundle flag ar_burn_spread) ─────────────────────────────────────
const BURN = STATUS_IDS.indexOf('burn');
const SPREAD_RADIUS = 3.5;
/** The fire visibly jumps: the kill is fully processed before the statuses are applied. */
const SPREAD_DELAY = 0.1;
const spreadTargets: Actor[] = [];

function spreadBurn(w: World, d: Delayed): void {
  const src = w.getAlive(d.srcId);
  if (!src) return;
  const n = w.queryTargets(d.x, d.y, SPREAD_RADIUS, World.enemyTeam(d.team), spreadTargets);
  for (let i = 0; i < n; i++) {
    const t = spreadTargets[i];
    if (!w.eventsSaturated) w.emit({ t: 'vfx', fx: 'chain_fire', x: d.x, y: d.y, x2: t.x, y2: t.y });
    applyStatus(w, t, BURN, d.n0, 0, src);
  }
}

registerPreDeathHook((w, victim) => {
  if ((victim.statusMask & (1 << BURN)) === 0) return;
  const inst = victim.st[BURN];
  for (let i = 0; i < w.players.length; i++) {
    const p = w.players[i];
    if (!p || (inst.srcMask & (1 << i)) === 0 || !p.build.hasFlag('ar_burn_spread')) continue;
    const d = w.schedule(SPREAD_DELAY, spreadBurn);
    d.srcId = p.actor.id;
    d.ownerPlayer = i;
    d.team = p.actor.team;
    d.x = victim.x;
    d.y = victim.y;
    d.n0 = inst.stacks;
    w.vfx('burst_fire_small', victim.x, victim.y, 0, SPREAD_RADIUS);
  }
});

registerKnownFlags({
  ar_surge: '[sim] five stacks of Arkane Aufladung: the next skill is free and starts with half its cooldown (scripts/arkanistin)',
  ar_burn_spread: '[sim] burns of this player jump to enemies within 3.5 m when their victim dies (scripts/arkanistin)',
});

// ── Weißglut (effect script ar_burn_detonate) ──────────────────────────────────
const DETONATE: EffectOp & { op: 'damage' } = { op: 'damage', coeff: 0.3, dtype: 'fire', target: 'aoeTarget', radius: 2.5, canCrit: false, tags: ['fire', 'aoe', 'spell'] };
const DETONATE_OPS: EffectOp[] = [DETONATE];

registerEffectScript('ar_burn_detonate', (c, args) => {
  const t = c.tgt;
  if (!t || (t.statusMask & (1 << BURN)) === 0) return;
  const stacks = t.st[BURN].stacks;
  const radius = Number(args.radius ?? 2.5);
  removeStatus(c.w, t, BURN, false);
  DETONATE.coeff = Number(args.coeffPerStack ?? 0.3) * stacks;
  DETONATE.radius = radius;
  c.w.vfx('explosion_fire_small', t.x, t.y, 0, radius);
  runEffects(c.w, DETONATE_OPS, c.src, t, t.x, t.y, c.scale, c.hf, c.abilityId);
});
