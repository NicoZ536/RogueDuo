/**
 * Doppelgänger and Schattenklone: behaviour of the two Schatten summons, the abilities that raise them and the
 * mirror variant (the decoy repeats the owner's basic attacks).
 *
 * Unit scratch (Actor.s0..s3): s0 seconds to the next taunt, s1 seconds to the next feint, s2 taunt radius
 * (0 = none), s3 variant bits.
 */
import { DB } from '../../../data/registry';
import { ANIM_IDS } from '../../../data/types';
import { PROJ_BOLT, PROJ_BOLT_EXPLOSIVE, SUMMON_CLONE, SUMMON_DECOY } from '../../../data/content/classes/schatten/helpers';
import { inCone } from '../../../shared/math';
import { projDef } from '../../abilities/prims';
import { spawnProjectile } from '../../abilities/projectiles';
import { registerAbilityScript } from '../../abilities/registry';
import { expireSummon, notifySummoned, registerSummonHooks, spawnSummon } from '../../abilities/summons';
import type { CastCtx } from '../../abilities/types';
import { dealDamage } from '../../combat/damage';
import { HF, registerAbilityFlags } from '../../combat/flags';
import type { DamageWatcher } from '../../combat/hitHooks';
import { applyStatus } from '../../combat/status';
import { TEAM_ENEMY, type Actor } from '../../core/entities';
import { DTYPE_INDEX, S } from '../../core/stats';
import type { World } from '../../core/world';
import { tauntEnemy } from '../../enemies/ai';
import { CONFUSE, STEALTH, WEAKEN, areaHit, areaOf, aura, param, sfx, withTag } from './common';

const VOLATILE = 1;
const MIRROR = 2;
const BULWARK = 4;
const TAUNT_EVERY = 1;
const TAUNT_RADIUS = 8;
const WEAKEN_DUR = 3;
const BLAST_TAGS: readonly string[] = ['aoe', 'summon', 'shadow'];
const CLONE_TAGS: readonly string[] = ['aoe', 'summon', 'shadow', 'ultimate'];
const ANIM_ATTACK = ANIM_IDS.indexOf('attack1');
const found: Actor[] = [];
const struck: Actor[] = [];

/** Detonation of a fallen decoy / clone: the owner's stats, plus the owner's minionDamage. */
function detonate(w: World, a: Actor, abilityId: string, coeff: number, radius: number, tags: readonly string[], fx: string): void {
  const p = a.ownerPlayer >= 0 ? w.players[a.ownerPlayer] : null;
  const ab = p ? p.build.ability(abilityId) : null;
  if (!p || !ab) return;
  if (coeff <= 0) {
    w.vfx('death_shadow', a.x, a.y);
    return;
  }
  const st = p.actor.stats;
  const r = areaOf(p.actor, radius);
  w.vfx(fx, a.x, a.y, 0, r);
  sfx(w, 'sfx_decoy_explode', a.x, a.y);
  areaHit(w, p, ab, a.x, a.y, r, st[S.weaponDamage] * coeff * (1 + st[S.minionDamage]), 'shadow', HF.Proc, tags);
}

function decoyGone(w: World, a: Actor): void {
  const p = a.ownerPlayer >= 0 ? w.players[a.ownerPlayer] : null;
  const ab = p ? p.build.ability('sc_doppelgaenger') : null;
  if (!ab) return;
  // decoys of talents (effect summons) use the unmodified numbers of the ability
  const pr = a.extraSummon ? ab.def.params : ab.params;
  const hot = (a.s3 & VOLATILE) !== 0;
  detonate(w, a, ab.id, pr.explodeCoeff ?? 0, pr.explodeRadius ?? 3, hot ? withTag(BLAST_TAGS, 'explosive') : BLAST_TAGS, hot ? 'explosion_shadow_big' : 'explosion_shadow');
}
function cloneGone(w: World, a: Actor): void {
  const p = a.ownerPlayer >= 0 ? w.players[a.ownerPlayer] : null;
  const ab = p ? p.build.ability('sc_maskenball') : null;
  if (ab) detonate(w, a, ab.id, param(ab, 'explodeCoeff'), param(ab, 'explodeRadius', 3), CLONE_TAGS, 'explosion_shadow');
}

