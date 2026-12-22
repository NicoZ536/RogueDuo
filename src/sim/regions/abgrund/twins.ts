/**
 * Der Spiegelzwilling (docs/regions/abgrund.md, E-c3, E-c4, E-a9 … E-a11).
 * Two players face two twins with one common pool of life; each twin follows the player it mirrors, and wounds a
 * player deals to the own mirror image count half and fall back on that player: attack crosswise. A single player
 * faces one twin whose every attack is repeated by its echo.
 * `Actor.s0` = bound player + 1, `s1` = time of a copied dash, `s2` = cross cut requested until, `s3` = AI state of
 * the last tick.
 */
import { P, plant, stand } from '../../ai/patterns/lib';
import { registerPatternCondition, startAttack } from '../../ai/select';
import { steerBand, steerOrbit } from '../../ai/steer';
import { brainOf } from '../../ai/brain';
import { enrageBoss, mechState, mp } from '../../bosses/framework';
import { registerAimBias } from '../../abilities/targeting';
import { addBuff } from '../../combat/buffs';
import { dealDamage, killActor } from '../../combat/damage';
import { HF } from '../../combat/flags';
import { registerHitHook } from '../../combat/hitHooks';
import type { StatMod } from '../../../data/types';
import { teleportActor } from '../../core/collision';
import type { Actor, Delayed } from '../../core/entities';
import { DTYPE_INDEX } from '../../core/stats';
import type { World } from '../../core/world';
import { aiAttackAllowed, aiCancelAttack, registerAttackPattern } from '../../enemies/ai';
import { registerBossMechanic } from '../../enemies/boss';
import { enemyTelegraph } from '../../enemies/patterns';
import { registerEnemyScript } from '../../enemies/scripts';
import type { AiArchetypeImpl, AiCtx } from '../../enemies/types';
import { spawnInteractable } from '../../interact';
import type { HazardRuntime } from '../../world/hazards';
import { bossThink, followPhase, laneBegin, laneStep, secondBody, tagAt } from './bosses';
import { DRIVEN, dropPanel, panelData, panelShare, playerOnCells } from './floor';
import { castGhost, newTake, record } from './ghost';
import { slabsOf } from './room';
import { ablePlayers, aiParam, attackIndex, daze, dist2, echoTime, lib, lockAttack, nearestPlayer, sidePlayer, standing } from './util';

const ID = 'ab_mb_spiegelzwilling';
const RULE = 'ab_ueber_kreuz';

/** Per-world state of the hall. */
class Hall {
  layout: unknown = null;
  taken = 0.5;
  reflect = 0.5;
  cap = 0.05;
  interval = 0.5;
  echoDelay = 1.5;
  echoPct = 0.5;
  /** The cross rule rests until (resonance answered). */
  restUntil = 0;
  reflectAt = [0, 0];
  /** Solo: a soul echo stands at the crystal until. */
  echoUntil = 0;
  crystal = false;
}
const halls = new WeakMap<World, Hall>();
export function hall(w: World): Hall {
  let h = halls.get(w);
  if (!h) halls.set(w, (h = new Hall()));
  if (h.layout !== w.layout) {
    h.layout = w.layout;
    h.restUntil = h.echoUntil = 0;
    h.reflectAt[0] = h.reflectAt[1] = 0;
    h.crystal = false;
  }
  return h;
}
export function otherTwin(w: World, e: Actor): Actor | null {
  for (let i = 0; i < w.actors.length; i++) {
    const a = w.actors[i];
    if (a !== e && a.alive && !a.passive && a.enemyDef === e.enemyDef) return a;
  }
  return null;
}
/** The player this twin mirrors while that player stands. */
function boundPlayer(w: World, e: Actor): Actor | null {
  return e.s0 > 0 ? standing(w, e.s0 - 1) : null;
}
/** The rule counts: two twins, both players on their feet, no answered resonance. */
export function crossActive(w: World, e: Actor): boolean {
  return ablePlayers(w) >= 2 && w.time >= hall(w).restUntil && boundPlayer(w, e) !== null && otherTwin(w, e) !== null;
}

