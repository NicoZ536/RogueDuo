/**
 * Der Knochenkoloss. Phase 1: armoured, until an arm sweep lays the two lantern cores of his shoulders on the ground.
 * Phase 2: two halves that must fall one soon after the other. The boss actor itself stays as the hidden owner of
 * the bar (its hp are the sum of both halves), so kill credit, loot and the phase machine see one single boss.
 */
import { spawnZone } from '../../abilities/zones';
import { bossFightTime, mechState, setBossSpecial, type MechState } from '../../bosses/framework';
import { brainOf } from '../../ai/brain';
import { applyEnrage } from '../../ai/patterns/support';
import { addBuff, removeBuff } from '../../combat/buffs';
import { damageProp, dealDamage, killActor } from '../../combat/damage';
import { HF } from '../../combat/flags';
import { knockback } from '../../core/collision';
import { TEAM_ENEMY, type Actor, type Delayed } from '../../core/entities';
import { DTYPE_INDEX, S } from '../../core/stats';
import { EntFlag } from '../../api';
import type { World } from '../../core/world';
import { getAiArchetype } from '../../enemies/ai';
import { registerBossMechanic, registerBossPhaseScript, type BossMechanicCtx } from '../../enemies/boss';
import { registerEnemyScript } from '../../enemies/scripts';
import { spawnEnemy } from '../../enemies/spawn';
import type { AiCtx } from '../../enemies/types';
import { DB } from '../../../data/registry';
import type { StatMod } from '../../../data/types';
import { fiEnemy } from './enemies';
import { PULSE, announcePulse, strikePulse } from './hazards';
import { able, ablePlayers, attackIndex, breakSilence, centerOf, daze, dist2, mechNum, say } from './util';

const ID = 'fi_mb_knochenkoloss';
const CORES = 'fi_laternenkerne';
const CYCLE = 'fi_finsterniszyklus';
const SPLIT = 'fi_koloss_split';
const HALF = 'fi_koloss_haelfte';
const CORE = 'fi_laternenkern';
fiEnemy(ID, { tick: (w, e) => breakSilence(w, e, 'ash_of_souls') });

/** Give a body its own hit points. */
export function setHp(e: Actor, max: number, hp: number): void {
  const v = Math.max(1, Math.round(max));
  e.base.add[S.maxHp] = v;
  e.stats[S.maxHp] = v;
  e.maxHp = v;
  e.hp = Math.max(1, Math.min(v, hp));
  e.statsDirty = true;
}

