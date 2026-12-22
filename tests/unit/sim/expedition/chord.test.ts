/** "Zweiklang": crystal puzzle that asks the duo for two different kinds of hit, limited to what it has equipped. */
import { describe, expect, it } from 'vitest';
import { Rng } from '../../../../src/shared/rng';
import { CLASS_IDS } from '../../../../src/shared/ids';
import { Slot, type SimEvent } from '../../../../src/sim/api';
import type { GameSimImpl } from '../../../../src/sim';
import type { PlayerState } from '../../../../src/sim/players/player';
import { CHORD_MELEE, CHORD_RANGED, chordMatches, chordName, chordOffers, chordPossible, pickChord } from '../../../../src/sim/expedition/chord';
import { CHORD_PATIENCE } from '../../../../src/sim/expedition/puzzle';
import type { ExpeditionScene } from '../../../../src/sim/expedition/scene';
import { Bots, begin, gotoRoom, mkSim } from './kit';
import { drain, loadout, mkLab, place, stepN, stepSec } from '../helpers';

const duo = (): GameSimImpl => mkSim([loadout('vernichter'), loadout('arkanistin')]);
const solo = (): GameSimImpl => mkSim([loadout('vernichter')]);

type Room = { sim: GameSimImpl; s: ExpeditionScene };
function room(seed: number, make: () => GameSimImpl = duo): Room {
  const sim = make();
  begin(sim, { expeditionId: 'free', seed });
  return { sim, s: gotoRoom(sim, 'puzzle', { variant: 'crystals' }) };
}
const isChord = (r: Room): boolean => r.s.rt.n[3] !== 0;
/** First seed whose crystal room is (not) a Zweiklang. */
function find(chord: boolean): Room {
  for (let seed = 1; seed < 30; seed++) {
    const r = room(seed);
    if (isChord(r) === chord) return r;
  }
  throw new Error('no such room in 30 seeds');
}
const floats = (ev: SimEvent[]): string[] => ev.flatMap((e) => (e.t === 'float' ? [e.text] : []));

/** Slot with which a player answers the kind (basic attack preferred), or -1. */
function slotFor(p: PlayerState, kind: number): number {
  for (let i = Slot.Basic; i <= Slot.Skill3; i++) if (p.slots[i]!.ab && chordMatches(kind, p.slots[i]!.ab!)) return i;
  return -1;
}
function strikeWith(r: Room, player: number, crystal: 1 | 2, slot: number): void {
  const it = r.s.it(`crystal${crystal}`)!;
  const p = r.sim.world.players[player]!;
  p.resource = 999;
  p.slots[slot]!.cd = 0;
  p.slots[slot]!.charges = 1;
  p.actor.facing = -Math.PI / 2;
  r.sim.command(player, { c: 'cast', slot, ax: 0, ay: it.y - p.actor.y, ground: true });
}
/** [player at crystal 1, player at crystal 2] so that each can answer. */
function seats(r: Room): [number, number] {
  const [a, b] = r.sim.world.players as [PlayerState, PlayerState];
  return chordOffers(a, r.s.rt.n[3]!) && chordOffers(b, r.s.rt.n[4]!) ? [0, 1] : [1, 0];
}
function stand(r: Room, at: [number, number]): void {
  const c1 = r.s.it('crystal1')!;
  const c2 = r.s.it('crystal2')!;
  place(r.sim, at[0], c1.x, c1.y + 1.2);
  place(r.sim, at[1], c2.x, c2.y + 1.2);
  stepN(r.sim, 2);
}

