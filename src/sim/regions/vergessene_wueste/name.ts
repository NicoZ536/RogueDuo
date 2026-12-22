/**
 * Der Sandverschlinger, part 2: "Der Name" (vw_name_syllables). Six plates carry syllables; both players at once on
 * ME + REK, then on THO + LEN, make him falter. A wrong plate costs a skill.
 */
import { addBuff } from '../../combat/buffs';
import { mechState, mp, setBossSpecial, type MechState } from '../../bosses/framework';
import type { World } from '../../core/world';
import { registerBossMechanic } from '../../enemies/boss';
import { ablePlayers, piece, stunBoss } from '../versunkenes_reich/util';
import { SYLLABLE_TAGS, glowing, inBelly } from './devourer';
import { PLATE_RADIUS, forgetSkills, gale, plateLoad } from './state';
import { dist2, mod, tagOf } from './util';

const NAME = 'vw_name_syllables';
export const SYLLABLES = ['ME', 'REK', 'THO', 'LEN', 'SAH', 'REM'] as const;
/** Seconds on a wrong plate until it counts: crossing one is free, standing on it is not. */
const DWELL = 0.35;
/** Give each plate its syllable: the halves of a pair lie at least 120° apart. ids[plate] = index into SYLLABLES. */
function deal(w: World, s: MechState): void {
  const mid = tagOf(w, 'center');
  for (let tries = 0; tries < 60; tries++) {
    for (let i = 0; i < 6; i++) s.ids[i] = i;
    for (let i = 5; i > 0; i--) {
      const j = w.rng.ai.int(0, i);
      const t = s.ids[i];
      s.ids[i] = s.ids[j];
      s.ids[j] = t;
    }
    if (apart(w, s, 0, 1, mid.x, mid.y) && apart(w, s, 2, 3, mid.x, mid.y)) return;
  }
}
function plateOf(s: MechState, syllable: number): number {
  for (let i = 0; i < 6; i++) if (s.ids[i] === syllable) return i;
  return 0;
}
function apart(w: World, s: MechState, a: number, b: number, cx: number, cy: number): boolean {
  const p = w.layout.tags[SYLLABLE_TAGS[plateOf(s, a)]];
  const q = w.layout.tags[SYLLABLE_TAGS[plateOf(s, b)]];
  if (!p || !q) return true;
  let d = Math.abs(Math.atan2(p.y - cy, p.x - cx) - Math.atan2(q.y - cy, q.x - cx));
  if (d > Math.PI) d = Math.PI * 2 - d;
  return d >= (Math.PI * 2) / 3 - 0.02;
}
function readable(w: World, x: number, y: number): boolean {
  for (let i = 0; i < w.zones.length; i++) {
    const z = w.zones[i];
    if (!z.active || !z.tags.includes('time_slow')) continue;
    const r2 = z.radius * z.radius;
    if (dist2(z.x, z.y, x, y) <= r2) return true;
    for (let k = 0; k < 2; k++) {
      const p = w.players[k];
      if (p && p.up && dist2(z.x, z.y, p.actor.x, p.actor.y) <= r2) return true;
    }
  }
  return false;
}
function show(w: World, s: MechState, on: boolean, blurred: boolean): void {
  for (let i = 0; i < 6; i++) {
    const it = piece(w, SYLLABLE_TAGS[i], 'plate');
    if (!it) continue;
    it.usable = false;
    it.highlight = on;
    if (!on) it.on = false;
    // state 1..6 = syllable shown on the stone, 7 = blurred (Neues Spiel+)
    it.state = on ? (blurred && !readable(w, it.x, it.y) ? 7 : s.ids[i] + 1) : 0;
    it.prompt = on ? (it.state === 7 ? '···' : SYLLABLES[s.ids[i]]) : '';
  }
  glowing.set(w, on);
}
/**
 * step 0 dark / 1 glowing · t = seconds left · n[0..3] load of the two wanted plates · n[4] seconds held together ·
 * n[5] pair (0 = ME+REK, 1 = THO+LEN) · n[6..7] dwell on a wrong plate per player · pts[0] storms seen · pts[1] dealt.
 */
