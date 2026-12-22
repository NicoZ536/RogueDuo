/** Behaviour of the nine regular enemies beyond their library archetypes (docs/regions/finsternis.md, E-E01 … E-E09). */
import '../../ai';
import type { EnemyAttackDef, EnemyDef } from '../../../data/types';
import { STATUS_IDS } from '../../../shared/ids';
import { BASE, hold } from '../../ai/archetypes/basic';
import { aiBegin, commit, initBrain, replan, setMode, threatPick, type Brain } from '../../ai/brain';
import { countZones } from '../../ai/patterns/lib';
import { attackUsable, pickAttack, startAttack } from '../../ai/select';
import { steerApproach, steerAway, steerBand, steerHide, steerOrbit, steerTo } from '../../ai/steer';
import { DB } from '../../../data/registry';
import { addBuff } from '../../combat/buffs';
import { HF } from '../../combat/flags';
import { isHeavyweight } from '../../combat/impact';
import { applyStatus, removeStatus } from '../../combat/status';
import { CC, type Actor } from '../../core/entities';
import type { World } from '../../core/world';
import { getAiArchetype } from '../../enemies/ai';
import { registerEnemyScript, type EnemyScript } from '../../enemies/scripts';
import type { AiArchetypeImpl, AiCtx } from '../../enemies/types';
import { registerSpawnRule } from '../../expedition/encounter';
import { feedCorruption } from './hazards';
import { cloak, focusTarget } from './patterns';
import { crossQueues, findSource, source } from './queue';
import { bindRoom, fiRoom, inLight, lanternNear, tollLanterns } from './room';
import { DEG, able, alone, angDiff, dist2, hpPct, running } from './util';

const STEALTH = STATUS_IDS.indexOf('stealth');
const STUN = STATUS_IDS.indexOf('stun');
const SLOW = STATUS_IDS.indexOf('slow');
const CHILL = STATUS_IDS.indexOf('chill');

function lib(id: string): AiArchetypeImpl {
  const a = getAiArchetype(id);
  if (!a) throw new Error(`archetype ${id} fehlt`);
  return a;
}
const num = (e: Actor, name: string, dflt: number): number => e.enemyDef?.ai.params?.[name] ?? dflt;
/** Every enemy of the region feeds the corruption it falls into. */
export function fiEnemy(id: string, s: EnemyScript, arch?: AiArchetypeImpl): void {
  registerEnemyScript(id, {
    ...s,
    onSpawn(w, e) {
      if (arch && e.ai) e.ai.arch = arch;
      s.onSpawn?.(w, e);
    },
    onDeath(w, e, killer) {
      s.onDeath?.(w, e, killer);
      feedCorruption(w, e.x, e.y);
    },
  });
}
/** Quarter-second pulse, staggered by id. */
const beat = (w: World, e: Actor, every = 8): boolean => (w.tick + e.id) % every === 0;

// ── Schemen: s1 = soul energy he gives back when he falls (called by Nharos) ────────────────────────────────
const CHASER = lib('chaser');
const SHADE: AiArchetypeImpl = {
  ...CHASER,
  pickTarget(c) {
    const f = focusTarget(c.w);
    if (f) return f;
    const own = fiRoom(c.w).shadeTarget?.(c.w, c.e);
    return own ?? CHASER.pickTarget?.(c);
  },
};
fiEnemy(
  'fi_schemen',
  {
    tick(w, e) {
      if (!beat(w, e) || !inLight(w, e.x, e.y, num(e, 'lanternRadius', 6))) return;
      addBuff(e, 'fi_lantern_slow', 'Laternenlicht', 'lantern:gold', [{ stat: 'moveSpeed', op: 'more', value: -num(e, 'lanternSlow', 0.4) }], 0.45, 1, 1, true);
    },
    onHit(w, e, target) {
      if (target.player && running(e, 'griff')) w.addSoulEnergy(-(e.enemyDef?.attacks[0].params.soulDrain ?? 2));
    },
    onDeath(w, e) {
      if (e.s1 > 0) w.addSoulEnergy(e.s1);
    },
  },
  SHADE,
);

