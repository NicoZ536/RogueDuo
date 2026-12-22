/**
 * Druidin — nature abilities: Heilkreis and Dornenwuchs with their variants, Wurzelgefängnis, Sturmböe,
 * Zorn des Waldes. Spec: docs/classes/druidin.md § 5.1 / 5.2.
 */
import { DB } from '../../../data/registry';
import type { StatMod } from '../../../data/types';
import { hitArc, hitCircle, scheduleBlast } from '../../abilities/prims';
import { registerAbilityScript } from '../../abilities/registry';
import { notifySummoned, spawnSummon } from '../../abilities/summons';
import { actorsInZone } from '../../abilities/zones';
import { blastNow } from '../../abilities/prims';
import type { ResolvedAbility } from '../../build/ability';
import { addBuff } from '../../combat/buffs';
import { dealDamage, healActor } from '../../combat/damage';
import { HF, registerAbilityFlags } from '../../combat/flags';
import { applyStatus } from '../../combat/status';
import { moveActor, sweepFree } from '../../core/collision';
import type { Actor, Delayed, Zone } from '../../core/entities';
import { DTYPE_INDEX, S } from '../../core/stats';
import { World } from '../../core/world';
import { capSummons } from './beasts';
import { BLEED, DEG, POISON, ROOT, UNSTOPPABLE, abilityOf, areaOf, impactSfx, placeZone, replaceZones, statusList } from './common';

const scratch: Actor[] = [];
const tickScratch: Actor[] = [];

// ── Heilkreis ──────────────────────────────────────────────────────────────────
const HAIN_STATS: StatMod[] = [{ stat: 'damageTaken', op: 'more', value: -1 }];

/** Schützender Hain: everyone inside takes less damage; the buff outlives one tick so that it never flickers. */
function heilkreisTick(w: World, z: Zone): void {
  if (z.n0 <= 0) return;
  const n = actorsInZone(w, z, z.team, tickScratch);
  for (let i = 0; i < n; i++) addBuff(tickScratch[i], 'dr_schutzhain', 'Schützender Hain', 'barrier:nature', HAIN_STATS, z.tickInterval + 0.5, 1, z.n0);
}

registerAbilityScript('dr_heilkreis', {
  fire(c) {
    const { w, actor: a, ab } = c;
    const radius = c.p('radius');
    const ring = c.flag('dornenring');
    const burst = c.flag('bluetenregen');
    // one circle per druid: a new one replaces the old one (no stacked healing)
    replaceZones(w, a, ab.id);
    const id = c.flag('wanderhain') ? 'dr_heilkreis_wanderhain' : ring ? 'dr_heilkreis_dornenring' : 'dr_heilkreis_zone';
    const z = placeZone(w, a, ab, id, a.x, a.y, radius, c.p('duration'), ring ? c.wd * c.p('ringCoeff') : 0);
    if (z) {
      z.healCoeff = c.p('healCoeff');
      z.healPct = c.p('healPct');
      z.n0 = c.p('allyDamageReduction');
      z.onTick = heilkreisTick;
    }
    const pulses = burst ? c.p('burstShare') * c.p('burstTicks') : 0;
    if (pulses > 0) {
      const n = w.queryTargets(a.x, a.y, c.area(radius), a.team, scratch);
      for (let i = 0; i < n; i++) {
        const t = scratch[i];
        healActor(w, a, t, pulses * (c.p('healCoeff') * c.wd + c.p('healPct') * t.maxHp));
        w.vfx('heal_nature_big', t.x, t.y, undefined, undefined, t.id);
      }
    }
    w.vfx(burst ? 'burst_nature_bloom' : (ab.def.vfx?.cast ?? 'cast_nature'), a.x, a.y, c.dir, burst ? c.area(radius) : 1, a.id);
    impactSfx(w, ab, a.x, a.y);
  },
});
registerAbilityFlags('dr_heilkreis', {
  wanderhain: 'the circle is attached to the druid (zone dr_heilkreis_wanderhain)',
  dornenring: 'the circle also hurts and slows enemies (ringCoeff; zone dr_heilkreis_dornenring)',
  bluetenregen: 'burstShare × burstTicks pulses are healed at once, the circle stays only briefly',
});

