/**
 * Soul puzzle „Zwei Feuerschalen“ (room variant 'braziers'): two bowls on either side of a chasm must burn together.
 * It teaches the mechanic of the Frostwyrm and of Ylvara. Alone, a soul echo lights the second one. Every other
 * variant goes to whoever handled it before.
 */
import { ROOM_LOGIC, registerRoomLogic, type RoomLogic } from '../../expedition/rooms';
import type { ExpeditionScene } from '../../expedition/scene';
import { enable } from '../../expedition/util';
import { PAIR_TWO, fireTask, startFires, stopFires } from './fires';
import { fkRoom, isLit, stepRoom } from './room';

const TEXT = 'Entzündet beide Feuerschalen zugleich';
const WINDOW = 3;
const HOLD = 1.5;
const base: RoomLogic = ROOM_LOGIC.puzzle;

/** rt.state 0 unsolved / 1 solved */
function solve(s: ExpeditionScene): void {
  const w = s.w;
  s.rt.state = 1;
  stopFires(w);
  s.openGate('gate');
  enable(s.it('chest'));
  w.run.challenge = null;
  w.emit({ t: 'announce', text: 'Seelenrätsel gelöst', sub: 'Das Eis am Tor taut', style: 'success' });
  w.emit({ t: 'sfx', id: 'sfx_puzzle_solved' });
  const c = s.meta.anchors.gate_door ?? w.layout.tags.center;
  s.dropLoot('loot_prop', c.x, c.y, { shards: 14 + 2 * s.layer });
  s.clearRoom();
}

registerRoomLogic('puzzle', {
  start(s) {
    if (s.rt.variant !== 'braziers') return base.start(s);
    const w = s.w;
    w.setPhase('cleared');
    w.setObjective('Seelenrätsel');
    w.run.challenge = { text: TEXT, timeLeft: -1, progress: 0, goal: 2 };
    w.touchRun();
    w.emit({ t: 'announce', text: 'Seelenrätsel', sub: TEXT, style: 'objective' });
    startFires(w, PAIR_TWO, WINDOW, HOLD, true);
  },
  step(s, dt) {
    if (s.rt.variant !== 'braziers') return base.step?.(s, dt);
    if (s.rt.state !== 0) return;
    const w = s.w;
    stepRoom(w);
    const r = fkRoom(w);
    if (fireTask(w).solved) return solve(s);
    let lit = 0;
    let left = -1;
    for (let i = 0; i < 2; i++) {
      if (!isLit(r, i)) continue;
      lit++;
      left = Math.max(left, Math.ceil(r.burnTime - (w.time - r.litAt[i])));
    }
    const ch = w.run.challenge;
    if (ch && (ch.progress !== lit || ch.timeLeft !== left)) {
      ch.progress = lit;
      ch.timeLeft = left;
      w.touchRun();
    }
  },
  interact(s, it, player) {
    if (s.rt.variant !== 'braziers' || it.tag === 'chest') return base.interact?.(s, it, player);
  },
  leave(s) {
    if (s.rt.variant === 'braziers') stopFires(s.w);
    base.leave?.(s);
  },
});
