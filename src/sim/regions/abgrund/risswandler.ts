/**
 * Der Risswandler (docs/regions/abgrund.md, E-c1, E-c2, E-a7, E-a8).
 *   phase 1  two upper bodies back to back: only the half that faces the target fights, its back takes more damage
 *   phase 2  the pair tears apart: a blade that hunts and a weaver that keeps its distance. A half that falls only
 *            kneels; both have to fall within `splitWindow` seconds. Alone (or with a fallen partner) a share of
 *            every wound runs over to the other half.
 * `Actor.s0` = half of this body (0 whole, 1 blade, 2 weaver), `s1` = busy until (turn, bond), `s2` = kneeling until.
 */
import { distToSegment } from '../../../shared/math';
import { P, countAdds, retele, telesEnd } from '../../ai/patterns/lib';
import { brainOf } from '../../ai/brain';
import { registerPatternCondition } from '../../ai/select';
import { steerApproach, steerBand } from '../../ai/steer';
import { enrageBoss, mechState, mp, setBossSpecial } from '../../bosses/framework';
import { killActor } from '../../combat/damage';
import { HF } from '../../combat/flags';
import { knockback, moveActor, teleportActor } from '../../core/collision';
import type { Actor, AiState } from '../../core/entities';
import type { World } from '../../core/world';
import { aiCancelAttack, registerAttackPattern } from '../../enemies/ai';
import { registerBossMechanic, registerBossPhaseScript } from '../../enemies/boss';
import { enemyHitCircle, enemyStrike, enemyTelegraph } from '../../enemies/patterns';
import { registerEnemyScript } from '../../enemies/scripts';
import { spawnEnemy, summonSpoils } from '../../enemies/spawn';
import type { AiArchetypeImpl, AiCtx } from '../../enemies/types';
import type { HazardRuntime } from '../../world/hazards';
import { EntFlag, Tile } from '../../api';
import { bossThink, followPhase, secondBody, setMaxHp, tagAt } from './bosses';
import { firmGround } from './room';
import { ablePlayers, dist2, lib, playAnim, animIdx, standing } from './util';

const ID = 'ab_mb_risswandler';
const BLADE = 1;
const WEAVER = 2;
const BACK = Math.PI;

/** The other half while both are in the world, or null. */
export function otherHalf(w: World, e: Actor): Actor | null {
  for (let i = 0; i < w.actors.length; i++) {
    const a = w.actors[i];
    if (a !== e && a.alive && !a.passive && a.enemyDef === e.enemyDef) return a;
  }
  return null;
}
/** Which half may use its attacks right now. */
export function activeHalf(e: Actor): number {
  return e.s0 || (e.extra === WEAVER ? WEAVER : BLADE);
}

// ── thinking ─────────────────────────────────────────────────────────────────
const halfFilter = (atk: { params: Record<string, number> }, c: AiCtx): boolean => {
  const h = atk.params.half ?? 0;
  return h === 0 || h === activeHalf(c.e);
};
function move(c: AiCtx): void {
  if (activeHalf(c.e) === WEAVER) steerBand(c, c.e.s0 ? 8 : 5, c.e.s0 ? 12 : 9);
  else steerApproach(c, c.e.radius + 0.45 + 0.8);
}
let brainImpl: AiArchetypeImpl | null = null;
registerEnemyScript(ID, {
  onSpawn(_w, e) {
    e.kbFactor = 0;
    e.s0 = e.s1 = e.s2 = 0;
    e.extra = BLADE;
    if (!e.ai) return;
    brainImpl ??= {
      ...lib('boss'),
      think(c) {
        if (c.w.time < c.e.s1) {
          c.ai.moveX = c.ai.moveY = 0;
          return;
        }
        bossThink(c, halfFilter, move);
      },
    };
    e.ai.arch = brainImpl;
  },
  onDamaged(w, e, _src, amount) {
    // alone: the wound runs over to the other half
    if (e.s0 === 0 || ablePlayers(w) >= 2) return;
    const o = otherHalf(w, e);
    if (!o || o.s2 > 0) return;
    o.hp = Math.max(1, o.hp - amount * soloShare);
    w.emit({ t: 'vfx', fx: 'soul_link', x: e.x, y: e.y, x2: o.x, y2: o.y, ent: e.id, color: 0xc77bff });
  },
});
let soloShare = 0.5;

