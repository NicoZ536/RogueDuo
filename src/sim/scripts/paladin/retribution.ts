/**
 * Vergeltungsschlag: a holy blow that releases part of the damage taken lately and always crits as a counter.
 * Forms: parade (parry stance), richthammer (thrown hammer), erschuetterung (all-round quake).
 * Richtspruch: area taunt with a mark; kettenurteil lets the mark jump when its bearer dies.
 */
import { ANIM_IDS } from '../../../data/types';
import { hit, hitProps, projDef, reactAt, shoot, zoneDef } from '../../abilities/prims';
import { registerAbilityScript } from '../../abilities/registry';
import { spawnZone } from '../../abilities/zones';
import type { AbilityScript, CastCtx } from '../../abilities/types';
import { HF, registerAbilityFlags } from '../../combat/flags';
import { registerPreDeathHook } from '../../combat/hooks';
import { applyStatus } from '../../combat/status';
import { TE, fireTriggers } from '../../combat/triggers';
import type { Actor, Delayed, Projectile } from '../../core/entities';
import type { World } from '../../core/world';
import { tauntEnemy } from '../../enemies/ai';
import type { PlayerState } from '../../players/player';
import { DEG, ID, STATUS, dist2, dropList, foesIn, foesInArc, gainFaith, grabList, link, sfx, stateOf, variant } from './state';

const ANIM_BLOCK = ANIM_IDS.indexOf('block');
const ANIM_SHOOT = ANIM_IDS.indexOf('shoot');
/** Share of the stored damage for everyone but the main target. */
const SPLASH = 0.5;
const RETURN_MUL = 0.5;
const HAMMER_TAGS: readonly string[] = ['ranged', 'projectile', 'holy', 'counter', 'hammer'];

/** Stored damage as a coefficient of the attack damage; empties the log. */
function release(c: CastCtx): number {
  const p = c.player;
  if (!p || !(c.wd > 0)) return 0;
  const st = stateOf(p);
  const stored = (c.p('storePct', 0.5) * st.logged(c.w.time, c.p('storeWindow', 4))) / c.wd;
  st.logA.fill(0);
  return Math.min(stored, c.p('storeCapCoeff', 2.5));
}
/** Remembers whether the button was pressed right after a hit (cast.n0). */
function noteCounter(c: CastCtx): void {
  if (c.cast && c.player) c.cast.n0 = c.w.time - stateOf(c.player).lastHitT <= c.p('counterWindow', 1.2) ? 1 : 0;
}
/** Extra hit flags of the blow; a counter also shortens the cooldown that has just started. */
function counterFlags(c: CastCtx): number {
  if (!c.cast || c.cast.n0 !== 1) return 0;
  const s = c.player && c.slot >= 0 ? c.player.slots[c.slot] : null;
  if (s && s.cd > 0) s.cd = Math.max(0.001, s.cd - s.cdMax * c.p('counterCdRefund', 0.4));
  return HF.ForceCrit;
}

/** The blow: arc in front, the stored damage hits the main target in full. Returns the number of enemies hit. */
function strike(c: CastCtx, mul: number, hf: number, stun: number): number {
  const a = c.actor;
  const w = c.w;
  const r = c.area(c.p('reach', 3)) + a.radius;
  const stored = release(c);
  const list = grabList();
  const n = foesInArc(w, a.x, a.y, c.dir, r, (c.p('arcDeg', 140) / 2) * DEG, list);
  let main = c.target && list.includes(c.target) ? c.target : null;
  if (!main) {
    let bd = Infinity;
    for (let i = 0; i < n; i++) {
      const dx = list[i].x - c.tx;
      const dy = list[i].y - c.ty;
      const d = dx * dx + dy * dy;
      if (d < bd) {
        bd = d;
        main = list[i];
      }
    }
  }
  const coeff = c.p('coeff', 2);
  for (let i = 0; i < n; i++) {
    const e = list[i];
    hit(c, e, (coeff + stored * (e === main ? 1 : SPLASH)) * mul, hf);
    if (stun > 0 && e.alive) applyStatus(w, e, STATUS.stun, 1, stun, a);
  }
  dropList();
  const fx = a.x + Math.cos(c.dir) * r * 0.55;
  const fy = a.y + Math.sin(c.dir) * r * 0.55;
  hitProps(c, fx, fy, r * 0.55, coeff * mul);
  reactAt(c, fx, fy, r * 0.5);
  w.vfx(c.ab.def.vfx?.cast ?? 'slash_holy_heavy', a.x, a.y, c.dir, r, a.id);
  if (n > 0) {
    w.vfx(c.ab.def.vfx?.impact ?? 'explosion_holy_small', main ? main.x : fx, main ? main.y : fy, c.dir, 1 + stored * 0.2);
    sfx(w, c.ab.def.audio?.impact, fx, fy);
  }
  return n;
}