// ── Dornenwuchs ────────────────────────────────────────────────────────────────
const DW = 'dr_dornenwuchs';
/** Slow duration written into the ZoneDefs; longer slows (talents) come from the ability param. */
const FIELD_SLOW = 1.5;

/** Wall guard: re-armed every step while the wall stands; keeps ground enemies on the side they came from. */
function wallGuard(w: World, d: Delayed): void {
  const z = d.ref as Zone;
  if (!z.active || z.id !== d.n0) return;
  const n = w.queryTargets(z.x, z.y, z.radius + z.width, World.enemyTeam(z.team), scratch);
  const nx = -Math.sin(z.dir);
  const ny = Math.cos(z.dir);
  for (let i = 0; i < n; i++) {
    const e = scratch[i];
    if (e.boss || e.miniboss || e.flying || (e.enemyDef && e.enemyDef.category === 'brute')) continue;
    const dx = e.x - z.x;
    const dy = e.y - z.y;
    if (Math.abs(dx * ny - dy * nx) > z.radius + e.radius * 0.5) continue;
    const side = dx * nx + dy * ny;
    // stays in touch with the thorns, so that the wall keeps ticking
    const push = z.width + e.radius * 0.95 - Math.abs(side);
    if (push <= 0) continue;
    const s = side >= 0 ? push : -push;
    moveActor(w, e, nx * s, ny * s);
  }
  d.fn = wallGuard;
  d.t = 0;
}

function growRanken(w: World, owner: Actor, ab: ResolvedAbility, d: Delayed): void {
  const def = DB.summons.find('summon_dornenranke');
  const n = Math.round(ab.params.ranken ?? 0);
  if (!def || n <= 0) return;
  capSummons(w, owner, def, def.cap, n);
  const rng = w.rng.combat;
  const off = rng.range(0, Math.PI * 2);
  let first: Actor | null = null;
  for (let i = 0; i < n; i++) {
    // evenly around the impact point: at least 1.5 m apart
    const ang = off + (i / n) * Math.PI * 2 + rng.range(-0.3, 0.3);
    const dist = Math.max(1, d.radius * rng.range(0.4, 0.6));
    const m = spawnSummon(w, def, owner, d.x + Math.cos(ang) * dist, d.y + Math.sin(ang) * dist, 0, false, 0, 0, 99);
    w.vfx('spawn_nature', m.x, m.y, 0, 1, m.id);
    if (!first) first = m;
  }
  if (first) notifySummoned(w, owner, first);
}

/** After the eruption: bleeding / poison on everyone hit, then the lingering part of the chosen variant. */
function dornenwuchsErupted(w: World, d: Delayed): void {
  const owner = w.getAlive(d.srcId);
  const ab = abilityOf(owner, DW);
  if (!owner || !ab) return;
  const p = ab.params;
  const bleed = Math.round(p.bleedStacks ?? 0);
  const poison = Math.round(p.poisonStacks ?? 0);
  if (bleed > 0 || poison > 0) {
    const n = w.queryTargets(d.x, d.y, d.radius, World.enemyTeam(d.team), scratch);
    for (let i = 0; i < n; i++) {
      if (bleed > 0) applyStatus(w, scratch[i], BLEED, bleed, 0, owner);
      if (poison > 0) applyStatus(w, scratch[i], POISON, poison, 0, owner);
    }
  }
  impactSfx(w, ab, d.x, d.y);
  if (ab.flags.has('dornenranke')) {
    growRanken(w, owner, ab, d);
    return;
  }
  const amount = owner.stats[S.weaponDamage] * d.scale * (p.tickCoeff ?? 0);
  if (ab.flags.has('dornenwall')) {
    const z = placeZone(w, owner, ab, 'dr_dornenwall', d.x, d.y, (p.wallLength ?? 7) / 2, p.duration, amount);
    if (!z) return;
    z.dir = d.dir + Math.PI / 2; // across the line druid → target
    const wounds = Math.round(p.wallBleed ?? 0);
    if (wounds > 0) z.statuses = statusList('bleed', wounds);
    const g = w.schedule(0, wallGuard);
    g.ref = z;
    g.n0 = z.id;
    return;
  }
  const spores = ab.flags.has('giftsporen');
  const z = placeZone(w, owner, ab, spores ? 'dr_giftsporen' : 'dr_dornenfeld', d.x, d.y, p.radius, p.duration, amount);
  if (z && !spores && (p.slowDuration ?? 0) > FIELD_SLOW) z.statuses = statusList('slow', 1, p.slowDuration);
}

