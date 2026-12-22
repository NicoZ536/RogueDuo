/**
 * boss_nharos: how he moves and chooses, what runs beside his attacks (background scheduler), the mechanics of the
 * five phases and the scripts between them. Single pieces live in nharos_{patterns,echoes,bond,gate}.ts.
 */
import { DB } from '../../../data/registry';
import type { EnemyAttackDef, StatMod } from '../../../data/types';
import { spawnZone } from '../../abilities/zones';
import { BASE, hold } from '../../ai/archetypes/basic';
import { aiBegin, brainOf, commit, initBrain, replan } from '../../ai/brain';
import { ENRAGE_BUFF, applyEnrage } from '../../ai/patterns/support';
import { pickAttack, type AttackFilter } from '../../ai/select';
import { steerApproach, steerTo } from '../../ai/steer';
import { mechState } from '../../bosses/framework';
import { teleportActor } from '../../core/collision';
import { TEAM_ENEMY, type Actor, type Delayed } from '../../core/entities';
import type { World } from '../../core/world';
import { EntFlag } from '../../api';
import { removeBuff } from '../../combat/buffs';
import { healActor } from '../../combat/damage';
import { cleanse } from '../../combat/status';
import { aiAttackAllowed, registerAttackPattern } from '../../enemies/ai';
import { registerBossMechanic, registerBossPhaseScript, registerBossStepHook } from '../../enemies/boss';
import { registerEnemyScript } from '../../enemies/scripts';
import { spawnEnemy } from '../../enemies/spawn';
import type { AiArchetypeImpl } from '../../enemies/types';
import { borrowBegin, borrowEnd, borrowStep, endStrain, endWall, startFill, startStrain, startSwap, startWall, stepFill, stepPair, stepStrain, stepSwap, stepWall, wallFree } from './nharos_bond';
import { dropFloor, gateBegin, gateEnd, pressOn, shakeBar, startCall, startCollapse, stepGate } from './nharos_gate';
import { NHAROS, attackOf, keepMirrorEcho, nharos, nharosOf, num, removeProp, strength, type NharosState } from './nharos_state';
import { announcePulse } from './hazards';
import { setHp } from './koloss';
import { callUp, countKind } from './patterns_boss';
import { inCompany, inLight } from './room';
import { DEG, able, addStatus, alone, breakSilence, centerOf, dist2, roomSpell, say, solid } from './util';
import './nharos_patterns';
import './nharos_echoes';

const P_FACES = 1;
const P_CHAINS = 2;
const P_SPLIT = 3;
const P_GATE = 4;

// ── movement and choice ──────────────────────────────────────────────────────────────────────────────────────
const choose: AttackFilter = (atk, c) => !((atk.params.notNgPlus ?? 0) > 0 && c.w.ngPlus);
const ARCH: AiArchetypeImpl = {
  ...BASE,
  init(c) {
    initBrain(c);
    c.ai.turnMul = (c.p('turnRate', 80) * DEG) / 8;
  },
  think(c) {
    const b = aiBegin(c);
    if (!b) return;
    const { ai, e, w } = c;
    if (b.attacks !== b.n[0]) {
      b.n[0] = b.attacks;
      // a lone player gets longer openings: nobody else draws his attention
      ai.gcd = Math.max(ai.gcd, c.p('comboGap', 1.2) + (alone(w) ? c.p('soloGap', 1) : 0));
      // the chorus gathers in the middle after its breath
      if (ai.phase === P_FACES && b.lastAtk >= 0 && c.def.attacks[b.lastAtk]?.pattern === 'breath') b.n[1] = w.time + 5;
    }
    if (!replan(c, b)) return;
    if (pickAttack(c, choose)) return hold(c, b);
    const t = c.target as Actor;
    const m = centerOf(w);
    if (ai.phase === P_CHAINS || ai.phase >= P_GATE) ai.moveX = ai.moveY = 0;
    else if (ai.phase === P_FACES && b.n[1] > w.time && dist2(e.x, e.y, m.x, m.y) > 1) steerTo(c, m.x, m.y);
    else if (ai.phase === P_SPLIT && alone(w) && dist2(e.x, e.y, m.x, m.y) > 16) steerTo(c, m.x, m.y); // the bond of a lone player runs through the centre
    else if (c.dist > e.radius + t.radius + c.p('stop', 2.5)) steerApproach(c, e.radius + t.radius + c.p('stop', 2.5), 1);
    else ai.moveX = ai.moveY = 0;
    commit(c, b);
  },
};
registerEnemyScript(NHAROS, {
  onSpawn(w, e) {
    if (e.ai) e.ai.arch = ARCH;
    nharos(w, e);
    if (!w.damageWatchers.includes(watcher)) w.damageWatchers.push(watcher);
  },
  tick: (w, e) => breakSilence(w, e, 'black_sun'),
});
/** Who struck him how hard: the maw opens for the blows of the partner. */
const watcher: World['damageWatchers'][number] = {
  onDamage(w, src, tgt, amount) {
    if (!tgt.boss || !src || src.ownerPlayer < 0) return;
    const s = nharosOf(w);
    if (s && s.bossId === tgt.id) s.dealt[src.ownerPlayer] += amount;
  },
};

