/**
 * Soul puzzles (co-op mechanics with a solo fallback) and challenge rooms.
 *
 * Puzzle variants (RoomMeta.variant, staged by src/sim/world/staging.ts) — all keep the exits behind gate 'gate':
 *   plates    two pressure plates far apart must be pressed at the same time
 *   barrier   one player stands on the plate and thereby holds the barrier of a side chamber open; the other
 *             walks in and pulls the lever
 *   crystals  twin soul crystals must both be struck (attacked or touched) within 1.5 s; for a duo about half of these
 *             rooms are a "Zweiklang": each crystal answers only to its own kind of hit (./chord.ts)
 * Solo fallback "Seelenecho": interacting with a plate leaves an echo that holds it for 20 s (+ talents);
 * a struck crystal keeps resonating for the same time, and any hit will do. The Zweiklang ends as soon as the duo can no
 * longer play it (partner gone, other weapon or skills) and in any case after CHORD_PATIENCE seconds.
 *
 * Challenge variants: 'timed' (defeat everything before the timer runs out), 'survive' (stay alive until the
 * timer ends), 'nohit' (defeat everything without taking damage). Success spawns a bonus chest; failing only
 * costs the reward. RunState.challenge carries text, timer and progress for the HUD.
 */
import { Rng } from '../../shared/rng';
import type { ResolvedAbility } from '../build/ability';
import type { Interactable } from '../core/entities';
import { soulEchoDuration } from '../coop/runflags';
import { spawnInteractable } from '../interact';
import { CHORD_ANY, chordMatches, chordName, chordNeed, chordPossible, pickChord } from './chord';
import type { RoomLogic } from './rooms';
import type { ExpeditionScene } from './scene';
import { consume, enable } from './util';

export const CRYSTAL_WINDOW = 1.5;
/** Share of the crystal rooms of a duo that ask for two different kinds of hit. */
export const CHORD_CHANCE = 0.5;
/** Seconds after which the crystals of a Zweiklang accept any hit: nobody gets stuck. */
export const CHORD_PATIENCE = 60;
/** The kinds appear above the crystals every CHORD_LABEL seconds while somebody is near. */
const CHORD_LABEL = 2.5;
const CHORD_SIGHT = 12;
export const TIMED_BASE = 45;
export const SURVIVE_TIME = 30;

/** Players who can take part (a bled-out partner cannot stand on a plate: the survivor gets the solo rules). */
function activePlayers(s: ExpeditionScene): number {
  let n = 0;
  for (let i = 0; i < 2; i++) {
    const p = s.w.players[i];
    if (p && p.connected && !p.dead) n++;
  }
  return n;
}

function standsOn(s: ExpeditionScene, it: Interactable | null): boolean {
  if (!it) return false;
  const r = it.def.radius + 0.25;
  for (let i = 0; i < 2; i++) {
    const p = s.w.players[i];
    if (!p || !p.up) continue;
    const dx = p.actor.x - it.x;
    const dy = p.actor.y - it.y;
    if (dx * dx + dy * dy <= r * r) return true;
  }
  return false;
}

// ─────────────────────────────────────────────────────────────────────────────
// Puzzle — rt.state 0 unsolved / 1 solved; rt.n[1], n[2] = echo end / strike time of piece 1, 2;
// n[3], n[4] = chord kind of crystal 1, 2 (0 = any hit), n[5] = end of the chord, n[6] = next label, n[7], n[8] = last hint of crystal 1, 2
// ─────────────────────────────────────────────────────────────────────────────

const PUZZLE_TEXT: Record<string, string> = {
  plates: 'Belastet beide Druckplatten zugleich',
  barrier: 'Haltet die Barriere offen und legt den Hebel um',
  crystals: 'Schlagt beide Seelenkristalle gleichzeitig an',
};

function solved(s: ExpeditionScene): void {
  const w = s.w;
  s.rt.state = 1;
  s.openGate('gate');
  s.openGate('barrier');
  const c1 = s.it('crystal1');
  const c2 = s.it('crystal2');
  if (c1) consume(c1); // both keep glowing, there is nothing left to touch
  if (c2) consume(c2);
  w.run.challenge = null;
  w.emit({ t: 'announce', text: 'Seelenrätsel gelöst', style: 'success' });
  w.emit({ t: 'sfx', id: 'sfx_puzzle_solved' });
  const c = s.meta.anchors.gate_door ?? w.layout.tags.center;
  s.dropLoot('loot_prop', c.x, c.y, { shards: 14 + 2 * s.layer });
  s.clearRoom();
}

