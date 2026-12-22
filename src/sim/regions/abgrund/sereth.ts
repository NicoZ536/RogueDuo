/**
 * Die Stimme der Leere — state, thinking and mechanics (docs/regions/abgrund.md, E-c5 … E-c7, E-e13). Her attacks
 * live in sereth_attacks.ts, the platform in segments.ts.
 *
 * Order of her attacks: the Schlussvers (life thresholds) before everything, then the echo of what she just sang,
 * then a quote of the five other bearers (a bag, announced one second ahead), then her own verses. Floor and gravity
 * run in the background, driven by `ab_kanzel_kippt`.
 */
import { brainOf } from '../../ai/brain';
import { startAttack } from '../../ai/select';
import { mechState, mp, setBossSpecial } from '../../bosses/framework';
import { addBuff } from '../../combat/buffs';
import type { StatMod } from '../../../data/types';
import { EntFlag } from '../../api';
import type { Actor, Interactable } from '../../core/entities';
import type { World } from '../../core/world';
import { aiAttackAllowed, aiCancelAttack } from '../../enemies/ai';
import { registerBossMechanic, registerBossPhaseScript } from '../../enemies/boss';
import { registerEnemyScript } from '../../enemies/scripts';
import { spawnEnemy } from '../../enemies/spawn';
import type { AiArchetypeImpl, AiCtx } from '../../enemies/types';
import { spawnInteractable } from '../../interact';
import { bossThink, tagAt } from './bosses';
import { dismissGhosts, newTake, record, type Take } from './ghost';
import { endShift, floorAhead, startShift, stepShift } from './gravity';
import { dropSegments, kanzel, segmentAt, segmentCentre, stepSegments, useSegmentReturn } from './segments';
import { ablePlayers, attackIndex, daze, diffOrder, dist2, echoTime, lib, sidePlayer, standing } from './util';

export const SERETH = 'boss_stimme_der_leere';
export const CRYSTAL = 'ab_resonanzkristall';
const DUTY = 'ab_zweistimmig';
/** Attacks the Widerhall can repeat (quotes: from difficulty order 1). */
const ECHOABLE = new Set(['silbe', 'versstrahl', 'klangring', 'kanon', 'zitat_wurzel', 'zitat_glut', 'zitat_flut', 'zitat_frost', 'zitat_sand']);

interface Crystal {
  id: number;
  it: Interactable | null;
  hitT: number;
  hitBy: number;
  soulT: number;
  /** Solo: a soul echo stands here until. */
  echoUntil: number;
  /** Gliding to a new place. */
  moveT: number;
  fx: number;
  fy: number;
  tx: number;
  ty: number;
}
const crystal = (): Crystal => ({ id: 0, it: null, hitT: -100, hitBy: -1, soulT: -100, echoUntil: 0, moveT: 0, fx: 0, fy: 0, tx: 0, ty: 0 });

export class Choir {
  layout: unknown = null;
  readonly crystals: [Crystal, Crystal] = [crystal(), crystal()];
  /** Verse: thresholds already spoken (bits), the one waiting, time it began (0 = none). */
  spoken = 0;
  due = false;
  verseSince = 0;
  /** 1 broken, 2 completed (last verse). */
  verseResult = 0;
  broken = 0;
  completed = 0;
  muteUntil = 0;
  muteBonus = 0.3;
  muteTime = 6;
  window = 2;
  echoHold = 20;
  // quotes
  readonly bag: number[] = [];
  nextQuote = 0;
  /** Attack index of the announced quote, -1 none. */
  quote = -1;
  quoteAt = 0;
  /** Order in which quotes were sung (tests). */
  sung = 0;
  // echo
  readonly take: Take = newTake();
  readonly recent: Take = newTake();
  follow = false;
  gapless = 0;
}
const choirs = new WeakMap<World, Choir>();
export function choir(w: World): Choir {
  let c = choirs.get(w);
  if (!c) choirs.set(w, (c = new Choir()));
  if (c.layout !== w.layout) {
    c.layout = w.layout;
    for (let i = 0; i < 2; i++) Object.assign(c.crystals[i], crystal());
    c.spoken = 0;
    c.due = false;
    c.verseSince = c.verseResult = c.broken = c.completed = 0;
    c.muteUntil = 0;
    c.bag.length = 0;
    c.nextQuote = 0;
    c.quote = -1;
    c.sung = 0;
    c.follow = false;
    c.take.atk = c.recent.atk = -1;
  }
  return c;
}