// ── the eclipse pulse of the arena ───────────────────────────────────────────────────────────────────────────
const SAFE_ANCHOR = 7;
/** Company, an anchor that still stands, the empty seventh one, a held stone. */
export function pulseSafe(w: World, s: NharosState, a: Actor, atk: EnemyAttackDef): boolean {
  if (inCompany(w, a, atk.params.partnerRadius ?? 6) || inLight(w, a.x, a.y)) return true;
  const r = atk.params.anchorRadius ?? 6;
  const seven = w.layout.tags[`anchor${SAFE_ANCHOR}`];
  if (seven && dist2(seven.x, seven.y, a.x, a.y) <= r * r) return true;
  if (s.phase >= P_GATE) return false;
  for (const q of s.anchors) if (!q.broken && dist2(q.x, q.y, a.x, a.y) <= r * r) return true;
  return false;
}
function startPulse(w: World, s: NharosState, atk: EnemyAttackDef): void {
  const m = centerOf(w);
  s.pulseT = atk.windup;
  s.pulseTele = announcePulse(w, m.x, m.y, atk.params.radius ?? 30, atk.windup, 'boss');
  if (atk.audio) w.emit({ t: 'sfx', id: atk.audio });
  const how = s.phase >= P_GATE ? 'Zusammen, an einem gehaltenen Stein – oder zum siebten Anker' : alone(w) ? 'Zu einem Kettenanker – oder zu eurem Seelenecho' : 'Zusammen – oder zu einem Kettenanker';
  say(w, 'Finsternispuls', how);
}
function stepPulse(w: World, boss: Actor, s: NharosState, atk: EnemyAttackDef, dt: number): void {
  if (s.pulseT <= 0) return;
  s.pulseT -= dt;
  if (s.pulseT > 0) return;
  s.pulseT = 0;
  let hits = 0;
  for (let i = 0; i < 2; i++) {
    const p = w.players[i];
    if (!able(p) || !p.actor.targetable) continue;
    if (pulseSafe(w, s, p.actor, atk)) {
      w.vfx('shield_holy', p.actor.x, p.actor.y, 0, 1, p.actor.id);
      continue;
    }
    roomSpell(w, boss, p.actor, strength(boss, atk), 'shadow', atk.id);
    addStatus(w, p.actor, 'voidtouched', atk.status?.stacks ?? 2, atk.status?.duration ?? 6, boss);
    hits++;
  }
  if (s.phase >= P_GATE && hits > 0) shakeBar(s, hits);
  w.emit({ t: 'env', change: 'eclipse_strike' });
  w.emit({ t: 'shake', amount: 0.4, dur: 0.3 });
}
function stopPulse(w: World, s: NharosState): void {
  if (s.pulseT > 0) w.telegraphEnd(s.pulseTele);
  s.pulseT = 0;
}

