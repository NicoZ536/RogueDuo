/**
 * Stage of the fairness test: every boss and warden of the seven regions in its real arena against heroes that cannot
 * die. The heroes read nothing but the ground: they trust the drawn warnings and step just outside of them, so whatever
 * lands beyond its warning hits them. Between two warnings they fight, circle, run or stand still (fixed seeds).
 */
import '../../../../src/data/content';
import { DB, finalizeRegistry } from '../../../../src/data/registry';
import type { BossDef } from '../../../../src/data/types';
import type { ClassId } from '../../../../src/shared/ids';
import { Btn, type RoomLayout } from '../../../../src/sim/api';
import type { GameSimImpl } from '../../../../src/sim';
import type { Actor } from '../../../../src/sim/core/entities';
import { moveActor } from '../../../../src/sim/core/collision';
import { circleBlocked } from '../../../../src/sim/movement';
import { generateRoom } from '../../../../src/sim/world/roomgen';
import { Rng } from '../../../../src/shared/rng';
import { loadout } from '../helpers';
import { mkRoom, openRoom, spawn, sturdy } from '../ai/kit';
import { Ledger, type Hit } from './ledger';

finalizeRegistry();
export { DB };

export const REGIONS = ['fluesterwald', 'aschelande', 'versunkenes_reich', 'frostkrone', 'vergessene_wueste', 'abgrund', 'finsternis'] as const;

/** Every boss and warden with the region it guards. */
export const FOES: { id: string; region: string }[] = REGIONS.flatMap((region) =>
  DB.enemies
    .all()
    .filter((d) => d.region === region && (d.category === 'boss' || d.category === 'miniboss') && 'phases' in d)
    .map((d) => ({ id: d.id, region })),
);

/** The rank and file: everybody else who fights. */
export const FOLK: { id: string; region: string }[] = REGIONS.flatMap((region) =>
  DB.enemies
    .all()
    .filter((d) => d.region === region && d.category !== 'boss' && d.category !== 'miniboss' && d.attacks.length > 0)
    .map((d) => ({ id: d.id, region })),
);

export function arenaOf(id: string, seed: number): RoomLayout {
  const def = DB.enemies.get(id) as BossDef;
  if (!def.phases) return openRoom(34, 26);
  return generateRoom({ scene: def.region as never, region: DB.regions.get(def.region), roomType: def.category === 'boss' ? 'boss' : 'miniboss', roomId: 1, exits: 1, seed, arena: def.arena });
}

const REACTION = 0.2;
const STAND = 0.65;

/** Trusts the drawing: stays out of every warning by a step, and wanders in between. */
export class Hero {
  private seq = 0;
  private mode = 0;
  private until = 0;
  private side = 1;
  constructor(
    private readonly sim: GameSimImpl,
    private readonly ledger: Ledger,
    private readonly player: number,
    private readonly rng: Rng,
  ) {}

  private hot(x: number, y: number): boolean {
    const now = this.sim.world.time;
    for (const q of this.ledger.live()) if (q.hostile && now <= q.to && now >= q.from + REACTION && this.ledger.covers(q, x, y, STAND)) return true;
    return false;
  }
  tick(boss: Actor): void {
    const w = this.sim.world;
    const p = w.players[this.player]!;
    const a = p.actor;
    const now = w.time;
    if (now >= this.until) {
      this.mode = this.rng.int(0, 5);
      this.until = now + 1 + this.rng.next() * 2;
      this.side = this.rng.next() < 0.5 ? -1 : 1;
    }
    const dx = boss.x - a.x;
    const dy = boss.y - a.y;
    const d = Math.hypot(dx, dy) || 1;
    const gap = d - boss.radius - a.radius;
    let mx = 0;
    let my = 0;
    let buttons = 0;
    const near = this.mode <= 2 ? 1 : this.mode === 3 ? 5 : 9;
    if (this.mode !== 5) {
      if (gap > near + 0.6) (mx = dx / d), (my = dy / d);
      else if (gap < near - 0.8) (mx = -dx / d), (my = -dy / d);
      else if (this.mode !== 0) (mx = (-dy / d) * this.side), (my = (dx / d) * this.side);
    }
    if (gap < 2.5) buttons |= Btn.Attack;
    if (this.hot(a.x, a.y)) {
      let best = Infinity;
      for (let k = 0; k < 12; k++) {
        const cx = Math.cos((k / 12) * Math.PI * 2);
        const cy = Math.sin((k / 12) * Math.PI * 2);
        for (let s = 0.4; s <= 8 && s < best; s += 0.4) {
          if (circleBlocked(w.layout, a.x + cx * s, a.y + cy * s, a.radius, false)) break;
          if (this.hot(a.x + cx * s, a.y + cy * s)) continue;
          best = s;
          mx = cx;
          my = cy;
        }
      }
      buttons = 0;
    } else if ((mx !== 0 || my !== 0) && this.hot(a.x + mx * 0.3, a.y + my * 0.3)) mx = my = 0;
    // struggles free of grabs and prisons
    if (w.tick % 30 < 15) buttons |= Btn.Interact;
    this.sim.setInput(this.player, { seq: ++this.seq, mx, my, buttons, ax: 0, ay: 0 });
  }
}

