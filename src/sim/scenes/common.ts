/** Helpers shared by scenes: room loading, run summaries, simple drops, modifier activation. */
import { DB } from '../../data/registry';
import type { ExpeditionSetup, RoomLayout, RunSummary } from '../api';
import { PickupKind } from '../api';
import { TE, fireTriggersAll } from '../combat/triggers';
import type { Actor } from '../core/entities';
import type { World } from '../core/world';
import { resetSynergies } from '../coop/synergy';
import { getModifierScript } from '../enemies/modifiers';
import { dropPickup } from '../interact';
import { recompilePlayer, resetPlayerForRoom, resetPlayerForRun } from '../players/player';
import { initHazards } from '../world/hazards';
import { resetTiles } from '../world/tiles';

/** Install a layout: entities cleared, hazards initialised, players placed and reset for the room. */
export function loadRoom(w: World, layout: RoomLayout, fireRoomStart = true): void {
  w.setLayout(layout);
  initHazards(w);
  resetTiles(w);
  for (let i = 0; i < 2; i++) {
    const p = w.players[i];
    if (p) resetPlayerForRoom(w, p);
  }
  for (const f of w.nav.toPlayer) f.cell = -1;
  for (const m of w.modifiers) m.script?.onRoomStart?.(w, m.def);
  if (fireRoomStart) fireTriggersAll(w, TE.onRoomStart);
}

/** Reset the shared run state when a scene starts. */
export function beginScene(w: World, rules: Partial<World['rules']>): void {
  w.time = 0;
  w.rules.downed = rules.downed ?? 'auto';
  w.rules.aiEnabled = rules.aiEnabled ?? true;
  w.rules.combat = rules.combat ?? true;
  w.rules.godmode = rules.godmode ?? false;
  w.rules.loadoutChange = rules.loadoutChange ?? true;
  w.soulEnergy = 0;
  w.reviveTokens = 0;
  w.lastSparkUsed = false;
  w.soloSparks = 1;
  w.modifiers = [];
  w.enemyLevel = 1;
  w.ngPlus = false;
  w.difficultyId = 'wanderer';
  const c = w.counters;
  c.kills = c.elites = c.synergies = c.rooms = c.gold = c.xp = c.soulShards = 0;
  c.materials = {};
  c.bossKilled = null;
  resetSynergies(w);
  const r = w.run;
  r.phase = 'idle';
  r.expedition = null;
  r.objective = '';
  r.wave = 0;
  r.waves = 0;
  r.enemiesLeft = 0;
  r.soulEnergy = 0;
  r.boss = null;
  r.votes[0] = r.votes[1] = -1;
  r.ready[0] = r.ready[1] = false;
  r.dialog = null;
  r.cutscene = null;
  r.event = null;
  r.shop = null;
  r.boonChoice[0] = r.boonChoice[1] = null;
  r.challenge = null;
  r.summary = null;
  r.training = null;
  r.rev++;
}

/** Activate expedition modifiers (unknown ids are skipped) and recompile the players' builds. */
export function setModifiers(w: World, ids: readonly string[]): void {
  w.modifiers = [];
  for (const id of ids) {
    const def = DB.modifiers.find(id);
    if (!def) continue;
    const script = def.script ? (getModifierScript(def.script) ?? null) : null;
    w.modifiers.push({ def, script });
  }
  for (let i = 0; i < 2; i++) {
    const p = w.players[i];
    if (p) recompilePlayer(w, p);
  }
  for (const m of w.modifiers) m.script?.onStart?.(w, m.def);
}

/** Reset every player for a fresh run (hp, resources, potions, cooldowns, boons). */
export function resetPlayersForRun(w: World, clearBoons: boolean): void {
  for (let i = 0; i < 2; i++) {
    const p = w.players[i];
    if (!p) continue;
    if (clearBoons) {
      p.boons = {};
      recompilePlayer(w, p);
    }
    resetPlayerForRun(w, p);
  }
}

/** Reward multiplier of a setup: 1 + Σ modifier risk. */
export function rewardMultiplier(modifierIds: readonly string[]): number {
  let m = 1;
  for (const id of modifierIds) m += DB.modifiers.find(id)?.risk ?? 0;
  return m;
}

export function buildSummary(w: World, setup: ExpeditionSetup, success: boolean, duration: number): RunSummary {
  const players: RunSummary['players'] = [];
  for (let i = 0; i < 2; i++) {
    const p = w.players[i];
    if (!p) continue;
    let top = '';
    let best = 0;
    for (const [id, dmg] of p.abilityDmg) {
      if (dmg > best) {
        best = dmg;
        top = id;
      }
    }
    players.push({ name: p.loadout.name, classId: p.loadout.classId, damage: Math.round(p.dmgDone), healing: Math.round(p.healDone), downs: p.downs, revives: p.revives, topAbility: top });
  }
  const c = w.counters;
  return {
    success,
    regionId: setup.regionId,
    expeditionId: setup.expeditionId,
    difficulty: setup.difficulty,
    modifiers: w.run.expedition ? w.run.expedition.modifiers.slice() : setup.modifiers.slice(),
    duration,
    rooms: c.rooms,
    kills: c.kills,
    elites: c.elites,
    bossKilled: c.bossKilled,
    synergies: c.synergies,
    players,
    loot: [],
    gold: c.gold,
    xp: c.xp,
    soulShards: c.soulShards,
    materials: { ...c.materials },
    rewardMul: w.run.expedition ? w.run.expedition.rewardMul : 1,
    quests: [],
    newLore: [],
  };
}

/** Minimal enemy drops for scenes without a loot system: gold, health / soul orbs. */
export function basicDrops(w: World, a: Actor): void {
  const rng = w.rng.loot;
  const mult = a.boss ? 12 : a.miniboss ? 6 : a.elite ? 3 : 1;
  if (rng.next() < 0.55 || mult > 1) dropPickup(w, PickupKind.Gold, Math.round((3 + a.level * 1.5) * mult * rng.range(0.7, 1.3)), a.x, a.y);
  if (rng.next() < (mult > 1 ? 0.6 : 0.1)) dropPickup(w, PickupKind.HealthOrb, 0, a.x, a.y);
  if (rng.next() < (mult > 1 ? 0.4 : 0.04)) dropPickup(w, PickupKind.SoulOrb, 0, a.x, a.y);
}