describe('Zweiklang: choice of the kinds', () => {
  it('every pair of classes gets two different kinds, one per player, with its starting kit (two Vernichter only know melee, two Druidinnen only nature shots)', () => {
    for (const x of CLASS_IDS) {
      for (const y of CLASS_IDS) {
        const sim = mkLab([loadout(x), loadout(y)]);
        const [a, b] = sim.world.players as [PlayerState, PlayerState];
        for (let seed = 0; seed < 8; seed++) {
          const kinds = pickChord(a, b, new Rng(seed));
          if (x === y && (x === 'vernichter' || x === 'druidin')) {
            expect(kinds).toBeNull();
            continue;
          }
          expect(kinds, `${x} + ${y}`).not.toBeNull();
          expect(kinds![0]).not.toBe(kinds![1]);
          expect(chordPossible(a, b, kinds![0], kinds![1])).toBe(true);
          for (const k of kinds!) expect(chordName(k).length).toBeGreaterThan(2);
          // two different abilities: none of the equipped ones may ring both crystals
          for (const p of [a, b]) for (let i = Slot.Basic; i <= Slot.Skill3; i++) expect(kinds!.every((k) => chordMatches(k, p.slots[i]!.ab!)), `${x} + ${y}: ${p.slots[i]!.ab!.id}`).toBe(false);
        }
      }
    }
  });

  it('never asks for something the duo has not equipped', () => {
    const sim = mkLab([loadout('vernichter'), loadout('arkanistin')]);
    const [a, b] = sim.world.players as [PlayerState, PlayerState];
    const seen = new Set<string>();
    for (let seed = 0; seed < 60; seed++) for (const k of pickChord(a, b, new Rng(seed))!) seen.add(chordName(k));
    expect([...seen].sort()).toEqual(['Arkanmagie', 'Fernkampf', 'Feuer', 'Nahkampf']);
    expect(chordOffers(a, CHORD_MELEE) && !chordOffers(b, CHORD_MELEE)).toBe(true);
    expect(chordOffers(b, CHORD_RANGED) && !chordOffers(a, CHORD_RANGED)).toBe(true);
    // without a weapon that reaches the crystals there is nothing to ask for
    for (const slot of b.slots) slot.ab = null;
    expect(pickChord(a, b, new Rng(1))).toBeNull();
  });
});

