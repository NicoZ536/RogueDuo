/**
 * Ylvara, die Eiskönigin: brain, the rules of the Stille Halle, the lullaby and the breaking floor.
 *
 *   fk_stille_halle     keeps near the coffin, wakes and calms the frozen
 *   fk_twin_braziers    the song (Frostwyrm: ./wyrm.ts): two opposite braziers break it
 *   fk_ring_collapse    phase III: the floor breaks from the outside in
 */
import { DB } from '../../../data/registry';
import type { EnemyAttackDef, StatMod } from '../../../data/types';
import { Tile } from '../../api';
import { ARCHETYPE_BASE } from '../../ai';
import { hold } from '../../ai/archetypes/basic';
import { commit } from '../../ai/brain';
import { pickAttack } from '../../ai/select';
import { steerBand, steerTo } from '../../ai/steer';
import { spawnProjectile } from '../../abilities/projectiles';
import { mechState, setBossSpecial } from '../../bosses/framework';
import { addBuff, removeBuff } from '../../combat/buffs';
import { dealDamage, killActor } from '../../combat/damage';
import { HF } from '../../combat/flags';
import { applyHitStatuses } from '../../combat/hits';
import { TEAM_PLAYER, type Actor, type Delayed } from '../../core/entities';
import { DTYPE_INDEX, S } from '../../core/stats';
import type { World } from '../../core/world';
import { AI_IDLE, aiCancelAttack } from '../../enemies/ai';
import { registerBossMechanic, registerBossPhaseScript, type BossMechanicCtx } from '../../enemies/boss';
import { registerEnemyScript } from '../../enemies/scripts';
import type { AiArchetypeImpl } from '../../enemies/types';
import { atkStatuses } from '../../ai/patterns/lib';
import { calmArena } from './arena_state';
import { fall } from './collapse';
import { PAIR_CROSS, fireTask, orderFires, startFires, stopFires } from './fires';
import { FIGURE, dropProp, raiseProp } from './props';
import { FREEZE_MIDDLE, FREEZE_OFF, addCold, bindBraziers, douseBrazier, firmTile, fkRoom } from './room';
import { SIM_DT } from '../../../shared/ids';
import { TAU, ablePlayers, animIdx, ap, attackOf, daze, diffOrder, dist2, nearestPlayer, playAnim, setWeather } from './util';
import { TWIN, bossInit, bossReady, wyrmStorm } from './wyrm';

const scratch: Actor[] = [];
export const COLLAPSE = 'fk_ring_collapse';
export const SONG_WAIT = 0;
export const SONG_HUM = 1;
export const SONG_SING = 2;
export const SONG_BROKEN = 3;
const ANIM_CHANNEL = animIdx('channel');
const ANIM_GESTURE = animIdx('special3');

// ── brain ────────────────────────────────────────────────────────────────────

const SUNG = new Set(['ylvara_eislanze', 'ylvara_zapfenregen']);
const whileSinging = (atk: EnemyAttackDef): boolean => SUNG.has(atk.id);

