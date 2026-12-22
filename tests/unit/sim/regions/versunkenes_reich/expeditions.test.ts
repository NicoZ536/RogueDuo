/**
 * Bots play the three story expeditions of the Versunkenes Königreich from the start room to the results: every
 * layer, both wardens and King Aldemar in their arenas, no soft-lock, nothing the bots could not reach.
 */
import { describe, expect, it } from 'vitest';
import '../../../../../src/data/content/enemies';
import { Btn, EntFlag, type SimEvent } from '../../../../../src/sim/api';
import type { Actor } from '../../../../../src/sim/core/entities';
import { roomMeta } from '../../../../../src/sim/world/roomgen';
import { walkMask } from '../../../../../src/sim/world/validate';
import { Bots, DB, SETUP, drain, loadout, mkSim, scene } from '../../expedition/kit';

/** The shared bots plus the two co-op devices of the region: the petitioner plates and the double sluice. */
class CourtBots extends Bots {
  private readonly stood = [0, 0];
  private slot(tag: string): { x: number; y: number; on: boolean; usable: boolean } | undefined {
    return this.sim.world.interactables.find((x) => x.active && x.tag === tag);
  }
  protected override fight(i: number, a: Actor, enemy: Actor): void {
    const w = this.sim.world;
    const king = w.actors.find((e) => e.alive && e.boss && (e.flags & EntFlag.Shielded) !== 0);
    const p1 = this.slot('plate1');
    const p2 = this.slot('plate2');
    if (king && p1 && p2) {
      const solo = w.playerCount() < 2;
      // alone: a good second on the first plate leaves the echo, then on to the second
      if (solo && this.stood[0] < 75) {
        if (this.moveTo(i, p1.x, p1.y, 0, 0.6)) this.stood[0]++;
        return;
      }
      const mine = solo || i === 1 ? p2 : p1;
      const there = this.moveTo(i, mine.x, mine.y, 0, 0.6);
      if (solo && there && ++this.stood[1] > 400) this.stood[0] = this.stood[1] = 0;
      return;
    }
    this.stood[0] = this.stood[1] = 0;
    super.fight(i, a, enemy);
  }
  protected override think(i: number): void {
    const run = this.sim.run;
    const w = this.sim.world;
    if (run.expedition?.roomType === 'puzzle' && run.phase === 'cleared' && !run.dialog && !run.cutscene && !run.event && scene(this.sim).rt.variant === 'sluice') {
      const l1 = this.slot('lock1');
      const l2 = this.slot('lock2');
      if (l1 && l2 && scene(this.sim).rt.state === 0) {
        const solo = w.playerCount() < 2;
        const mine = solo ? (l1.on ? l2 : l1) : i === 0 ? l1 : l2;
        const near = this.moveTo(i, mine.x, mine.y, 0, 1.3);
        const other = solo ? null : w.players[1 - i]!.actor;
        const theirs = i === 0 ? l2 : l1;
        const ready = !other || theirs.on || Math.hypot(other.x - theirs.x, other.y - theirs.y) < 1.8;
        if (near) this.input(i, 0, 0, ready && mine.usable ? Btn.Interact : 0);
        return;
      }
    }
    super.think(i);
  }
}

/**
 * Loot behind crates and amphorae only needs a swing at them, which the shared bots do not know: is the place
 * connected to the player once everything breakable is gone?
 */
function behindCrates(sim: ReturnType<typeof mkSim>, what: string): boolean {
  const at = /@ ([\d.]+),([\d.]+)/.exec(what);
  if (!at) return false;
  const l = sim.layout;
  const free = walkMask({ ...l, props: l.props.filter((p) => !DB.props.get(p.def).destructible) });
  const a = sim.world.players[0]!.actor;
  const seen = new Uint8Array(free.length);
  const q = [Math.floor(a.y) * l.w + Math.floor(a.x)];
  seen[q[0]] = 1;
  for (let k = 0; k < q.length; k++) {
    if (Math.hypot((q[k] % l.w) + 0.5 - Number(at[1]), Math.floor(q[k] / l.w) + 0.5 - Number(at[2])) < 1) return true;
    for (const o of [-1, 1, -l.w, l.w]) {
      const n = q[k] + o;
      if (seen[n] || !free[n]) continue;
      seen[n] = 1;
      q.push(n);
    }
  }
  return false;
}

interface Run {
  success: boolean;
  rooms: string[];
  themes: string[];
  warnings: string[];
  repairs: string[];
  gaveUp: string[];
  events: SimEvent[];
  time: number;
}
function play(expeditionId: string, players: number, seed: number): Run {
  const sim = mkSim(players === 2 ? [loadout('vernichter'), loadout('arkanistin')] : [loadout('arkanistin')], seed);
  drain(sim);
  sim.startExpedition({ ...SETUP, regionId: 'versunkenes_reich', expeditionId, seed });
  const bots = new CourtBots(sim);
  const out: Run = { success: false, rooms: [], themes: [], warnings: [], repairs: [], gaveUp: [], events: bots.events, time: 0 };
  let last = -1;
  let seen = 0;
  bots.run(
    () => {
      const ex = sim.run.expedition;
      if (ex && ex.roomIndex !== last && sim.run.phase === 'intro') {
        last = ex.roomIndex;
        out.rooms.push(ex.roomType);
        out.themes.push(sim.layout.theme);
        out.repairs.push(...roomMeta(sim.layout).warnings);
      }
      for (; seen < bots.gaveUp.length; seen++) if (!behindCrates(sim, bots.gaveUp[seen])) out.gaveUp.push(bots.gaveUp[seen]);
      if (sim.run.summary) {
        out.success = sim.run.summary.success;
        out.warnings = scene(sim).warnings.slice();
      }
      return sim.run.scene === 'hub';
    },
    60 * 40,
    `the end of ${expeditionId}`,
  );
  out.time = sim.time;
  return out;
}

describe('versunkenes_reich: story expeditions with bots', () => {
  for (const exp of DB.regions.get('versunkenes_reich').expeditions) {
    for (const [players, seed] of [
      [2, 21],
      [2, 77],
      [1, 5],
    ]) {
      it(`${exp.id}, ${players} player(s), seed ${seed}`, () => {
        const r = play(exp.id, players, seed);
        expect(r.success).toBe(true);
        expect(r.rooms.length).toBe(exp.layers + 2);
        expect(r.rooms[r.rooms.length - 1]).toBe(exp.finale);
        expect(r.warnings.filter((w) => !w.startsWith('loot table'))).toEqual([]);
        expect(r.repairs.filter((w) => !w.startsWith('repair'))).toEqual([]);
        expect(r.gaveUp).toEqual([]);
        expect(r.themes.every((t) => t.startsWith('vr_') || t.startsWith('arena'))).toBe(true);
        expect(r.events.some((e) => e.t === 'progress' && e.ev.p === 'kill' && e.ev.enemy === exp.finaleEnemy)).toBe(true);
      }, 120000);
    }
  }
});
