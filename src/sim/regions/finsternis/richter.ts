/**
 * Der Seelenrichter. Fürsprache: whoever is sentenced "to go" is saved by the other one standing with him. The
 * scales: two plates, two players with the same share of their lives — then the beam has nothing to weigh.
 */
import { spawnZone } from '../../abilities/zones';
import { P, teleExtra, telesEnd } from '../../ai/patterns/lib';
import { registerPatternCondition } from '../../ai/select';
import { addBuff } from '../../combat/buffs';
import { removeStatusId } from '../../combat/status';
import { playerDowned } from '../../coop/revive';
import { type Actor, type Interactable, TEAM_ENEMY } from '../../core/entities';
import type { World } from '../../core/world';
import { aiCancelAttack, registerAttackPattern } from '../../enemies/ai';
import { registerBossMechanic } from '../../enemies/boss';
import { mechState, setBossSpecial, type MechState } from '../../bosses/framework';
import { DB } from '../../../data/registry';
import { fiEnemy } from './enemies';
import { aimAt, byShare } from './patterns_boss';
import { fiRoom, leaveEcho } from './room';
import { TAU, able, addStatus, breakSilence, alone, attackIndex, attackParam, daze, dist2, echoTime, hpPct, mechNum, partnerActor, piece, say, solid } from './util';

const ID = 'fi_mb_seelenrichter';
const PLEA = 'fi_fuersprache';
const SCALES = 'fi_waagschalen';
fiEnemy(ID, { tick: (w, e) => breakSilence(w, e, 'black_sun') });

// ── Fürsprache. step 1 = running · t left · n[0] sentenced player · n[1] seconds stood together · n[2] last verdict
//    · n[3] tie breaker · ids[0] zone, ids[1] telegraph · pts[0..1] echo of a lone player ─────────────────────
const PLEA_ECHO = mechNum(ID, PLEA, 'soloEchoDuration');
const PLEA_GAP = mechNum(ID, PLEA, 'minInterval');

