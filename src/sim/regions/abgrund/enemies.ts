/** Behaviour of the regular enemies of the Abgrund beyond their archetypes (docs/regions/abgrund.md, E-e1 … E-e10). */
import { registerPatternCondition } from '../../ai/select';
import { steerOrbit } from '../../ai/steer';
import { dealDamage, killActor } from '../../combat/damage';
import { registerEffectScript } from '../../combat/effects';
import { HF } from '../../combat/flags';
import { registerHitHook } from '../../combat/hitHooks';
import { TEAM_PLAYER, type Actor, type Delayed } from '../../core/entities';
import { DTYPE_INDEX } from '../../core/stats';
import type { World } from '../../core/world';
import { EntFlag } from '../../api';
import { SIM_DT } from '../../../shared/ids';
import { aiCancelAttack, aiStartAttack } from '../../enemies/ai';
import { registerEnemyScript } from '../../enemies/scripts';
import { spawnEnemy } from '../../enemies/spawn';
import type { AiArchetypeImpl } from '../../enemies/types';
import { registerSpawnRule } from '../../expedition/encounter';
import { clamp } from '../../../shared/math';
import { mirrorFront } from './mirrors';
import { BURST, suck } from './patterns';
import { trackPlayers, voidAhead, voidNear } from './room';
import { DEG, ablePlayers, aiParam, daze, lib } from './util';
import { FELL } from './void';

const WINDUP = 1;

// ── Splitterling: breaks once into two smaller shards ────────────────────────
/** Actor.s0 of a second generation shard. */
const SMALL = 1;
registerEffectScript('ab_split', (c, args) => {
  const { w } = c;
  const e = c.src;
  if (!e || !e.enemyDef || e.s0 === SMALL || e.s3 === FELL) return;
  const n = Number(args.count ?? 2);
  const spread = Number(args.scatter ?? 1.2);
  const scale = Number(args.scale ?? 0.65);
  const turn = w.rng.misc.range(0, Math.PI);
  for (let i = 0; i < n; i++) {
    const a = turn + (i / n) * Math.PI * 2;
    const s = spawnEnemy(w, e.enemyDef.id, e.x + Math.cos(a) * spread, e.y + Math.sin(a) * spread, {
      level: w.enemyLevel,
      hpMul: Number(args.hpPct ?? 0.4),
      dmgMul: Number(args.dmgPct ?? 0.6),
      spawnDelay: 0.4,
      how: 'fade',
      spawnedBy: e.spawnedBy || e.id,
    });
    if (!s) continue;
    s.s0 = SMALL;
    s.scale *= scale;
    s.radius *= scale;
    s.xp = 0;
  }
});

// ── Kristallhüter: his front is a mirror ─────────────────────────────────────
registerEnemyScript('ab_kristallhueter', {
  tick(w, e, dt) {
    if (e.staggerT > 0) return; // broken open: the mirror hangs down
    const d = e.enemyDef;
    mirrorFront(w, e, (aiParam(d, 'reflectArc', 120) / 2) * DEG, aiParam(d, 'reflectDmgPct', 0.6), aiParam(d, 'reflectSpeedMul', 1), dt);
  },
});

// ── Echoschütze: leaves his own lane before the echo flies ───────────────────
const wrapped = new Map<string, AiArchetypeImpl>();
function wrap(id: string, make: (base: AiArchetypeImpl) => AiArchetypeImpl): AiArchetypeImpl {
  let a = wrapped.get(id);
  if (!a) wrapped.set(id, (a = make(lib(id.split(':')[0]))));
  return a;
}
registerEnemyScript('ab_echoschuetze', {
  onSpawn(_w, e) {
    if (e.ai) {
      e.ai.arch = wrap('kiter:echo', (base) => ({
        ...base,
        think(c) {
          if (c.target && c.w.time < c.e.s0) return steerOrbit(c, clamp(c.dist, 6, 10), 1);
          base.think(c);
        },
      }));
    }
  },
  tick(w, e) {
    const ai = e.ai;
    if (!ai) return;
    if (e.s1 === WINDUP && ai.state > WINDUP && e.enemyDef?.attacks[ai.atkIdx]?.pattern === 'ab_echo_shot') e.s0 = w.time + 1.6;
    e.s1 = ai.state;
  },
});

