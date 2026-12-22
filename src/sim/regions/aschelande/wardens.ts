/**
 * Mechanics of the two seal wardens (docs/regions/aschelande.md, section c):
 *   al_geysir_zyklus       fires the four geysers of the slag heap in order (I) or two at random (II)
 *   al_geysir_panzerbruch  an eruption under the Schlackenbestie cracks its armour
 *   al_mal_anker           companion of the library's 'split_soak': solo, a slag heap puts the mark out; no mark
 *                          while the priest turns his beams
 * and the arena changes of their second phases (phase scripts al_halde_aufbruch, al_kapelle_ueberlauf).
 */
import type { StatMod } from '../../../data/types';
import { mechCarrier, mechState, mp, setBossSpecial } from '../../bosses/framework';
import { addBuff } from '../../combat/buffs';
import { dealDamage } from '../../combat/damage';
import { HF } from '../../combat/flags';
import { DTYPE_INDEX } from '../../core/stats';
import type { World } from '../../core/world';
import { registerBossMechanic, registerBossPhaseScript } from '../../enemies/boss';
import type { HazardRuntime } from '../../world/hazards';
import { GEYSER_ACTIVE, geyserControlled, triggerGeyser } from './hazards';
import { cellsNamed, dist2, floodCells, reel, soloNow, tagOf } from './util';

// ── geysers of the slag heap ─────────────────────────────────────────────────

/** The k-th geyser (tag geyser<k+1>) of the arena, or null. */
function geyser(w: World, k: number): HazardRuntime | null {
  const p = w.layout.tags[`geyser${k + 1}`];
  if (!p) return null;
  for (let i = 0; i < w.hazards.length; i++) {
    const h = w.hazards[i];
    if (h.def.script === 'al_geysir' && geyserControlled(h) && dist2(h.inst.x, h.inst.y, p.x, p.y) < 1) return h;
  }
  return null;
}

const CYCLE = 'al_geysir_zyklus';
/** ids[0..3] = geysers due next · ids[4] = how many · ids[5] = last one (order) */
registerBossMechanic(CYCLE, {
  onEnter(c) {
    const s = mechState(c.boss, CYCLE);
    const last = s.ids[5];
    s.reset(c.boss);
    s.ids[5] = c.phaseIndex === 0 ? 3 : last;
    s.t = mp(c, CYCLE, 'interval', 4);
    chooseNext(c.w, s.ids, 4, mp(c, CYCLE, 'simultaneous', 1), mp(c, CYCLE, 'clockwise', 1) > 0);
    glow(c.w, s.ids, s.t, mp(c, CYCLE, 'preGlow', 1) > 0);
  },
  tick(c) {
    const s = mechState(c.boss, CYCLE);
    s.t -= c.dt;
    if (s.t > 0) return;
    s.t = mp(c, CYCLE, 'interval', 4);
    for (let k = 0; k < s.ids[4]; k++) {
      const h = geyser(c.w, s.ids[k]);
      if (h) triggerGeyser(c.w, h);
    }
    chooseNext(c.w, s.ids, 4, mp(c, CYCLE, 'simultaneous', 1), mp(c, CYCLE, 'clockwise', 1) > 0);
    glow(c.w, s.ids, s.t, mp(c, CYCLE, 'preGlow', 1) > 0);
  },
});
function chooseNext(w: World, ids: Int32Array, total: number, count: number, order: boolean): void {
  const n = Math.min(2, Math.max(1, Math.round(count)));
  let first = (ids[5] + 1) % total;
  if (!order) first = (ids[5] + 1 + w.rng.ai.int(0, total - 2)) % total; // anyone but the last
  ids[0] = first;
  ids[4] = n;
  // the second one never next door: the pair always leaves a diagonal free
  if (n > 1) ids[1] = (first + 2) % total;
  ids[5] = first;
}
/** The geysers due next glow through the whole interval (not dangerous yet). */
function glow(w: World, ids: Int32Array, dur: number, on: boolean): void {
  if (!on) return;
  for (let k = 0; k < ids[4]; k++) {
    const h = geyser(w, ids[k]);
    if (h) w.telegraph({ k: 'circle', r: h.inst.r * 0.6 }, h.inst.x, h.inst.y, 0, dur, false, undefined, 'hazard');
  }
}

const CRACK = 'al_geysir_panzerbruch';
const ARMOR_BUFF = 'al_panzer_gebrochen';
const armorStats: StatMod[] = [{ stat: 'armor', op: 'more', value: -1 }];
/** n[0] = sim time from which the armour can be cracked again · n[1] = seconds of the open window left · n[2] = cracks */
registerBossMechanic(CRACK, {
  onEnter(c) {
    const s = mechState(c.boss, CRACK);
    if (c.phaseIndex === 0) s.reset(c.boss);
  },
  tick(c) {
    const w = c.w;
    const boss = c.boss;
    const s = mechState(boss, CRACK);
    const open = mp(c, CRACK, 'armorBreak', 6);
    if (s.n[1] > 0) {
      s.n[1] -= c.dt;
      setBossSpecial(w, s.n[1] > 0 ? s.n[1] / open : -1, 'Panzer gebrochen');
    }
    if (w.time < s.n[0] || boss.invulnT > 0) return;
    const reach = mp(c, CRACK, 'hitRadius', 2.2) + boss.radius;
    for (let i = 0; i < w.hazards.length; i++) {
      const h = w.hazards[i];
      if (h.def.script !== 'al_geysir' || h.state !== GEYSER_ACTIVE || dist2(h.inst.x, h.inst.y, boss.x, boss.y) > reach * reach) continue;
      const car = mechCarrier(c.def, CRACK);
      s.n[0] = w.time + mp(c, CRACK, 'icd', 8);
      s.n[2]++;
      reel(w, boss, mp(c, CRACK, 'stun', 2));
      if (c.phaseIndex === 0) {
        addBuff(boss, ARMOR_BUFF, 'Panzer gebrochen', 'armor_down:fire', armorStats, open, 1, 1, true);
        s.n[1] = open;
        w.emit({ t: 'announce', text: 'Panzer gebrochen!', style: 'success' });
      } else w.emit({ t: 'float', text: 'Benommen!', x: boss.x, y: boss.y, style: 'good' });
      dealDamage(w, null, boss, boss.maxHp * mp(c, CRACK, 'bossDamagePct', 0.02), DTYPE_INDEX.fire, HF.True | HF.Proc | HF.NoReact | HF.Unavoidable, car?.id ?? null, null);
      w.vfx(car?.vfx ?? 'al_armor_shatter', boss.x, boss.y, 0, boss.radius * 2, boss.id);
      if (car?.audio) w.emit({ t: 'sfx', id: car.audio, x: boss.x, y: boss.y });
      w.emit({ t: 'shake', amount: 0.6, dur: 0.4 });
      return;
    }
  },
  onLeave(c) {
    const s = mechState(c.boss, CRACK);
    s.n[1] = 0;
    setBossSpecial(c.w, -1);
  },
});