// ── Hohle Stadtwache: s0 = greeted (pattern), s1 / s2 = seconds left of slow / chill at the last look ────────
fiEnemy('fi_stadtwache', {
  tick(_w, e) {
    e.s1 = stretch(e, SLOW, e.s1);
    e.s2 = stretch(e, CHILL, e.s2);
  },
});
/** Slows last longer on her: a fresh or renewed one is stretched once. */
function stretch(e: Actor, idx: number, seen: number): number {
  const st = e.st[idx];
  if ((e.statusMask & (1 << idx)) === 0 || !st.active) return 0;
  if (st.t > seen + 0.05) {
    const mul = 1 + num(e, 'slowVulnerability', 0.5);
    st.t *= mul;
    st.dur = Math.max(st.dur, st.t);
  }
  return st.t;
}

// ── Beinpanzer: s0 = physical damage taken by the shield, s1 = start of the window, s2 = shield back at ─────
function breakShield(w: World, e: Actor): void {
  const ai = e.ai;
  if (!ai) return;
  e.s0 = 0;
  ai.guardHalf = 0;
  e.s2 = w.time + num(e, 'shieldBrokenDuration', 6);
  // Actor.extra 1 = the shield is broken (the model hides it)
  e.extra = 1;
  w.vfx('shatter_physical', e.x, e.y, e.facing, e.radius * 2, e.id);
  w.emit({ t: 'float', text: 'Schild gebrochen', x: e.x, y: e.y - 1.8, style: 'good' });
}
fiEnemy('fi_beinpanzer', {
  tick(w, e) {
    if (!e.ai) return;
    if (e.s2 <= 0) {
      // the stagger bar of the core opens a guard for good; his grows back like any other broken shield
      if (e.staggerCount > 0 && e.ai.guardHalf > 0 && !isHeavyweight(e)) breakShield(w, e);
      return;
    }
    if (w.time < e.s2) return;
    e.s2 = 0;
    e.stagger = 0;
    if (!isHeavyweight(e)) e.staggerCount = 0;
    e.ai.guardHalf = (num(e, 'blockArc', 120) / 2) * DEG;
    e.extra = 0;
    w.vfx('shield_physical', e.x, e.y, e.facing, e.radius * 2, e.id);
  },
  onDamaged(w, e, src, amount, hf) {
    const ai = e.ai;
    if (!ai || ai.guardHalf <= 0 || !src || src.ownerPlayer < 0 || (hf & (HF.Dot | HF.Zone)) !== 0) return;
    if (angDiff(Math.atan2(src.y - e.y, src.x - e.x), e.facing) > ai.guardHalf) return;
    const ab = src.player?.cast.ab;
    if (ab && src.player && src.player.cast.state !== 0 && ab.dtype !== 'physical') return;
    if (w.time - e.s1 > num(e, 'shieldBreakWindow', 3)) {
      e.s1 = w.time;
      e.s0 = 0;
    }
    // the shield feels the whole blow, not what is left of it behind the bones
    e.s0 += amount / Math.max(0.05, ai.guardMul);
    if (e.s0 >= e.maxHp * num(e, 'shieldBreakPct', 0.3)) breakShield(w, e);
  },
});

// ── Rippenschütze: walks backwards slowly and never sidesteps ───────────────────────────────────────────────
const KITER = lib('kiter');
fiEnemy(
  'fi_rippenschuetze',
  {},
  {
    ...KITER,
    think(c) {
      KITER.think(c);
      if (c.dist < c.p('min', 4) + 1) c.ai.moveMul *= c.p('retreatSpeedMul', 0.6);
    },
  },
);