// ── phase 1: two voices ──────────────────────────────────────────────────────
registerBossMechanic('ab_zwei_stimmen', {
  onEnter(c) {
    const s = mechState(c.boss, 'ab_zwei_stimmen');
    s.t = mp(c, 'ab_zwei_stimmen', 'turnInterval', 8);
    s.t2 = 0;
    s.n[0] = 0;
    c.boss.extra = BLADE;
    const ai = c.boss.ai;
    if (!ai) return;
    ai.weakHalf = Math.PI / 2;
    ai.weakDir = BACK;
    ai.weakMul = 1 + mp(c, 'ab_zwei_stimmen', 'backDamageBonus', 0.25);
  },
  tick(c) {
    const { w, boss, dt } = c;
    const s = mechState(boss, 'ab_zwei_stimmen');
    const ai = boss.ai;
    if (!ai) return;
    s.t -= dt;
    const b = brainOf(ai);
    const n = b ? b.attacks : 0;
    if (n !== s.n[0] || ai.state !== 0) {
      s.n[0] = n;
      s.t2 = 0;
    } else s.t2 += dt; // nothing in reach for this half
    if (ai.state !== 0 || w.time < boss.s1 || boss.invulnT > 0) return;
    if (s.t > 0 && s.t2 < 3) return;
    const turn = mp(c, 'ab_zwei_stimmen', 'turnTime', 1.2);
    s.t = mp(c, 'ab_zwei_stimmen', 'turnInterval', 8);
    s.t2 = 0;
    boss.s1 = w.time + turn;
    if (ai.gcd < turn) ai.gcd = turn;
    boss.extra = boss.extra === BLADE ? WEAVER : BLADE;
    if (boss.extra === WEAVER) boss.flags |= EntFlag.AltForm;
    else boss.flags &= ~EntFlag.AltForm;
    // the new front looks the other way: whoever stands there is the new target
    let best: Actor | null = null;
    let bd = Infinity;
    const bx = boss.x - Math.cos(boss.facing) * 2;
    const by = boss.y - Math.sin(boss.facing) * 2;
    for (let i = 0; i < 2; i++) {
      const p = standing(w, i);
      if (!p) continue;
      const d = dist2(p.x, p.y, bx, by);
      if (d < bd) {
        bd = d;
        best = p;
      }
    }
    if (best) {
      ai.targetId = best.id;
      ai.retargetT = 4;
    }
    playAnim(boss, animIdx('special2'), turn);
    w.vfx('ab_bond_flash', boss.x, boss.y, boss.facing, boss.radius * 2, boss.id);
    w.emit({ t: 'float', text: boss.extra === BLADE ? 'Klinge' : 'Weber', x: boss.x, y: boss.y, style: 'info' });
  },
  onLeave(c) {
    if (c.boss.ai) c.boss.ai.weakHalf = 0;
    c.boss.flags &= ~EntFlag.AltForm;
  },
});

