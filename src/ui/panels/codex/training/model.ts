/** Training hall view models (pure): where the session is, what the building level allows, who can be summoned. */
import type { GameClient } from '@/app/api';
import { DB } from '@/data/registry';
import type { BossDef, EnemyDef } from '@/data/types';
import { FEATURE } from '@/meta';
import type { CampaignState, Profile } from '@/save/schema';
import { featureOpen, featureRequirement } from '../shared/building';
import { WORLD_KEY, isRegionId, regionIcon, regionName, regionOrder, type GroupKey } from '../shared/names';
import { enemyTier, type EnemyTier } from '../library/model';

/** Argument of the training 'spawn' command for another target dummy. */
export const DUMMY_ARG = 'dummy';

export type TrainingPlace = 'none' | 'hub' | 'training' | 'elsewhere';

export function trainingPlace(game: Pick<GameClient, 'run'> | null): TrainingPlace {
  if (!game) return 'none';
  const scene = game.run.scene;
  return scene === 'training' ? 'training' : scene === 'hub' ? 'hub' : 'elsewhere';
}

export interface TrainingAccess {
  dummy: boolean;
  meter: boolean;
  enemies: boolean;
  /** Regular enemies may be summoned as elites with chosen affixes. */
  elites: boolean;
  bosses: boolean;
  /** "Trainingshalle Stufe 2 – Übungsplatz" for the locked features. */
  meterReq: string;
  enemiesReq: string;
  bossesReq: string;
}

export function trainingAccess(c: CampaignState): TrainingAccess {
  return {
    dummy: featureOpen(c, FEATURE.TRAIN_DUMMY),
    meter: featureOpen(c, FEATURE.TRAIN_DPS),
    enemies: featureOpen(c, FEATURE.TRAIN_ENEMIES),
    elites: featureOpen(c, FEATURE.TRAIN_ELITES),
    bosses: featureOpen(c, FEATURE.TRAIN_BOSSES),
    meterReq: featureRequirement(FEATURE.TRAIN_DPS),
    enemiesReq: featureRequirement(FEATURE.TRAIN_ENEMIES),
    bossesReq: featureRequirement(FEATURE.TRAIN_BOSSES),
  };
}

export interface SpawnRowVm {
  def: EnemyDef | BossDef;
  tier: EnemyTier;
  kills: number;
  allowed: boolean;
  /** German reason when the enemy cannot be summoned yet. */
  reason: string | null;
}

export interface SpawnGroupVm {
  key: GroupKey;
  name: string;
  icon: string;
  allowed: number;
  rows: SpawnRowVm[];
}

export interface SpawnPickerVm {
  groups: SpawnGroupVm[];
  /** Enemies the players have not met yet (they cannot be summoned and are not listed). */
  unknown: number;
  allowed: number;
}

const TIER_ORDER: Record<EnemyTier, number> = { normal: 0, miniboss: 1, boss: 2 };

/**
 * Enemies that can be summoned in the training hall: everything from the bestiary (seen at least once).
 * Regular enemies need 'training.enemies'; wardens and bosses need 'training.bosses' and a victory over them.
 */
export function spawnPicker(profile: Profile): SpawnPickerVm {
  const c = profile.campaign;
  const access = trainingAccess(c);
  const groups = new Map<GroupKey, SpawnGroupVm>();
  let unknown = 0;
  let allowedTotal = 0;
  for (const def of DB.enemies.all()) {
    if (def.tags?.includes('dummy')) continue;
    if (c.bestiary[def.id] === undefined) {
      if (isRegionId(def.region)) unknown++;
      continue;
    }
    const tier = enemyTier(def);
    let reason: string | null = null;
    if (tier === 'normal') {
      if (!access.enemies) reason = `Gegner beschwört Reva erst hier: ${access.enemiesReq}.`;
    } else if (!access.bosses) reason = `Nachbildungen von Wächtern und Bossen gibt es erst hier: ${access.bossesReq}.`;
    else if (c.bossKills[def.id] === undefined) reason = 'Reva bildet nur nach, was ihr schon einmal besiegt habt.';
    const key: GroupKey = isRegionId(def.region) ? def.region : WORLD_KEY;
    let g = groups.get(key);
    if (!g) {
      g = { key, name: isRegionId(def.region) ? regionName(def.region) : 'Überall', icon: regionIcon(isRegionId(def.region) ? def.region : null), allowed: 0, rows: [] };
      groups.set(key, g);
    }
    g.rows.push({ def, tier, kills: c.bestiary[def.id] ?? 0, allowed: reason === null, reason });
    if (reason === null) {
      g.allowed++;
      allowedTotal++;
    }
  }
  const out = Array.from(groups.values()).sort((a, b) => regionOrder(a.key) - regionOrder(b.key));
  for (const g of out) g.rows.sort((a, b) => TIER_ORDER[a.tier] - TIER_ORDER[b.tier] || a.def.name.localeCompare(b.def.name, 'de'));
  return { groups: out, unknown, allowed: allowedTotal };
}

/** Average damage per second over the whole measured fight (0 without fight time). */
export function averageDps(t: { total: number; time: number }): number {
  return t.time > 0 ? Math.round(t.total / t.time) : 0;
}