/** Phase II of the slag heap: both lava pools swell by one ring of cells. */
registerBossPhaseScript('al_halde_aufbruch', (c) => {
  const w = c.w;
  for (const name of ['pool1', 'pool2'] as const) {
    const cells = cellsNamed(w.layout, name);
    const p = w.layout.tags[name];
    if (cells.length === 0 || !p) continue;
    w.telegraph({ k: 'circle', r: 3 }, p.x, p.y, 0, 2, true, undefined, 'hazard');
    floodCells(w, cells, 2);
  }
});

// ── Aschepriester ────────────────────────────────────────────────────────────

const ANCHOR = 'al_mal_anker';
const SOAK = 'split_soak';
const HEAP_TAGS = ['heap1', 'heap2', 'heap3', 'heap4'] as const;

/** step 1 = anchors shown for the running mark · ids[0..3] = their telegraphs */
registerBossMechanic(ANCHOR, {
  onEnter(c) {
    mechState(c.boss, ANCHOR).reset(c.boss);
  },
  tick(c) {
    const w = c.w;
    const s = mechState(c.boss, ANCHOR);
    const soak = mechState(c.boss, SOAK);
    const running = soak.step !== 0;
    if (!running) {
      if (s.step !== 0) clearAnchors(w, s.ids);
      s.step = 0;
      // no mark while the beams turn: it waits until the channel is over
      const ai = c.boss.ai;
      const atk = ai && ai.state !== 0 && ai.atkIdx >= 0 ? c.def.attacks[ai.atkIdx] : null;
      if (atk && atk.pattern === 'al_letzte_oelung' && soak.t < 1) soak.t = 1;
      return;
    }
    if (!soloNow(w)) return;
    const r = mp(c, ANCHOR, 'radius', 1.6);
    const count = Math.min(HEAP_TAGS.length, Math.round(mp(c, ANCHOR, 'anchors', 4)));
    if (s.step === 0) {
      s.step = 1;
      for (let k = 0; k < count; k++) {
        const p = w.layout.tags[HEAP_TAGS[k]];
        if (p) s.ids[k] = w.telegraph({ k: 'circle', r }, p.x, p.y, 0, soak.t, false, undefined, 'soul');
      }
      w.emit({ t: 'announce', text: 'Geteiltes Mal', sub: 'Tretet in die Asche eines Haufens!', style: 'warning' });
    }
    const marked = w.players[soak.n[0]];
    if (!marked || !marked.up) return;
    for (let k = 0; k < count; k++) {
      const p = w.layout.tags[HEAP_TAGS[k]];
      // a heap that still stands is in the way: its rim counts as well
      if (!p || dist2(p.x, p.y, marked.actor.x, marked.actor.y) > (r + marked.actor.radius + 0.35) * (r + marked.actor.radius + 0.35)) continue;
      if (soak.ids[0]) w.telegraphEnd(soak.ids[0]);
      soak.ids[0] = 0;
      soak.step = 0;
      soak.t = mp(c, SOAK, 'interval', 16);
      clearAnchors(w, s.ids);
      s.step = 0;
      w.vfx('burst_soul', p.x, p.y, 0, 1.6);
      w.emit({ t: 'float', text: 'Mal erloschen', x: marked.actor.x, y: marked.actor.y, style: 'synergy' });
      return;
    }
  },
  onLeave(c) {
    clearAnchors(c.w, mechState(c.boss, ANCHOR).ids);
  },
});
function clearAnchors(w: World, ids: Int32Array): void {
  for (let k = 0; k < 4; k++) {
    if (ids[k]) w.telegraphEnd(ids[k]);
    ids[k] = 0;
  }
}

/** Phase II of the chapel: both moulds run over, lava creeps along the north and the south wall. */
registerBossPhaseScript('al_kapelle_ueberlauf', (c) => {
  const w = c.w;
  const l = w.layout;
  const mid = tagOf(w, 'center');
  for (const name of ['overflow_n', 'overflow_s'] as const) {
    const cells = cellsNamed(l, name);
    const p = l.tags[name];
    if (cells.length === 0 || !p) continue;
    const half = Math.abs(p.x - mid.x) > 1 ? 8 : 15;
    w.telegraph({ k: 'rect', len: half * 2, width: 2.4 }, mid.x - half, p.y, 0, 2.5, true, undefined, 'hazard');
    floodCells(w, cells, 2.5);
  }
});