// ── phase 2: undone together ─────────────────────────────────────────────────
/** Teleport field pair of the middle goes out, the plate cracks along its middle. */
function splitArena(w: World): void {
  for (let i = w.hazards.length - 1; i >= 0; i--) {
    const h = w.hazards[i];
    if (h.def.script !== 'teleporter' || h.inst.phase !== 2) continue;
    w.emit({ t: 'hazard', id: h.inst.id, state: 'off' });
    w.hazards.splice(i, 1);
  }
  const l = w.layout;
  const cx = Math.floor(tagAt(w, 'center').x);
  for (let y = 1; y < l.h - 1; y++) for (let x = cx - 1; x <= cx; x++) if (l.tiles[y * l.w + x] === Tile.Floor || l.tiles[y * l.w + x] === Tile.FloorAlt) w.setTile(x, y, Tile.Cracked);
}
registerBossPhaseScript('ab_teilung', (c) => {
  const { w, boss, def } = c;
  const hp = boss.hp * mp(c, 'ab_gemeinsam_loesen', 'splitHpShare', 0.5);
  aiCancelAttack(w, boss);
  const a = tagAt(w, 'half_a');
  const b = tagAt(w, 'half_b');
  w.vfx('ab_rift_open', boss.x, boss.y, 0, 3);
  const o = secondBody(w, boss, def, b.x, b.y);
  teleportActor(w, boss, a.x, a.y);
  setMaxHp(boss, hp);
  boss.s0 = BLADE;
  boss.extra = BLADE;
  boss.immortal = true;
  if (boss.ai) boss.ai.weakHalf = 0;
  if (o) {
    setMaxHp(o, hp);
    o.s0 = WEAVER;
    o.extra = WEAVER;
    o.flags |= EntFlag.AltForm;
    o.immortal = true;
    if (o.ai) o.ai.gcd = 1.5;
  }
  splitArena(w);
});

function kneel(w: World, e: Actor, window: number): void {
  e.hp = 1;
  e.s2 = w.time + window;
  aiCancelAttack(w, e);
  e.targetable = false;
  e.noAi = true;
  playAnim(e, animIdx('stunned'), window);
  w.telegraph({ k: 'circle', r: e.radius + 1.2 }, e.x, e.y, 0, window, false, e.id, 'soul');
  w.emit({ t: 'announce', text: 'Eine Hälfte kniet', sub: 'Bringt die andere zu Fall, bevor sie sich aufrichtet!', style: 'objective' });
}
function rise(w: World, e: Actor, pct: number, cast: number): void {
  e.s2 = 0;
  e.targetable = true;
  e.noAi = false;
  e.hp = Math.max(2, e.maxHp * pct);
  e.s1 = w.time + cast;
  if (e.ai && e.ai.gcd < cast) e.ai.gcd = cast;
  w.vfx('ab_bond_flash', e.x, e.y, 0, e.radius * 2, e.id);
}
registerBossMechanic('ab_gemeinsam_loesen', {
  tick(c) {
    const { w, boss, def } = c;
    soloShare = mp(c, 'ab_gemeinsam_loesen', 'splitSoloSharePct', 0.5);
    const o = otherHalf(w, boss);
    if (!o) {
      // nothing left to wait for (cleared by a cheat, a despawn …)
      boss.immortal = false;
      if (boss.hp <= 1) killActor(w, boss, null);
      return;
    }
    followPhase(boss, o);
    if (brainOf(boss.ai)?.enraged && !brainOf(o.ai)?.enraged) enrageBoss(w, o, def);
    setBossSpecial(w, o.s2 > 0 ? 0 : o.hp / o.maxHp, 'Weberhälfte');
    const window = mp(c, 'ab_gemeinsam_loesen', 'splitWindow', 5);
    for (let k = 0; k < 2; k++) {
      const e = k === 0 ? boss : o;
      const other = k === 0 ? o : boss;
      if (e.s2 === 0 && e.hp <= 1.01) {
        if (other.s2 > 0) {
          finish(w, boss, o);
          return;
        }
        kneel(w, e, window);
      } else if (e.s2 > 0 && w.time >= e.s2) rise(w, e, mp(c, 'ab_gemeinsam_loesen', 'splitReviveHpPct', 0.3), mp(c, 'ab_gemeinsam_loesen', 'splitReviveCast', 1.5));
    }
  },
  onLeave(c) {
    const o = otherHalf(c.w, c.boss);
    if (o && !c.boss.alive) {
      o.immortal = false;
      killActor(c.w, o, null);
    }
  },
});
function finish(w: World, a: Actor, b: Actor): void {
  const by = a.lastHitBy >= 0 ? a.lastHitBy : b.lastHitBy;
  const killer = by >= 0 ? (w.players[by]?.actor ?? null) : null;
  w.vfx('ab_bond_release', (a.x + b.x) / 2, (a.y + b.y) / 2, Math.atan2(b.y - a.y, b.x - a.x), Math.sqrt(dist2(a.x, a.y, b.x, b.y)));
  a.immortal = b.immortal = false;
  a.noAi = b.noAi = false;
  killActor(w, b, killer);
  killActor(w, a, killer);
}