registerSummonHooks(SUMMON_DECOY, {
  onSpawn(_w, a) {
    a.onGone = decoyGone;
    a.s0 = 0;
    a.s1 = 0.4;
    a.s2 = TAUNT_RADIUS;
    a.s3 = 0;
  },
  tick(w, a, _owner, dt) {
    const def = a.summonDef;
    if (!def) return;
    a.s0 -= dt;
    if (a.s0 <= 0 && a.s2 > 0) {
      a.s0 = TAUNT_EVERY;
      const n = w.queryTargets(a.x, a.y, a.s2, TEAM_ENEMY, found);
      for (let i = 0; i < n; i++) tauntEnemy(w, found[i], a, TAUNT_EVERY + 0.1);
    }
    a.s1 -= dt;
    if (a.s1 > 0 || (a.s3 & MIRROR) !== 0) return;
    // feint: a weak swing at whoever stands next to the decoy
    const t = w.nearestTarget(a.x, a.y, def.attack.range + a.radius, TEAM_ENEMY);
    if (!t) return;
    a.s1 = def.attack.cooldown;
    swingAnim(a, Math.atan2(t.y - a.y, t.x - a.x));
    dealDamage(w, a, t, a.stats[S.weaponDamage] * def.damageCoeff, DTYPE_INDEX[def.attack.dtype], HF.Proc | HF.Melee, def.id, def.tags);
  },
});
registerSummonHooks(SUMMON_CLONE, {
  onSpawn(_w, a) {
    a.onGone = cloneGone;
  },
  // clones gang up on whatever the owner is fighting
  pickTarget(w, a, owner) {
    const t = owner.player ? owner.player.ctx.target : null;
    if (!t || !t.alive || !t.targetable || t.team !== TEAM_ENEMY || !w.getAlive(t.id)) return undefined;
    const dx = t.x - a.x;
    const dy = t.y - a.y;
    return dx * dx + dy * dy <= 144 ? t : undefined;
  },
});

function swingAnim(a: Actor, dir: number): void {
  a.facing = dir;
  a.anim = ANIM_ATTACK;
  a.animSeq = (a.animSeq + 1) & 0xffff;
  a.animDur = a.animT = 0.35;
}

/** Enemies hitting a "Lockvogel" are weakened. One shared watcher per world, present while such a decoy may live. */
const bulwark: DamageWatcher = {
  onDamage(w, src, tgt) {
    if (tgt.team === TEAM_ENEMY || !src || src.team !== TEAM_ENEMY || (tgt.s3 & BULWARK) === 0) return;
    if (!tgt.summonDef || tgt.summonDef.id !== SUMMON_DECOY || !src.alive) return;
    applyStatus(w, src, WEAKEN, 1, WEAKEN_DUR, w.getAlive(tgt.ownerId));
  },
};

/** Let the oldest unit of the ability pool fall (and explode) until fewer than `cap` are left. */
function makeRoom(w: World, ownerId: number, defId: string, cap: number): void {
  for (let guard = 0; guard < 16; guard++) {
    let n = 0;
    let oldest: Actor | null = null;
    for (let i = 0; i < w.actors.length; i++) {
      const a = w.actors[i];
      if (!a.alive || a.ownerId !== ownerId || a.extraSummon || !a.summonDef || a.summonDef.id !== defId) continue;
      n++;
      if (!oldest || a.life < oldest.life) oldest = a;
    }
    if (n < cap || !oldest) return;
    expireSummon(w, oldest);
    if (oldest.onGone) oldest.onGone(w, oldest);
  }
}

registerAbilityScript('sc_doppelgaenger', {
  fire(c) {
    const def = DB.summons.find(SUMMON_DECOY);
    if (!def) return;
    const { w, actor: a, ab } = c;
    const base = Math.max(1, c.p('cap', 1));
    makeRoom(w, a.id, def.id, base + Math.round(a.stats[S.minionCount]));
    const fuse = c.p('fuse');
    const d = spawnSummon(w, def, a, a.x, a.y, fuse > 0 ? fuse : c.p('duration', 6), false, c.p('hpPct', 0.5), 0, base);
    d.facing = a.facing;
    d.s3 = (c.flag('volatile') ? VOLATILE : 0) | (c.flag('mirror') ? MIRROR : 0) | (c.flag('bulwark') ? BULWARK : 0);
    d.s2 = (d.s3 & MIRROR) !== 0 ? 0 : c.p('tauntRadius', TAUNT_RADIUS);
    if ((d.s3 & MIRROR) !== 0) d.taunt = 0;
    if ((d.s3 & BULWARK) !== 0) {
      if (!w.damageWatchers.includes(bulwark)) w.damageWatchers.push(bulwark);
      aura(w, 'shield_shadow', d, d.id, d.life);
    }
    if (fuse > 0) aura(w, 'aura_shadow_fuse', d, d.id, d.life);
    applyStatus(w, a, STEALTH, 1, c.p('stealthDuration', 1.5), a);
    notifySummoned(w, a, d);
    w.vfx(ab.def.vfx?.cast ?? 'spawn_shadow', a.x, a.y, c.dir, 1, d.id);
  },
});