const blow: AbilityScript = {
  begin: noteCounter,
  fire(c) {
    strike(c, 1, counterFlags(c), c.p('stunDuration'));
  },
};

/** Parade: the windup becomes a stance; the first blocked hit answers after 0.1 s, otherwise a weak blow follows. */
const parade: AbilityScript = {
  begin(c) {
    noteCounter(c);
    if (!c.player || !c.cast) return;
    const st = stateOf(c.player);
    const stance = c.p('parryWindow', 0.5);
    c.cast.t = stance;
    st.parryUntil = c.w.time + stance + 0.05;
    st.parried = false;
    c.actor.anim = ANIM_BLOCK;
    c.actor.animDur = c.actor.animT = stance + c.ab.recover;
    c.w.vfx('shield_holy_small', c.actor.x, c.actor.y, c.dir, 1, c.actor.id);
  },
  fire(c) {
    const st = c.player ? stateOf(c.player) : null;
    const parried = st !== null && st.parried;
    if (st) st.parryUntil = -1;
    const counter = counterFlags(c);
    if (parried) strike(c, 1 + c.p('parryBonus', 0.8), HF.ForceCrit, c.p('stunDuration', 1));
    else strike(c, c.p('whiffFactor', 0.7), counter, 0);
  },
  end(c, interrupted) {
    if (interrupted && c.player) stateOf(c.player).parryUntil = -1;
  },
};

/** Guard hook: is this hit parried? Hits from the front 180° are swallowed, stored in full and count as onBlock. */
export function parry(w: World, p: PlayerState, src: Actor | null, base: number, hf: number, abilityId: string | null): boolean {
  const st = stateOf(p);
  if (st.parryUntil < w.time || !src || (hf & HF.Zone) !== 0) return false; // ground fields cannot be parried
  const a = p.actor;
  const dx = src.x - a.x;
  const dy = src.y - a.y;
  if (dx * Math.cos(a.facing) + dy * Math.sin(a.facing) < 0) return false;
  st.log(w.time, base);
  st.lastHitT = w.time;
  if (!st.parried) {
    st.parried = true;
    if (p.cast.ab && p.cast.ab.id === ID.schlag && p.cast.t > 0.1) p.cast.t = 0.1;
    w.vfx('burst_holy_small', a.x + Math.cos(a.facing) * 0.6, a.y + Math.sin(a.facing) * 0.6, a.facing, 1);
    sfx(w, 'sfx_parry', a.x, a.y);
  }
  if (!w.eventsSaturated) w.emit({ t: 'miss', target: a.id, x: a.x, y: a.y, reason: 'block' });
  fireTriggers(w, p, TE.onBlock, src, abilityId);
  return true;
}

// Richthammer: n0 = damage without the stored bonus, n1 = enemies hit, n3 = 1 on the way back
function hammerHit(_w: World, pr: Projectile): void {
  if (pr.n1++ === 0 && pr.n3 === 0) pr.amount = pr.n0; // the stored damage only strikes the first enemy
}
function hammerTick(_w: World, pr: Projectile): void {
  if (!pr.returning || pr.n3 === 1) return;
  pr.n3 = 1;
  pr.amount = pr.n0 * RETURN_MUL;
}
const richthammer: AbilityScript = {
  begin(c) {
    noteCounter(c);
    c.actor.anim = ANIM_SHOOT;
  },
  fire(c) {
    const def = projDef('pa_richthammer_proj');
    if (!def) return;
    const hf = counterFlags(c);
    const coeff = c.p('coeff', 2);
    const pr = shoot(c, def, c.dir, coeff + release(c));
    pr.n0 = c.wd * coeff;
    pr.hf = (pr.hf & ~HF.Melee) | HF.Ranged | hf;
    pr.tags = HAMMER_TAGS;
    pr.onHitFn = hammerHit;
    pr.onTickFn = hammerTick;
    c.w.vfx('cast_holy', c.actor.x, c.actor.y, c.dir, 1, c.actor.id);
    sfx(c.w, 'sfx_retribution_throw', c.actor.x, c.actor.y);
  },
};