// ── thinking ─────────────────────────────────────────────────────────────────
const plainFilter = (atk: { params: Record<string, number> }): boolean => (atk.params.quote ?? 0) === 0;
/** She drifts slowly around the pulpit and never follows anybody. */
function hover(c: AiCtx): void {
  const { w, e, ai } = c;
  const home = tagAt(w, 'boss');
  const r = c.p('hoverRadius', 6) * 0.45;
  const a = w.time * 0.35;
  const dx = home.x + Math.cos(a) * r - e.x;
  const dy = home.y + Math.sin(a * 1.3) * r * 0.6 - e.y;
  const d = Math.sqrt(dx * dx + dy * dy);
  if (d < 0.4) {
    ai.moveX = ai.moveY = 0;
    return;
  }
  ai.moveX = dx / d;
  ai.moveY = dy / d;
  ai.moveMul = Math.min(1, d / 2) * 0.8;
}
let brainImpl: AiArchetypeImpl | null = null;
registerEnemyScript(SERETH, {
  onSpawn(_w, e) {
    e.kbFactor = 0;
    e.s3 = 0;
    if (!e.ai) return;
    brainImpl ??= {
      ...lib('boss'),
      pickTarget(c) {
        const k = Math.floor(c.w.time / Math.max(1, c.p('retargetInterval', 6))) & 1;
        return standing(c.w, k) ?? standing(c.w, 1 - k);
      },
      think(c) {
        const { w, e, ai } = c;
        const s = choir(w);
        if (w.time < s.muteUntil) {
          ai.moveX = ai.moveY = 0;
          return;
        }
        if (ai.state === 0 && c.target && e.invulnT <= 0) {
          if (s.due) {
            s.due = false;
            ai.gcd = 0;
            const i = attackIndex(c.def, 'schlussvers');
            ai.cds[i] = 0;
            if (startAttack(c, i)) return;
          }
          if (s.follow) {
            s.follow = false;
            const i = attackIndex(c.def, 'widerhall');
            if (ai.cds[i] <= 0 && startAttack(c, i)) return;
          }
          if (s.quote >= 0) {
            if (w.time < s.quoteAt) return hover(c);
            const i = s.quote;
            s.quote = -1;
            s.sung |= 1 << (c.def.attacks[i].params.quote ?? 0);
            if (startAttack(c, i)) return;
          }
        }
        bossThink(c, plainFilter, hover);
      },
    };
    e.ai.arch = brainImpl;
  },
  tick(w, e) {
    const ai = e.ai;
    const def = e.enemyDef;
    if (!ai || !def) return;
    const s = choir(w);
    if (ai.state === 1) record(e, s.recent);
    // an attack is over (s3 = state of the last tick): may its echo follow?
    if (e.s3 !== 0 && (ai.state === 0 || ai.state === 3) && e.s3 !== 3 && s.recent.atk >= 0) {
      const atk = def.attacks[s.recent.atk];
      const w2 = def.attacks[attackIndex(def, 'widerhall')];
      const ok = ECHOABLE.has(atk.id) && (!atk.params.quote || diffOrder(w) >= (w2?.params.quotesMinDifficulty ?? 1));
      if (ok && w2) {
        Object.assign(s.take, s.recent);
        s.follow = w.rng.ai.next() < (w2.params.followChance ?? 0.5);
      }
    }
    e.s3 = ai.state;
  },
});