// ── the cores. ids[0 / 1] = core actors, ids[2 / 3] = telegraphs · n[0] attacks at the last sweep · step 1 = open ─
const co = (name: string): number => mechNum(ID, CORES, name);
const CLOSED: StatMod[] = [{ stat: 'damageTaken', op: 'more', value: co('damageTakenClosed') - 1 }];
const OPEN_MUL = co('damageTakenOpen');
const CORE_R = co('pointRadius');
/** A blow on a core goes to the colossus, past his armour of bone. */
registerEnemyScript(CORE, {
  onDamaged(w, e, src, amount) {
    const boss = w.getAlive(e.spawnedBy);
    e.hp = e.maxHp;
    if (!boss || amount <= 0) return;
    dealDamage(w, src, boss, (amount * OPEN_MUL) / Math.max(0.05, 1 + CLOSED[0].value), DTYPE_INDEX.physical, HF.True | HF.Unavoidable | HF.NoReact | HF.Proc | HF.NoCrit | HF.NoScale | HF.Quiet | HF.NoLifesteal, null, null);
  },
});
const SHOULDER = 1.2;
function corePlace(boss: Actor, k: number): void {
  const side = k === 0 ? 1 : -1;
  const d = boss.radius + SHOULDER;
  spotX = boss.x + Math.cos(boss.facing) * 1.2 - Math.sin(boss.facing) * side * d;
  spotY = boss.y + Math.sin(boss.facing) * 1.2 + Math.cos(boss.facing) * side * d;
}
let spotX = 0;
let spotY = 0;
function openCores(w: World, boss: Actor, s: MechState, dur: number): void {
  s.step = 1;
  s.t = dur;
  daze(w, boss, dur);
  for (let k = 0; k < 2; k++) {
    corePlace(boss, k);
    const e = spawnEnemy(w, CORE, spotX, spotY, { level: w.enemyLevel, spawnedBy: boss.id, how: 'instant', spawnDelay: 0, passive: true, noAi: true });
    if (!e) continue;
    e.x = spotX;
    e.y = spotY;
    e.radius = CORE_R;
    e.immortal = true;
    e.flying = true;
    e.kbFactor = 0;
    e.flags |= EntFlag.Hidden;
    s.ids[k] = e.id;
    s.ids[2 + k] = w.telegraph({ k: 'circle', r: CORE_R }, spotX, spotY, 0, dur, false, undefined, 'heal');
    w.vfx('aura_holy', spotX, spotY, 0, CORE_R, e.id);
  }
  say(w, 'Die Laternenkerne liegen frei', 'Schlagt auf die goldenen Lichter', 'success');
}
function closeCores(w: World, s: MechState): void {
  s.step = 0;
  for (let k = 0; k < 2; k++) {
    const e = w.getActor(s.ids[k]);
    if (e && e.enemyDef?.id === CORE) w.despawnActor(e);
    if (s.ids[2 + k]) w.telegraphEnd(s.ids[2 + k]);
    s.ids[k] = s.ids[2 + k] = 0;
  }
  setBossSpecial(w, -1);
}
registerBossMechanic(CORES, {
  onEnter(c) {
    const s = mechState(c.boss, CORES);
    s.reset(c.boss);
    c.boss.s0 = 0;
    addBuff(c.boss, 'fi_knochenpanzer', 'Leib aus Tausenden', 'shield:bone', CLOSED, 0, 1);
  },
  tick(c) {
    const { w, boss, def } = c;
    const s = mechState(boss, CORES);
    const ai = boss.ai;
    if (!ai) return;
    if (s.step === 1) {
      s.t -= c.dt;
      setBossSpecial(w, Math.max(0, s.t) / 4, 'Verwundbar');
      if (s.t <= 0) closeCores(w, s);
      return;
    }
    if (boss.s0 > w.time) {
      const dur = boss.s0 - w.time;
      boss.s0 = 0;
      s.n[0] = brainOf(ai)?.attacks ?? 0;
      openCores(w, boss, s, dur);
      return;
    }
    // the sweep comes at least every fourth attack
    const b = brainOf(ai);
    const arm = attackIndex(def, 'armfeger');
    if (!b || arm < 0 || ai.state !== 0 || b.attacks - s.n[0] < c.def.ai.params!.armfegerEvery - 1) return;
    ai.cds[arm] = 0;
    for (let i = 0; i < def.attacks.length; i++) if (i !== arm && ai.cds[i] < 0.3) ai.cds[i] = 0.3;
  },
  onLeave(c) {
    closeCores(c.w, mechState(c.boss, CORES));
    removeBuff(c.boss, 'fi_knochenpanzer');
  },
});

// ── the pulse of the arena. step 1 = announced ────────────────────────────────────────────────────────────────
const PERIOD = mechNum(ID, CYCLE, 'period');
const WARN = mechNum(ID, CYCLE, 'warn');
registerBossMechanic(CYCLE, {
  onEnter(c) {
    const s = mechState(c.boss, CYCLE);
    s.step = 0;
    if (c.phaseIndex === 0) s.t = mechNum(ID, CYCLE, 'firstDelay');
    else s.t = Math.max(s.t, 8);
  },
  tick(c) {
    const { w } = c;
    const s = mechState(c.boss, CYCLE);
    s.t -= c.dt;
    if (s.t > 0) return;
    if (s.step === 0) {
      s.step = 1;
      s.t = WARN;
      const m = centerOf(w);
      s.ids[0] = announcePulse(w, m.x, m.y, Math.max(w.layout.w, w.layout.h) / 2, WARN, 'boss');
      if (s.n[0]++ === 0) say(w, 'Finsternispuls', w.playerCount() > 1 ? 'Zusammen – oder ins Licht einer Laterne' : 'Ins Licht – oder zu eurem Seelenecho');
      return;
    }
    s.step = 0;
    s.t = PERIOD - WARN;
    strikePulse(w, DB.hazards.get(PULSE).params);
  },
  onLeave(c) {
    const s = mechState(c.boss, CYCLE);
    if (s.step === 1) c.w.telegraphEnd(s.ids[0]);
  },
});

