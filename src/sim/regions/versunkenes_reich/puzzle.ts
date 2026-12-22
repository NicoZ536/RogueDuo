/**
 * Puzzle variant 'sluice' (Doppel-Schleuse): two wheels on opposite quays. Turned within three seconds of each
 * other (alone: the soul echo holds the first one) both currents reverse, the raft to the coffer island breaks
 * loose and the gate opens. All other variants are handed on to the shared puzzle logic.
 */
import type { Interactable } from '../../core/entities';
import { soulEchoDuration } from '../../coop/runflags';
import { ROOM_LOGIC, registerRoomLogic, type RoomLogic } from '../../expedition/rooms';
import type { ExpeditionScene } from '../../expedition/scene';
import { enable } from '../../expedition/util';
import { flipCurrents, holdRafts } from './hazards';

const WINDOW = 3;
/** Every failed attempt gives a team more time, so that nobody gets stuck here (bad connection, no agreement). */
const WINDOW_STEP = 3;
const WINDOW_MAX = 15;
const TEXT = 'Dreht beide Schleusenräder gleichzeitig';
const base: RoomLogic = ROOM_LOGIC.puzzle;

/** rt.state 0 unsolved / 1 solved · rt.n[1..2] = time a wheel was turned / n[3] failed attempts */
function solve(s: ExpeditionScene): void {
  const w = s.w;
  s.rt.state = 1;
  flipCurrents(w);
  holdRafts(w, false);
  s.openGate('gate');
  enable(s.it('chest'));
  w.run.challenge = null;
  w.emit({ t: 'announce', text: 'Seelenrätsel gelöst', sub: 'Die Schleuse trägt euch hinüber', style: 'success' });
  w.emit({ t: 'sfx', id: 'sfx_puzzle_solved' });
  const c = s.meta.anchors.gate_door ?? w.layout.tags.center;
  s.dropLoot('loot_prop', c.x, c.y, { shards: 14 + 2 * s.layer });
  s.clearRoom();
}
function turn(s: ExpeditionScene, slot: number, it: Interactable): void {
  s.rt.n[slot] = s.w.time;
  it.on = true;
  it.usable = false;
  s.w.vfx('burst_water', it.x, it.y, 0, 1.5, it.id);
  s.w.emit({ t: 'sfx', id: 'sfx_vr_sluice_turn', x: it.x, y: it.y });
}

registerRoomLogic('puzzle', {
  start(s) {
    if (s.rt.variant !== 'sluice') return base.start(s);
    const w = s.w;
    s.rt.n[1] = s.rt.n[2] = -100;
    s.rt.n[3] = 0;
    w.setPhase('cleared');
    w.setObjective('Seelenrätsel');
    w.run.challenge = { text: TEXT, timeLeft: -1, progress: 0, goal: 2 };
    w.touchRun();
    w.emit({ t: 'announce', text: 'Seelenrätsel', sub: TEXT, style: 'objective' });
    holdRafts(w, true);
    for (const tag of ['lock1', 'lock2']) {
      const it = s.it(tag);
      enable(it);
      if (it) it.prompt = 'Schleusenrad drehen';
    }
  },
  step(s, dt) {
    if (s.rt.variant !== 'sluice') return base.step?.(s, dt);
    if (s.rt.state !== 0) return;
    const w = s.w;
    let team = 0;
    for (let i = 0; i < 2; i++) if (w.players[i]?.connected) team++;
    const window = team < 2 ? soulEchoDuration(w) : Math.min(WINDOW_MAX, WINDOW + WINDOW_STEP * s.rt.n[3]);
    let held = 0;
    let left = -1;
    for (let i = 1; i <= 2; i++) {
      const it = s.it(i === 1 ? 'lock1' : 'lock2');
      if (!it || !it.on) continue;
      const rest = window - (w.time - s.rt.n[i]);
      if (rest > 0) {
        held++;
        left = Math.max(left, rest);
        continue;
      }
      it.on = false;
      it.usable = true;
      s.rt.n[3]++;
      w.emit({ t: 'sfx', id: 'sfx_vr_sluice_back', x: it.x, y: it.y });
    }
    if (held === 2) {
      solve(s);
      return;
    }
    const ch = w.run.challenge;
    const tl = held > 0 ? Math.ceil(left) : -1;
    if (ch && (ch.progress !== held || ch.timeLeft !== tl)) {
      ch.progress = held;
      ch.timeLeft = tl;
      w.touchRun();
    }
  },
  interact(s, it, player) {
    if (s.rt.variant !== 'sluice' || it.tag === 'chest') return base.interact?.(s, it, player);
    if (s.rt.state !== 0) return;
    if (it.tag === 'lock1') turn(s, 1, it);
    else if (it.tag === 'lock2') turn(s, 2, it);
  },
  leave(s) {
    base.leave?.(s);
  },
});
