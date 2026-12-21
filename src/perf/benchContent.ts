/**
 * Default BenchContent derived from the content registry: a bounded, evenly spread selection of definitions so
 * the benchmark shows a realistic mix of models without depending on specific content ids.
 *
 * The selection is stable for a given build (registry indices are assigned by ascending id). Bosses are left
 * out — their models and scales are not representative of a 30-enemy fight.
 */
import { DB, isBossDef } from '../data/registry';
import { REGION_IDS } from '../shared/ids';
import type { SceneId } from '../shared/ids';
import type { BenchContent } from './benchScene';

function spread(total: number, max: number, accept: (index: number) => boolean): number[] {
  const all: number[] = [];
  for (let i = 0; i < total; i++) if (accept(i)) all.push(i);
  if (all.length <= max) return all;
  const out: number[] = [];
  for (let i = 0; i < max; i++) out.push(all[Math.floor((i * all.length) / max)] as number);
  return out;
}

export interface BenchContentOptions {
  scene?: SceneId;
  theme?: string;
  /** Upper bounds for the number of distinct definitions per kind. */
  maxEnemies?: number;
  maxProjectiles?: number;
  maxZones?: number;
  maxProps?: number;
}

export function benchContentFromRegistry(opts: BenchContentOptions = {}): BenchContent {
  const scene: SceneId = opts.scene ?? (REGION_IDS[0] as SceneId);
  const region = DB.regions.find(scene);
  const theme = opts.theme ?? region?.themes[0] ?? '';
  const enemies = DB.enemies.all();
  // prefer the scene's own enemies (matching environment kit and palette); fall back to the whole registry
  const inRegion = (i: number): boolean => {
    const d = enemies[i];
    return d !== undefined && !isBossDef(d) && (d as { region?: string }).region === scene;
  };
  let enemyDefs = spread(enemies.length, opts.maxEnemies ?? 10, inRegion);
  if (enemyDefs.length < 3) {
    enemyDefs = spread(enemies.length, opts.maxEnemies ?? 10, (i) => {
      const d = enemies[i];
      return d !== undefined && !isBossDef(d);
    });
  }
  const props = DB.props.all();
  const propIdx = spread(props.length, opts.maxProps ?? 8, (i) => {
    const d = props[i];
    return d !== undefined && !d.destructible && (d.region === undefined || d.region === scene);
  });
  return {
    classDefs: spread(DB.classes.size, 2, () => true),
    enemyDefs,
    projectileDefs: spread(DB.projectiles.size, opts.maxProjectiles ?? 8, () => true),
    zoneDefs: spread(DB.zones.size, opts.maxZones ?? 6, () => true),
    scene,
    theme,
    props: propIdx.map((i) => (props[i] as { id: string }).id),
  };
}