// ── background attacks: own cooldowns, no animation lock ─────────────────────────────────────────────────────
/** Seconds after the start of a phase until a background attack comes for the first time. */
const FIRST: Record<string, number> = {
  finsternispuls: 15,
  bandriss: 5,
  vertauschung: 16,
  ueberfuellung: 24,
  falsches_echo: 32,
  bandknoten: 12,
  nachhall_der_vierzehn: 10,
  heimruf: 20,
  draengende_schemen: 4,
  ringbruch: 13,
};
/** Start a background attack. False = not now, ask again in a moment. */
function startBackground(w: World, boss: Actor, s: NharosState, atk: EnemyAttackDef): boolean {
  switch (atk.pattern) {
    case 'fi_eclipse_pulse':
      if (s.wallWarn > 0 || s.wallT > 0 || s.callT > 0 || s.callWarn > 0) return false;
      startPulse(w, s, atk);
      return true;
    case 'fi_bond_strain':
      if (s.strain !== 0 || s.wallWarn > 0 || s.wallT > 0 || s.pulseT > 0) return false;
      startStrain(w, s, atk);
      return true;
    case 'fi_swap':
      return startSwap(w, s, atk, atk.windup);
    case 'fi_bond_knot':
      // exactly when the announced mode begins; there must be time left to see it coming
      return s.strain === 1 && s.strainT > 1 && startSwap(w, s, atk, s.strainT);
    case 'fi_overfill':
      if (s.fillT > 0 || s.fillWarn > 0 || s.wallWarn > 0 || s.wallT > 0) return false;
      startFill(w, s, atk);
      return true;
    case 'fi_false_echo': {
      const ai = boss.ai;
      if (!wallFree(w, s) || s.strain !== 0 || (ai && ai.state !== 0)) return false;
      startWall(w, boss, s, atk);
      return true;
    }
    case 'fi_heimruf':
      if (s.pulseT > 0 || s.segmentWarn > 0) return false;
      startCall(w, s, atk);
      return true;
    case 'fi_ring_collapse':
      if (s.callT > 0 || s.callWarn > 0) return false;
      startCollapse(w, s, atk);
      return true;
    case 'fi_summon':
      if (s.wallT > 0) return false;
      if (atk.params.targetStones > 0) {
        pressOn(w, boss, s, atk);
        return true;
      }
      if (countKind(w, boss.id, atk.summon ?? '') > 0) return false;
      callUp(w, boss, atk);
      if (atk.params.tethered > 0) {
        s.pair[0] = s.pair[1] = 0;
        for (let i = 0; i < w.actors.length; i++) {
          const a = w.actors[i];
          if (a.alive && a.spawnedBy === boss.id && a.enemyDef?.id === atk.summon) s.pair[s.pair[0] === 0 ? 0 : 1] = a.id;
        }
        s.pairT = 0;
      }
      return true;
    default:
      return true;
  }
}
const isBackground = (a: EnemyAttackDef): boolean => (a.weight ?? 1) <= 0 && a.pattern !== 'enrage';
// the state machine can run them as well (tests, scripted scenes): then the attack is only the signal
for (const id of ['fi_eclipse_pulse', 'fi_bond_strain', 'fi_swap', 'fi_bond_knot', 'fi_overfill', 'fi_false_echo', 'fi_heimruf', 'fi_ring_collapse']) {
  registerAttackPattern(id, {
    fire(c) {
      startBackground(c.w, c.e, nharos(c.w, c.e), c.atk);
    },
  });
}

registerBossStepHook((w, boss, def, phase, entered, dt) => {
  if (def.id !== NHAROS || !boss.ai) return;
  const s = nharos(w, boss);
  s.phase = phase;
  const attacks = def.attacks;
  if (entered) {
    for (let i = 0; i < attacks.length; i++) if (isBackground(attacks[i])) s.cds[i] = Math.max(s.cds[i], FIRST[attacks[i].id] ?? 10);
  }
  // transitions hold everything; in the last phase he is always invulnerable
  const pause = (phase < P_GATE && boss.invulnT > 0.3) || s.won || s.floorT >= 0;
  if (!pause) {
    const list = def.phases[phase].attacks;
    for (let i = 0; i < attacks.length; i++) {
      const a = attacks[i];
      if (!isBackground(a) || !list.includes(a.id)) continue;
      if (s.cds[i] > 0) {
        s.cds[i] -= dt;
        continue;
      }
      if (!aiAttackAllowed(w, def, boss.ai, a)) continue;
      s.cds[i] = startBackground(w, boss, s, a) ? a.cooldown : 0.5;
      if (!boss.alive) return;
    }
    if (phase < P_GATE) s.fightT += dt;
  }
  stepPulse(w, boss, s, attackOf(def, 'finsternispuls'), dt);
});