// ── the rule: attack crosswise ───────────────────────────────────────────────
registerHitHook({
  flag: '',
  before(w, p, tgt, _hf, _ability, m) {
    if (tgt.enemyDef?.id === ID && tgt.s0 === p.index + 1 && crossActive(w, tgt)) m.mul *= hall(w).taken;
  },
});
/** The aim assist knows the rule: it looks past the own mirror image as long as the other one is in reach. */
registerAimBias((w, a, e) => (e.enemyDef?.id === ID && a.player && e.s0 === a.player.index + 1 && crossActive(w, e) ? 4 : 1));
function reflect(w: World, e: Actor, player: number, raw: number): void {
  const h = hall(w);
  const a = standing(w, player);
  if (!a || w.time < h.reflectAt[player]) return;
  h.reflectAt[player] = w.time + h.interval;
  const amount = Math.min(raw * h.reflect, a.maxHp * h.cap, a.hp + a.shield - 1);
  if (amount <= 0) return;
  w.vfx('ab_mirror_glint', a.x, a.y, Math.atan2(e.y - a.y, e.x - a.x), 1.5, a.id);
  dealDamage(w, null, a, amount, DTYPE_INDEX.soul, HF.Unavoidable | HF.NoReact | HF.Proc | HF.NoCrit | HF.True | HF.Thorns, RULE, null);
}

// ── thinking ─────────────────────────────────────────────────────────────────
/** 1 = the mirrored player fights hand to hand, 2 = from afar. */
export function mirrorKind(w: World, e: Actor): number {
  const p = w.players[e.s0 > 0 ? e.s0 - 1 : 0];
  const ab = p?.slots[0]?.ab;
  return ab && ab.tags.includes('melee') ? 1 : 2;
}
const twinFilter = (atk: { id: string; pattern: string; params: Record<string, number> }, c: AiCtx): boolean => {
  const { w, e } = c;
  const m = atk.params.mirror ?? 0;
  const two = otherTwin(w, e) !== null;
  if (m > 0) return m === mirrorKind(w, e);
  if (two && boundPlayer(w, e) === null) return false; // faded: only its plain strokes
  if (atk.pattern === 'teleport_strike' && two) return false; // see glance()
  if (atk.pattern === 'ab_mirror_resonance' && w.run.boss?.ent !== e.id) return false; // the first twin leads
  return true;
};
/** Tauschblick: the twins look at each other's player for one stroke. */
function glance(c: AiCtx): boolean {
  const { w, e, ai } = c;
  const o = otherTwin(w, e);
  if (!o || e.s0 === 0 || ai.gcd > 0 || ai.state !== 0) return false;
  const idx = attackIndex(c.def, 'tauschblick');
  const other = standing(w, 2 - e.s0);
  if (idx < 0 || ai.cds[idx] > 0 || !other || !boundPlayer(w, e)) return false;
  const atk = c.def.attacks[idx];
  if (!aiAttackAllowed(w, c.def, ai, atk) || w.rng.ai.next() > 0.02) return false;
  c.target = other;
  c.dist = Math.sqrt(dist2(other.x, other.y, e.x, e.y));
  c.dir = Math.atan2(other.y - e.y, other.x - e.x);
  return startAttack(c, idx);
}
function move(c: AiCtx): void {
  const keep = c.p('shadowDistance', 5);
  const idx = attackIndex(c.def, 'spiegelhieb');
  if (mirrorKind(c.w, c.e) === 1 && c.ai.cds[idx] <= 0.3) steerBand(c, 1.4, 2.8);
  else if (Math.abs(c.dist - keep) < 1) steerOrbit(c, keep, 0.6);
  else steerBand(c, keep - 0.8, keep + 0.8);
}
let brainImpl: AiArchetypeImpl | null = null;
registerEnemyScript(ID, {
  onSpawn(_w, e) {
    e.kbFactor = 0;
    e.s0 = e.s1 = e.s2 = e.s3 = 0;
    if (!e.ai) return;
    brainImpl ??= {
      ...lib('boss'),
      pickTarget(c) {
        return boundPlayer(c.w, c.e) ?? nearestPlayer(c.w, c.e.x, c.e.y);
      },
      think(c) {
        const { w, e, ai } = c;
        if (ai.state === 0 && c.target) {
          if (e.s2 > w.time) {
            const i = attackIndex(c.def, 'kreuzschnitt');
            e.s2 = 0;
            if (startAttack(c, i)) return;
          }
          if (e.s1 > 0 && w.time >= e.s1) {
            e.s1 = 0;
            const i = attackIndex(c.def, 'spiegelschritt');
            if (ai.cds[i] <= 0 && startAttack(c, i)) return;
          }
          if (glance(c)) return;
        }
        bossThink(c, twinFilter, move);
      },
    };
    e.ai.arch = brainImpl;
  },
  tick(w, e) {
    const ai = e.ai;
    if (!ai) return;
    // the mirrored player dashes: a moment later the mirror image does the same
    const p = e.s0 > 0 ? w.players[e.s0 - 1] : null;
    if (p && p.up && p.dashT > 0 && !p.dashLeap && e.s1 === 0) e.s1 = w.time + aiParam(e.enemyDef, 'mimicDashDelay', 0.5);
    if (e.s1 > 0 && w.time > e.s1 + 1) e.s1 = 0;
    // alone: the echo repeats every stroke from the place it was dealt
    if (e.s3 === 1 && ai.state > 1 && w.playerCount() < 2) {
      const atk = e.enemyDef?.attacks[ai.atkIdx];
      if (atk && atk.dmg > 0 && atk.pattern !== 'ab_mirror_resonance' && atk.pattern !== 'enrage') {
        const h = hall(w);
        castGhost(w, e, lastTake(w, e), h.echoPct, h.echoDelay);
      }
    }
    // staggered out of the resonance: it does not start over at once
    if (e.s3 === 1 && ai.state === 0 && e.enemyDef?.attacks[ai.atkIdx]?.pattern === 'ab_mirror_resonance') lockAttack(e, ai.atkIdx, 15);
    e.s3 = ai.state;
    if (ai.state === 1) record(e, lastTake(w, e));
  },
  onDamaged(w, e, src, amount, hf) {
    const h = hall(w);
    const i = sidePlayer(src);
    if (i >= 0 && e.s0 === i + 1 && crossActive(w, e)) {
      const direct = !!src && !!src.player && (hf & HF.Dot) === 0;
      let raw = amount / h.taken;
      if (!direct) {
        // summons and lingering wounds never met the hook: half of it closes again
        e.hp = Math.min(e.maxHp, e.hp + amount * (1 - h.taken));
        raw = amount;
        amount *= h.taken;
      }
      reflect(w, e, i, raw);
    }
    // one pool of life for both
    const main = w.run.boss ? w.getAlive(w.run.boss.ent) : null;
    const o = otherTwin(w, e);
    if (!o) return;
    if (main === e) {
      o.hp = Math.max(1, e.hp);
      return;
    }
    if (!main || main.enemyDef !== e.enemyDef) return;
    main.hp = Math.max(main.hpFloor, main.hp - amount);
    if (i >= 0) main.lastHitBy = i;
    if (main.hp <= 0) {
      const killer = i >= 0 ? (w.players[i]?.actor ?? null) : null;
      main.hp = 0;
      killActor(w, main, killer);
    } else e.hp = Math.max(1, main.hp);
  },
});
const takes = new WeakMap<Actor, ReturnType<typeof newTake>>();
function lastTake(_w: World, e: Actor): ReturnType<typeof newTake> {
  let t = takes.get(e);
  if (!t) takes.set(e, (t = newTake()));
  return t;
}

