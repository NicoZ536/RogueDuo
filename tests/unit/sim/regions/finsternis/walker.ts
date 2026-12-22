/**
 * The expedition bots with the rules of the Finsternis: whoever is sentenced gets company, everybody fights his own
 * shadow, and in the last phase both stones are held. They do not smash crates; `behindCrates` tells whether that is
 * the only reason why something stayed where it was.
 */
import { Btn } from '../../../../../src/sim/api';
import type { GameSimImpl } from '../../../../../src/sim';
import { mechState } from '../../../../../src/sim/bosses/framework';
import { TEAM_ENEMY, type Actor } from '../../../../../src/sim/core/entities';
import { nharosOf } from '../../../../../src/sim/regions/finsternis/nharos_state';
import { segmentOf } from '../../../../../src/sim/regions/finsternis/nharos_gate';
import { fiRoom } from '../../../../../src/sim/regions/finsternis/room';
import { walkMask } from '../../../../../src/sim/world/validate';
import { Bots, DB } from '../../expedition/kit';

export class DuskWalkers extends Bots {
  /** The last cracks of the seal that were announced: x, y, direction, half length, half width, sim time they strike. */
  private readonly cracks: number[][] = [];
  private heard = 0;
  /** What a player sees on the ground: he walks out of corruption and off a golden crack. */
  protected override input(i: number, mx: number, my: number, buttons: number): void {
    const w = this.sim.world;
    const a = w.players[i]!.actor;
    for (; this.heard < this.events.length; this.heard++) {
      const e = this.events[this.heard];
      if (e.t === 'telegraph' && e.hostile && e.style === 'hazard' && e.shape.k === 'rect') this.cracks.push([e.x, e.y, e.dir, e.shape.len, e.shape.width / 2, w.time + e.dur]);
    }
    while (this.cracks.length > 0 && this.cracks[0][5] < w.time) this.cracks.shift();
    const foes = w.enemiesAlive > 0;
    for (const [x, y, dir, len, half] of foes ? this.cracks : []) {
      const along = (a.x - x) * Math.cos(dir) + (a.y - y) * Math.sin(dir);
      const lat = -(a.x - x) * Math.sin(dir) + (a.y - y) * Math.cos(dir);
      if (along < -0.5 || along > len + 0.5 || Math.abs(lat) > half + 0.6) continue;
      const side = lat >= 0 ? 1 : -1;
      return super.input(i, -Math.sin(dir) * side, Math.cos(dir) * side, buttons);
    }
    for (const h of foes ? w.hazards : []) {
      if (h.def.id !== 'hz_corruption_pool' || h.inst.r <= 0) continue;
      const dx = a.x - h.inst.x;
      const dy = a.y - h.inst.y;
      const d = Math.hypot(dx, dy) || 1;
      // now and then through it, or an enemy on the other side would stay there for good
      if (d > h.inst.r + 0.3 || this.tick % 480 < 90) continue;
      return super.input(i, dx / d, dy / d, buttons);
    }
    super.input(i, mx, my, buttons);
  }
  protected override fight(i: number, a: Actor, enemy: Actor): void {
    const w = this.sim.world;
    const mate = w.playerCount() > 1 ? w.players[1 - i]!.actor : null;
    const judge = w.actors.find((e) => e.alive && e.enemyDef?.id === 'fi_mb_seelenrichter');
    if (judge && mechState(judge, 'fi_fuersprache').step === 1) {
      const f = fiRoom(w);
      const to = mate ?? { x: f.echoX, y: f.echoY };
      this.moveTo(i, to.x, to.y, Btn.Attack, mate ? 1.8 : 1.2);
      return;
    }
    const s = nharosOf(w);
    if (s && s.phase === 4 && enemy.boss && w.getAlive(s.bossId)) return this.hold(i, a);
    const own = w.actors.find((e) => e.alive && e.team === TEAM_ENEMY && e.enemyDef?.id === 'fi_partnerschatten' && e.s2 === i);
    super.fight(i, a, own ?? enemy);
  }
  protected override nearestEnemy(a: Actor): Actor | null {
    const w = this.sim.world;
    const s = nharosOf(w);
    const boss = s && s.phase === 4 ? w.getAlive(s.bossId) : null;
    if (boss) {
      // the ones who press on only matter when they are near
      const e = super.nearestEnemy(a);
      return e && !e.boss && Math.hypot(e.x - a.x, e.y - a.y) < 2.5 && this.tick % 240 < 90 ? e : boss;
    }
    return super.nearestEnemy(a);
  }
  /** One stone each; alone the echo takes the other one and has to be relieved. */
  private hold(i: number, a: Actor): void {
    const w = this.sim.world;
    const s = nharosOf(w)!;
    const c = w.layout.tags.center;
    const out = Math.atan2(a.y - c.y, a.x - c.x);
    if (s.floorT >= 0) return this.input(i, 0, 0, 0);
    if (s.callWarn > 0 || s.callT > 0) return this.input(i, Math.cos(out), Math.sin(out), 0);
    const near = Math.cos(out) < 0 ? 0 : 1;
    const k = w.playerCount() > 1 ? i : s.echoUntil[0] > w.time ? 1 : s.echoUntil[1] > w.time ? 0 : near;
    const it = w.interactables.find((q) => q.active && q.tag === (k === 0 ? 'rune1' : 'rune2'));
    if (!it) return this.input(i, 0, 0, 0);
    if (Math.hypot(it.x - a.x, it.y - a.y) <= it.def.range + it.def.radius) return this.input(i, 0, 0, Btn.Interact);
    const goal = Math.atan2(it.y - c.y, it.x - c.x);
    let turn = Math.atan2(Math.sin(goal - out), Math.cos(goal - out));
    for (let q = 0.2; q < Math.abs(turn); q += 0.2) if (s.deadSegments.includes(segmentOf(out + Math.sign(turn) * q))) turn = -turn;
    const to = Math.abs(turn) < 0.3 ? goal : out + Math.sign(turn) * 0.3;
    const x = c.x + Math.cos(to) * 19.6 - a.x;
    const y = c.y + Math.sin(to) * 19.6 - a.y;
    const d = Math.hypot(x, y) || 1;
    this.input(i, x / d, y / d, 0);
  }
}

/** Is the place connected to the player once everything breakable is gone? */
export function behindCrates(sim: GameSimImpl, what: string): boolean {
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
