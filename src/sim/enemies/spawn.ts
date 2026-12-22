/** Enemy spawning: scaling, elite affixes, expedition modifiers, AI binding. */
import { DB, isBossDef } from '../../data/registry';
import { ANIM_IDS, type BossDef, type EnemyDef } from '../../data/types';
import { DAMAGE_TYPES, STATUS_IDS } from '../../shared/ids';
import { EntFlag, EntKind } from '../api';
import { refreshStats } from '../combat/status';
import { findFreeSpot } from '../core/collision';
import { TEAM_ENEMY, type Actor } from '../core/entities';
import { S, S_RES0 } from '../core/stats';
import type { World } from '../core/world';
import { aiInit, getAiArchetype } from './ai';
import { getEliteAffixScript } from './elite';
import { getEnemyScript } from './scripts';
import { SUMMON_XP_MUL, enemyArmorLevelMul, enemyLevelFor, scaledEnemyDamage, scaledEnemyHp, scaledEnemyXp } from './scaling';

export interface SpawnOpts {
  /** Enemy level before the difficulty bonus (default: world.enemyLevel). */
  level?: number;
  elite?: boolean;
  /** EliteAffixDef ids (implies elite). */
  affixes?: string[];
  /** Seconds the enemy is untargetable and passive after spawning (default 0.4, docs/GAME_FEEL.md §3). */
  spawnDelay?: number;
  how?: 'fade' | 'burrow' | 'portal' | 'drop' | 'summon' | 'instant';
  /** Does not count as an enemy to clear (dummies, decorative critters). */
  passive?: boolean;
  noAi?: boolean;
  /** Extra hp / damage multipliers (summoned adds, scripted encounters). */
  hpMul?: number;
  dmgMul?: number;
  /**
   * Entity id of the summoning enemy (negative: a summon whose caller is gone). Summons leave no spoils when they
   * die; their experience is set by the caller (`summonSpoils`).
   */
  spawnedBy?: number;
}

const ANIM_SPAWN = ANIM_IDS.indexOf('spawn');
const warned = new Set<string>();
const seenCodex = new WeakMap<World, Set<string>>();

/**
 * Experience of a freshly summoned enemy: a share of its own, and all summons of one summoner together never more
 * than the summoner itself is worth (docs/regions/abgrund.md E-10).
 */
export function summonSpoils(summoner: Actor, add: Actor, share = SUMMON_XP_MUL): void {
  const left = Math.max(0, summoner.xp - summoner.broodXp);
  add.xp = Math.min(left, Math.round(add.xp * share));
  summoner.broodXp += add.xp;
}