const YLVARA: AiArchetypeImpl = {
  ...ARCHETYPE_BASE,
  init: bossInit,
  think(c) {
    const w = c.w;
    const ai = c.ai;
    const e = c.e;
    const late = ai.phase + 1 >= c.p('anchorPhase', 3);
    const song = mechState(e, TWIN).step;
    const b = bossReady(c, late ? c.p('comboGapP3', 0.8) : c.p('comboGap', 1.3));
    if (!b) return;
    if (song === SONG_HUM) return hold(c, b);
    if (pickAttack(c, song === SONG_SING ? whileSinging : undefined)) return hold(c, b);
    const o = w.layout.tags.coffin;
    if (song === SONG_SING || !o) {
      if (song === SONG_SING) ai.moveX = ai.moveY = 0;
      else steerBand(c, 7, 12);
      return commit(c, b);
    }
    const t = nearestPlayer(w, o.x, o.y);
    if (late && t) {
      // between the coffin and whoever comes closest
      const d = Math.sqrt(dist2(t.x, t.y, o.x, o.y)) || 1;
      const r = c.p('anchorRadius', 4);
      const gx = o.x + ((t.x - o.x) / d) * r;
      const gy = o.y + ((t.y - o.y) / d) * r;
      if (dist2(gx, gy, e.x, e.y) > 0.5) steerTo(c, gx, gy);
      else ai.moveX = ai.moveY = 0;
      return commit(c, b);
    }
    steerBand(c, c.p('min', 7), c.p('max', 12), 0.85);
    // she never leaves the coffin alone
    const keep = c.p('coffinGuardRadius', 9);
    const dx = e.x - o.x;
    const dy = e.y - o.y;
    const d = Math.sqrt(dx * dx + dy * dy);
    if (d > keep && ai.moveX * dx + ai.moveY * dy > 0) {
      if (d > keep + 1) steerTo(c, o.x + (dx / d) * (keep - 1), o.y + (dy / d) * (keep - 1));
      else ai.moveX = ai.moveY = 0;
    }
    commit(c, b);
  },
};
registerEnemyScript('boss_ylvara', {
  onSpawn(_w, e) {
    if (e.ai) e.ai.arch = YLVARA;
  },
});

// ── the hall ─────────────────────────────────────────────────────────────────

/** The woken freeze where they stand; nothing happens to the frozen. */
function calmWoken(w: World, boss: Actor): void {
  for (let i = 0; i < w.actors.length; i++) {
    const a = w.actors[i];
    if (!a.alive || a.spawnedBy !== boss.id || !a.enemyDef) continue;
    const { x, y } = a;
    a.passive = true;
    killActor(w, a, null);
    if (a.enemyDef.id === 'fk_reifklinge' && firmTile(w.tile(x, y))) {
      raiseProp(w, FIGURE, x, y, Math.PI / 2, 1, a.id & 255);
      w.vfx('fk_ice_prison', x, y, 0, 1);
    }
  }
}
registerBossMechanic('fk_stille_halle', {
  onLeave(c) {
    if (c.boss.alive) return;
    calmWoken(c.w, c.boss);
    calmArena(c.w);
    setWeather(c.w, 'none');
    c.w.emit({ t: 'env', change: 'halle_nachklang' });
  },
});

// ── the song ─────────────────────────────────────────────────────────────────
// t = seconds left in the step · t2 = seconds to the next song · n[0] songs · n[1] broken · n[2] finished

const DAZED: StatMod[] = [{ stat: 'damageTaken', op: 'add', value: 0.2 }];
const sp = (c: BossMechanicCtx, name: string, dflt: number): number => ap(attackOf(c.def, 'fk_wiegenlied'), name, dflt);