/** A phase lies behind the players: they get their breath back and some draughts of their potion. */
function catchBreath(w: World, heal: number): void {
  for (let i = 0; i < 2; i++) {
    const p = w.players[i];
    if (!able(p)) continue;
    cleanse(w, p.actor);
    healActor(w, null, p.actor, p.actor.maxHp * heal, true);
    p.potions = Math.min(p.potionsMax, p.potions + (alone(w) ? 3 : 2));
    w.vfx('heal_holy', p.actor.x, p.actor.y, 0, 1, p.actor.id);
  }
}

// ── phase I ──────────────────────────────────────────────────────────────────────────────────────────────────
registerBossMechanic('fi_legende', {
  onEnter(c) {
    if (c.w.ngPlus) say(c.w, 'Ihr kennt uns schon.', 'Diesmal brüllt er nicht', 'phase');
  },
});
const PRESS_AFTER = num('fi_draengen', 'after');
const pressStats = new WeakMap<EnemyAttackDef, StatMod[]>();
registerBossMechanic('fi_draengen', {
  tick(c) {
    const s = nharos(c.w, c.boss);
    if (s.pressed || s.fightT < PRESS_AFTER) return;
    s.pressed = true;
    const atk = attackOf(c.def, 'draengen');
    let st = pressStats.get(atk);
    if (!st) {
      st = [
        { stat: 'power', op: 'more', value: (atk.params.dmgMul ?? 1.3) - 1 },
        { stat: 'moveSpeed', op: 'more', value: (atk.params.speedMul ?? 1.1) - 1 },
      ];
      pressStats.set(atk, st);
    }
    applyEnrage(c.w, c.boss, st, atk.params.cooldownMul ?? 0.8, 0, atk.name);
    say(c.w, 'Sie drängen', 'Hinter ihm wird es voll');
    c.w.vfx(atk.vfx ?? 'nova_blood_big', c.boss.x, c.boss.y, 0, 6, c.boss.id);
  },
});
function calm(boss: Actor): void {
  const b = boss.ai ? brainOf(boss.ai) : null;
  if (b) {
    b.enraged = false;
    b.cdRate = 1;
  }
  boss.flags &= ~EntFlag.Enraged;
  removeBuff(boss, ENRAGE_BUFF);
}

// ── phase II: pools open under the chorus. t = next ───────────────────────────────────────────────────────────
const POOLS = 'fi_becken_zyklus';
const POOL = 'fi_verderbnis_gross';
const pool = (name: string): number => num(POOLS, name);
function openPool(w: World, d: Delayed): void {
  const boss = w.getAlive(d.srcId);
  if (!boss || (boss.ai && boss.ai.phase !== P_FACES)) return;
  spawnZone(w, DB.zones.get(POOL), boss, d.x, d.y).team = TEAM_ENEMY;
}
registerBossMechanic(POOLS, {
  onEnter(c) {
    mechState(c.boss, POOLS).t = pool('firstDelay');
  },
  tick(c) {
    const { w, boss } = c;
    if (boss.invulnT > 0.3) return;
    const s = mechState(boss, POOLS);
    s.t -= c.dt;
    if (s.t > 0) return;
    s.t = pool('period');
    let open = 0;
    for (let i = 0; i < w.zones.length; i++) if (w.zones[i].active && w.zones[i].def.id === POOL) open++;
    const m = centerOf(w);
    const mx = m.x;
    const my = m.y;
    const keep = pool('minDistanceToAnchor');
    const r = Math.min(w.layout.w, w.layout.h) / 2 - 4;
    const under = s.step % 2;
    s.step++;
    for (let k = 0; k < pool('count') && open < pool('maxActive'); k++) {
      for (let tries = 0; tries < 12; tries++) {
        const p = k === 0 && tries === 0 ? w.playerActor(able(w.players[under]) ? under : 1 - under) : null;
        const a = w.rng.ai.next() * Math.PI * 2;
        const d = Math.sqrt(w.rng.ai.next()) * r;
        const x = p ? p.x : mx + Math.cos(a) * d;
        const y = p ? p.y : my + Math.sin(a) * d;
        let free = solid(w, x, y);
        for (let n = 1; n <= SAFE_ANCHOR && free; n++) {
          const t = w.layout.tags[`anchor${n}`];
          if (t && dist2(t.x, t.y, x, y) < keep * keep) free = false;
        }
        if (!free) continue;
        w.telegraph({ k: 'circle', r: 3.2 }, x, y, 0, pool('warn'), true, undefined, 'hazard');
        const q = w.schedule(pool('warn'), openPool);
        q.srcId = boss.id;
        q.x = x;
        q.y = y;
        open++;
        break;
      }
    }
  },
});
registerBossPhaseScript('fi_nharos_mask_falls', (c) => {
  catchBreath(c.w, 0.5);
  c.w.vfx('nova_shadow_big', c.boss.x, c.boss.y, 0, 8, c.boss.id);
});