// ── ab_ueber_kreuz ───────────────────────────────────────────────────────────
registerBossMechanic(RULE, {
  onEnter(c) {
    const { w, boss, def } = c;
    const h = hall(w);
    h.taken = mp(c, RULE, 'crossDamageTakenPct', 0.5);
    h.reflect = mp(c, RULE, 'crossReflectPct', 0.5);
    h.cap = mp(c, RULE, 'crossReflectCapPct', 0.05);
    h.interval = mp(c, RULE, 'crossReflectInterval', 0.5);
    h.echoDelay = mp(c, RULE, 'soloEchoDelay', 1.5);
    h.echoPct = mp(c, RULE, 'soloEchoDmgPct', 0.5);
    boss.s0 = boss.s0 || 1;
    boss.extra = boss.s0;
    if (c.phaseIndex > 0) {
      const o = otherTwin(w, boss);
      const idx = attackIndex(def, 'spiegelresonanz');
      const first = def.attacks[idx]?.params.firstDelay ?? 6;
      if (boss.ai && idx >= 0) boss.ai.cds[idx] = first;
      if (o) followPhase(boss, o);
    } else if (w.playerCount() >= 2 && !otherTwin(w, boss)) {
      const at = tagAt(w, 'twin_b');
      const a = tagAt(w, 'twin_a');
      const o = secondBody(w, boss, def, at.x, at.y);
      teleportActor(w, boss, a.x, a.y);
      if (o) {
        o.s0 = 2;
        o.extra = 2;
        o.immortal = true; // the pool decides
      }
    }
    if (w.playerCount() < 2 && !h.crystal) {
      h.crystal = true;
      const at = w.layout.tags.echo;
      if (at) {
        spawnInteractable(w, 'soul_crystal', at.x, at.y, (w2, it, player) => {
          const hh = hall(w2);
          hh.echoUntil = w2.time + echoTime(w2, 20);
          it.on = true;
          const p = standing(w2, player);
          w2.vfx('soul_echo', it.x, it.y, undefined, undefined, it.id, hh.echoUntil - w2.time);
          if (p) w2.emit({ t: 'float', text: 'Seelenecho gebunden', x: it.x, y: it.y, style: 'synergy' });
        }, 'ab_echo');
      }
    }
  },
  tick(c) {
    const { w, boss, def } = c;
    const o = otherTwin(w, boss);
    const h = hall(w);
    if (h.crystal) for (let i = 0; i < w.interactables.length; i++) if (w.interactables[i].tag === 'ab_echo' && w.time > h.echoUntil) w.interactables[i].on = false;
    if (!o) return;
    followPhase(boss, o);
    o.hpFloor = boss.hpFloor;
    if (o.maxHp !== boss.maxHp) o.maxHp = boss.maxHp;
    if (boss.invulnT > o.invulnT) o.invulnT = boss.invulnT;
    o.hp = Math.max(1, boss.hp);
    if (brainOf(boss.ai)?.enraged && !brainOf(o.ai)?.enraged) enrageBoss(w, o, def);
    // a twin whose player lies on the ground pales
    for (let k = 0; k < 2; k++) {
      const e = k === 0 ? boss : o;
      if (boundPlayer(w, e) || !e.ai || e.ai.state !== 0) continue;
      e.ai.gcd = Math.max(e.ai.gcd, e.ai.gcd + c.dt * 0.33);
    }
  },
  onLeave(c) {
    if (c.boss.alive) return;
    const o = otherTwin(c.w, c.boss);
    if (!o) return;
    o.immortal = false;
    killActor(c.w, o, null);
  },
});