/** Spawn an enemy by EnemyDef id. Returns null (with a console warning) for unknown ids. */
export function spawnEnemy(w: World, defId: string, x: number, y: number, opts?: SpawnOpts): Actor | null {
  const def = DB.enemies.find(defId) as EnemyDef | BossDef | undefined;
  if (!def) {
    if (!warned.has(defId)) {
      warned.add(defId);
      console.warn(`[sim] spawnEnemy: unknown enemy "${defId}"`);
    }
    return null;
  }
  const diff = DB.difficulties.find(w.difficultyId) ?? null;
  const level = enemyLevelFor(opts?.level ?? w.enemyLevel, diff);
  const affixIds = opts?.affixes;
  const elite = !!opts?.elite || (!!affixIds && affixIds.length > 0);
  const players = Math.max(1, w.playerCount());

  const e = w.spawnActor(EntKind.Enemy, TEAM_ENEMY);
  e.enemyDef = def;
  e.defIndex = DB.enemies.index(def.id);
  e.level = level;
  e.radius = def.radius;
  e.scale = 1;
  e.flying = !!def.flying;
  e.baseSpeed = def.speed;
  e.elite = elite;
  e.boss = def.category === 'boss';
  e.miniboss = def.category === 'miniboss';
  e.kbFactor = e.boss ? 0 : e.miniboss || def.category === 'brute' ? 0.3 : def.category === 'turret' || def.speed <= 0 ? 0 : def.category === 'armored' ? 0.6 : 1;
  e.passive = !!opts?.passive;
  e.noAi = !!opts?.noAi;
  e.spawnedBy = opts?.spawnedBy ?? 0;
  e.flags = (elite ? EntFlag.Elite : 0) | (e.boss ? EntFlag.Boss : 0) | (e.miniboss ? EntFlag.Miniboss : 0);

  let hp = scaledEnemyHp(def, level, diff, players, elite) * (opts?.hpMul ?? 1);
  let dmg = scaledEnemyDamage(def, level, diff, elite) * (opts?.dmgMul ?? 1);
  let speedMul = 1;
  const b = e.base;
  b.base(S.armor, def.armor * enemyArmorLevelMul(level));
  b.base(S.critChance, 0);
  if (def.resist) for (let t = 0; t < DAMAGE_TYPES.length; t++) b.base(S_RES0 + t, def.resist[DAMAGE_TYPES[t]] ?? 0);
  b.base(S.ccResist, def.ccResist ?? (e.boss ? 0.6 : e.miniboss ? 0.4 : elite ? 0.2 : 0));
  if (def.statusImmune) for (const s of def.statusImmune) e.statusImmuneMask |= 1 << STATUS_IDS.indexOf(s);

  // region-wide enemy mods
  const region = def.region !== 'any' ? DB.regions.find(def.region) : undefined;
  if (region && region.enemyMods) b.applyMods(region.enemyMods);
  // expedition modifiers
  for (let i = 0; i < w.modifiers.length; i++) {
    const m = w.modifiers[i].def;
    if (m.enemyStats) b.applyMods(m.enemyStats);
    hp *= m.enemyHpMul ?? 1;
    dmg *= m.enemyDmgMul ?? 1;
    speedMul *= m.enemySpeedMul ?? 1;
  }
  // elite affixes
  if (affixIds) {
    for (const id of affixIds) {
      const ad = DB.eliteAffixes.find(id);
      if (!ad) continue;
      const idx = DB.eliteAffixes.index(id);
      if (idx < 31) e.affixMask |= 1 << idx;
      if (ad.stats) b.applyMods(ad.stats);
      hp *= ad.hpMul ?? 1;
      dmg *= ad.dmgMul ?? 1;
      speedMul *= ad.speedMul ?? 1;
      const impl = ad.script ? getEliteAffixScript(ad.script) : undefined;
      if (impl) e.affixes.push(impl);
    }
  }
  b.base(S.maxHp, Math.max(1, Math.round(hp)));
  b.base(S.weaponDamage, dmg);
  e.baseSpeed = def.speed * speedMul;
  e.xp = scaledEnemyXp(def, level, diff, elite);
  refreshStats(e);
  e.hp = e.maxHp;

  const spot = findFreeSpot(w, x, y, e.radius, 6, e.flying);
  e.x = spot.x;
  e.y = spot.y;
  const ai = e.ai!;
  ai.reset();
  ai.arch = getAiArchetype(def.ai.archetype) ?? null;
  if (!ai.arch) {
    const key = `arch:${def.ai.archetype}`;
    if (!warned.has(key)) {
      warned.add(key);
      console.warn(`[sim] no AI archetype "${def.ai.archetype}" registered (enemy ${def.id}) — using "chaser"`);
    }
    ai.arch = getAiArchetype('chaser') ?? null;
  }
  ai.spawnT = opts?.spawnDelay ?? 0.4;
  if (ai.spawnT > 0) e.targetable = false;
  ai.gcd = 0.3 + w.rng.ai.next() * 0.6;
  ai.strafe = w.rng.ai.next() < 0.5 ? -1 : 1;
  if (isBossDef(def)) ai.phase = -1;
  // face the nearest player
  const p = w.nearestTarget(e.x, e.y, 80, 0);
  if (p) e.facing = Math.atan2(p.y - e.y, p.x - e.x);
  e.anim = ANIM_SPAWN;
  e.animSeq = 1;
  e.animDur = ai.spawnT;
  e.animT = ai.spawnT;
  w.emit({ t: 'spawn', ent: e.id, how: opts?.how ?? 'fade' });
  let seen = seenCodex.get(w);
  if (!seen) {
    seen = new Set();
    seenCodex.set(w, seen);
  }
  if (!seen.has(def.id) && !e.passive) {
    seen.add(def.id);
    w.emit({ t: 'progress', ev: { p: 'codex', enemy: def.id } });
  }
  if (affixIds) {
    // by id, not by position in e.affixes: affixes without a script have no entry there
    for (const id of affixIds) {
      const ad = DB.eliteAffixes.find(id);
      if (ad && ad.script) getEliteAffixScript(ad.script)?.onSpawn?.(w, e, ad);
    }
  }
  // behaviour script of this very enemy (enemies/scripts.ts)
  const own = getEnemyScript(def.id);
  if (own) {
    e.affixes.push(own);
    own.onSpawn?.(w, e);
  }
  for (let i = 0; i < w.modifiers.length; i++) w.modifiers[i].script?.onEnemySpawn?.(w, w.modifiers[i].def, e);
  aiInit(w, e);
  if (!e.passive) {
    w.enemiesAlive++;
    w.run.enemiesLeft = w.enemiesAlive;
    w.run.rev++;
  }
  return e;
}