// ── ab_riftfield_jump: in at one field, out at another ───────────────────────
export function riftFields(w: World, out: HazardRuntime[]): number {
  out.length = 0;
  for (let i = 0; i < w.hazards.length; i++) if (w.hazards[i].def.script === 'teleporter') out.push(w.hazards[i]);
  return out.length;
}
const fields: HazardRuntime[] = [];
registerAttackPattern('ab_riftfield_jump', {
  begin(c) {
    const { w, e, ai } = c;
    const n = riftFields(w, fields);
    let exit = -1;
    let entry = -1;
    ai.n[0] = 0;
    if (n >= 2) {
      let bd = Infinity;
      for (let i = 0; i < n; i++) {
        const d = dist2(fields[i].inst.x, fields[i].inst.y, e.x, e.y);
        if (d < bd) {
          bd = d;
          entry = i;
        }
      }
      bd = Infinity;
      const t = c.target;
      for (let i = 0; i < n; i++) {
        if (i === entry) continue;
        const d = t ? dist2(fields[i].inst.x, fields[i].inst.y, t.x, t.y) : i;
        if (d < bd) {
          bd = d;
          exit = i;
        }
      }
    }
    if (exit >= 0 && entry >= 0) {
      ai.n[1] = fields[entry].inst.x;
      ai.n[2] = fields[entry].inst.y;
      ai.n[3] = fields[exit].inst.x;
      ai.n[4] = fields[exit].inst.y;
    } else {
      // no fields: comes up three metres beside the target
      ai.n[1] = e.x;
      ai.n[2] = e.y;
      const t = c.target ?? e;
      const a = w.rng.ai.range(0, Math.PI * 2);
      const g = firmGround(w, t.x + Math.cos(a) * 3, t.y + Math.sin(a) * 3, e.radius, 1);
      ai.n[3] = g.x;
      ai.n[4] = g.y;
    }
    enemyTelegraph(c, { k: 'circle', r: P(c, 'radius', 3.5) }, ai.n[3], ai.n[4], 0, c.atk.windup);
  },
  windup(c, remaining) {
    const { w, e, ai } = c;
    const sink = P(c, 'sink', 0.4);
    if (ai.n[0] === 0) {
      // glide to the entry field at triple speed, then sink
      const dx = ai.n[1] - e.x;
      const dy = ai.n[2] - e.y;
      const d = Math.sqrt(dx * dx + dy * dy);
      const step = e.baseSpeed * 3 * c.dt;
      if (d > 0.3) moveActor(w, e, (dx / d) * Math.min(d, step), (dy / d) * Math.min(d, step));
      if (remaining <= sink) {
        ai.n[0] = 1;
        e.targetable = false;
        w.vfx('teleport_void', e.x, e.y, 0, e.radius * 2, e.id);
      }
    }
  },
  fire(c) {
    const { w, e, ai } = c;
    teleportActor(w, e, ai.n[3], ai.n[4]);
    e.targetable = true;
    const r = P(c, 'radius', 3.5);
    enemyHitCircle(c, ai.n[3], ai.n[4], r); // pushes away what it hits (param knockback)
    w.vfx('teleport_void', ai.n[3], ai.n[4], 0, r, e.id);
  },
  end(c) {
    c.e.targetable = true;
  },
});