// ── lanes ────────────────────────────────────────────────────────────────────
registerAttackPattern('ab_mirror_dash', {
  begin(c) {
    enemyTelegraph(c, { k: 'rect', len: P(c, 'length', 5.5) + c.e.radius, width: P(c, 'width', 1.2) }, c.e.x, c.e.y, c.ai.aimDir, c.atk.windup);
    plant(c);
  },
  windup: stand,
  fire(c) {
    laneBegin(c, P(c, 'length', 5.5));
    c.w.vfx(c.atk.vfx ?? 'ab_blink', c.e.x, c.e.y, c.ai.aimDir, 2, c.e.id);
  },
  active: (c) => laneStep(c, 22),
});
registerAttackPattern('ab_cross_cut', {
  begin(c) {
    const { w, e, ai } = c;
    const o = otherTwin(w, e);
    let t = c.target;
    if (o && e.s0 > 0 && !e.passive) {
      // at the player of the other one; the other one answers in the same breath
      t = standing(w, 2 - e.s0) ?? t;
      if (o.ai && o.ai.state !== 1 && o.s2 <= w.time && w.time - ai.n[7] > 2) {
        o.s2 = w.time + 0.5;
        if (o.ai) o.ai.n[7] = w.time;
      }
    }
    ai.n[7] = w.time;
    if (t) {
      ai.aimX = t.x;
      ai.aimY = t.y;
      ai.aimDir = Math.atan2(t.y - e.y, t.x - e.x);
      e.facing = ai.aimDir;
    }
    const d = t ? Math.sqrt(dist2(t.x, t.y, e.x, e.y)) : 8;
    ai.n[1] = Math.min(P(c, 'maxLength', 18), d + 4);
    enemyTelegraph(c, { k: 'rect', len: ai.n[1] + e.radius, width: P(c, 'width', 2) }, e.x, e.y, ai.aimDir, c.atk.windup);
    plant(c);
  },
  windup: stand,
  fire(c) {
    const len = c.ai.n[1];
    laneBegin(c, len);
    c.w.vfx(c.atk.vfx ?? 'slash_arcane_big', c.e.x, c.e.y, c.ai.aimDir, len, c.e.id);
  },
  active: (c) => laneStep(c, 26),
});