/** The final note: a front through the whole hall. n0 radius, n1 speed, n2 end. */
function noteStep(w: World, d: Delayed): void {
  const src = w.getAlive(d.srcId);
  if (!src) return;
  const prev = d.n0;
  const cur = prev + d.n1 * SIM_DT;
  const n = w.queryTargets(d.x, d.y, cur + 0.5, TEAM_PLAYER, scratch);
  for (let i = 0; i < n; i++) {
    const t = scratch[i];
    const edge = Math.sqrt(dist2(t.x, t.y, d.x, d.y)) - t.radius;
    if (edge <= prev || edge > cur) continue;
    if (dealDamage(w, src, t, d.amount, DTYPE_INDEX[d.dtype], HF.Aoe, d.abilityId, null) > 0 && d.statuses && t.alive) applyHitStatuses(w, src, t, d.statuses);
  }
  d.n0 = cur;
  if (cur < d.n2) {
    d.fn = noteStep;
    d.t = 0;
  }
}
function slowSong(e: Actor, atkIds: ReadonlySet<string>, mul: number, dt: number): void {
  // while she sings, her hands are slower: part of the cooldown that just passed comes back
  const ai = e.ai;
  if (!ai || !e.enemyDef || mul <= 1) return;
  const attacks = e.enemyDef.attacks;
  for (let i = 0; i < attacks.length; i++) if (atkIds.has(attacks[i].id) && ai.cds[i] > 0) ai.cds[i] += dt * (1 - 1 / mul);
}
const songMechanic = {
  onEnter(c: BossMechanicCtx): void {
    const s = mechState(c.boss, TWIN);
    s.reset(c.boss);
    s.t2 = sp(c, 'firstAfter', 6) + (c.phase.onEnter?.duration ?? 0);
    const r = bindBraziers(c.w);
    // from Albtraum on one bowl is frozen over for good
    if (diffOrder(c.w) >= sp(c, 'hardFromDifficulty', 2) && r.braziers[0] && sp(c, 'braziersHard', 3) < 4) douseBrazier(c.w, 0, 0, true);
  },
  tick(c: BossMechanicCtx): void {
    const w = c.w;
    const e = c.boss;
    const s = mechState(e, TWIN);
    const r = fkRoom(w);
    const atk = attackOf(c.def, 'fk_wiegenlied');
    s.t2 -= c.dt;
    if (s.step === SONG_WAIT) {
      if (s.t2 > 0 || !e.ai || e.ai.state !== AI_IDLE) return;
      s.step = SONG_HUM;
      s.t = atk?.windup ?? 2;
      s.t2 = atk?.cooldown ?? 40;
      s.n[0]++;
      playAnim(e, ANIM_CHANNEL, s.t);
      e.ai.moveX = e.ai.moveY = 0;
      w.vfx(atk?.vfx ?? 'fk_song_wave', e.x, e.y, 0, 6, e.id);
      if (atk?.audio) w.emit({ t: 'sfx', id: atk.audio, x: e.x, y: e.y });
      const solo = ablePlayers(w) < 2;
      w.emit({ t: 'announce', text: 'Wiegenlied', sub: solo ? 'Entzündet eine Feuerschale – das Seelenecho entzündet die gegenüber' : 'Entzündet zwei gegenüberliegende Feuerschalen zugleich', style: 'objective' });
      return;
    }
    s.t -= c.dt;
    if (s.step === SONG_HUM) {
      if (s.t > 0) return;
      s.step = SONG_SING;
      s.t = sp(c, 'songDuration', 20);
      s.n[3] = 0;
      r.coldSong = sp(c, 'coldMul', 3);
      const t = startFires(w, PAIR_CROSS, sp(c, 'igniteWindow', 3), sp(c, 'igniteHold', 1.5), sp(c, 'soloEcho', 1) > 0);
      if (w.ngPlus && sp(c, 'ngOrdered', 0) > 0) orderFires(w, t, sp(c, 'wrongOrderCold', 20));
      return;
    }
    if (s.step === SONG_BROKEN) {
      setBossSpecial(w, Math.max(0, s.t) / sp(c, 'stunDuration', 6), 'Benommen');
      if (s.t > 0) return;
      s.step = SONG_WAIT;
      setBossSpecial(w, -1);
      return;
    }
    slowSong(e, SUNG, sp(c, 'songAttackCooldownMul', 2), c.dt);
    setBossSpecial(w, Math.max(0, s.t) / sp(c, 'songDuration', 20), 'Wiegenlied');
    if (w.tick % 120 === 0) w.vfx(atk?.vfx ?? 'fk_song_wave', e.x, e.y, 0, 18, e.id);
    if (fireTask(w).solved) {
      endSong(c);
      const time = sp(c, 'stunDuration', 6);
      s.step = SONG_BROKEN;
      s.t = time;
      s.n[1]++;
      daze(w, e, time);
      DAZED[0].value = sp(c, 'stunDamageTaken', 0.2);
      addBuff(e, 'fk_lied_gebrochen', 'Lied gebrochen', 'flame:fire', DAZED, time, 1, 1, true);
      for (let i = 0; i < 2; i++) if (w.players[i]) addCold(w, i, -sp(c, 'coldRelief', 30));
      w.gainSoulEnergy(10);
      w.emit({ t: 'announce', text: 'Das Lied bricht ab', sub: 'Sie ist benommen', style: 'success' });
      return;
    }
    if (s.t <= 1.5 && s.n[3] === 0) {
      s.n[3] = 1;
      // the last note comes from where she stands now
      const reach = 36;
      const l = w.layout;
      const m = l.tags.center ?? { x: l.w / 2, y: l.h / 2 };
      s.pts[0] = e.x;
      s.pts[1] = e.y;
      s.ids[0] = w.telegraph({ k: 'ring', r: Math.sqrt(dist2(e.x, e.y, m.x, m.y)) + 18, inner: e.radius }, e.x, e.y, 0, 1.5, true, undefined, 'boss');
      w.emit({ t: 'announce', text: 'Der Schlusston!', sub: 'Weicht durch die Welle aus', style: 'warning' });
      s.n[4] = reach;
    }
    if (s.t > 0) return;
    endSong(c);
    s.step = SONG_WAIT;
    s.n[2]++;
    if (!atk) return;
    const d = w.schedule(0, noteStep);
    d.srcId = e.id;
    d.x = s.pts[0];
    d.y = s.pts[1];
    d.amount = e.stats[S.weaponDamage] * atk.dmg;
    d.dtype = atk.dtype;
    d.abilityId = atk.id;
    d.statuses = atkStatuses(atk);
    d.n0 = 0;
    d.n1 = 12;
    d.n2 = s.n[4];
    w.vfx('nova_frost_big', d.x, d.y, 0, 18, e.id);
    if (e.ai) e.ai.gcd = Math.max(e.ai.gcd, atk.recover);
  },
  onLeave(c: BossMechanicCtx): void {
    endSong(c);
    removeBuff(c.boss, 'fk_lied_gebrochen');
    mechState(c.boss, TWIN).step = SONG_WAIT;
    setBossSpecial(c.w, -1);
  },
};
function endSong(c: BossMechanicCtx): void {
  const s = mechState(c.boss, TWIN);
  if (s.ids[0]) c.w.telegraphEnd(s.ids[0]);
  s.ids[0] = 0;
  fkRoom(c.w).coldSong = 1;
  stopFires(c.w);
}
const isWyrm = (c: BossMechanicCtx): boolean => attackOf(c.def, 'fk_storm_circle') !== null;
registerBossMechanic(TWIN, {
  onEnter: (c) => (isWyrm(c) ? wyrmStorm : songMechanic).onEnter(c),
  tick: (c) => (isWyrm(c) ? wyrmStorm : songMechanic).tick(c),
  onLeave: (c) => (isWyrm(c) ? wyrmStorm : songMechanic).onLeave(c),
});