// ── Finsternispriester: twice as slow in the light, at most three pools of his own ──────────────────────────
const CASTER = lib('caster');
const slowDefs = new WeakMap<EnemyDef, EnemyDef>();
function slowed(def: EnemyDef, mul: number): EnemyDef {
  let d = slowDefs.get(def);
  if (!d) {
    d = { ...def, attacks: def.attacks.map((a) => ({ ...a, windup: a.windup * mul })) };
    slowDefs.set(def, d);
  }
  return d;
}
fiEnemy(
  'fi_finsternispriester',
  {},
  {
    ...CASTER,
    think(c) {
      const def = c.def as EnemyDef;
      if (c.ai.gcd <= 0) {
        for (let i = 0; i < def.attacks.length; i++) {
          const a = def.attacks[i];
          const z = a.params.maxZones > 0 ? DB.zones.find(a.zone) : undefined;
          if (z && c.ai.cds[i] <= 0 && countZones(c.w, c.e.id, z) >= a.params.maxZones) c.ai.cds[i] = 0.5;
        }
      }
      if (inLight(c.w, c.e.x, c.e.y, c.p('lanternRadius', 6))) c.def = slowed(def, c.p('lanternCastMul', 2));
      CASTER.think(c);
      c.def = def;
    },
  },
);

// ── Totenrufer: looks for people in line, hides behind the others ───────────────────────────────────────────
const isCall = (a: EnemyAttackDef): boolean => a.pattern === 'fi_roll_call';
const isNoCall = (a: EnemyAttackDef): boolean => a.pattern !== 'fi_roll_call';
fiEnemy(
  'fi_totenrufer',
  {},
  {
    ...BASE,
    think(c) {
      const b = aiBegin(c);
      if (!b || !replan(c, b)) return;
      if (pickAttack(c, isCall) || pickAttack(c, isNoCall)) return hold(c, b);
      const t = c.target as Actor;
      const flee = c.p('retreat', 5);
      if (c.dist < flee && steerAway(c, t.x, t.y, 1.1)) return commit(c, b);
      // look around twice a second: b.n[4] = next look, b.n[5] = 1 with a source, b.n[6 / 7] = where
      if (c.w.time >= b.n[4]) {
        b.n[4] = c.w.time + 0.5;
        b.n[5] = findSource(c.w, c.e.x, c.e.y, 80) ? 1 : 0;
        b.n[6] = source.x;
        b.n[7] = source.y;
      }
      const near = c.p('sourceSearchRadius', 12) - 3;
      if (b.n[5] > 0 && dist2(b.n[6], b.n[7], c.e.x, c.e.y) > near * near) steerTo(c, b.n[6], b.n[7]);
      else if (b.n[5] > 0) steerHide(c, 7, 15, c.p('hideDistance', 10));
      else if (!steerAway(c, t.x, t.y, 1)) steerBand(c, 9, 14);
      commit(c, b);
    },
  },
);