export interface Bout {
  foe: string;
  team: readonly ClassId[];
  difficulty: string;
  ngPlus: boolean;
  seed: number;
  seconds: number;
  /**
   * Metres per second by which the foe is shoved about while it announces an attack, as a raft, a current, a blow or a
   * pull would do it: its warnings have to come along.
   */
  drift?: number;
}
export interface BoutResult {
  hits: Hit[];
  /** Attacks that were started, and those the boss may use at this difficulty. */
  used: Set<string>;
  phases: number;
  ledger: Ledger;
}
export function nameOf(b: Bout): string {
  return `${b.foe}, ${b.difficulty}${b.ngPlus ? ' NG+' : ''}, ${b.team.length > 1 ? 'duo' : `solo ${b.team[0]}`}, seed ${b.seed}`;
}

/** Whatever was shown least comes first: ready attacks that were already seen more often wait for the others. */
function favour(boss: Actor, def: BossDef, count: number[]): void {
  const ai = boss.ai!;
  if (ai.state !== 0 || (def.phases && ai.phase < 0)) return;
  const mine = def.phases ? def.phases[ai.phase].attacks : def.attacks.map((a) => a.id);
  let least = Infinity;
  for (let k = 0; k < count.length; k++) if ((def.attacks[k].weight ?? 1) > 0 && mine.includes(def.attacks[k].id)) least = Math.min(least, count[k]);
  for (let k = 0; k < count.length; k++) {
    if ((def.attacks[k].weight ?? 1) <= 0) continue;
    if (count[k] <= least) ai.cds[k] = Math.min(ai.cds[k], 0.4);
    else if (count[k] > least + 1 && ai.age % 12 < 8) ai.cds[k] = Math.max(ai.cds[k], 0.2);
  }
}

/** One bout: every phase gets the same time (its health sinks from one threshold to the next). */
export function bout(b: Bout): BoutResult {
  const def = DB.enemies.get(b.foe) as BossDef;
  const layout = arenaOf(b.foe, b.seed);
  const level = 30;
  const sim = mkRoom(b.team.map((c) => loadout(c, { level })), layout, { level, seed: b.seed, difficulty: b.difficulty, ngPlus: b.ngPlus, downed: 'auto' });
  const w = sim.world;
  b.team.forEach((_, i) => sturdy(sim, i));
  const at = layout.tags.boss ?? { x: layout.w / 2, y: layout.h / 2 };
  const boss = spawn(w, b.foe, at.x, at.y);
  const ledger = new Ledger(sim);
  const rng = new Rng(b.seed * 7919 + b.team.length);
  const heroes = b.team.map((_, i) => new Hero(sim, ledger, i, rng));
  const used = new Set<string>();
  const count = def.attacks.map(() => 0);
  let last = -1;
  let phases = 0;
  let sealed = 0;
  const steps = Math.round(b.seconds * 60);
  const stages = def.phases ?? [{ hpBelow: 1 }];
  const share = steps / stages.length;
  let push = 0;
  for (let i = 0; i < steps && boss.alive; i++) {
    for (const h of heroes) h.tick(boss);
    for (const p of w.players) if (p) p.actor.hp = p.actor.maxHp;
    const ph = Math.min(stages.length - 1, Math.floor(i / share));
    const top = stages[ph].hpBelow;
    const low = stages[ph + 1]?.hpBelow ?? 0;
    boss.hp = boss.maxHp * Math.max(0.02, top - (top - low) * 0.9 * (i / share - ph) - 1e-3);
    // seals and shields that ask for a special deed (plates, runes, levers) open by themselves after a while
    sealed = boss.invulnT > 0 ? sealed + 1 : 0;
    if (sealed > 420) boss.invulnT = sealed = 0;
    favour(boss, def, count);
    if (boss.ai!.state !== 1) push = Math.floor(w.tick / 40) * 2.4;
    else if (b.drift) moveActor(w, boss, (Math.cos(push) * b.drift) / 60, (Math.sin(push) * b.drift) / 60);
    sim.step();
    ledger.feed();
    const ai = boss.ai!;
    phases = Math.max(phases, ai.phase + 1);
    if (ai.state === 1 && ai.atkIdx >= 0 && ai.atkIdx !== last) {
      used.add(def.attacks[ai.atkIdx].id);
      count[ai.atkIdx]++;
    }
    last = ai.state === 1 ? ai.atkIdx : -1;
  }
  return { hits: ledger.hits, used, phases, ledger };
}
