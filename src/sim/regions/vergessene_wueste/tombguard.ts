/**
 * Der Grabwächter: "Zwei Schlüssel" (vw_key_plates), the wandering walls of his antechamber (vw_shifting_walls,
 * shared by nobody else) and the overwound spring. Numbers: enemies/vergessene_wueste/mechanics.ts.
 */
import { addBuff } from '../../combat/buffs';
import { brainOf } from '../../ai/brain';
import { mechState, mp, setBossSpecial, type MechState } from '../../bosses/framework';
import { registerBossMechanic, registerBossPhaseScript, type BossMechanicCtx } from '../../enemies/boss';
import type { Interactable } from '../../core/entities';
import type { World } from '../../core/world';
import { ablePlayers, piece, stunBoss } from '../versunkenes_reich/util';
import { plateLoad } from './state';
import { ON_DEMAND, callRail } from './traps';
import { mod } from './util';

const KEYS = 'vw_key_plates';
const KEY_TAGS = ['key1', 'key2'] as const;
const DARK = 0;
const LIT = 1;
function light(w: World, s: MechState, on: boolean): void {
  for (let i = 0; i < 2; i++) {
    const it = piece(w, KEY_TAGS[i], 'plate');
    if (!it) continue;
    it.usable = false;
    it.highlight = on;
    it.on = false;
    it.prompt = 'Schlüsselplatte';
  }
  s.n.fill(0);
}
function keyPiece(w: World, i: number): Interactable | null {
  return piece(w, KEY_TAGS[i], 'plate');
}
/** step 0 dark / 1 lit · t = seconds dark · n[0..3] load of the two plates · n[4] seconds both have been held. */
registerBossMechanic(KEYS, {
  onEnter(c) {
    const s = mechState(c.boss, KEYS);
    s.step = DARK;
    s.t = mp(c, KEYS, 'firstDelay', 8);
    light(c.w, s, false);
  },
  tick(c) {
    const { w, boss } = c;
    const s = mechState(boss, KEYS);
    if (s.step === DARK) {
      s.t -= c.dt;
      if (s.t > 0) return;
      s.step = LIT;
      light(w, s, true);
      w.emit({ t: 'announce', text: 'Die Schlüsselplatten leuchten', sub: ablePlayers(w) > 1 ? 'Stellt euch zugleich darauf und blockiert sein Federwerk' : 'Dein Seelenecho hält die erste – lauf zur zweiten', style: 'warning' });
      return;
    }
    const hold = mp(c, KEYS, 'hold', 2);
    let loaded = 0;
    for (let i = 0; i < 2; i++) {
      const it = keyPiece(w, i);
      if (!it) return;
      const who = plateLoad(w, s.n, i * 2, it.x, it.y, 0.8, mp(c, KEYS, 'soloEcho', 20), c.dt, it.id);
      it.on = who >= 0;
      if (who >= 0) loaded++;
    }
    if (loaded < 2) s.n[4] = 0;
    else s.n[4] += c.dt;
    setBossSpecial(w, loaded > 0 ? s.n[4] / hold : -1, 'Federwerk blockieren');
    if (s.n[4] < hold) return;
    const stun = mp(c, KEYS, 'stun', 8);
    stunBoss(w, boss, stun);
    addBuff(boss, 'vw_federwerk_blockiert', 'Federwerk blockiert', 'lock:gold', mod('damageTaken', 'more', mp(c, KEYS, 'damageTaken', 0.5)), stun, 1, 1, true);
    w.vfx('burst_arcane_jam', boss.x, boss.y, 0, boss.radius * 2, boss.id);
    w.emit({ t: 'announce', text: 'Das Federwerk klemmt!', style: 'objective' });
    setBossSpecial(w, -1);
    s.step = DARK;
    s.t = mp(c, KEYS, 'rearm', 26);
    light(w, s, false);
  },
  onLeave(c) {
    light(c.w, mechState(c.boss, KEYS), false);
    setBossSpecial(c.w, -1);
  },
});

const WALLS = 'vw_shifting_walls';
/** Calls the rail groups of the arena (HazardInst.phase = ON_DEMAND) every `interval` seconds. */
registerBossMechanic(WALLS, {
  onEnter(c) {
    mechState(c.boss, WALLS).t = mp(c, WALLS, 'firstDelay', 6);
  },
  tick(c) {
    const s = mechState(c.boss, WALLS);
    s.t -= c.dt;
    if (s.t > 0) return;
    s.t = mp(c, WALLS, 'interval', 20);
    for (const h of c.w.hazards) if (h.def.script === 'vw_shifting_room' && h.inst.phase === ON_DEMAND) callRail(c.w, h);
  },
});

/** The spring is wound far beyond its mark: the count towards the next rewinding starts anew. */
registerBossPhaseScript('vw_gw_overwind', (c: BossMechanicCtx) => {
  const b = c.boss.ai ? brainOf(c.boss.ai) : null;
  if (b) c.boss.s0 = b.attacks;
  c.w.vfx('aura_arcane_enrage', c.boss.x, c.boss.y, 0, c.boss.radius * 2, c.boss.id);
  c.w.emit({ t: 'shake', amount: 0.5, dur: 0.6, x: c.boss.x, y: c.boss.y });
});