// ── Seelenhäscher: s1 = end of the punish window, s2 = end of the disguise (pattern), s3 = victim ────────────
const H_STALK = 0;
const H_STRIKE = 1;
const H_AWAY = 2;
const isLeap = (a: EnemyAttackDef): boolean => a.pattern === 'teleport_strike';
const isHook = (a: EnemyAttackDef): boolean => a.pattern === 'pull';
const isCut = (a: EnemyAttackDef): boolean => a.pattern === 'melee_arc';
/** The player with the smaller share of his life. */
function weakest(w: World): Actor | null {
  let best: Actor | null = null;
  for (let i = 0; i < 2; i++) {
    const p = w.players[i];
    if (able(p) && p.actor.targetable && (p.actor.cc & CC.Stealth) === 0 && (!best || hpPct(p.actor) < hpPct(best))) best = p.actor;
  }
  return best;
}
const HUNTER: AiArchetypeImpl = {
  ...BASE,
  pickTarget(c) {
    return c.ai.tauntUntil > c.w.time ? threatPick(c) : (weakest(c.w) ?? threatPick(c));
  },
  think(c) {
    const b = aiBegin(c);
    if (!b || !replan(c, b)) return;
    huntStep(c, b);
  },
};
function huntStep(c: AiCtx, b: Brain): void {
  const { w, e } = c;
  const t = c.target as Actor;
  if (b.mode === H_STALK) {
    if (e.s2 <= w.time) {
      if (b.n[1] === 0 && c.p('openFromStealth', 1) > 0 && !inLight(w, e.x, e.y)) cloak(w, e, 6, 1.2);
      b.n[1] = 1;
    }
    if (pickAttack(c, isLeap)) {
      b.n[0] = b.attacks;
      setMode(c, b, H_STRIKE);
      return hold(c, b);
    }
    // out of the disguise he may throw the hook or melt away again
    if (e.s2 <= w.time && (pickAttack(c, isHook) || pickAttack(c, isCloak))) return hold(c, b);
    if (w.time - b.modeT > 5 && pickAttack(c, isCut)) return hold(c, b);
    if (w.time - b.modeT > 5) steerApproach(c, e.radius + t.radius + 0.5, 1.05);
    else steerOrbit(c, c.p('orbit', 6), 0.85);
  } else if (b.mode === H_STRIKE) {
    if (b.attacks > b.n[0] || w.time - b.modeT > 3) setMode(c, b, H_AWAY, c.p('disengageTime', 2.5));
    else if (pickAttack(c, isCut)) return hold(c, b);
    else steerApproach(c, e.radius + t.radius + 0.4, 1.1);
  }
  if (b.mode === H_AWAY) {
    if (w.time >= b.modeEnd) {
      setMode(c, b, H_STALK);
      b.n[1] = 0;
    }
    if (c.dist > c.p('disengageRange', 7) || !steerAway(c, t.x, t.y, 1.15)) steerOrbit(c, c.p('disengageRange', 7), 0.9);
  }
  commit(c, b);
}
const isCloak = (a: EnemyAttackDef): boolean => a.pattern === 'fi_cloak';
fiEnemy(
  'fi_seelenhaescher',
  {
    tick(w, e) {
      const ai = e.ai;
      if (!ai) return;
      const hidden = (e.cc & CC.Stealth) !== 0;
      if (e.s2 > w.time) {
        const lit = beat(w, e, 4) ? inLight(w, e.x, e.y, num(e, 'lanternRadius', 6)) : !hidden;
        const strikes = ai.state >= 2 && !running(e, 'tarnung');
        if (strikes) e.s2 = 0;
        if (hidden && (lit || strikes)) removeStatus(w, e, STEALTH, false);
        else if (!hidden && !lit && !strikes) applyStatus(w, e, STEALTH, 1, e.s2 - w.time, e);
      }
      // the second after the landing: a blow of the other player stuns him
      if (ai.state >= 2 && running(e, 'hakensprung') && w.time > e.s1 + 2) {
        const p = e.enemyDef?.attacks[ai.atkIdx].params;
        e.s1 = w.time + (p?.punishWindow ?? 1);
        const v = w.getAlive(ai.targetId);
        e.s3 = v ? v.ownerPlayer : -1;
      }
    },
    onHit(w, e, target) {
      if (!target.player || !running(e, 'hakensprung')) return;
      e.s3 = target.ownerPlayer;
      w.addSoulEnergy(-(e.enemyDef?.attacks[0].params.soulSteal ?? 8));
    },
    onDamaged(w, e, src, amount, hf) {
      if (amount <= 0 || (hf & HF.Dot) !== 0) return;
      if (e.s2 > w.time) {
        e.s2 = 0;
        removeStatus(w, e, STEALTH, false);
      }
      if (w.time >= e.s1 || !src || src.ownerPlayer < 0 || (src.ownerPlayer === e.s3 && !alone(w))) return;
      e.s1 = -10;
      applyStatus(w, e, STUN, 1, e.enemyDef?.attacks[0].params.punishStun ?? 2, src);
      w.emit({ t: 'float', text: 'Ertappt', x: e.x, y: e.y - 1.6, style: 'synergy' });
    },
  },
  HUNTER,
);