// ── the halves. ids[0 / 1] bodies · step 0 = both stand, 1 = one lies (t left), 2 = they grow together (t left) ───
//    · n[0] which one lies · n[1] raging · n[2] rounds · n[3] who struck last
const sp = (name: string): number => mechNum(ID, SPLIT, name);
const HALF_R = sp('halfRadius');
const BACK_HP = sp('reassembleHpPct');
const BACK_T = sp('reassembleTime');
const HTAG = ['half1', 'half2'] as const;
const LIB = getAiArchetype('boss');
if (!LIB) throw new Error('archetype boss fehlt');
const HALF_ARCH = { ...LIB, pickTarget: (c: AiCtx) => halfTarget(c.w, c.e) ?? LIB.pickTarget?.(c) };
registerEnemyScript(HALF, {
  onSpawn(_w, e) {
    // each half goes for „its“ player as long as both stand (Actor.s2 = number of the half)
    if (e.ai) e.ai.arch = HALF_ARCH;
  },
  onDamaged(w, e, src) {
    const boss = w.getActor(e.spawnedBy);
    if (boss && src && src.ownerPlayer >= 0) boss.lastHitBy = src.ownerPlayer;
  },
});
function halfTarget(w: World, e: Actor): Actor | null {
  if (e.ai && e.ai.tauntUntil > w.time) return null;
  const p = w.players[e.s2];
  return able(p) && p.actor.targetable ? p.actor : null;
}
function raise(w: World, boss: Actor, s: MechState, k: number, max: number): Actor | null {
  const m = centerOf(w);
  const t = w.layout.tags[HTAG[k]];
  const x = t ? t.x : m.x + (k === 0 ? -1 : 1) * sp('spawnDistance');
  const y = t ? t.y : m.y;
  const e = spawnEnemy(w, HALF, x, y, { level: w.enemyLevel, spawnedBy: boss.id, how: 'burrow', spawnDelay: 1 });
  if (!e) return null;
  e.s2 = k;
  e.radius = HALF_R;
  e.kbFactor = 0;
  setHp(e, max, max);
  if (s.n[1] > 0) rage(w, e);
  s.ids[k] = e.id;
  return e;
}
const RAGE: StatMod[] = [
  { stat: 'power', op: 'more', value: 0.5 },
  { stat: 'moveSpeed', op: 'more', value: 0.25 },
];
const rage = (w: World, e: Actor): void => applyEnrage(w, e, RAGE, 0.7, 0, 'Aufbäumen');
/** What he leaves in the middle of the field, marked for `delay` seconds before it is there. */
const POOL = 'fi_verderbnis_gross';
function spill(w: World, d: Delayed): void {
  const boss = w.getAlive(d.srcId);
  if (!boss) return;
  const z = spawnZone(w, DB.zones.get(POOL), boss, d.x, d.y);
  if (z) z.team = TEAM_ENEMY;
}
function pool(w: World, boss: Actor, delay: number): void {
  const m = centerOf(w);
  w.telegraph({ k: 'circle', r: DB.zones.get(POOL).radius ?? 3.2 }, m.x, m.y, 0, delay, true, undefined, 'hazard');
  const d = w.schedule(delay, spill);
  d.srcId = boss.id;
  d.x = m.x;
  d.y = m.y;
}
const SPLIT_WARN = 2.5;
registerBossPhaseScript('fi_koloss_split_enter', (c) => {
  const { w, boss } = c;
  // bone heaps near him break as he falls
  for (let i = 0; i < w.props.length; i++) {
    const q = w.props[i];
    if (q.active && !q.passive && dist2(q.x, q.y, boss.x, boss.y) < 16) damageProp(w, q, q.maxHp, boss, 'physical');
  }
  pool(w, boss, SPLIT_WARN);
});
registerBossMechanic(SPLIT, {
  onEnter(c) {
    const { w, boss } = c;
    const s = mechState(boss, SPLIT);
    s.reset(boss);
    boss.targetable = false;
    boss.noAi = true;
    boss.flags |= EntFlag.Hidden;
    boss.radius = 0.1;
    if (boss.ai) boss.ai.moveX = boss.ai.moveY = 0;
    const max = boss.hp / 2;
    for (let k = 0; k < 2; k++) {
      const e = raise(w, boss, s, k, max);
      if (e) e.invulnT = 2;
    }
    s.n[1] = bossFightTime(boss) >= (c.def.enrageAfter ?? 1e9) ? 1 : 0;
  },
  tick: tickHalves,
});
const alive = (w: World, id: number): Actor | null => (id ? w.getAlive(id) : null);
function tickHalves(c: BossMechanicCtx): void {
  const { w, boss, def } = c;
  const s = mechState(boss, SPLIT);
  boss.invulnT = 1;
  boss.targetable = false;
  const m = centerOf(w);
  boss.x = m.x;
  boss.y = m.y;
  const a = alive(w, s.ids[0]);
  const b = alive(w, s.ids[1]);
  if (s.n[1] === 0 && def.enrageAfter && bossFightTime(boss) >= def.enrageAfter) {
    s.n[1] = 1;
    if (a) rage(w, a);
    if (b) rage(w, b);
  }
  if (s.step === 2) {
    s.t -= c.dt;
    const last = a ?? b;
    if (last) last.invulnT = Math.max(last.invulnT, 0.2);
    if (s.t > 0) return;
    // two halves again, with a quarter of his life between them
    const max = (boss.maxHp * BACK_HP) / 2;
    if (last) setHp(last, max, max);
    const e = raise(w, boss, s, s.n[0], max);
    if (e) e.invulnT = 1;
    s.step = 0;
    s.n[2]++;
    return;
  }
  if (!a && !b) {
    boss.x = s.pts[0] || m.x;
    boss.y = s.pts[1] || m.y;
    boss.invulnT = 0;
    boss.hpFloor = 0;
    setBossSpecial(w, -1);
    killActor(w, boss, boss.lastHitBy >= 0 ? w.playerActor(boss.lastHitBy) : null);
    return;
  }
  const last = a ?? (b as Actor);
  s.pts[0] = last.x;
  s.pts[1] = last.y;
  boss.hp = Math.max(1, (a ? a.hp : 0) + (b ? b.hp : 0));
  if (a && b) {
    setBossSpecial(w, b.hp / b.maxHp, 'Rechte Hälfte');
    return;
  }
  const window = ablePlayers(w) > 1 ? sp('killWindowCoop') : sp('killWindowSolo');
  if (s.step === 0) {
    s.step = 1;
    s.t = window;
    s.n[0] = a ? 1 : 0;
    say(w, 'Eine Hälfte liegt', `Fällt die andere binnen ${window} Sekunden, stehen sie nicht wieder auf`);
  }
  s.t -= c.dt;
  setBossSpecial(w, Math.max(0, s.t) / window, 'Setzt sich zusammen');
  if (s.t > 0) return;
  s.step = 2;
  s.t = BACK_T;
  pool(w, boss, BACK_T);
  daze(w, last, BACK_T);
  last.invulnT = BACK_T;
  setBossSpecial(w, -1);
  say(w, 'Der Koloss setzt sich zusammen', 'Lasst beide Hälften gleichzeitig fallen');
  w.vfx('explosion_physical_big', last.x, last.y, 0, 6);
  for (let i = 0; i < 2; i++) {
    const p = w.playerActor(i);
    if (p && p.alive && !p.downed && dist2(p.x, p.y, last.x, last.y) < 81) knockback(p, last.x, last.y, sp('reassembleKnockback'));
  }
}