// ── ab_zweistimmig: two crystals, two voices ─────────────────────────────────
const OPEN: StatMod[] = [{ stat: 'damageTaken', op: 'add', value: 0.3 }];
/** One voice only: no second player who could strike. */
function alone(w: World): boolean {
  return ablePlayers(w) < 2;
}
export function verseActive(w: World): boolean {
  return choir(w).verseSince > 0;
}
export function beginVerse(w: World): void {
  const s = choir(w);
  s.verseSince = w.time;
  s.verseResult = 0;
  s.quote = -1;
  s.follow = false;
  for (let i = 0; i < 2; i++) {
    const c = s.crystals[i];
    c.hitT = c.soulT = -100;
    c.hitBy = -1;
    c.echoUntil = 0;
    const a = w.getAlive(c.id);
    if (a) {
      a.targetable = true;
      a.extra = 1;
      a.flags |= EntFlag.Highlight;
      w.vfx('ab_verse_charge', a.x, a.y, 0, 1.5, a.id);
    }
    if (c.it) c.it.usable = alone(w);
  }
  w.emit({ t: 'env', change: 'ab_crystals_on' });
}
export function endVerse(w: World, result: number): void {
  const s = choir(w);
  if (s.verseSince === 0) return;
  s.verseSince = 0;
  s.verseResult = result;
  if (result === 1) s.broken++;
  else if (result === 2) s.completed++;
  for (let i = 0; i < 2; i++) {
    const c = s.crystals[i];
    const a = w.getAlive(c.id);
    if (a) {
      a.targetable = false;
      a.extra = 0;
      a.flags &= ~EntFlag.Highlight;
    }
    if (c.it) {
      c.it.usable = false;
      c.it.on = false;
    }
  }
  setBossSpecial(w, -1, '');
  w.emit({ t: 'env', change: 'ab_crystals_off' });
}
/** Did both voices answer? */
export function verseBroken(w: World): boolean {
  const s = choir(w);
  const a = s.crystals[0];
  const b = s.crystals[1];
  if (w.ngPlus) {
    // NG+: only a true resonance; alone the own soul act next to a standing echo
    for (let i = 0; i < 2; i++) {
      const p = w.players[i];
      if (!p) continue;
      if (p.lastResonanceT >= s.verseSince) return true;
      if (alone(w) && p.up && p.lastSoulActT >= s.verseSince && (a.echoUntil > w.time || b.echoUntil > w.time)) return true;
    }
    return false;
  }
  if (Math.abs(a.hitT - b.hitT) <= s.window && a.hitT >= s.verseSince && b.hitT >= s.verseSince && a.hitBy !== b.hitBy) return true;
  if (!alone(w)) return false;
  return (a.echoUntil > w.time && b.hitT >= s.verseSince) || (b.echoUntil > w.time && a.hitT >= s.verseSince);
}
export function muteBoss(w: World, e: Actor): void {
  const s = choir(w);
  s.muteUntil = w.time + s.muteTime;
  e.invulnT = 0;
  OPEN[0].value = s.muteBonus;
  dismissGhosts(w, e.id);
  daze(w, e, s.muteTime);
  addBuff(e, 'ab_stumm', 'Verstummt', 'silence:arcane', OPEN, s.muteTime, 1, 1, true);
  for (let i = 0; i < 2; i++) {
    const a = w.getAlive(s.crystals[i].id);
    if (a) w.vfx('ab_verse_break', a.x, a.y, Math.atan2(e.y - a.y, e.x - a.x), Math.sqrt(dist2(a.x, a.y, e.x, e.y)), e.id);
  }
  w.emit({ t: 'announce', text: 'Der Vers bricht', sub: 'Sie ist verstummt!', style: 'success' });
}
registerEnemyScript(CRYSTAL, {
  onSpawn(_w, e) {
    e.passive = true;
    e.immortal = true;
    e.kbFactor = 0;
    e.targetable = false;
  },
  onDamaged(w, e, src, amount) {
    e.hp = e.maxHp;
    const i = sidePlayer(src);
    const s = choir(w);
    if (i < 0 || amount <= 0 || s.verseSince === 0) return;
    const c = s.crystals[0].id === e.id ? s.crystals[0] : s.crystals[1];
    if (c.id !== e.id) return;
    c.hitT = w.time;
    c.hitBy = i;
    if (e.extra !== 2 + i) {
      e.extra = 2 + i; // colour of the player who struck last
      w.vfx('ab_crystal_ring', e.x, e.y, 0, 1.6, e.id);
    }
    if (w.ngPlus && w.time - c.soulT >= 1) {
      c.soulT = w.time;
      w.addSoulEnergy(ngSoul);
    }
  },
});
let ngSoul = 8;