registerBossPhaseScript('fk_ylvara_p3_enter', (c) => {
  // the song (if any) ended with the mechanic of phase II; she drifts to the coffin while the hall trembles
  const o = c.w.layout.tags.coffin;
  aiCancelAttack(c.w, c.boss);
  const s = mechState(c.boss, 'fk_ylvara_anker');
  s.reset(c.boss);
  if (!o) return;
  const t = nearestPlayer(c.w, o.x, o.y);
  const a = t ? Math.atan2(t.y - o.y, t.x - o.x) : Math.PI / 2;
  const r = c.def.ai.params?.anchorRadius ?? 4;
  s.step = 1;
  s.t = c.phase.onEnter?.duration ?? 3;
  s.pts[0] = o.x + Math.cos(a) * r;
  s.pts[1] = o.y + Math.sin(a) * r;
});

// ── the breaking floor ───────────────────────────────────────────────────────
// step 0 → outer ring announced (1) → broken (2) → middle ring announced (3) → broken (4) · t = phase time

/** Radii of the rings from the centre: inner disc, middle, outer edge. */
export const RINGS = { inner: 7, middle: 12.5, outer: 18.6 } as const;

function announceRing(c: BossMechanicCtx, atk: EnemyAttackDef, inner: number, outer: number): void {
  const w = c.w;
  const m = w.layout.tags.center;
  if (!m) return;
  w.telegraph({ k: 'ring', r: outer, inner }, m.x, m.y, 0, atk.windup, true, undefined, 'boss');
  w.vfx('ground_crack_frost', m.x, m.y, 0, outer);
  w.emit({ t: 'announce', text: 'Der Boden bricht!', sub: 'Zur Mitte', style: 'warning' });
  if (atk.audio) w.emit({ t: 'sfx', id: atk.audio, x: m.x, y: m.y });
  w.emit({ t: 'shake', amount: 0.4, dur: atk.windup });
  if (c.boss.ai && c.boss.ai.state === AI_IDLE) playAnim(c.boss, ANIM_GESTURE, 1);
}
/** Shards of the breaking edge: evenly spread, slightly past the middle so that the coffin stays the calm spot. */
const SHARD_SKEW = 0.35;
const LANE_LEAD = 0.9;
/** Show where the shards will fly once the ring gives way. */
function shardLanes(w: World, atk: EnemyAttackDef, inner: number, off: number, dur: number): void {
  const m = w.layout.tags.center;
  const def = DB.projectiles.find(atk.proj);
  if (!def || !m) return;
  const n = Math.round(atk.params.shardCount ?? 10);
  for (let i = 0; i < n; i++) {
    const a = off + (i / n) * TAU;
    w.telegraph({ k: 'rect', len: def.speed * def.lifetime, width: 0.7 }, m.x + Math.cos(a) * (inner - 0.3), m.y + Math.sin(a) * (inner - 0.3), a + Math.PI + SHARD_SKEW, dur, true, undefined, 'boss');
  }
}
/** Cells of the ring fall; islands stay under pillars and free standing figures. */
export function breakRing(w: World, boss: Actor | null, atk: EnemyAttackDef, inner: number, outer: number, off: number): void {
  const l = w.layout;
  const m = l.tags.center;
  if (!m) return;
  const r = fkRoom(w);
  r.safeR = inner;
  // bowls and small things go down with the ice
  for (let i = 0; i < r.brazierCount; i++) {
    const it = r.braziers[i];
    if (!it || dist2(it.x, it.y, m.x, m.y) < inner * inner) continue;
    douseBrazier(w, i, 0, true);
    it.hidden = true;
    it.usable = false;
    r.braziers[i] = null;
  }
  for (let i = 0; i < w.props.length; i++) {
    const p = w.props[i];
    const d = p.active ? dist2(p.x, p.y, m.x, m.y) : 0;
    if (p.active && d >= inner * inner && d <= outer * outer && p.def.id !== FIGURE && !p.def.tall) dropProp(w, p);
    else if (p.active && d >= inner * inner && d <= outer * outer && p.def.id === 'fk_ice_wall') dropProp(w, p);
  }
  for (let cy = 1; cy < l.h - 1; cy++) {
    for (let cx = 1; cx < l.w - 1; cx++) {
      const x = cx + 0.5;
      const y = cy + 0.5;
      const d = dist2(x, y, m.x, m.y);
      const t = l.tiles[cy * l.w + cx];
      if (d < inner * inner || d > outer * outer || t === Tile.Wall || t === Tile.Void || t === Tile.Pit || onIsland(w, x, y)) continue;
      w.setTile(cx, cy, Tile.Pit);
    }
  }
  w.vfx(atk.vfx ?? 'fk_ring_collapse', m.x, m.y, 0, outer);
  w.emit({ t: 'shake', amount: 1, dur: 0.8 });
  const pct = atk.params.fallDmgPctMaxHp ?? 0.2;
  for (let i = 0; i < w.actors.length; i++) {
    const a = w.actors[i];
    if (!a.alive || a === boss || a.boss) continue;
    const d = dist2(a.x, a.y, m.x, m.y);
    if (d < inner * inner || d > outer * outer) continue;
    if (a.player) fall(w, a, pct, atk.params.respawnIframes ?? 1);
    else if (!a.flying && a.spawnedBy !== 0) {
      a.passive = true;
      killActor(w, a, null);
    }
  }
  const def = DB.projectiles.find(atk.proj);
  if (!def || !boss) return;
  const n = Math.round(atk.params.shardCount ?? 10);
  for (let i = 0; i < n; i++) {
    const a = off + (i / n) * TAU;
    spawnProjectile(w, def, boss, m.x + Math.cos(a) * (inner - 0.3), m.y + Math.sin(a) * (inner - 0.3), a + Math.PI + SHARD_SKEW, boss.stats[S.weaponDamage] * atk.dmg, atk.dtype);
  }
}
function onIsland(w: World, x: number, y: number): boolean {
  const props = w.layout.props;
  for (let i = 0; i < props.length; i++) {
    const p = props[i];
    if (p.ent !== 0 && w.deadProps.has(p.ent)) continue;
    if (p.def !== FIGURE && p.def !== 'fk_ice_pillar' && p.def !== 'fk_ice_pillar_cracked') continue;
    if (dist2(p.x, p.y, x, y) <= 1.1) return true;
  }
  return false;
}
registerBossMechanic(COLLAPSE, {
  onEnter(c) {
    mechState(c.boss, COLLAPSE).reset(c.boss);
  },
  tick(c) {
    const w = c.w;
    const e = c.boss;
    const atk = attackOf(c.def, 'fk_gletschersturz');
    const drift = mechState(e, 'fk_ylvara_anker');
    if (drift.step === 1) {
      drift.t -= c.dt;
      const k = Math.min(1, c.dt / Math.max(c.dt, drift.t));
      e.x += (drift.pts[0] - e.x) * k;
      e.y += (drift.pts[1] - e.y) * k;
      if (drift.t <= 0) drift.step = 0;
    }
    if (!atk) return;
    const s = mechState(e, COLLAPSE);
    const r = fkRoom(w);
    s.t += c.dt;
    if (s.step === 0 && s.t >= ap(atk, 'outerAt', 6)) {
      s.step = 1;
      s.t2 = atk.windup;
      s.pts[2] = w.rng.ai.next() * TAU;
      announceRing(c, atk, RINGS.middle, RINGS.outer);
    } else if (s.step === 1) {
      s.t2 -= c.dt;
      if (s.t2 <= LANE_LEAD && s.t2 + c.dt > LANE_LEAD) shardLanes(w, atk, RINGS.middle, s.pts[2], LANE_LEAD);
      if (s.t2 > 0) return;
      s.step = 2;
      breakRing(w, e, atk, RINGS.middle, RINGS.outer, s.pts[2]);
      r.freeze = FREEZE_MIDDLE;
      w.emit({ t: 'env', change: 'halle_ring_outer_broken' });
    } else if (s.step === 2 && (s.t >= ap(atk, 'middleAt', 45) || e.hp < e.maxHp * ap(atk, 'middleHpBelow', 0.12))) {
      s.t2 -= c.dt; // the outer edge has settled first
      if (s.t2 > -6) return;
      s.step = 3;
      s.t2 = atk.windup;
      s.pts[2] = w.rng.ai.next() * TAU;
      announceRing(c, atk, RINGS.inner, RINGS.middle);
    } else if (s.step === 3) {
      s.t2 -= c.dt;
      if (s.t2 <= LANE_LEAD && s.t2 + c.dt > LANE_LEAD) shardLanes(w, atk, RINGS.inner, s.pts[2], LANE_LEAD);
      if (s.t2 > 0) return;
      s.step = 4;
      breakRing(w, e, atk, RINGS.inner, RINGS.middle, s.pts[2]);
      r.freeze = FREEZE_OFF;
      w.emit({ t: 'env', change: 'halle_ring_middle_broken' });
    }
  },
});