registerPatternCondition('fi_verdict', (c, atk) => {
  const s = mechState(c.e, PLEA);
  return s.step === 0 && (s.n[2] === 0 || c.w.time - s.n[2] >= Math.max(PLEA_GAP, atk.cooldown) - 0.01);
});
registerAttackPattern('fi_verdict', {
  begin(c) {
    const s = mechState(c.e, PLEA);
    const t = byShare(c.w, -1, s.n[3] > 0 ? 1 : 0);
    s.n[3] = s.n[3] > 0 ? 0 : 1;
    if (!t) return;
    aimAt(c, t);
    c.ai.n[0] = t.ownerPlayer;
    const id = c.w.telegraph({ k: 'circle', r: P(c, 'radius', 3) }, t.x, t.y, 0, c.atk.windup, true, t.id, 'boss');
    c.ai.teleId = id;
    teleExtra(c, { k: 'circle', r: c.e.radius + 0.6 }, c.e.x, c.e.y, 0, c.atk.windup, true);
  },
  fire(c) {
    telesEnd(c);
    const { w, e } = c;
    const p = w.players[c.ai.n[0]];
    if (!able(p)) return;
    const s = mechState(e, PLEA);
    const a = p.actor;
    const dur = P(c, 'duration', 8);
    const r = P(c, 'radius', 3);
    s.step = 1;
    s.t = dur;
    s.n[0] = p.index;
    s.n[1] = 0;
    s.n[2] = w.time;
    const def = DB.zones.find(c.atk.zone);
    const z = def ? spawnZone(w, def, e, a.x, a.y, r, dur + 0.2) : null;
    s.ids[0] = 0;
    if (z) {
      z.team = TEAM_ENEMY;
      z.attachId = a.id;
      s.ids[0] = z.id;
    }
    s.ids[1] = w.telegraph({ k: 'circle', r }, a.x, a.y, 0, dur, false, a.id, 'soul');
    addStatus(w, a, 'mark', 1, dur, e);
    w.vfx(c.atk.vfx ?? 'fi_verdict_seal', a.x, a.y, 0, r, a.id);
    if (alone(w)) {
      placeEcho(w, s, a);
      leaveEcho(w, s.pts[0], s.pts[1], Math.max(dur, echoTime(w, PLEA_ECHO)));
      say(w, 'Verurteilt', 'Führt den Kreis über euer Seelenecho');
    } else say(w, 'Verurteilt', 'Stellt euch gemeinsam in den Kreis');
  },
  end(c) {
    telesEnd(c);
  },
});
/** The echo of a lone player waits six metres away, on firm ground. */
function placeEcho(w: World, s: MechState, a: Actor): void {
  const a0 = w.rng.ai.next() * TAU;
  s.pts[0] = a.x;
  s.pts[1] = a.y;
  for (let k = 0; k < 12; k++) {
    const x = a.x + Math.cos(a0 + (k * TAU) / 12) * 6;
    const y = a.y + Math.sin(a0 + (k * TAU) / 12) * 6;
    if (!solid(w, x, y) || !solid(w, x + 1, y) || !solid(w, x - 1, y) || !solid(w, x, y + 1) || !solid(w, x, y - 1)) continue;
    s.pts[0] = x;
    s.pts[1] = y;
    return;
  }
}
function endPlea(w: World, s: MechState): void {
  s.step = 0;
  if (s.ids[1]) w.telegraphEnd(s.ids[1]);
  s.ids[1] = 0;
  for (let i = 0; i < w.zones.length; i++) if (w.zones[i].active && w.zones[i].id === s.ids[0]) w.zones[i].life = 0;
  s.ids[0] = 0;
  setBossSpecial(w, -1);
}
registerBossMechanic(PLEA, {
  tick(c) {
    const { w, boss, def } = c;
    const s = mechState(boss, PLEA);
    if (s.step === 0) return;
    const p = w.players[s.n[0]];
    if (!able(p)) return endPlea(w, s);
    const a = p.actor;
    const ai = boss.ai;
    if (ai) {
      for (let i = 0; i < def.attacks.length; i++) {
        const id = def.attacks[i].id;
        if ((id === 'urteilsstrahl' || id === 'kreuzverhoer') && ai.cds[i] < 0.5) ai.cds[i] = 0.5;
      }
    }
    const need = attackParam(def, 'fuersprache', 'standTime', 3);
    const r = attackParam(def, 'fuersprache', 'radius', 3);
    const q = partnerActor(w, p.index);
    const room = fiRoom(w);
    const together = q ? dist2(q.x, q.y, a.x, a.y) <= r * r : room.echoUntil > w.time && dist2(room.echoX, room.echoY, a.x, a.y) <= r * r;
    if (together) s.n[1] += c.dt;
    s.t -= c.dt;
    setBossSpecial(w, s.n[1] / need, 'Fürsprache');
    if (s.n[1] >= need) {
      endPlea(w, s);
      removeStatusId(w, a, 'mark');
      const dur = attackParam(def, 'fuersprache', 'staggerDuration', 6);
      daze(w, boss, dur);
      addBuff(boss, 'fi_urteil_aufgehoben', 'Aufgehobenes Urteil', 'scale:soul', [{ stat: 'damageTaken', op: 'more', value: attackParam(def, 'fuersprache', 'staggerDamageTaken', 0.3) }], dur, 1, 1, true);
      say(w, 'Urteil aufgehoben', 'Er taumelt – schlagt zu!', 'success');
      w.gainSoulEnergy(10);
      return;
    }
    if (s.t > 0) return;
    endPlea(w, s);
    removeStatusId(w, a, 'mark');
    w.vfx('pillar_soul', a.x, a.y, 0, r);
    say(w, 'Vollstreckt', q ? 'Niemand hat für ihn gesprochen' : 'Niemand hat gesprochen');
    playerDowned(w, p);
  },
  onLeave(c) {
    const s = mechState(c.boss, PLEA);
    if (s.step > 0) endPlea(c.w, s);
  },
});