registerBossMechanic(NAME, {
  onEnter(c) {
    const s = mechState(c.boss, NAME);
    if (s.pts[1] === 0) {
      s.pts[1] = 1;
      deal(c.w, s);
    }
    s.step = 0;
    s.t = mp(c, NAME, 'firstDelay', 15);
    s.pts[0] = gale(c.w).done;
    show(c.w, s, false, false);
  },
  tick(c) {
    const { w, boss } = c;
    const s = mechState(boss, NAME);
    if (s.step === 0) {
      s.t -= c.dt;
      if (s.t > 0 && gale(w).done === s.pts[0]) return;
      s.pts[0] = gale(w).done;
      s.step = 1;
      s.t = ablePlayers(w) > 1 ? mp(c, NAME, 'glow', 14) : mp(c, NAME, 'soloGlow', 22); // alone both plates have to be walked
      s.n[0] = s.n[1] = s.n[2] = s.n[3] = s.n[4] = s.n[6] = s.n[7] = 0;
      w.emit({ t: 'announce', text: s.n[5] < 1 ? 'Sein Name: ME – REK' : 'Sein Name: THO – LEN', sub: ablePlayers(w) > 1 ? 'Jeder auf eine Silbe, zugleich' : 'Dein Seelenecho hält die erste Silbe', style: 'objective' });
    }
    show(w, s, true, !!w.ngPlus && mp(c, NAME, 'ngBlurred', 1) > 0);
    s.t -= c.dt;
    const first = s.n[5] < 1 ? 0 : 2;
    let loaded = 0;
    for (let k = 0; k < 2; k++) {
      const it = piece(w, SYLLABLE_TAGS[plateOf(s, first + k)], 'plate');
      if (!it) return;
      const who = plateLoad(w, s.n, k * 2, it.x, it.y, 0.6, mp(c, NAME, 'soloEcho', 20), c.dt, it.id);
      it.on = who >= 0;
      if (who >= 0) loaded++;
      if (w.tick % 60 === 0) w.emit({ t: 'float', text: it.prompt, x: it.x, y: it.y - 0.8, style: 'synergy' });
    }
    s.n[4] = loaded < 2 ? 0 : s.n[4] + c.dt;
    if (s.n[4] >= mp(c, NAME, 'hold', 1)) {
      const stun = mp(c, NAME, 'stun', 6);
      stunBoss(w, boss, stun);
      addBuff(boss, 'vw_zoegert', 'Zögert', 'vulnerable:arcane', mod('damageTaken', 'more', mp(c, NAME, 'damageTaken', 0.5)), stun, 1, 1, true);
      w.vfx('burst_soul_name', boss.x, boss.y, 0, boss.radius * 2, boss.id);
      w.emit({ t: 'announce', text: s.n[5] < 1 ? '„Merek …“' : '„… Tholen.“', style: 'phase' });
      w.emit({ t: 'music', id: 'music_boss_sandverschlinger_name' });
      s.n[4] = s.n[0] = s.n[1] = s.n[2] = s.n[3] = 0;
      s.n[5] = s.n[5] < 1 ? 1 : 0;
      if (s.n[5] < 1) return dark(w, s, mp(c, NAME, 'interval', 40));
      s.t = Math.max(s.t, stun + (ablePlayers(w) > 1 ? 4 : 12)); // the second half is asked for in the same glow
      return;
    }
    // wrong syllables
    for (let i = 0; i < 2; i++) {
      const p = w.players[i];
      if (!p || !p.up || p.dashT > 0 || inBelly(w, i)) continue;
      let wrong = false;
      for (let k = 0; k < 6; k++) {
        if (s.ids[k] === first || s.ids[k] === first + 1) continue;
        // right after a success the old pair is only stone again
        if (first === 2 && s.ids[k] < 2) continue;
        const it = piece(w, SYLLABLE_TAGS[k], 'plate');
        if (it && dist2(it.x, it.y, p.actor.x, p.actor.y) <= (PLATE_RADIUS - 0.3) * (PLATE_RADIUS - 0.3)) wrong = true;
      }
      s.n[6 + i] = wrong ? s.n[6 + i] + c.dt : 0;
      if (s.n[6 + i] < DWELL) continue;
      forgetSkills(w, p, 1, mp(c, NAME, 'wrongLock', 8));
      w.vfx('burst_arcane_forget', p.actor.x, p.actor.y, 0, 2, p.actor.id);
      w.emit({ t: 'announce', text: '„Nein. So hieß ich nicht.“', style: 'warning' });
      return dark(w, s, mp(c, NAME, 'interval', 40) * 0.6);
    }
    if (s.t <= 0) dark(w, s, mp(c, NAME, 'interval', 40));
  },
  onLeave(c) {
    show(c.w, mechState(c.boss, NAME), false, false);
    setBossSpecial(c.w, -1);
  },
});
function dark(w: World, s: MechState, wait: number): void {
  s.step = 0;
  s.t = wait;
  show(w, s, false, false);
}
