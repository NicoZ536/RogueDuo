/** Attack patterns of the regular enemies (docs/regions/finsternis.md, E-A01 … E-A04 and the name reading). */
import { STATUS_IDS } from '../../../shared/ids';
import { addBuff } from '../../combat/buffs';
import { damageProp } from '../../combat/damage';
import { applyStatus } from '../../combat/status';
import type { World } from '../../core/world';
import { registerAttackPattern } from '../../enemies/ai';
import { countAdds, P } from '../../ai/patterns/lib';
import { registerPatternCondition } from '../../ai/select';
import type { Actor } from '../../core/entities';
import { announcePulse } from './hazards';
import { callOut, findSource, raiseShade, source } from './queue';
import { fiRoom, inCompany, inLight, type FiRoom } from './room';
import { TAU, addStatus, dist2, roomSpell } from './util';

const STEALTH = STATUS_IDS.indexOf('stealth');

// ── fi_salute: a greeting older than the hatred. Actor.s0 = 1 once it was given ─────────────────────────────
registerPatternCondition('fi_salute', (c) => c.e.s0 === 0);
registerAttackPattern('fi_salute', {
  begin(c) {
    c.e.s0 = 1;
    const more = P(c, 'damageTakenMul', 1.25) - 1;
    addBuff(c.e, 'fi_salute', 'Salut', 'shield:bone', [{ stat: 'damageTaken', op: 'more', value: more }], c.atk.windup, 1, 1, true);
  },
  fire() {},
});

// ── fi_roll_call: names are read, and whoever stands in line steps out ──────────────────────────────────────
registerPatternCondition('fi_roll_call', (c, atk) => countAdds(c.w, c.e.id) < (atk.params.maxAlive ?? 6) && findSource(c.w, c.e.x, c.e.y, atk.params.searchRadius ?? 12));
registerAttackPattern('fi_roll_call', {
  begin(c) {
    const { w, e, ai } = c;
    if (!findSource(w, e.x, e.y, P(c, 'searchRadius', 12) + 1)) {
      ai.n[0] = 0;
      return;
    }
    ai.n[0] = 1;
    ai.aimX = source.x;
    ai.aimY = source.y;
    ai.aimDir = Math.atan2(source.y - e.y, source.x - e.x);
    ai.teleId = w.telegraph({ k: 'circle', r: 1.5 }, source.x, source.y, 0, c.atk.windup, true, undefined, 'danger');
    w.emit({ t: 'vfx', fx: 'fi_roll_call_thread', x: e.x, y: e.y, x2: source.x, y2: source.y, ent: e.id, dur: c.atk.windup });
  },
  fire(c) {
    const { w, e, ai } = c;
    if (ai.n[0] <= 0 || !findSource(w, ai.aimX, ai.aimY, 3)) return;
    const n = Math.min(P(c, 'count', 3), P(c, 'maxAlive', 6) - countAdds(w, e.id));
    const delay = P(c, 'spawnDelay', 0.5);
    if (source.queue) callOut(w, source.queue, ai.aimX, ai.aimY, n, e, delay);
    else if (source.pile) {
      const pile = source.pile;
      const r = pile.radius + 0.9;
      const a0 = w.rng.ai.next() * TAU;
      for (let i = 0; i < n; i++) raiseShade(w, pile.x + Math.cos(a0 + (i * TAU) / n) * r, pile.y + Math.sin(a0 + (i * TAU) / n) * r, e, delay);
      damageProp(w, pile, pile.maxHp * P(c, 'pileDamagePct', 0.34), e, 'soul');
    }
    w.vfx('spawn_shadow', ai.aimX, ai.aimY, 0, 1.5);
  },
});

// ── fi_mark: a name is read out; everybody who stood in line goes for that player ────────────────────────────
const focus = new WeakMap<FiRoom, { id: number; until: number }>();
/** The player whose name was read (tag `queue_spawn` follows him), or null. */
export function focusTarget(w: World): Actor | null {
  const f = focus.get(fiRoom(w));
  if (!f || f.until <= w.time) return null;
  const a = w.getAlive(f.id);
  return a && !a.downed && a.targetable ? a : null;
}
registerAttackPattern('fi_mark', {
  fire(c) {
    const { w, e, target } = c;
    if (!target || target.ownerPlayer < 0) return;
    const dur = P(c, 'duration', 6);
    addStatus(w, target, 'mark', 1, dur, e);
    focus.set(fiRoom(w), { id: target.id, until: w.time + dur });
    w.vfx('mark_target', target.x, target.y, 0, 1.2, target.id);
    w.emit({ t: 'float', text: 'Aufgerufen', x: target.x, y: target.y - 1.4, style: 'bad' });
  },
});

// ── fi_cloak: Actor.s2 = end of the disguise ────────────────────────────────────────────────────────────────
registerPatternCondition('fi_cloak', (c, atk) => c.e.s2 <= c.w.time && !((atk.params.revealInLight ?? 0) > 0 && inLight(c.w, c.e.x, c.e.y)));
/** The Häscher melts into the dark. */
export function cloak(w: World, e: Actor, seconds: number, speedMul: number): void {
  e.s2 = w.time + seconds;
  applyStatus(w, e, STEALTH, 1, seconds, e);
  addBuff(e, 'fi_cloak', 'Tarnung', 'eye:shadow', [{ stat: 'moveSpeed', op: 'more', value: speedMul - 1 }], seconds, 1);
  w.vfx('teleport_shadow', e.x, e.y, 0, 1, e.id);
}
registerAttackPattern('fi_cloak', {
  fire(c) {
    cloak(c.w, c.e, P(c, 'duration', 4), P(c, 'speedMul', 1.2));
  },
});

// ── fi_toll_pulse: the second stroke. Company or light saves, a dash does not ────────────────────────────────
registerAttackPattern('fi_toll_pulse', {
  begin(c) {
    const { w, e } = c;
    c.ai.teleId = announcePulse(w, e.x, e.y, P(c, 'radius', 10), c.atk.windup, 'hazard');
  },
  fire(c) {
    const { w, e } = c;
    const r = P(c, 'radius', 10);
    for (let i = 0; i < 2; i++) {
      const a = w.playerActor(i);
      if (!a || !a.alive || a.downed || !a.targetable || dist2(a.x, a.y, e.x, e.y) > r * r) continue;
      if (inCompany(w, a, P(c, 'partnerRadius', 6)) || inLight(w, a.x, a.y, P(c, 'lightRadius', 6))) continue;
      roomSpell(w, e, a, c.amount, 'shadow', c.atk.id);
      const s = c.atk.status;
      if (s) addStatus(w, a, s.id, s.stacks ?? 1, s.duration ?? 6, e);
    }
    w.emit({ t: 'shake', amount: 0.25, dur: 0.25 });
  },
});