function setEcho(s: ExpeditionScene, slot: number, it: Interactable): void {
  const w = s.w;
  s.rt.n[slot] = w.time + soulEchoDuration(w);
  w.vfx('soul_echo', it.x, it.y, undefined, undefined, it.id, soulEchoDuration(w));
  w.emit({ t: 'float', text: 'Seelenecho', x: it.x, y: it.y - 0.5, style: 'synergy' });
}

function plateDown(s: ExpeditionScene, slot: number, it: Interactable | null): boolean {
  if (!it) return false;
  const down = standsOn(s, it) || s.w.time < s.rt.n[slot];
  if (it.on !== down) {
    it.on = down;
    s.w.emit({ t: 'sfx', id: down ? 'sfx_plate_down' : 'sfx_plate_up', x: it.x, y: it.y });
  }
  return down;
}

function chordStart(s: ExpeditionScene): void {
  const [a, b] = s.w.players;
  if (activePlayers(s) < 2 || !a || !b) return;
  // a stream of its own: the draw depends on the run seed and the room only
  const rng = new Rng((s.setup.seed ^ Math.imul(s.rt.node.id + 1, 0x9e3779b1)) >>> 0);
  if (!rng.chance(CHORD_CHANCE)) return;
  const kinds = pickChord(a, b, rng);
  if (!kinds) return;
  s.rt.n[3] = kinds[0];
  s.rt.n[4] = kinds[1];
  s.rt.n[5] = s.w.time + CHORD_PATIENCE;
  s.rt.n[6] = s.rt.n[7] = s.rt.n[8] = 0;
  // a touch is no hit: the prompt next to the crystal names what it needs instead of inviting to it
  const c1 = s.it('crystal1');
  const c2 = s.it('crystal2');
  if (c1) c1.lock = chordNeed(kinds[0]);
  if (c2) c2.lock = chordNeed(kinds[1]);
}

/** Back to the plain rules: every hit counts. */
function chordEnd(s: ExpeditionScene): void {
  const w = s.w;
  s.rt.n[3] = s.rt.n[4] = CHORD_ANY;
  const c1 = s.it('crystal1');
  const c2 = s.it('crystal2');
  if (c1) c1.lock = '';
  if (c2) c2.lock = '';
  if (w.run.challenge) w.run.challenge.text = PUZZLE_TEXT.crystals!;
  w.emit({ t: 'announce', text: 'Der Zweiklang verhallt', sub: 'Jeder Treffer lässt die Kristalle klingen', style: 'objective' });
  w.touchRun();
}

function chordLabel(s: ExpeditionScene, it: Interactable | null, kind: number): void {
  if (!it || it.on) return;
  for (let i = 0; i < 2; i++) {
    const p = s.w.players[i];
    if (!p || !p.up) continue;
    const dx = p.actor.x - it.x;
    const dy = p.actor.y - it.y;
    if (dx * dx + dy * dy > CHORD_SIGHT * CHORD_SIGHT) continue;
    s.w.emit({ t: 'float', text: chordName(kind), x: it.x, y: it.y, style: 'synergy' });
    return;
  }
}

function chordStep(s: ExpeditionScene): void {
  const w = s.w;
  const n = s.rt.n;
  if (n[3] === CHORD_ANY) return;
  const [a, b] = w.players;
  if (w.time >= n[5]! || activePlayers(s) < 2 || !a || !b || !chordPossible(a, b, n[3]!, n[4]!)) {
    chordEnd(s);
    return;
  }
  if (w.time < n[6]!) return;
  n[6] = w.time + CHORD_LABEL;
  chordLabel(s, s.it('crystal1'), n[3]!);
  chordLabel(s, s.it('crystal2'), n[4]!);
}

/** A hit of the wrong kind says what the crystal wants. */
function wrongTone(s: ExpeditionScene, slot: number, it: Interactable): void {
  const n = s.rt.n;
  if (s.w.time < n[slot + 6]!) return;
  n[slot + 6] = s.w.time + 0.8;
  s.w.emit({ t: 'float', text: chordNeed(n[slot + 2]!), x: it.x, y: it.y, style: 'bad' });
}