function placeCrystals(w: World): void {
  const s = choir(w);
  for (let i = 0; i < 2; i++) {
    const c = s.crystals[i];
    if (c.id && w.getAlive(c.id)) continue;
    const at = w.layout.tags[i === 0 ? 'crystal_l' : 'crystal_r'];
    if (!at) continue;
    const a = spawnEnemy(w, CRYSTAL, at.x, at.y, { level: w.enemyLevel, spawnDelay: 0, how: 'instant', noAi: true, passive: true });
    if (!a) continue;
    c.id = a.id;
    c.it = spawnInteractable(w, 'soul_crystal', at.x, at.y, (w2, it, player) => {
      const s2 = choir(w2);
      const cc = s2.crystals[i];
      if (s2.verseSince === 0 || !alone(w2)) return;
      s2.crystals[1 - i].echoUntil = 0; // one echo at a time
      cc.echoUntil = w2.time + echoTime(w2, s2.echoHold);
      it.on = true;
      w2.vfx('soul_echo', it.x, it.y, undefined, undefined, it.id, cc.echoUntil - w2.time);
      w2.emit({ t: 'float', text: 'Seelenecho gebunden', x: it.x, y: it.y, style: 'synergy' });
      void player;
    }, `ab_crystal_${i}`);
    if (c.it) c.it.usable = false;
    kanzel(w).crystalSeg[i] = segmentAt(at.x - kanzel(w).cx, at.y - kanzel(w).cy);
  }
}
const spot = { x: 0, y: 0 };
/** From Albtraum on the crystals wander over the outer ring of their half. */
export function wander(w: World, i: number): void {
  const s = choir(w);
  const k = kanzel(w);
  const c = s.crystals[i];
  const a = w.getAlive(c.id);
  if (!a || c.moveT > 0) return;
  let best = -1;
  let n = 0;
  for (let q = 8; q < 16; q++) {
    segmentCentre(q, spot);
    if (k.state[q] !== 0 || q === k.crystalSeg[i] || (i === 0 ? spot.x > -3 : spot.x < 3)) continue;
    n++;
    if (w.rng.ai.next() < 1 / n) best = q;
  }
  if (best < 0) return;
  segmentCentre(best, spot);
  c.fx = a.x;
  c.fy = a.y;
  c.tx = k.cx + spot.x * 0.92;
  c.ty = k.cy + spot.y * 0.92;
  c.moveT = 1.5;
  k.crystalSeg[i] = best;
}
function glide(w: World, dt: number): void {
  const s = choir(w);
  for (let i = 0; i < 2; i++) {
    const c = s.crystals[i];
    if (c.moveT <= 0) continue;
    c.moveT = Math.max(0, c.moveT - dt);
    const f = 1 - c.moveT / 1.5;
    const x = c.fx + (c.tx - c.fx) * f;
    const y = c.fy + (c.ty - c.fy) * f;
    const a = w.getAlive(c.id);
    if (a) {
      a.x = x;
      a.y = y;
    }
    if (c.it) {
      c.it.x = x;
      c.it.y = y;
    }
  }
}
registerBossMechanic(DUTY, {
  onEnter(c) {
    const { w } = c;
    const s = choir(w);
    s.window = mp(c, DUTY, 'crystalWindow', 2);
    s.muteTime = mp(c, DUTY, 'muteDuration', 6);
    s.muteBonus = mp(c, DUTY, 'muteVulnBonus', 0.3);
    s.echoHold = mp(c, DUTY, 'soloEchoHold', 20);
    ngSoul = mp(c, DUTY, 'ngSoulPerHit', 8);
    placeCrystals(w);
    useSegmentReturn(w, 1.5);
    mechState(c.boss, DUTY).t = mp(c, DUTY, 'crystalWanderInterval', 14);
  },
  tick(c) {
    const { w, boss, def, dt } = c;
    const s = choir(w);
    stepSegments(w);
    glide(w, dt);
    // thresholds of the verse
    const v = def.attacks[attackIndex(def, 'schlussvers')];
    const frac = boss.hp / boss.maxHp;
    for (let i = 0; i < 3; i++) {
      if (s.spoken & (1 << i) || frac > (v.params[`t${i + 1}`] ?? 0)) continue;
      s.spoken |= 1 << i;
      s.due = true;
    }
    if (s.verseSince > 0) {
      for (let i = 0; i < 2; i++) {
        const it = s.crystals[i].it;
        if (it) it.usable = alone(w) && s.crystals[i].echoUntil <= w.time;
      }
      return;
    }
    if (diffOrder(w) < mp(c, DUTY, 'crystalWanderMinDifficulty', 2)) return;
    const m = mechState(boss, DUTY);
    m.t -= dt;
    if (m.t > 0) return;
    m.t = mp(c, DUTY, 'crystalWanderInterval', 14);
    wander(w, 0);
    wander(w, 1);
  },
  onLeave(c) {
    if (c.boss.alive) return;
    const { w } = c;
    endVerse(w, 0);
    endShift(w);
    const s = choir(w);
    for (let i = 0; i < 2; i++) {
      const a = w.getAlive(s.crystals[i].id);
      if (a) w.despawnActor(a);
      if (s.crystals[i].it) (s.crystals[i].it as Interactable).active = false;
      s.crystals[i].id = 0;
      s.crystals[i].it = null;
    }
  },
});

