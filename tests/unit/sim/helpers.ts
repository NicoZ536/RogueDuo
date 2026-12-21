/** Shared test helpers: registers the core / class / co-op content (only these areas) and builds sims. */
import '../../../src/data/content/core';
import '../../../src/data/content/classes';
import '../../../src/data/content/coop';
import { DB, finalizeRegistry } from '../../../src/data/registry';
import type { ItemInstance } from '../../../src/data/types';
import type { ClassId } from '../../../src/shared/ids';
import { Btn, type CampaignView, type LootService, type PlayerLoadout, type SimEvent } from '../../../src/sim/api';
import { GameSimImpl } from '../../../src/sim';
import type { Actor } from '../../../src/sim/core/entities';
import type { World } from '../../../src/sim/core/world';
import { spawnEnemy, type SpawnOpts } from '../../../src/sim/enemies/spawn';

finalizeRegistry();

export { DB, Btn };

export function campaign(over?: Partial<CampaignView>): CampaignView {
  return { flags: [], hubLevels: {}, coopTalents: {}, lore: [], seenEvents: [], ngPlusLevel: 0, ...over };
}

/** Co-op talent ranks that unlock every soul act (SoulActDef.unlockNode). */
export function soulActUnlocks(): Record<string, number> {
  const out: Record<string, number> = {};
  for (const d of DB.soulActs.all()) if (d.unlockNode) out[d.unlockNode] = 1;
  return out;
}

export function loadout(classId: ClassId = 'vernichter', over?: Partial<PlayerLoadout>): PlayerLoadout {
  const cls = DB.classes.get(classId);
  return {
    name: classId === 'vernichter' ? 'Tester' : 'Testerin',
    classId,
    level: 10,
    soulRank: 1,
    talents: {},
    skills: [...cls.starterSkills] as [string, string, string],
    ultimate: cls.specs[0].ultimate,
    items: [],
    soulAct: 'seelenstoss',
    potion: 'none',
    elixirs: [],
    cosmetics: {},
    ...over,
  };
}

let uid = 0;
export function item(base: string, over?: Partial<ItemInstance>): ItemInstance {
  return { uid: `t${++uid}`, base, rarity: 'rare', ilvl: 10, implicit: [], affixes: [], upgrade: 0, ...over };
}

export const lootStub: LootService = {
  rollItem: (_rng, opts) => item('test_base', { ilvl: opts.ilvl }),
  rollArtifact: (_rng, opts) => item('test_artifact_base', { ilvl: opts.ilvl, artifact: opts.id }),
  price: () => 10,
};

export function mkSim(players: PlayerLoadout[] = [loadout()], seed = 1234, camp: CampaignView = campaign()): GameSimImpl {
  return new GameSimImpl({ seed, players, campaign: camp, loot: lootStub });
}

/** Sim in the training hall with the default dummies removed and enemy AI off: a clean lab. */
export function mkLab(players: PlayerLoadout[] = [loadout()], seed = 1234, camp: CampaignView = campaign()): GameSimImpl {
  const sim = mkSim(players, seed, camp);
  sim.enterTraining();
  sim.command(0, { c: 'training', action: 'clear' });
  sim.command(0, { c: 'training', action: 'toggleAi' });
  return sim;
}

export function stepN(sim: GameSimImpl, n: number): void {
  for (let i = 0; i < n; i++) sim.step();
}
export function stepSec(sim: GameSimImpl, seconds: number): void {
  stepN(sim, Math.round(seconds * 60));
}

let seq = 0;
export function setInput(sim: GameSimImpl, player: number, mx = 0, my = 0, buttons = 0, ax = 0, ay = 0): void {
  sim.setInput(player, { seq: ++seq, mx, my, buttons, ax, ay });
}

export function drain(sim: GameSimImpl): SimEvent[] {
  const out: SimEvent[] = [];
  sim.drainEvents(out);
  return out;
}

/** Spawn a passive, brainless enemy at a position (hp scaled as usual). */
export function target(w: World, x: number, y: number, defId = 'core_husk', opts?: SpawnOpts): Actor {
  const e = spawnEnemy(w, defId, x, y, { spawnDelay: 0, noAi: true, ...opts });
  if (!e) throw new Error(`unknown enemy ${defId}`);
  w.hash.rebuild(w.actors);
  return e;
}

/** Place the player and face +x. */
export function place(sim: GameSimImpl, player: number, x: number, y: number, facing = 0): Actor {
  const a = sim.world.players[player]!.actor;
  a.x = x;
  a.y = y;
  a.vx = a.vy = 0;
  a.facing = facing;
  sim.world.hash.rebuild(sim.world.actors);
  return a;
}

/** Hash of the essential simulation state (positions, hp, statuses, timers) for determinism checks. */
export function stateHash(sim: GameSimImpl): string {
  const w = sim.world;
  let h = 0x811c9dc5;
  const mix = (v: number): void => {
    const n = Math.round(v * 1000) | 0;
    h ^= n & 0xff;
    h = Math.imul(h, 0x01000193);
    h ^= (n >>> 8) & 0xff;
    h = Math.imul(h, 0x01000193);
    h ^= (n >>> 16) & 0xff;
    h = Math.imul(h, 0x01000193);
    h ^= (n >>> 24) & 0xff;
    h = Math.imul(h, 0x01000193);
  };
  mix(w.tick);
  mix(w.soulEnergy);
  for (const a of w.actors) {
    mix(a.id);
    mix(a.x);
    mix(a.y);
    mix(a.hp);
    mix(a.shield);
    mix(a.statusMask);
    mix(a.facing);
  }
  for (const p of w.projectiles) {
    mix(p.id);
    mix(p.x);
    mix(p.y);
  }
  for (const z of w.zones) {
    mix(z.id);
    mix(z.x);
    mix(z.life);
  }
  for (const p of w.players) {
    if (!p) continue;
    mix(p.resource);
    mix(p.ultCharge);
    mix(p.dmgDone);
    for (const s of p.slots) mix(s.cd);
  }
  mix(w.counters.kills);
  return (h >>> 0).toString(16);
}