// ── phase III: the anchors ───────────────────────────────────────────────────────────────────────────────────
const ANCHOR = 'fi_kettenanker';
const A_HP = num('fi_kettenanker', 'anchorHpPct');
const A_LOSS = num('fi_kettenanker', 'bossHpLossPct');
const A_RADIUS = num('fi_kettenanker', 'anchorRadius');
function loseHold(w: World, boss: Actor, s: NharosState, n: number): void {
  const a = s.anchors.find((q) => q.n === n);
  if (!a) return;
  a.broken = true;
  a.actor = 0;
  boss.hp = Math.max(1, boss.hpFloor, boss.hp - boss.maxHp * A_LOSS);
  removeProp(w, 'fi_chain_anchor', a.x, a.y);
  w.emit({ t: 'env', change: `anchor_broken_${n}`, hold: `anchor_${n}` });
  w.vfx('burst_physical', a.x, a.y, Math.atan2(boss.y - a.y, boss.x - a.x), 4);
}
registerEnemyScript(ANCHOR, {
  onDeath(w, e) {
    const s = nharosOf(w);
    const boss = s ? w.getAlive(s.bossId) : null;
    if (!s || !boss) return;
    loseHold(w, boss, s, e.s2);
    say(w, 'Eine Kette reißt', 'Ihr Echo ist verstummt – und der Anker schützt nicht mehr', 'success');
  },
});
registerBossMechanic(ANCHOR, {
  onEnter(c) {
    const { w, boss } = c;
    const s = nharos(w, boss);
    for (const a of s.anchors) {
      if (a.broken) {
        // freed before the fight: this one lets go now, and counts
        loseHold(w, boss, s, a.n);
        continue;
      }
      const e = spawnEnemy(w, ANCHOR, a.x, a.y, { level: w.enemyLevel, spawnedBy: boss.id, how: 'instant', spawnDelay: 0, passive: true, noAi: true });
      if (!e) continue;
      e.x = a.x;
      e.y = a.y;
      e.radius = A_RADIUS;
      e.kbFactor = 0;
      e.xp = 0;
      e.s2 = a.n;
      e.flags |= EntFlag.Hidden;
      e.invulnT = c.phase.onEnter?.duration ?? 0;
      setHp(e, boss.maxHp * A_HP, boss.maxHp * A_HP);
      a.actor = e.id;
      w.emit({ t: 'vfx', fx: 'fi_chains_taut', x: a.x, y: a.y, x2: boss.x, y2: boss.y, ent: e.id, dur: 3 });
    }
  },
  tick(c) {
    const m = centerOf(c.w);
    c.boss.x = m.x;
    c.boss.y = m.y;
  },
  onLeave(c) {
    const s = nharos(c.w, c.boss);
    for (const a of s.anchors) {
      const e = a.actor ? c.w.getAlive(a.actor) : null;
      if (e && e.enemyDef?.id === ANCHOR) c.w.despawnActor(e);
      a.actor = 0;
    }
  },
});
registerBossPhaseScript('fi_nharos_chains_taut', (c) => {
  const m = centerOf(c.w);
  catchBreath(c.w, 0.5);
  c.w.vfx('teleport_shadow', c.boss.x, c.boss.y, 0, 4);
  teleportActor(c.w, c.boss, m.x, m.y);
  c.boss.x = m.x;
  c.boss.y = m.y;
});