// ── ab_zitate: the bag of the five voices ────────────────────────────────────
registerBossMechanic('ab_zitate', {
  onEnter(c) {
    const s = choir(c.w);
    if (s.nextQuote < c.w.time) s.nextQuote = c.w.time + 4;
  },
  tick(c) {
    const { w, boss, def } = c;
    const s = choir(w);
    const ai = boss.ai;
    if (!ai || s.verseSince > 0 || s.due || s.quote >= 0 || s.follow || w.time < s.nextQuote || w.time < s.muteUntil || ai.state !== 0 || boss.invulnT > 0) return;
    if (s.bag.length === 0) {
      for (let i = 0; i < def.attacks.length; i++) if (def.attacks[i].params.quote && aiAttackAllowed(w, def, ai, def.attacks[i])) s.bag.push(i);
      for (let i = s.bag.length - 1; i > 0; i--) {
        const j = w.rng.ai.int(0, i);
        const t = s.bag[i];
        s.bag[i] = s.bag[j];
        s.bag[j] = t;
      }
      if (s.bag.length === 0) return;
    }
    const lead = mp(c, 'ab_zitate', 'quoteAnnounceTime', 1);
    const idx = s.bag.pop() as number;
    const atk = def.attacks[idx];
    s.quote = idx;
    s.quoteAt = w.time + lead;
    s.nextQuote = w.time + lead + mp(c, 'ab_zitate', 'quoteMinGap', 7) + atk.windup;
    if (ai.gcd < 0.1) ai.gcd = 0.1;
    // the light out of her rift takes the colour of the bearer; words only while she still has some
    w.emit({ t: 'env', change: `ab_quote_${atk.params.quote}` });
    w.vfx('ab_quote_sign', boss.x, boss.y, 0, atk.params.quote, boss.id);
    if (c.phaseIndex < 2) w.emit({ t: 'announce', text: atk.name ?? 'Zitat', style: 'warning' });
  },
});