// ── the scales. step 0 = armed, 1 = sunk (t left) · n[0] time in balance · n[1 / 2] echo on plate until
//    · n[3 / 4] its share of life · n[5 / 6] seconds stood (alone) · n[7] beam silenced until ────────────────────
const TAGS = ['plate1', 'plate2'] as const;
const sc = (name: string): number => mechNum(ID, SCALES, name);
const S_R = sc('plateRadius');
const S_TOL = sc('hpTolerance');
const S_HOLD = sc('holdTime');
const S_SILENCE = sc('silenceDuration');
const S_REARM = sc('rearmDelay');
const S_ECHO = sc('soloEchoDuration');
const pair: (Interactable | null)[] = [null, null];
function plates(w: World): boolean {
  for (let k = 0; k < 2; k++) pair[k] = piece(w, TAGS[k], 'plate');
  return pair[0] !== null && pair[1] !== null;
}
function show(w: World, s: MechState, on: boolean): void {
  for (let k = 0; k < 2; k++) {
    if (s.ids[k]) w.telegraphEnd(s.ids[k]);
    const it = pair[k];
    s.ids[k] = on && it ? w.telegraph({ k: 'circle', r: S_R }, it.x, it.y, 0, 900, false, undefined, 'soul') : 0;
    if (it) {
      it.highlight = on;
      if (!on) it.on = false;
    }
  }
}
registerBossMechanic(SCALES, {
  onEnter(c) {
    const s = mechState(c.boss, SCALES);
    s.reset(c.boss);
    if (!plates(c.w)) return;
    show(c.w, s, true);
    say(c.w, 'Die Waagschalen sind frei', alone(c.w) ? 'Steht auf beiden mit gleich viel Leben – euer Echo hält die erste' : 'Je einer auf eine Schale, mit gleich viel Leben: Der Strahl erlischt', 'phase');
  },
  tick(c) {
    const { w, boss, def } = c;
    const s = mechState(boss, SCALES);
    const ai = boss.ai;
    if (ai && s.n[7] > w.time) {
      const beam = attackIndex(def, 'urteilsstrahl');
      if (beam >= 0 && ai.cds[beam] < 0.5) ai.cds[beam] = 0.5;
    }
    if (!plates(w)) return;
    if (s.step === 1) {
      s.t -= c.dt;
      if (s.t > 0) return;
      s.step = 0;
      show(w, s, true);
    }
    const solo = alone(w);
    let shareA = -1;
    let shareB = -1;
    for (let k = 0; k < 2; k++) {
      const it = pair[k] as Interactable;
      let share = -1;
      for (let i = 0; i < 2; i++) {
        const p = w.players[i];
        if (able(p) && dist2(p.actor.x, p.actor.y, it.x, it.y) <= S_R * S_R) share = hpPct(p.actor);
      }
      if (solo) {
        s.n[5 + k] = share >= 0 ? s.n[5 + k] + c.dt : 0;
        if (s.n[5 + k] >= 1) {
          if (s.n[1 + k] <= w.time) leaveEcho(w, it.x, it.y, echoTime(w, S_ECHO));
          s.n[1 + k] = w.time + echoTime(w, S_ECHO);
          s.n[3 + k] = share;
        } else if (share < 0 && s.n[1 + k] > w.time) share = s.n[3 + k];
      } else s.n[1 + k] = 0;
      it.on = share >= 0;
      if (k === 0) shareA = share;
      else shareB = share;
    }
    if (shareA < 0 || shareB < 0) {
      s.n[0] = 0;
      return;
    }
    if (Math.abs(shareA - shareB) > S_TOL) {
      if (s.n[0] >= 0) {
        s.n[0] = -1;
        w.emit({ t: 'float', text: 'Ungleich', x: boss.x, y: boss.y - 2, style: 'bad' });
      }
      return;
    }
    s.n[0] = Math.max(0, s.n[0]) + c.dt;
    if (s.n[0] < S_HOLD) return;
    s.n[0] = 0;
    s.n[1] = s.n[2] = 0;
    s.n[7] = w.time + S_SILENCE;
    s.step = 1;
    s.t = S_REARM;
    show(w, s, false);
    if (ai && ai.state !== 0 && def.attacks[ai.atkIdx]?.id === 'urteilsstrahl') aiCancelAttack(w, boss);
    w.vfx('nova_soul', boss.x, boss.y, 0, 4, boss.id);
    say(w, 'Die Waage steht still', 'Der Urteilsstrahl ist erloschen', 'success');
  },
  onLeave(c) {
    if (plates(c.w)) show(c.w, mechState(c.boss, SCALES), false);
  },
});