// ── Implosionskeim: chain reaction, harmless when it dies early ──────────────
registerEnemyScript('ab_implosionskeim', {
  onSpawn(_w, e) {
    if (e.ai) {
      e.ai.arch = wrap('bomber:keim', (base) => ({
        ...base,
        think(c) {
          if (c.e.s2 > 0 && c.w.time >= c.e.s2) {
            c.e.s2 = 0;
            if (c.ai.state === 0 && aiStartAttack(c, 0)) return;
          }
          base.think(c);
        },
      }));
    }
  },
});
function fizzle(w: World, d: Delayed): void {
  suck(w, null, d.x, d.y, d.radius, d.amount, TEAM_PLAYER, SIM_DT);
  d.n0 -= SIM_DT;
  if (d.n0 <= 0) return;
  d.t = 0;
  d.fn = fizzle;
}
registerEffectScript('ab_implosion_fizzle', (c, args) => {
  const e = c.src;
  if (!e || e.s3 === BURST || e.s3 === FELL) return;
  const d = c.w.schedule(0, fizzle);
  d.x = e.x;
  d.y = e.y;
  d.radius = Number(args.pullRadius ?? 4);
  d.amount = Number(args.pullSpeed ?? 3.5);
  d.n0 = Number(args.pullDuration ?? 0.6);
  c.w.vfx('ab_implosion_pull', e.x, e.y, 0, d.radius);
});

// ── Schwerkraftweber, Spaltrufer: heavy hits break their spells ──────────────
/** Damage taken during a windup is summed up in Actor.s0; past the share the spell breaks. Returns true then. */
function breakSpell(w: World, e: Actor, amount: number, share: number, stagger: number): boolean {
  const ai = e.ai;
  if (!ai || ai.state !== WINDUP) return false;
  if (e.s1 !== e.animSeq) {
    e.s1 = e.animSeq; // a new attack: count from zero
    e.s0 = 0;
  }
  e.s0 += amount;
  if (e.s0 < e.maxHp * share) return false;
  e.s0 = 0;
  const idx = ai.atkIdx;
  const cd = (e.enemyDef?.attacks[idx]?.cooldown ?? 0) * 0.5;
  aiCancelAttack(w, e);
  if (ai.cds[idx] < cd) ai.cds[idx] = cd;
  daze(w, e, stagger);
  w.vfx('interrupt', e.x, e.y, 0, e.radius * 2, e.id);
  w.emit({ t: 'float', text: 'Unterbrochen', x: e.x, y: e.y, style: 'good' });
  return true;
}
registerEnemyScript('ab_schwerkraftweber', {
  onDamaged(w, e, _src, amount) {
    breakSpell(w, e, amount, aiParam(e.enemyDef, 'interruptPct', 0.12), aiParam(e.enemyDef, 'interruptStagger', 1.2));
  },
});
/** The reversal ring wants somebody between it and the void; without a rim behind the victim it is used half as often. */
registerPatternCondition('ab_reversal', (c) => {
  for (let i = 0; i < 2; i++) {
    const p = c.w.players[i];
    if (!p || !p.up) continue;
    const dx = p.actor.x - c.e.x;
    const dy = p.actor.y - c.e.y;
    const d = Math.sqrt(dx * dx + dy * dy);
    if (d > 5 || d < 0.01) continue;
    if (voidNear(c.w, p.actor.x + (dx / d) * 2.5, p.actor.y + (dy / d) * 2.5, 2)) return true;
  }
  return c.w.rng.ai.next() < 0.5;
});
registerEnemyScript('ab_spaltrufer', {
  onDamaged(w, e, _src, amount) {
    if (e.ai && e.enemyDef?.attacks[e.ai.atkIdx]?.params.interruptible) breakSpell(w, e, amount, 0.12, 0.8);
  },
});

// ── Spaltriss: a seam in the air ─────────────────────────────────────────────
registerEnemyScript('ab_spaltriss', {
  onSpawn(_w, e) {
    e.passive = true; // does not keep the doors shut
    e.kbFactor = 0;
    e.s0 = 0;
    if (e.ai) e.ai.cds[0] = aiParam(e.enemyDef, 'firstSpawnDelay', 2.5);
  },
  tick(w, e, dt) {
    const owner = e.spawnedBy ? w.getAlive(e.spawnedBy) : null;
    e.s0 = owner ? 0 : e.s0 + dt;
    if (e.s0 >= aiParam(e.enemyDef, 'orphanLifetime', 10) || (!owner && w.enemiesAlive === 0)) killActor(w, e, null);
  },
});