// ── phase IV: the bond ───────────────────────────────────────────────────────────────────────────────────────
registerBossMechanic('fi_seelenband', {
  onEnter(c) {
    c.w.emit({ t: 'env', change: 'bond_crimson', hold: 'bond' });
  },
  tick(c) {
    const { w, boss, def, dt } = c;
    const s = nharos(w, boss);
    if (boss.invulnT > 0.3 && s.wallWarn <= 0 && s.wallT <= 0) return;
    keepMirrorEcho(w);
    stepWall(w, boss, s, attackOf(def, 'falsches_echo'), dt);
    stepStrain(w, boss, s, attackOf(def, 'bandriss'), dt);
    stepSwap(w, s, attackOf(def, 'vertauschung'), dt);
    stepFill(w, boss, s, attackOf(def, 'ueberfuellung'), dt);
    stepPair(w, boss, s, attackOf(def, 'nachhall_der_vierzehn'), dt);
  },
  onLeave(c) {
    const s = nharos(c.w, c.boss);
    endWall(c.w, c.boss, s, attackOf(c.def, 'falsches_echo'));
    endStrain(c.w, s);
    for (let i = 0; i < 2; i++) if (s.swapTele[i]) c.w.telegraphEnd(s.swapTele[i]);
    s.swapT = s.fillT = s.fillWarn = 0;
    s.pair[0] = s.pair[1] = 0;
    c.w.emit({ t: 'env', change: 'bond_normal', hold: 'bond' });
  },
});
registerBossMechanic('fi_geliehener_funke', {
  onEnter: (c) => borrowBegin(c.w, nharos(c.w, c.boss)),
  tick: (c) => borrowStep(c.w, c.boss, nharos(c.w, c.boss)),
  onLeave: (c) => borrowEnd(c.w, nharos(c.w, c.boss)),
});
registerBossPhaseScript('fi_nharos_take_shapes', (c) => {
  const { w } = c;
  catchBreath(w, 0.5);
  stopPulse(w, nharos(w, c.boss));
  for (const z of w.zones) if (z.active && z.team === TEAM_ENEMY && z.def.id.startsWith('fi_')) z.life = 0;
  w.vfx('fi_swap_flash', c.boss.x, c.boss.y, 0, 4, c.boss.id);
});

// ── phase V: the threshold ───────────────────────────────────────────────────────────────────────────────────
registerBossPhaseScript('fi_nharos_floor_falls', (c) => {
  const { w, boss } = c;
  const s = nharos(w, boss);
  stopPulse(w, s);
  catchBreath(w, 0.5);
  calm(boss);
  const m = centerOf(w);
  boss.flying = true;
  boss.targetable = false;
  boss.radius = 0.1;
  teleportActor(w, boss, m.x, m.y);
  boss.x = m.x;
  boss.y = m.y;
  dropFloor(w, s);
});
const gate = { call: null as unknown as EnemyAttackDef, collapse: null as unknown as EnemyAttackDef };
registerBossMechanic('fi_schwellensteine', {
  onEnter(c) {
    gateBegin(c.w, nharos(c.w, c.boss));
    say(c.w, 'Haltet die Tür', alone(c.w) ? 'Haltet einen Stein – euer Echo hält den anderen, bis es müde wird' : 'Je einer an einen Stein. Haltet beide zugleich', 'phase');
  },
});
registerBossMechanic('fi_tuer_halten', {
  tick(c) {
    gate.call = attackOf(c.def, 'heimruf');
    gate.collapse = attackOf(c.def, 'ringbruch');
    stepGate(c.w, c.boss, nharos(c.w, c.boss), gate, c.dt);
  },
  onLeave(c) {
    const s = nharos(c.w, c.boss);
    if (!s.won) gateEnd(c.w, s);
  },
});