// ── ab_mirror_resonance ──────────────────────────────────────────────────────
const OPEN: StatMod[] = [{ stat: 'damageTaken', op: 'add', value: 0.3 }];
/** Is this player hidden behind a whole slab, seen from the middle? Returns its index or -1. */
export function coverOf(w: World, p: Actor, depth: number): number {
  const mid = tagAt(w, 'center');
  const slabs = slabsOf(w);
  for (let i = 0; i < slabs.length; i++) {
    const s = slabs[i];
    if (s.brokenUntil > w.time) continue;
    const ux = s.prop.x - mid.x;
    const uy = s.prop.y - mid.y;
    const d = Math.sqrt(ux * ux + uy * uy) || 1;
    const rx = p.x - s.prop.x;
    const ry = p.y - s.prop.y;
    const along = (rx * ux + ry * uy) / d;
    const side = Math.abs(-rx * uy + ry * ux) / d;
    if (along > 0 && along <= depth && side <= 1.35) return i;
  }
  return -1;
}
/** Both soul acts (alone: the own one while an echo stands) since the attack began. */
function answered(w: World, since: number, window: number): boolean {
  const a = w.players[0];
  const b = w.players[1];
  if ((a?.lastResonanceT ?? -100) >= since || (b?.lastResonanceT ?? -100) >= since) return true; // a resonance consumes both windows
  if (ablePlayers(w) >= 2 && a && b) return a.lastSoulActT >= since && b.lastSoulActT >= since && Math.abs(a.lastSoulActT - b.lastSoulActT) <= window;
  if (w.time > hall(w).echoUntil && w.playerCount() < 2) return false;
  for (let i = 0; i < 2; i++) if (standing(w, i) && (w.players[i]?.lastSoulActT ?? -100) >= since) return true;
  return false;
}
registerPatternCondition('ab_mirror_resonance', (c) => {
  const o = otherTwin(c.w, c.e);
  return !o || (o.ai !== null && o.ai.state !== 2);
});
/** Delayed: n0 = slab that stands again. */
function slabWhole(w: World, d: Delayed): void {
  w.emit({ t: 'env', change: `ab_slab_whole_${d.n0}`, hold: `slab_${d.n0}` });
}
registerAttackPattern('ab_mirror_resonance', {
  begin(c) {
    const { w, e, ai } = c;
    const o = otherTwin(w, e);
    const a = tagAt(w, 'twin_a');
    const b = tagAt(w, 'twin_b');
    ai.n[0] = w.time;
    teleportActor(w, e, a.x, a.y);
    if (o) {
      aiCancelAttack(w, o);
      teleportActor(w, o, b.x, b.y);
      if (o.ai) o.ai.gcd = Math.max(o.ai.gcd, c.atk.windup + c.atk.recover);
      o.anim = e.anim;
      o.animSeq = (o.animSeq + 1) & 0xffff;
      o.animDur = o.animT = c.atk.windup;
    }
    const mid = tagAt(w, 'center');
    enemyTelegraph(c, { k: 'circle', r: Math.max(w.layout.w, w.layout.h) / 2 }, mid.x, mid.y, 0, c.atk.windup);
    w.vfx('ab_mirror_resonance', mid.x, mid.y, 0, w.layout.w / 2);
    w.emit({ t: 'announce', text: 'Spiegelresonanz', sub: 'Antwortet mit eurer Resonanz – oder stellt euch hinter eine Spiegelplatte!', style: 'warning' });
  },
  windup(c) {
    const { w, e, ai } = c;
    if (!answered(w, ai.n[0], P(c, 'resonanceWindow', 2))) return;
    const o = otherTwin(w, e);
    const t = P(c, 'resonanceStagger', 5);
    OPEN[0].value = P(c, 'resonanceVulnBonus', 0.3);
    hall(w).restUntil = w.time + t;
    w.vfx('ab_mirror_shatter', e.x, e.y, 0, 3, e.id);
    w.emit({ t: 'announce', text: 'Der Spiegel bricht', style: 'success' });
    for (let k = 0; k < 2; k++) {
      const b = k === 0 ? e : o;
      if (!b) continue;
      daze(w, b, t);
      addBuff(b, 'ab_spiegel_offen', 'Zersprungen', 'shield:arcane', OPEN, t, 1, 1, true);
    }
    const idx = attackIndex(c.def, c.atk.id);
    if (idx >= 0) ai.cds[idx] = c.atk.cooldown;
  },
  fire(c) {
    const { w, e } = c;
    const slabs = slabsOf(w);
    const mid = tagAt(w, 'center');
    for (let i = 0; i < 2; i++) {
      const p = standing(w, i);
      if (!p) continue;
      const k = coverOf(w, p, P(c, 'coverDepth', 3));
      if (k >= 0) {
        const down = P(c, 'slabRespawn', 20);
        slabs[k].brokenUntil = w.time + down + 0.001;
        w.schedule(down, slabWhole).n0 = k;
        w.vfx('ab_mirror_shatter', slabs[k].prop.x, slabs[k].prop.y, 0, 1.4);
        w.emit({ t: 'env', change: `ab_slab_broken_${k}`, hold: `slab_${k}` });
        continue;
      }
      // after the player's armour: never more than the cap
      const amount = Math.min(c.amount, p.maxHp * P(c, 'maxHpCap', 0.6));
      dealDamage(w, e, p, amount, DTYPE_INDEX.soul, HF.Aoe | HF.Unavoidable | HF.NoCrit | HF.NoScale | HF.True, c.atk.id, null);
    }
    w.vfx('nova_soul', mid.x, mid.y, 0, w.layout.w / 2);
  },
});