// ── Gebeinriese: s2 / s3 = where he was a tick ago while he storms ──────────────────────────────────────────
const CHARGER = lib('charger');
fiEnemy(
  'fi_gebeinriese',
  {
    tick(w, e) {
      if (e.ai && e.ai.state === 2 && running(e, 'sturmlauf')) {
        if (dist2(e.s2, e.s3, e.x, e.y) < 9) crossQueues(w, e.s2, e.s3, e.x, e.y, 1.3);
      }
      e.s2 = e.x;
      e.s3 = e.y;
    },
  },
  {
    ...CHARGER,
    init(c) {
      CHARGER.init?.(c);
      c.ai.turnMul = c.p('turnRate', 1.6) / 8;
      c.ai.weakHalf = (c.p('backAngle', 110) / 2) * DEG;
      c.ai.weakDir = Math.PI;
      c.ai.weakMul = c.p('backCritMul', 1.5);
    },
    think(c) {
      // he has to turn before he can strike: the engine would snap to the target. Walking he looks where he goes, so
      // he stops for it — the moment to get behind him
      if (c.target && c.ai.state === 0 && c.ai.gcd <= 0 && angDiff(c.e.facing, c.dir) > 0.9) {
        for (let i = 0; i < c.def.attacks.length; i++) {
          if (!attackUsable(c, i)) continue;
          c.ai.moveX = c.ai.moveY = 0;
          return;
        }
        c.ai.gcd = 0.1;
      }
      CHARGER.think(c);
    },
  },
);

// ── Klageglocke: s0 = time of the second stroke (0 = none is due) ───────────────────────────────────────────
const isFirst = (a: EnemyAttackDef): boolean => a.pattern === 'buff_allies';
const isSecond = (a: EnemyAttackDef): boolean => a.pattern === 'fi_toll_pulse';
const BELL: AiArchetypeImpl = {
  ...BASE,
  init(c) {
    initBrain(c);
  },
  think(c) {
    const { w, e } = c;
    const b = aiBegin(c);
    if (!b) return;
    if (e.s0 > 0 && w.time >= e.s0) {
      e.s0 = 0;
      for (let i = 0; i < c.def.attacks.length; i++) if (isSecond(c.def.attacks[i])) startAttack(c, i);
      return hold(c, b);
    }
    if (!replan(c, b)) return;
    if (e.s0 === 0 && pickAttack(c, isFirst)) return hold(c, b);
    const keep = c.p('keepDistance', 8);
    const lamp = c.dist > keep ? lanternNear(w, e.x, e.y, 60) : -1;
    if (lamp >= 0) {
      const it = fiRoom(w).lanterns[lamp].it;
      if (dist2(it.x, it.y, e.x, e.y) > 9) steerTo(c, it.x, it.y);
      else c.ai.moveX = c.ai.moveY = 0;
    } else if (c.dist < c.p('retreat', 5)) steerAway(c, (c.target as Actor).x, (c.target as Actor).y, 1);
    else steerHide(c, keep, keep + 5, 2.5);
    commit(c, b);
  },
};
fiEnemy(
  'fi_klageglocke',
  {
    tick(w, e, dt) {
      tollLanterns(w, e.x, e.y, num(e, 'extinguishRadius', 5), num(e, 'extinguishDelay', 1.5), dt);
      if (e.s0 === 0 && e.ai && e.ai.state >= 2 && running(e, 'erster_schlag')) e.s0 = w.time + (e.enemyDef?.attacks[0].params.chainAttackDelay ?? 4);
    },
  },
  BELL,
);

// ── who may appear where ─────────────────────────────────────────────────────────────────────────────────────
registerSpawnRule('fi_totenrufer', {
  allowed(w) {
    let piles = 0;
    for (let i = 0; i < w.props.length; i++) if (w.props[i].active && w.props[i].def.id === 'fi_bone_pile') piles++;
    return piles >= 2 || fiRoom(w).queues.length > 0;
  },
});
registerSpawnRule('fi_klageglocke', { allowed: (w) => bindRoom(w).lanterns.length > 0, minOthers: 1 });