registerAbilityScript('sc_maskenball', {
  fire(c) {
    const def = DB.summons.find(SUMMON_CLONE);
    if (!def) return;
    const { w, actor: a, ab } = c;
    makeRoom(w, a.id, def.id, 1); // clones of an earlier use go off first
    const n = Math.max(1, c.p('count', 3));
    let first: Actor | null = null;
    for (let i = 0; i < n; i++) {
      const ang = a.facing + (i / n) * Math.PI * 2;
      const m = spawnSummon(w, def, a, a.x + Math.cos(ang) * 1.5, a.y + Math.sin(ang) * 1.5, c.p('duration', 10), false, 0, c.p('cloneCoeff', 0.45), n);
      if (!first) first = m;
    }
    const r = c.area(c.p('confuseRadius', 8));
    const k = w.queryTargets(a.x, a.y, r, TEAM_ENEMY, struck);
    for (let i = 0; i < k; i++) {
      const e = struck[i];
      if (!e.boss) applyStatus(w, e, CONFUSE, 1, c.p('confuseDuration', 2.5), a);
    }
    applyStatus(w, a, STEALTH, 1, c.p('stealthDuration', 2), a);
    if (first) notifySummoned(w, a, first);
    w.vfx(ab.def.vfx?.cast ?? 'nova_shadow_big', a.x, a.y, 0, r, a.id);
    w.emit({ t: 'shake', amount: 0.3, dur: 0.25 });
  },
});

// ── Spiegelbild: decoys repeat the owner's basic attacks ─────────────────────

/** Enemy the mirroring decoy turns to (within 1.5 × the attack range), null = the decoy does nothing. */
function mirrorTarget(c: CastCtx, d: Actor): Actor | null {
  return c.w.nearestTarget(d.x, d.y, c.ab.range * 1.5, TEAM_ENEMY);
}
function mirrors(c: CastCtx, a: Actor): boolean {
  return a.alive && a.ownerId === c.actor.id && !a.extraSummon && (a.s3 & MIRROR) !== 0 && a.summonDef !== null && a.summonDef.id === SUMMON_DECOY;
}
function mirrorCoeff(c: CastCtx): number {
  const ab = c.player ? c.player.build.ability('sc_doppelgaenger') : null;
  return ab ? param(ab, 'mirrorCoeff') : 0;
}

/** Same arc and coefficient as the owner's swing, from the decoy towards its nearest enemy. */
export function mirrorSwing(c: CastCtx, coeff: number, half: number): void {
  const mul = mirrorCoeff(c);
  if (mul <= 0) return;
  const w = c.w;
  for (let i = 0; i < w.actors.length; i++) {
    const d = w.actors[i];
    if (!mirrors(c, d)) continue;
    const t = mirrorTarget(c, d);
    if (!t) continue;
    const dir = Math.atan2(t.y - d.y, t.x - d.x);
    swingAnim(d, dir);
    // the decoy cannot step forward: it reaches as far as it looks for targets
    const r = c.area(c.ab.range) * 1.5 + d.radius;
    const n = w.queryTargets(d.x, d.y, r, TEAM_ENEMY, struck);
    for (let k = 0; k < n; k++) {
      const e = struck[k];
      if (!inCone(d.x, d.y, dir, half, r, e.x, e.y, e.radius)) continue;
      dealDamage(w, d, e, d.stats[S.weaponDamage] * coeff * mul, DTYPE_INDEX[c.ab.dtype], c.ab.hf | HF.Proc, SUMMON_DECOY, c.ab.tags);
    }
    w.vfx('slash_shadow', d.x, d.y, dir, r, d.id);
  }
}

/** Same bolt as the owner's shot, from the decoy. */
export function mirrorShot(c: CastCtx, explosive: boolean): void {
  const mul = mirrorCoeff(c);
  if (mul <= 0) return;
  const w = c.w;
  const def = projDef(explosive ? PROJ_BOLT_EXPLOSIVE : PROJ_BOLT);
  if (!def) return;
  for (let i = 0; i < w.actors.length; i++) {
    const d = w.actors[i];
    if (!mirrors(c, d)) continue;
    const t = mirrorTarget(c, d);
    if (!t) continue;
    const dir = Math.atan2(t.y - d.y, t.x - d.x);
    swingAnim(d, dir);
    const p = spawnProjectile(w, def, d, d.x, d.y, dir, d.stats[S.weaponDamage] * c.p(explosive ? 'explosiveCoeff' : 'coeff', 1) * mul, explosive ? 'shadow' : c.ab.dtype);
    p.hf = c.ab.hf | HF.Proc;
    p.abilityId = SUMMON_DECOY;
    p.tags = explosive ? withTag(c.ab.tags, 'explosive') : c.ab.tags;
    if (explosive) p.explodeRadius = c.area(c.p('explosiveRadius', 2.2));
    p.life = p.maxLife = (c.ab.range * 1.5) / p.speed;
  }
}

registerAbilityFlags('sc_doppelgaenger', {
  volatile: 'explodes by itself after `fuse` s; the blast carries the synergy tag explosive',
  mirror: 'no taunt; repeats the basic attacks of the owner with `mirrorCoeff`',
  bulwark: 'enemies that hit the decoy are weakened for 3 s',
});