// ── ab_plattenbruch: floor panels of the hall ────────────────────────────────
const picks: HazardRuntime[] = [];
registerBossMechanic('ab_plattenbruch', {
  onEnter(c) {
    mechState(c.boss, 'ab_plattenbruch').t = 4;
    c.w.vfx('ab_mirror_shatter', c.w.layout.w / 2, 2, 0, 4);
  },
  tick(c) {
    const { w, boss, dt } = c;
    const s = mechState(boss, 'ab_plattenbruch');
    s.t -= dt;
    if (s.t > 0 || boss.invulnT > 0) return;
    s.t = mp(c, 'ab_plattenbruch', 'interval', 9);
    const safe = mp(c, 'ab_plattenbruch', 'slabSafeRadius', 2);
    const slabs = slabsOf(w);
    picks.length = 0;
    for (let i = 0; i < w.hazards.length; i++) {
      const h = w.hazards[i];
      if (h.def.script !== 'ab_shifting_floor' || h.inst.phase !== DRIVEN) continue;
      const d = panelData(h);
      if (!d || (d.fade && d.fade.state !== 0)) continue;
      let ok = true;
      for (let k = 0; k < slabs.length && ok; k++) {
        const dx = Math.max(0, Math.abs(slabs[k].prop.x - h.inst.x) - h.inst.r);
        const dy = Math.max(0, Math.abs(slabs[k].prop.y - h.inst.y) - (h.inst.h ?? h.inst.r));
        ok = dx * dx + dy * dy >= safe * safe;
      }
      if (ok) picks.push(h);
    }
    let left = Math.round(mp(c, 'ab_plattenbruch', 'count', 3));
    let occupied = 0;
    const maxOff = mp(c, 'ab_plattenbruch', 'maxOffPct', 0.3);
    while (left > 0 && picks.length > 0 && panelShare(w) < maxOff) {
      const k = w.rng.world.int(0, picks.length - 1);
      const h = picks[k];
      picks[k] = picks[picks.length - 1];
      picks.length--;
      const d = panelData(h);
      if (!d) continue;
      if (playerOnCells(w, d.cells)) {
        if (occupied >= mp(c, 'ab_plattenbruch', 'maxOccupied', 1)) continue;
        occupied++;
      }
      const warn = mp(c, 'ab_plattenbruch', 'warn', 2);
      if (dropPanel(w, h, warn, mp(c, 'ab_plattenbruch', 'duration', 7))) {
        // the contour of the panel
        w.telegraph({ k: 'rect', len: h.inst.r * 2, width: (h.inst.h ?? h.inst.r) * 2 }, h.inst.x - h.inst.r, h.inst.y, 0, warn, true, undefined, 'hazard');
        left--;
      }
    }
  },
});