registerAbilityScript(DW, {
  fire(c) {
    const a = c.actor;
    const d = scheduleBlast(c, c.p('delay', 0.3), c.tx, c.ty, c.area(c.p('radius')), c.p('coeff'), c.flag('giftsporen') ? 'explosion_poison' : null);
    d.ref = dornenwuchsErupted;
    c.w.vfx(c.ab.def.vfx?.cast ?? 'cast_nature', a.x, a.y, c.dir, 1, a.id);
  },
});
registerAbilityFlags(DW, {
  dornenranke: 'thorn turrets (ranken × summon_dornenranke) instead of the field',
  dornenwall: 'blocking wall across the aim direction (wallLength, wallBleed; zone dr_dornenwall)',
  giftsporen: 'poison cloud instead of the field (zone dr_giftsporen, synergy tag poison_cloud)',
});

// ── Wurzelgefängnis ────────────────────────────────────────────────────────────
const WG = 'dr_wurzelgefaengnis';
/** The roots let go within this many seconds after the status is gone. */
const CRUSH_POLL = 0.05;

function crush(w: World, tgt: Actor, amount: number, srcId: number): void {
  const owner = w.getAlive(srcId);
  const ab = abilityOf(owner, WG);
  if (!ab || !tgt.targetable) return;
  dealDamage(w, owner, tgt, amount, DTYPE_INDEX[ab.dtype], ab.hf, WG, ab.tags);
  w.vfx('burst_nature_thorns', tgt.x, tgt.y, 0, 1);
}

function crushWatch(w: World, d: Delayed): void {
  const t = d.ref as Actor;
  if (!t.active || !t.alive || t.id !== d.n0) return;
  if ((t.statusMask & (1 << ROOT)) !== 0) {
    d.fn = crushWatch;
    d.t = CRUSH_POLL;
    return;
  }
  crush(w, t, d.amount, d.srcId);
}

function rootsErupted(w: World, d: Delayed): void {
  const owner = w.getAlive(d.srcId);
  const ab = abilityOf(owner, WG);
  if (!owner || !ab) return;
  impactSfx(w, ab, d.x, d.y);
  const amount = owner.stats[S.weaponDamage] * d.scale * (ab.params.crushCoeff ?? 0);
  // own list: applying a root fires triggers that may run other nature scripts
  const n = w.queryTargets(d.x, d.y, d.radius, World.enemyTeam(d.team), tickScratch);
  for (let i = 0; i < n; i++) {
    const t = tickScratch[i];
    if (applyStatus(w, t, ROOT, 1, ab.params.rootDuration ?? 0, owner)) {
      const g = w.schedule(CRUSH_POLL, crushWatch);
      g.ref = t;
      g.n0 = t.id;
      g.srcId = owner.id;
      g.amount = amount;
    } else if (t.alive) crush(w, t, amount, owner.id); // cannot be rooted: crushed at once
  }
}

registerAbilityScript(WG, {
  fire(c) {
    const d = scheduleBlast(c, c.p('delay', 0.3), c.tx, c.ty, c.area(c.p('radius')), c.p('coeff'));
    d.ref = rootsErupted;
    c.w.vfx(c.ab.def.vfx?.cast ?? 'cast_nature', c.actor.x, c.actor.y, c.dir, 1, c.actor.id);
  },
});

// ── Sturmböe ───────────────────────────────────────────────────────────────────
/** Pull of the 'sog' variant towards the centre in m/s. */
const VORTEX_PULL = 2.2;

