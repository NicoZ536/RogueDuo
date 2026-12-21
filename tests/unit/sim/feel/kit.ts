/**
 * Kit for the game-feel tests: full content, starter characters exactly like a new save (common weapon + armour) and
 * a simple melee / ranged bot that plays through the public GameSim surface (inputs and cast commands only).
 */
import '../../../../src/data';
import { DB, finalizeRegistry } from '../../../../src/data/registry';
import { createProfile, buildLoadout, ensureCharacter } from '../../../../src/meta/profile';
import { generateItem } from '../../../../src/meta/loot';
import { Rng } from '../../../../src/shared/rng';
import type { ClassId, WeaponFamilyId } from '../../../../src/shared/ids';
import { Btn, type PlayerLoadout, type SimEvent } from '../../../../src/sim/api';
import type { GameSimImpl } from '../../../../src/sim';
import type { Actor } from '../../../../src/sim/core/entities';
import { spawnEnemy, type SpawnOpts } from '../../../../src/sim/enemies/spawn';
import { mkSim } from '../helpers';

finalizeRegistry();

/** Loadout of a character that levelled up normally: common weapon of its level, starter armour, no talents. */
export function starter(classId: ClassId, level: number, family?: WeaponFamilyId): PlayerLoadout {
  const p = createProfile('Test');
  const ch = ensureCharacter(p, classId, new Rng(7));
  ch.level = level;
  const cur = ch.equipment.weapon;
  const base = family ? DB.itemBases.all().find((b) => b.kind === 'weapon' && b.weaponFamily === family && (b.minIlvl ?? 1) <= level) : cur ? DB.itemBases.find(cur.base) : undefined;
  if (base) ch.equipment.weapon = generateItem(new Rng(11), { classId, ilvl: level, rarity: 'common', base: base.id });
  return buildLoadout(p, classId);
}

/** Training hall without dummies; enemy brains run, players take no damage. */
export function arena(players: PlayerLoadout[], seed = 1234): GameSimImpl {
  const sim = mkSim(players, seed);
  sim.enterTraining();
  sim.command(0, { c: 'training', action: 'clear' });
  sim.world.rules.godmode = true;
  sim.world.rules.aiEnabled = true;
  sim.world.enemyLevel = players[0]!.level;
  return sim;
}

export function spawn(sim: GameSimImpl, id: string, x: number, y: number, opts?: SpawnOpts): Actor {
  const e = spawnEnemy(sim.world, id, x, y, { spawnDelay: 0, ...opts });
  if (!e) throw new Error(`unknown enemy ${id}`);
  sim.world.hash.rebuild(sim.world.actors);
  return e;
}

let seq = 0;
export interface BotOpts {
  /** Use the skills as soon as they are ready. */
  skills?: boolean;
  /** Preferred distance to the target (centre). */
  dist?: number;
}

/** One tick of a player who runs at the nearest enemy, holds the attack button and uses skills when ready. */
export function botTick(sim: GameSimImpl, player: number, o: BotOpts = {}): void {
  const w = sim.world;
  const p = w.players[player]!;
  const a = p.actor;
  const t = w.nearestTarget(a.x, a.y, 60, 1);
  const melee = p.slots[0]!.ab!.tags.includes('melee');
  const want = o.dist ?? (melee ? p.slots[0]!.ab!.range * 0.7 + a.radius : 6);
  let mx = 0;
  let my = 0;
  let buttons = 0;
  if (t) {
    const dx = t.x - a.x;
    const dy = t.y - a.y;
    const d = Math.sqrt(dx * dx + dy * dy) || 1;
    const gap = d - t.radius;
    if (gap > want) {
      mx = dx / d;
      my = dy / d;
    } else if (!melee && gap < want - 2.5) {
      mx = -dx / d;
      my = -dy / d;
    }
    if (gap < (melee ? p.slots[0]!.ab!.range + 0.9 : 9.5)) buttons = Btn.Attack;
    if (o.skills && gap < want + 1.5) for (let s = 1; s <= 3; s++) if (sim.hud(player).slots[s]!.usable) sim.command(player, { c: 'cast', slot: s });
  }
  sim.setInput(player, { seq: ++seq, mx, my, buttons, ax: 0, ay: 0 });
}

export interface KillStats {
  /** Seconds from the first hit to the death of the last enemy (-1 = not killed in time). */
  ttk: number;
  /** Seconds from the start (bot 6 m away) to the last death. */
  total: number;
  /** Direct player hits that landed (all enemies). */
  hits: number;
  /** Attacks the enemies got off (cast → hit moment), damage events on players or shots. */
  events: SimEvent[];
}

/** Let the bots fight until every enemy is dead. */
export function fight(sim: GameSimImpl, o: BotOpts = {}, maxSec = 120): KillStats {
  const w = sim.world;
  const out: KillStats = { ttk: -1, total: -1, hits: 0, events: [] };
  const buf: SimEvent[] = [];
  sim.drainEvents(buf);
  let first = -1;
  const t0 = w.tick;
  for (let i = 0; i < maxSec * 60; i++) {
    for (let k = 0; k < 2; k++) if (w.players[k]) botTick(sim, k, o);
    sim.step();
    buf.length = 0;
    sim.drainEvents(buf);
    for (const e of buf) {
      out.events.push(e);
      if (e.t !== 'damage' || e.dot) continue;
      const src = w.getActor(e.source);
      if (!src || src.team !== 0) continue;
      out.hits++;
      if (first < 0) first = w.tick;
    }
    if (!w.actors.some((a) => a.alive && a.team === 1)) {
      out.ttk = (w.tick - first) / 60;
      out.total = (w.tick - t0) / 60;
      break;
    }
  }
  return out;
}