export const PUZZLE_LOGIC: RoomLogic = {
  start(s) {
    const w = s.w;
    const variant = s.rt.variant;
    s.rt.n[1] = s.rt.n[2] = -100;
    w.setPhase('cleared');
    w.setObjective('Seelenrätsel');
    if (variant === 'crystals') chordStart(s);
    const chord = s.rt.n[3] !== CHORD_ANY;
    const text = chord ? `Zweiklang: ${chordName(s.rt.n[3]!)} und ${chordName(s.rt.n[4]!)} zugleich` : (PUZZLE_TEXT[variant] ?? 'Löst das Seelenrätsel');
    w.run.challenge = { text, timeLeft: -1, progress: 0, goal: variant === 'barrier' ? 1 : 2 };
    w.touchRun();
    w.emit({ t: 'announce', text: chord ? 'Zweiklang' : 'Seelenrätsel', sub: chord ? 'Jeder Kristall antwortet nur auf eine Art von Treffer' : text, style: 'objective' });
    enable(s.it('chest'), false);
    enable(s.it('lever'));
    if (variant === 'crystals') {
      enable(s.it('crystal1'));
      enable(s.it('crystal2'));
    }
  },
  step(s) {
    const rt = s.rt;
    if (rt.state !== 0) return;
    const w = s.w;
    const solo = activePlayers(s) < 2;
    const ch = w.run.challenge;
    const variant = rt.variant;
    let progress = 0;
    let echo = -1;
    if (variant === 'plates' || variant === 'barrier') {
      const p1 = s.it('plate1');
      const p2 = s.it('plate2');
      // solo: the plates take a soul echo (interaction); in co-op they only react to weight
      if (p1) p1.usable = solo && w.time >= rt.n[1];
      if (p2) p2.usable = solo && w.time >= rt.n[2];
      const d1 = plateDown(s, 1, p1);
      const d2 = plateDown(s, 2, p2);
      echo = Math.max(rt.n[1], rt.n[2]) - w.time;
      if (variant === 'plates') {
        progress = (d1 ? 1 : 0) + (d2 ? 1 : 0);
        if (d1 && d2) {
          solved(s);
          return;
        }
      } else if (d1) s.openGate('barrier');
      else s.closeGate('barrier');
    } else {
      const c1 = s.it('crystal1');
      const c2 = s.it('crystal2');
      chordStep(s);
      const window = solo ? soulEchoDuration(w) : CRYSTAL_WINDOW;
      for (let i = 0; i < 2; i++) {
        const p = w.players[i];
        if (!p || !p.up) continue;
        const ab = p.cast.ab;
        if (!ab) continue;
        if (c1 && s.struckBy(p, c1.x, c1.y, c1.def.radius)) hit(s, 1, c1, ab);
        if (c2 && s.struckBy(p, c2.x, c2.y, c2.def.radius)) hit(s, 2, c2, ab);
      }
      const a1 = w.time - rt.n[1] <= window;
      const a2 = w.time - rt.n[2] <= window;
      if (c1) c1.on = a1;
      if (c2) c2.on = a2;
      progress = (a1 ? 1 : 0) + (a2 ? 1 : 0);
      if (solo && progress === 1) echo = window - (w.time - Math.max(rt.n[1], rt.n[2]));
      if (a1 && a2) {
        solved(s);
        return;
      }
    }
    if (ch) {
      const tl = echo > 0 ? Math.ceil(echo * 10) / 10 : -1;
      if (ch.progress !== progress || ch.timeLeft !== tl) {
        ch.progress = progress;
        ch.timeLeft = tl;
        w.touchRun();
      }
    }
  },
  interact(s, it) {
    const rt = s.rt;
    if (it.tag === 'chest') {
      consume(it);
      s.dropLoot('loot_chest', it.x, it.y, { items: 1, shards: 12 });
      return;
    }
    if (rt.state !== 0) return;
    if (it.tag === 'plate1') setEcho(s, 1, it);
    else if (it.tag === 'plate2') setEcho(s, 2, it);
    else if (it.tag === 'crystal1') strike(s, 1, it); // locked during a Zweiklang (Interactable.lock)
    else if (it.tag === 'crystal2') strike(s, 2, it);
    else if (it.tag === 'lever') {
      consume(it);
      solved(s);
    }
  },
  leave(s) {
    s.w.run.challenge = null;
  },
};

/** An attack reaches crystal `slot`. */
function hit(s: ExpeditionScene, slot: number, it: Interactable, ab: ResolvedAbility): void {
  if (chordMatches(s.rt.n[slot + 2]!, ab)) strike(s, slot, it);
  else wrongTone(s, slot, it);
}

function strike(s: ExpeditionScene, slot: number, it: Interactable): void {
  const w = s.w;
  if (w.time - s.rt.n[slot] < 0.25) return;
  s.rt.n[slot] = w.time;
  w.vfx('crystal_ring', it.x, it.y, undefined, undefined, it.id);
  w.emit({ t: 'sfx', id: 'sfx_crystal_strike', x: it.x, y: it.y });
}

// ─────────────────────────────────────────────────────────────────────────────
// Challenge — rt.state 0 waiting, 1 running, 2 passed, 3 failed; rt.n[0] timer, n[1] damage baseline
// ─────────────────────────────────────────────────────────────────────────────

const CHALLENGE_TEXT: Record<string, string> = {
  timed: 'Besiegt alle Gegner, bevor die Zeit abläuft',
  survive: 'Überlebt, bis die Zeit abgelaufen ist',
  nohit: 'Besiegt alle Gegner, ohne Schaden zu nehmen',
};