// ── ab_rift_brood: shards crawl out of the teleport fields ───────────────────
registerPatternCondition('ab_rift_brood', (c, atk) => countAdds(c.w, c.e.id) + (atk.params.count ?? 3) <= (atk.params.cap ?? 6));
registerAttackPattern('ab_rift_brood', {
  begin(c) {
    const n = riftFields(c.w, fields);
    for (let i = 0; i < n; i++) c.w.vfx('ab_rift_open', fields[i].inst.x, fields[i].inst.y, 0, 1.4);
  },
  fire(c) {
    const { w, e } = c;
    const n = riftFields(w, fields);
    const count = Math.round(P(c, 'count', 3));
    const first = n > 0 ? w.rng.spawn.int(0, n - 1) : 0;
    for (let k = 0; k < count; k++) {
      const f = n > 0 ? fields[(first + k) % n].inst : e;
      const a = w.rng.spawn.range(0, Math.PI * 2);
      const r = P(c, 'spawnRadius', 2) * 0.6;
      const s = spawnEnemy(w, c.atk.summon ?? 'ab_splitterling', f.x + Math.cos(a) * r, f.y + Math.sin(a) * r, { level: w.enemyLevel, how: 'portal', spawnDelay: 0.6, spawnedBy: e.id });
      if (s) summonSpoils(e, s);
    }
  },
});

// ── ab_bond_line: the band between the halves burns ──────────────────────────
registerPatternCondition('ab_bond_line', (c, atk) => {
  const o = otherHalf(c.w, c.e);
  const min = atk.params.minLength ?? 6;
  return c.e.s0 === BLADE && !!o && o.s2 === 0 && o.ai !== null && o.ai.state === 0 && dist2(o.x, o.y, c.e.x, c.e.y) >= min * min;
});
function markBond(ai: AiState, a: Actor, b: Actor): void {
  ai.n[3] = a.x;
  ai.n[4] = a.y;
  ai.n[5] = b.x;
  ai.n[6] = b.y;
  ai.n[7] = 1;
}
registerAttackPattern('ab_bond_line', {
  begin(c) {
    const o = otherHalf(c.w, c.e);
    if (!o) return;
    const d = Math.sqrt(dist2(o.x, o.y, c.e.x, c.e.y));
    const dir = Math.atan2(o.y - c.e.y, o.x - c.e.x);
    enemyTelegraph(c, { k: 'rect', len: d, width: P(c, 'width', 1.6) }, c.e.x, c.e.y, dir, c.atk.windup, true);
    o.s1 = c.w.time + c.atk.windup; // both stand still
    c.ai.n[0] = o.id;
    c.ai.n[7] = 0;
  },
  fire(c) {
    c.ai.n[1] = P(c, 'duration', 4);
    c.ai.n[2] = 0;
  },
  active(c) {
    const { w, e, ai } = c;
    const o = w.getAlive(ai.n[0]);
    ai.n[1] -= c.dt;
    if (!o || o.s2 > 0 || ai.n[1] <= 0) return false;
    // both drift with half their speed, the band swings along
    const t = c.target;
    if (t) {
      const dx = t.x - e.x;
      const dy = t.y - e.y;
      const d = Math.sqrt(dx * dx + dy * dy) || 1;
      if (d > e.radius + 1) {
        ai.moveX = dx / d;
        ai.moveY = dy / d;
        ai.moveMul = 0.5;
      }
    }
    o.s1 = Math.max(o.s1, w.time + 0.1);
    ai.n[2] -= c.dt;
    if (ai.n[2] > 0) return true;
    const tick = P(c, 'tickInterval', 0.4);
    ai.n[2] = tick;
    // it burns where it was marked one beat ago (n[3]–n[6]: its two ends), then the mark moves on with the halves
    if (ai.n[7] === 0) markBond(ai, e, o);
    const half = P(c, 'width', 1.6) / 2;
    w.emit({ t: 'vfx', fx: 'ab_bond_beam', x: ai.n[3], y: ai.n[4], x2: ai.n[5], y2: ai.n[6], dur: tick, ent: e.id });
    for (let i = 0; i < 2; i++) {
      const p = standing(w, i);
      if (!p || distToSegment(p.x, p.y, ai.n[3], ai.n[4], ai.n[5], ai.n[6]) > half + p.radius) continue;
      enemyStrike(c, p, 1, HF.Aoe);
    }
    markBond(ai, e, o);
    retele(c, { k: 'rect', len: Math.sqrt(dist2(o.x, o.y, e.x, e.y)), width: half * 2 }, e.x, e.y, Math.atan2(o.y - e.y, o.x - e.x), tick);
    return true;
  },
  end(c) {
    telesEnd(c);
  },
});
