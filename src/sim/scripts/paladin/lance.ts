/**
 * Lichtlanze: piercing lance that heals the allies it passes.
 * Forms: sonnenspeer (detonates), prisma (splits at the first enemy), strahl (channelled beam), segnend (blesses).
 * Every form follows the resolved damage type: with `dtype:lightning` (Gewitterlanze) all of them are lightning.
 */
import { DB } from '../../../data/registry';
import { ANIM_IDS } from '../../../data/types';
import { distToSegment, turnTowards } from '../../../shared/math';
import { hitLine, projDef, rayLength, reactAt, shoot } from '../../abilities/prims';
import { spawnProjectile } from '../../abilities/projectiles';
import { registerAbilityScript } from '../../abilities/registry';
import { effectiveRange, pickEnemy } from '../../abilities/targeting';
import type { AbilityScript, CastCtx } from '../../abilities/types';
import type { ResolvedAbility } from '../../build/ability';
import { healActor } from '../../combat/damage';
import { HF, registerAbilityFlags } from '../../combat/flags';
import { applyStatus } from '../../combat/status';
import type { Actor, Projectile } from '../../core/entities';
import type { World } from '../../core/world';
import type { PlayerState } from '../../players/player';
import { DEG, ID, STATUS, partnerUp, sfx, stateOf } from './state';

const SPLIT_FAN = 40 * DEG;
const SPLIT_TAGS: readonly string[] = ['spell', 'ranged', 'projectile', 'holy'];
const SPLIT_TAGS_THUNDER: readonly string[] = ['spell', 'ranged', 'projectile', 'lightning'];
const BEAM_TURN = 90 * DEG;
const CHANNEL_ANIM = ANIM_IDS.indexOf('channel');

/** Gewitterlanze: the lance deals lightning damage. */
const isThunder = (ab: ResolvedAbility): boolean => ab.dtype === 'lightning';

/** Heal (and bless) one ally touched by the lance. */
function touchAlly(w: World, p: PlayerState, ab: ResolvedAbility, ally: Actor): void {
  healActor(w, p.actor, ally, ally.maxHp * (ab.params.allyHealPct ?? 0));
  if (ab.flags.has('segnend')) applyStatus(w, ally, STATUS.blessed, 1, ab.params.blessDuration ?? 4, p.actor);
  w.vfx('heal_holy_small', ally.x, ally.y, undefined, undefined, ally.id);
}

/** Allies of a lance: the standing partner and the own Lichtwächter. */
function ally(w: World, p: PlayerState, i: number): Actor | null {
  if (i === 0) return partnerUp(w, p)?.actor ?? null;
  return w.getAlive(stateOf(p).guardId);
}

// projectile scratch: n0 = undiminished amount, n1 = enemies hit, n2 = bit mask of healed allies
function healPassed(w: World, pr: Projectile, radius: number): void {
  const p = pr.ownerPlayer >= 0 ? w.players[pr.ownerPlayer] : null;
  const ab = p ? p.build.ability(ID.lanze) : null;
  if (!p || !ab) return;
  for (let i = 0; i < 2; i++) {
    if ((pr.n2 & (1 << i)) !== 0) continue;
    const t = ally(w, p, i);
    if (!t) continue;
    const dx = t.x - pr.x;
    const dy = t.y - pr.y;
    const r = radius + t.radius;
    if (dx * dx + dy * dy > r * r) continue;
    pr.n2 |= 1 << i;
    touchAlly(w, p, ab, t);
  }
}
function lanceTick(w: World, pr: Projectile): void {
  healPassed(w, pr, pr.radius);
}
/** After each hit the lance loses power; `prisma` splits at the first enemy. */
function lanceHit(w: World, pr: Projectile, e: Actor): void {
  const p = pr.ownerPlayer >= 0 ? w.players[pr.ownerPlayer] : null;
  const ab = p ? p.build.ability(ID.lanze) : null;
  if (!p || !ab) return;
  pr.n1++;
  pr.amount = pr.n0 * Math.max(ab.params.minDamagePct ?? 0.5, 1 - (ab.params.falloff ?? 0.12) * pr.n1);
  if (pr.n1 !== 1 || !ab.flags.has('prisma')) return;
  const thunder = isThunder(ab);
  const def = DB.projectiles.find(thunder ? 'pa_gewitterlanze_splitter' : 'pa_lichtlanze_splitter');
  if (!def) return;
  const n = Math.max(1, ab.params.splitCount ?? 3);
  const wd = pr.n0 / Math.max(1e-6, ab.params.coeff ?? 1); // attack damage at the throw
  for (let i = 0; i < n; i++) {
    const dir = n === 1 ? pr.dir : pr.dir - SPLIT_FAN / 2 + (SPLIT_FAN * i) / (n - 1);
    const s = spawnProjectile(w, def, p.actor, e.x, e.y, dir, wd * (ab.params.splitCoeff ?? 0.45), ab.dtype);
    s.hf = HF.Spell | HF.Ranged | HF.Skill;
    s.abilityId = ID.lanze;
    s.tags = thunder ? SPLIT_TAGS_THUNDER : SPLIT_TAGS;
    if (thunder && ab.statuses.length > 0) s.statuses = ab.statuses;
    s.hitIds[0] = e.id; // never the enemy they split from
    s.hitCount = 1;
  }
  w.vfx(thunder ? 'burst_lightning_small' : 'burst_holy_small', e.x, e.y, pr.dir);
}
/** Sonnenspeer: everybody caught in the explosion is blinded. */
function spearHit(w: World, pr: Projectile, e: Actor, _dealt: number, avoided: boolean): void {
  const p = pr.ownerPlayer >= 0 ? w.players[pr.ownerPlayer] : null;
  const ab = p ? p.build.ability(ID.lanze) : null;
  if (p && ab && e.alive && !avoided) applyStatus(w, e, STATUS.blind, 1, ab.params.blindDuration ?? 2, p.actor);
}
function spearEnd(w: World, pr: Projectile): void {
  healPassed(w, pr, pr.explodeRadius);
  sfx(w, 'sfx_light_lance_explode', pr.x, pr.y);
}