registerAbilityScript('dr_sturmboee', {
  fire(c) {
    const { w, actor: a, ab } = c;
    const len = c.area(ab.range);
    // hitArc applies the `knockback` param to every victim
    hitArc(c, a.x, a.y, c.dir, len, (c.p('coneDeg', 70) / 2) * DEG, c.p('coeff'), HF.Aoe);
    const vortex = c.flag('sog');
    const thunder = c.flag('gewitter');
    const zoneId = thunder ? 'dr_sturmboee_gewitter' : vortex ? 'dr_sturmboee_sog' : 'dr_sturmboee_zone';
    const spot = sweepFree(w, a.x, a.y, c.dir, c.p('zoneOffset', 4), 0.4, true);
    const z = placeZone(w, a, ab, zoneId, spot.x, spot.y, c.p('radius'), c.p('duration'), c.wd * c.p('tickCoeff'));
    if (z) {
      const poison = Math.round(c.p('poisonStacks'));
      if (poison > 0) z.statuses = statusList('poison', poison);
      if (vortex) {
        z.pull = VORTEX_PULL;
        z.spin = 2;
      }
    }
    w.vfx(thunder ? 'burst_lightning_wind' : (ab.def.vfx?.cast ?? 'burst_nature_wind'), a.x, a.y, c.dir, len, a.id);
    impactSfx(w, ab, a.x, a.y);
  },
});
registerAbilityFlags('dr_sturmboee', {
  sog: 'the wind zone drags enemies to its centre (zone dr_sturmboee_sog)',
  gewitter: 'thunderstorm: the wind zone ticks with lightning (zone dr_sturmboee_gewitter), combines with sog',
});

// ── Zorn des Waldes ────────────────────────────────────────────────────────────
const ZW = 'dr_zorn_des_waldes';
const SPEAR_DELAY = 0.35;

/** Each tick thorn spears break out under up to n1 different random enemies (n0 base damage, n2 radius). */
function urwaldTick(w: World, z: Zone): void {
  const owner = w.getAlive(z.ownerId);
  const ab = abilityOf(owner, ZW);
  if (!owner || !ab) return;
  const n = actorsInZone(w, z, World.enemyTeam(z.team), tickScratch);
  const count = Math.min(n, z.n1);
  for (let i = 0; i < count; i++) {
    const k = w.rng.combat.int(i, n - 1);
    const t = tickScratch[k];
    tickScratch[k] = tickScratch[i];
    tickScratch[i] = t;
    const d = w.schedule(SPEAR_DELAY, blastNow);
    d.srcId = owner.id;
    d.ownerPlayer = z.ownerPlayer;
    d.team = z.team;
    d.x = t.x;
    d.y = t.y;
    d.radius = z.n2;
    d.amount = z.n0;
    d.dtype = ab.dtype;
    d.hf = ab.hf | HF.Aoe | HF.NoCharge; // the forest must not pay for the next forest
    d.abilityId = ZW;
    d.tags = ab.tags;
    d.vfx = 'pillar_nature_thorns';
    d.teleId = w.telegraph({ k: 'circle', r: z.n2 }, t.x, t.y, 0, SPEAR_DELAY, false);
    impactSfx(w, ab, t.x, t.y);
  }
}

registerAbilityScript(ZW, {
  begin(c) {
    applyStatus(c.w, c.actor, UNSTOPPABLE, 1, c.ab.windup + 0.1, c.actor);
  },
  fire(c) {
    const { w, actor: a, ab } = c;
    const r = c.area(c.p('radius'));
    hitCircle(c, a.x, a.y, r, c.p('coeff'));
    const n = w.queryTargets(a.x, a.y, r, World.enemyTeam(a.team), tickScratch);
    for (let i = 0; i < n; i++) applyStatus(w, tickScratch[i], ROOT, 1, c.p('rootDuration'), a);
    const z = placeZone(w, a, ab, 'dr_urwald', a.x, a.y, c.p('radius'), c.p('duration'));
    if (z) {
      z.n0 = c.wd * c.p('spearCoeff');
      z.n1 = Math.round(c.p('spearCount'));
      z.n2 = areaOf(a, c.p('spearRadius'));
      z.onTick = urwaldTick;
    }
    w.vfx(ab.def.vfx?.cast ?? 'nova_nature_big', a.x, a.y, 0, r, a.id);
    w.emit({ t: 'shake', amount: 0.5, dur: 0.3 });
  },
});