describe('Zweiklang: the room', () => {
  it('some crystal rooms of a duo are one, the same seed always gives the same', () => {
    const first = [1, 2, 3, 4, 5, 6].map((seed) => [...room(seed).s.rt.n.slice(3, 5)]);
    expect(first.some((n) => n[0] !== 0)).toBe(true);
    expect(first.some((n) => n[0] === 0)).toBe(true);
    expect([1, 2, 3, 4, 5, 6].map((seed) => [...room(seed).s.rt.n.slice(3, 5)])).toEqual(first);
  });

  it('shows the kinds on the crystals and in the objective, and opens for the right hits inside the window', () => {
    const r = find(true);
    const { sim, s } = r;
    const names = [chordName(s.rt.n[3]!), chordName(s.rt.n[4]!)];
    expect(sim.run.challenge!.text).toBe(`Zweiklang: ${names[0]} und ${names[1]} zugleich`);
    const at = seats(r);
    stand(r, at);
    // the HUD prompt next to a crystal does not invite to touch it: it names what is needed
    at.forEach((player, k) => expect(sim.hud(player).interact).toMatchObject({ prompt: 'Anschlagen', blocked: `Braucht ${names[k]}` }));
    drain(sim);
    stepSec(sim, 3);
    expect(floats(drain(sim))).toEqual(expect.arrayContaining(names));
    const gate = s.rt.gates.get('gate')!;
    const [p1, p2] = at.map((i) => sim.world.players[i]!) as [PlayerState, PlayerState];
    // too slow: the first crystal falls silent again
    strikeWith(r, at[0], 1, slotFor(p1, s.rt.n[3]!));
    stepN(sim, 3);
    expect(s.it('crystal1')!.on).toBe(true);
    stepSec(sim, 2);
    expect(s.it('crystal1')!.on).toBe(false);
    expect(gate.open).toBe(false);
    strikeWith(r, at[0], 1, slotFor(p1, s.rt.n[3]!));
    strikeWith(r, at[1], 2, slotFor(p2, s.rt.n[4]!));
    stepN(sim, 4);
    expect(gate.open).toBe(true);
    expect(sim.hud(at[0]).interact).toBeNull(); // no prompt is left behind
  });

  it('touching or the wrong kind of hit does not count and says what is missing', () => {
    const r = find(true);
    const { sim, s } = r;
    stand(r, [0, 1]);
    drain(sim);
    sim.command(0, { c: 'interact' });
    stepN(sim, 3);
    expect(s.it('crystal1')!.on).toBe(false);
    expect(sim.hud(0).interact!.blocked).toBe(`Braucht ${chordName(s.rt.n[3]!)}`);
    drain(sim);
    // some player / slot that does not match one of the crystals
    let tried = 0;
    for (const player of [0, 1]) {
      const p = sim.world.players[player]!;
      const crystal = (player + 1) as 1 | 2;
      const kind = s.rt.n[crystal + 2]!;
      const wrong = [Slot.Basic, Slot.Skill1, Slot.Skill2, Slot.Skill3].find((i) => p.slots[i]!.ab && p.slots[i]!.ab!.def.targeting === 'enemy' && !chordMatches(kind, p.slots[i]!.ab!));
      if (wrong === undefined) continue;
      tried++;
      strikeWith(r, player, crystal, wrong);
      stepN(sim, 3);
      expect(s.it(`crystal${crystal}`)!.on).toBe(false);
      expect(floats(drain(sim))).toContain(`Braucht ${chordName(kind)}`);
    }
    expect(tried).toBeGreaterThan(0);
  });

  it('a room without it takes any hit or touch, as before', () => {
    const r = find(false);
    expect(r.sim.run.challenge!.text).toBe('Schlagt beide Seelenkristalle gleichzeitig an');
    stand(r, [0, 1]);
    r.sim.command(0, { c: 'interact' });
    r.sim.command(1, { c: 'interact' });
    stepN(r.sim, 3);
    expect(r.s.rt.gates.get('gate')!.open).toBe(true);
  });

  it('two bots solve it', () => {
    const r = find(true);
    new Bots(r.sim).run(() => r.sim.run.phase === 'choice', 40, 'Zweiklang');
    expect(r.s.rt.n[3]).not.toBe(0); // solved as a Zweiklang, not after it had ended
  });

  it('a crystal also answers to a blow out of a running combo', () => {
    const r = find(false);
    const c1 = r.s.it('crystal1')!;
    place(r.sim, 0, c1.x, c1.y + 1.2);
    let rings = 0;
    let was = false;
    for (let t = 0; t < 60 * 8; t++) {
      const a = r.sim.world.players[0]!.actor;
      a.x = c1.x; // the blows step forward
      a.y = c1.y + 1.2;
      a.facing = -Math.PI / 2;
      if (t % 5 === 0) r.sim.command(0, { c: 'cast', slot: 0, ax: 0, ay: -1 });
      r.sim.step();
      if (c1.on && !was) rings++;
      was = c1.on;
    }
    expect(rings).toBe(1); // it never falls silent while it is being struck
    expect(c1.on).toBe(true);
  });

  it('alone there is no Zweiklang; when the partner leaves it ends and one player can finish', () => {
    for (let seed = 1; seed <= 6; seed++) expect(isChord(room(seed, solo))).toBe(false);
    const r = find(true);
    r.sim.setPlayer(1, null);
    stepN(r.sim, 2);
    expect(isChord(r)).toBe(false);
    expect(r.s.it('crystal1')!.lock).toBe('');
    new Bots(r.sim).run(() => r.sim.run.phase === 'choice', 60, 'solo rules');
  });

  it('nobody gets stuck: it ends when the duo cannot play it any more and after a minute', () => {
    const swapped = find(true);
    for (const p of swapped.sim.world.players) for (let i = Slot.Basic; i <= Slot.Skill3; i++) if (p!.slots[i]!.ab && [3, 4].some((n) => chordMatches(swapped.s.rt.n[n]!, p!.slots[i]!.ab!))) p!.slots[i]!.ab = null;
    stepN(swapped.sim, 1);
    expect(isChord(swapped)).toBe(false);
    const late = find(true);
    stepSec(late.sim, CHORD_PATIENCE - 5);
    expect(isChord(late)).toBe(true);
    stepSec(late.sim, 6);
    expect(isChord(late)).toBe(false);
    expect(late.sim.run.challenge!.text).toBe('Schlagt beide Seelenkristalle gleichzeitig an');
  });
});