const erschuetterung: AbilityScript = {
  begin: noteCounter,
  fire(c) {
    const a = c.actor;
    const w = c.w;
    const r = c.area(c.p('quakeRadius', 4));
    const hf = counterFlags(c) | HF.Aoe;
    const coeff = c.p('coeff', 2);
    const total = coeff + release(c) * SPLASH;
    const list = grabList();
    const n = foesIn(w, a.x, a.y, r, list);
    for (let i = 0; i < n; i++) {
      hit(c, list[i], total, hf);
      if (list[i].alive) applyStatus(w, list[i], STATUS.slow, 1, c.p('slowDuration', 3), a);
    }
    dropList();
    hitProps(c, a.x, a.y, r, total);
    reactAt(c, a.x, a.y, r);
    const ground = zoneDef('pa_geweihter_boden');
    if (ground) {
      const z = spawnZone(w, ground, a, a.x, a.y);
      z.dtype = 'holy';
      z.hf = HF.Spell | HF.Aoe | HF.Skill | HF.Proc;
      z.abilityId = c.ab.id;
    }
    w.vfx('ground_crack_holy', a.x, a.y, c.dir, r, a.id);
    sfx(w, c.ab.def.audio?.impact, a.x, a.y);
  },
};

registerAbilityScript(ID.schlag, {
  select: (ab) => (ab.flags.has('parade') ? parade : ab.flags.has('richthammer') ? richthammer : ab.flags.has('erschuetterung') ? erschuetterung : blow),
  begin: noteCounter,
  fire: blow.fire,
});
registerAbilityFlags(ID.schlag, {
  parade: 'parry stance (parryWindow) instead of the windup; parried: × (1 + parryBonus), crit, stun; else × whiffFactor',
  richthammer: 'thrown, piercing, returning hammer (50 % on the way back); stored damage only on the first enemy',
  erschuetterung: 'circle quakeRadius, slows (slowDuration) and leaves Geweihter Boden',
});

// ── Richtspruch ──────────────────────────────────────────────────────────────
registerAbilityScript(ID.richtspruch, {
  fire(c) {
    const a = c.actor;
    const w = c.w;
    const t = c.target && c.target.targetable ? c.target : null;
    const x = t ? t.x : c.tx;
    const y = t ? t.y : c.ty;
    const r = c.area(c.p('radius', 4));
    const list = grabList();
    const n = foesIn(w, x, y, r, list);
    for (let i = 0; i < n; i++) {
      const e = list[i];
      hit(c, e, c.p('coeff', 0.8), HF.Aoe);
      w.vfx(c.ab.def.vfx?.impact ?? 'pillar_holy_small', e.x, e.y);
      if (!e.alive) continue;
      applyStatus(w, e, STATUS.mark, 1, c.p('markDuration', 6), a);
      tauntEnemy(w, e, a, c.p('tauntDuration', 4));
    }
    dropList();
    hitProps(c, x, y, r, c.p('coeff', 0.8));
    reactAt(c, x, y, r);
    if (c.player) gainFaith(c.player, Math.min(n * c.p('faithPerTarget', 3), c.p('faithCap', 15)));
    w.vfx(c.ab.def.vfx?.cast ?? 'cast_holy', a.x, a.y, c.dir, 1, a.id);
    if (n > 0) sfx(w, c.ab.def.audio?.impact, x, y);
  },
});
registerAbilityFlags(ID.richtspruch, { kettenurteil: 'the mark jumps to the nearest unmarked enemy within 8 m when its bearer dies' });

const JUMP_RANGE = 8;
const JUMP_MIN = 2;
function jumpMark(w: World, d: Delayed): void {
  const src = w.getAlive(d.srcId);
  if (!src) return;
  const list = grabList();
  const n = foesIn(w, d.x, d.y, JUMP_RANGE, list);
  let next: Actor | null = null;
  let bd = Infinity;
  for (let i = 0; i < n; i++) {
    const e = list[i];
    if ((e.statusMask & (1 << STATUS.mark)) !== 0) continue;
    const dd = dist2(e, d);
    if (dd < bd || (dd === bd && next !== null && e.id < next.id)) {
      bd = dd;
      next = e;
    }
  }
  dropList();
  if (!next) return;
  link(w, 'chain_holy', d.x, d.y, next.x, next.y);
  applyStatus(w, next, STATUS.mark, 1, d.n0, src);
}
registerPreDeathHook((w, victim) => {
  if ((victim.statusMask & (1 << STATUS.mark)) === 0) return;
  const inst = victim.st[STATUS.mark];
  for (let i = 0; i < 2; i++) {
    const p = w.players[i];
    if (!p || inst.srcPlayer !== i || !variant(p, ID.richtspruch, 'kettenurteil')) continue;
    const d = w.schedule(0.1, jumpMark);
    d.srcId = p.actor.id;
    d.x = victim.x;
    d.y = victim.y;
    d.n0 = Math.max(JUMP_MIN, inst.t);
  }
});
