/** Hub queries both the simulation and the meta layer need (the feature keys are listed in content/hub/config.ts). */
import { DB } from './registry';

/**
 * Highest unlocked step of a numeric ladder: hubLadder(levels, 'smith.upgrade') is 7 when 'smith.upgrade.7' is the
 * highest unlocked key of that ladder. Returns `fallback` when no step is unlocked.
 */
export function hubLadder(hubLevels: Readonly<Record<string, number>> | undefined, ladder: string, fallback = 0): number {
  const prefix = ladder + '.';
  let best = -Infinity;
  for (const b of DB.hubBuildings.all()) {
    const level = hubLevels?.[b.id] ?? 0;
    for (const l of b.levels) {
      if (l.level > level) continue;
      for (const key of l.unlocks) {
        if (!key.startsWith(prefix)) continue;
        const n = Number(key.slice(prefix.length));
        if (Number.isFinite(n) && n > best) best = n;
      }
    }
  }
  return best === -Infinity ? fallback : best;
}