const lance: AbilityScript = {
  fire(c) {
    const spear = c.flag('sonnenspeer');
    const thunder = isThunder(c.ab);
    const def = thunder
      ? projDef(spear ? 'pa_gewitterlanze_sonnenspeer' : 'pa_gewitterlanze_proj')
      : projDef(spear ? 'pa_lichtlanze_sonnenspeer' : 'pa_lichtlanze_proj');
    if (!def) return;
    const first = 1 + c.p('firstHitBonus', 0.3);
    const pr = shoot(c, def, c.dir, c.p('coeff', 1.9) * first);
    pr.n0 = pr.amount / first;
    pr.onTickFn = lanceTick;
    if (thunder) pr.vfxImpact = 'hit_lightning';
    if (spear) {
      pr.explodeRadius = c.area(c.p('explodeRadius', 3.5));
      pr.explodeMul = 1 / first; // only the enemy struck directly takes the first-hit bonus
      pr.vfxImpact = thunder ? 'explosion_lightning' : 'explosion_holy';
      pr.onHitFn = spearHit;
      pr.onEnd = spearEnd;
    } else pr.onHitFn = lanceHit;
    c.w.vfx(thunder ? 'cast_lightning' : (c.ab.def.vfx?.cast ?? 'cast_holy'), c.actor.x, c.actor.y, c.dir, 1, c.actor.id);
  },
};

/** One pulse of the Läuternder Strahl. */
function pulse(c: CastCtx): void {
  const a = c.actor;
  const w = c.w;
  const p = c.player;
  const len = rayLength(w, a.x, a.y, c.dir, effectiveRange(a, c.ab));
  const ex = a.x + Math.cos(c.dir) * len;
  const ey = a.y + Math.sin(c.dir) * len;
  hitLine(c, a.x, a.y, c.dir, len, 0.5, c.p('beamTickCoeff', 0.45));
  // the beam is a holy lance along its whole length (hitLine only checks around the middle)
  for (let d = 1; d < len; d += 1.5) reactAt(c, a.x + Math.cos(c.dir) * d, a.y + Math.sin(c.dir) * d, 0.6);
  if (p) {
    for (let i = 0; i < 2; i++) {
      const t = ally(w, p, i);
      if (t && distToSegment(t.x, t.y, a.x, a.y, ex, ey) <= 0.5 + t.radius) touchAlly(w, p, c.ab, t);
    }
  }
  if (!w.eventsSaturated) w.emit({ t: 'vfx', fx: isThunder(c.ab) ? 'beam_lightning' : 'beam_holy', x: a.x, y: a.y, dir: c.dir, x2: ex, y2: ey, ent: a.id, dur: c.p('channel', 1.2) / Math.max(1, c.p('beamTicks', 6)) });
}

const beam: AbilityScript = {
  begin(c) {
    c.actor.anim = CHANNEL_ANIM;
  },
  fire(c) {
    sfx(c.w, 'sfx_light_beam_loop', c.actor.x, c.actor.y);
    if (c.cast) c.cast.n1 = 1;
    pulse(c);
  },
  tick(c, dt) {
    const cs = c.cast;
    if (!cs) return false;
    const a = c.actor;
    const inp = c.player ? c.player.input : null;
    let want = c.dir;
    if (inp && (inp.ax !== 0 || inp.ay !== 0)) want = Math.atan2(inp.ay, inp.ax);
    else if (!c.manual) {
      if (!c.target || !c.target.targetable) c.target = pickEnemy(c.w, a, c.ab.range + 1, c.dir, true);
      if (c.target) want = Math.atan2(c.target.y - a.y, c.target.x - a.x);
    }
    c.dir = turnTowards(c.dir, want, BEAM_TURN * dt);
    a.facing = c.dir;
    cs.acc += dt;
    const total = Math.max(1, c.p('beamTicks', 6));
    const every = c.p('channel', 1.2) / total;
    while (cs.acc >= every && cs.n1 < total) {
      cs.acc -= every;
      cs.n1++;
      pulse(c);
    }
    return true;
  },
};

registerAbilityScript(ID.lanze, {
  select: (ab) => (ab.flags.has('strahl') ? beam : lance),
  fire: lance.fire,
});
registerAbilityFlags(ID.lanze, {
  segnend: 'allies healed by the lance are blessed (blessDuration)',
  sonnenspeer: 'does not pierce: explodes (explodeRadius) and blinds (blindDuration)',
  prisma: 'splits into splitCount small lances (splitCoeff) at the first enemy',
  strahl: 'channelled beam: beamTicks pulses of beamTickCoeff over `channel` seconds',
});