// ── Nachbild: fades after a strike, tears when both hit it ───────────────────
registerEnemyScript('ab_nachbild', {
  onSpawn(_w, e) {
    e.s0 = e.s1 = -100;
    e.s2 = 0;
  },
  tick(w, e, dt) {
    trackPlayers(w, dt);
    const ai = e.ai;
    if (!ai) return;
    // s3 = state of the last tick
    if (e.s3 === WINDUP && ai.state > WINDUP) {
      e.s2 = w.time + aiParam(e.enemyDef, 'fadeAfterStrike', 1.2);
      e.targetable = false;
      e.flags |= EntFlag.Illusion | EntFlag.Ghost;
    } else if (e.s2 > 0 && (w.time >= e.s2 || ai.state === WINDUP)) {
      e.s2 = 0;
      e.targetable = true;
      e.flags &= ~(EntFlag.Illusion | EntFlag.Ghost);
    }
    e.s3 = ai.state;
  },
});
const lastAbility = new WeakMap<Actor, { id: number; ability: string | null; t: number }>();
registerHitHook({
  flag: '',
  after(w, p, e, _hf, abilityId) {
    if (e.enemyDef?.id !== 'ab_nachbild' || !e.alive) return;
    const win = aiParam(e.enemyDef, 'tearWindow', 1);
    let torn = false;
    if (ablePlayers(w) >= 2) {
      if (p.index === 0) e.s0 = w.time;
      else e.s1 = w.time;
      torn = Math.abs(e.s0 - e.s1) <= win;
    } else {
      let l = lastAbility.get(e);
      if (!l || l.id !== e.id) lastAbility.set(e, (l = { id: e.id, ability: null, t: -100 }));
      torn = l.ability !== null && l.ability !== abilityId && w.time - l.t <= win;
      l.ability = abilityId;
      l.t = w.time;
    }
    if (!torn) return;
    e.s0 = e.s1 = -100;
    w.vfx('ab_tear', e.x, e.y, 0, 2, e.id);
    w.emit({ t: 'float', text: 'Zerrissen!', x: e.x, y: e.y, style: 'synergy' });
    dealDamage(w, p.actor, e, e.maxHp * aiParam(e.enemyDef, 'tearDamagePct', 1) * (e.elite ? 0.5 : 1.05), DTYPE_INDEX.soul, HF.True | HF.Proc | HF.NoCrit | HF.NoScale, 'ab_tear', null);
  },
});

// ── Kettenschlepper: stumbles at the rim ─────────────────────────────────────
registerEnemyScript('ab_kettenschlepper', {
  onSpawn(_w, e) {
    e.kbFactor = 1 - aiParam(e.enemyDef, 'knockbackResist', 0.7);
  },
  tick(w, e) {
    const ai = e.ai;
    if (!ai) return;
    const st = ai.state;
    // the charge is over (s3 = state of the last tick): the momentum almost carries him over
    if (e.s3 === 2 && st === 3 && e.enemyDef?.attacks[ai.atkIdx]?.pattern === 'charge' && voidAhead(w, e.x, e.y, Math.cos(ai.aimDir), Math.sin(ai.aimDir), e.radius + 0.6)) {
      daze(w, e, aiParam(e.enemyDef, 'edgeStagger', 1.5));
      w.emit({ t: 'float', text: 'Strauchelt!', x: e.x, y: e.y, style: 'good' });
    }
    if (e.s3 !== FELL) e.s3 = st;
  },
});

// ── waves ────────────────────────────────────────────────────────────────────
registerSpawnRule('ab_kettenschlepper', { maxPerWave: 1 });
registerSpawnRule('ab_spaltrufer', { maxPerWave: 1 });
registerSpawnRule('ab_implosionskeim', { maxPerWave: 5 });
registerSpawnRule('ab_kristallhueter', { maxPerWave: 2, minOthers: 1 });
/** Mirror images: two of them, one against a single player. */
registerSpawnRule('ab_nachbild', { maxPerWave: (w) => (w.playerCount() >= 2 ? 2 : 1) });