function damageTaken(s: ExpeditionScene): number {
  let v = 0;
  for (let i = 0; i < 2; i++) {
    const p = s.w.players[i];
    if (p) v += p.dmgTaken;
  }
  return v;
}

function challengeEnd(s: ExpeditionScene, success: boolean): void {
  const w = s.w;
  const rt = s.rt;
  if (rt.state !== 1) return;
  rt.state = success ? 2 : 3;
  w.run.challenge = null;
  w.touchRun();
  if (success) {
    const at = s.meta.anchors.chest ?? w.layout.tags.center;
    const chest = spawnInteractable(w, 'chest_rich', at.x, at.y, null, 'bonus_chest') ?? spawnInteractable(w, 'chest', at.x, at.y, null, 'bonus_chest');
    if (chest) {
      chest.prompt = 'Öffnen';
      s.rt.its.set('bonus_chest', chest);
      enable(chest);
    } else s.dropLoot('loot_chest_rich', at.x, at.y, { items: 1, shards: 25 });
    w.emit({ t: 'announce', text: 'Prüfung bestanden', sub: 'Eine Truhe erscheint', style: 'success' });
  } else w.emit({ t: 'announce', text: 'Prüfung gescheitert', style: 'warning' });
}

function challengeFightDone(s: ExpeditionScene): void {
  // all waves are dead: passed unless it already failed
  if (s.rt.state === 1) challengeEnd(s, true);
  s.clearRoom();
}

export const CHALLENGE_LOGIC: RoomLogic = {
  start(s) {
    const it = s.it('altar');
    enable(it);
    if (it) it.prompt = 'Prüfung beginnen';
    s.w.setObjective('Herausforderung');
    s.openDoors();
    s.w.emit({ t: 'announce', text: 'Herausforderung', sub: CHALLENGE_TEXT[s.rt.variant] ?? '', style: 'objective' });
  },
  interact(s, it) {
    const rt = s.rt;
    const w = s.w;
    if (it.tag === 'bonus_chest') {
      consume(it);
      s.dropLoot('loot_chest_rich', it.x, it.y, { items: 1, shards: 25, minRarity: 'rare' });
      return;
    }
    if (it.tag !== 'altar' || rt.state !== 0) return;
    consume(it);
    rt.state = 1;
    const variant = rt.variant;
    rt.n[0] = variant === 'survive' ? SURVIVE_TIME : variant === 'timed' ? TIMED_BASE + 3 * s.layer + (w.playerCount() > 1 ? 10 : 0) : -1;
    rt.n[1] = damageTaken(s);
    if (variant === 'survive') s.startFight('challenge', { waves: 4, mul: 1.7 }, challengeFightDone);
    else if (variant === 'nohit') s.startFight('challenge', { waves: 2, mul: 0.7, eliteChance: 0 }, challengeFightDone);
    else s.startFight('challenge', { waves: 2, mul: 1 }, challengeFightDone);
    w.run.challenge = { text: CHALLENGE_TEXT[variant] ?? 'Besteht die Prüfung', timeLeft: rt.n[0], progress: 0, goal: s.enc.waves };
    w.setObjective('Herausforderung');
    w.touchRun();
  },
  step(s, dt) {
    const rt = s.rt;
    if (rt.state !== 1) return;
    const w = s.w;
    const ch = w.run.challenge;
    const variant = rt.variant;
    if (variant === 'nohit') {
      if (damageTaken(s) > rt.n[1] + 0.5) {
        w.emit({ t: 'float', text: 'Getroffen', x: w.layout.tags.center.x, y: w.layout.tags.center.y, style: 'bad' });
        challengeEnd(s, false);
        return;
      }
    } else {
      rt.n[0] -= dt;
      if (rt.n[0] <= 0) {
        if (variant === 'survive') {
          // time is up: the remaining attackers dissolve
          challengeEnd(s, true);
          s.enc.stop();
          for (let i = w.actors.length - 1; i >= 0; i--) {
            const a = w.actors[i];
            if (a.alive && a.enemyDef && !a.passive) {
              w.vfx('despawn_soul', a.x, a.y);
              w.despawnActor(a);
            }
          }
          s.rt.fightDone = null;
          s.clearRoom();
        } else challengeEnd(s, false);
        return;
      }
    }
    if (ch) {
      const tl = rt.n[0] > 0 ? Math.ceil(rt.n[0]) : -1;
      const progress = Math.max(0, s.enc.wave - 1);
      if (ch.timeLeft !== tl || ch.progress !== progress) {
        ch.timeLeft = tl;
        ch.progress = progress;
        w.touchRun();
      }
    }
  },
  leave(s) {
    s.w.run.challenge = null;
  },
};