// ── ab_kanzel_kippt: floor and gravity in the background ─────────────────────
registerBossPhaseScript('ab_ketten_reissen', (c) => {
  const { w, boss } = c;
  aiCancelAttack(w, boss);
  for (const t of ['chain2', 'chain5']) {
    const at = w.layout.tags[t];
    if (at) w.vfx('ab_chain_snap', at.x, at.y, Math.atan2(at.y - kanzel(w).cy, at.x - kanzel(w).cx), 4);
  }
  w.emit({ t: 'env', change: 'ab_kanzel_tilt' });
});
/** One of eight directions with room behind every player, never the last one. */
export function flipDirection(w: World, last: number): number {
  let best = 0;
  let bs = -Infinity;
  for (let k = 0; k < 8; k++) {
    const d = (k * Math.PI) / 4;
    if (Math.abs(d - last) < 0.01) continue;
    let room = 8;
    for (let i = 0; i < 2; i++) {
      const p = standing(w, i);
      if (p) room = Math.min(room, floorAhead(w, p.x, p.y, d, 8));
    }
    const score = room + w.rng.ai.next() * 2;
    if (score > bs) {
      bs = score;
      best = d;
    }
  }
  return best;
}
registerBossMechanic('ab_kanzel_kippt', {
  onEnter(c) {
    const s = mechState(c.boss, 'ab_kanzel_kippt');
    s.t = 6; // first fall of segments
    s.t2 = 5; // first flip
    s.n[0] = 0;
    s.n[1] = -100;
    useSegmentReturn(c.w, mp(c, 'ab_kanzel_kippt', 'respawnInvuln', 1.5));
  },
  tick(c) {
    const { w, boss, def, dt } = c;
    stepShift(w, dt);
    const s = mechState(boss, 'ab_kanzel_kippt');
    const ch = choir(w);
    if (brainOf(boss.ai)?.enraged) {
      const en = def.attacks[attackIndex(def, 'endloser_vers')];
      s.n[0] -= dt;
      if (s.n[0] <= 0) {
        s.n[0] = en?.params.segmentInterval ?? 10;
        dropSegments(w, 1, 2, 1, mp(c, 'ab_kanzel_kippt', 'minInnerSegments', 4));
      }
    }
    if (boss.invulnT > 0 || w.time < ch.muteUntil || ch.verseSince > 0) return;
    s.t -= dt;
    s.t2 -= dt;
    if (s.t <= 0) {
      const a = def.attacks[attackIndex(def, 'leerensturz')];
      s.t = a.cooldown + a.windup;
      if (diffOrder(w) >= mp(c, DUTY, 'crystalWanderMinDifficulty', 2)) {
        wander(w, 0);
        wander(w, 1);
      }
      if (dropSegments(w, w.rng.ai.int(a.params.segMin ?? 2, a.params.segMax ?? 3), a.windup, a.params.maxFallenPct ?? 0.4, mp(c, 'ab_kanzel_kippt', 'minInnerSegments', 4)) > 0) {
        if (a.audio) w.emit({ t: 'sfx', id: a.audio, x: boss.x, y: boss.y });
      } else s.t = 5;
    }
    if (s.t2 <= 0) {
      const a = def.attacks[attackIndex(def, 'schwerkraftwechsel')];
      s.t2 = mp(c, 'ab_kanzel_kippt', 'tiltInterval', 12);
      const dir = flipDirection(w, s.n[1]);
      if (startShift(w, dir, a.windup, a.params.duration ?? 6, a.params.pullSpeed ?? 2.5, 0.5, 0)) {
        s.n[1] = dir;
        if (a.audio) w.emit({ t: 'sfx', id: a.audio, x: boss.x, y: boss.y });
      }
    }
  },
});
