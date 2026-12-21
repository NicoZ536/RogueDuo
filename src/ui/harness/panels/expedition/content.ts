/**
 * HARNESS / TESTS ONLY — makes sure the registry holds what the expedition panels need.
 *
 * `@/data` is the real content entry. While the world / enemy areas of some regions are not wired into it yet,
 * their region packages are imported directly (each registers itself; a package that is already loaded is a
 * no-op). Content files that exist but have no registering index yet (the five difficulties in world/shared,
 * the Flüsterwald region) are registered here from their real exported arrays — skipped as soon as the content
 * manifest registers them itself. No invented data.
 */
import '@/data';
import { DB } from '@/data/registry';
import { DIFFICULTIES } from '@/data/content/world/shared/difficulties';
import { FW_HAZARDS } from '@/data/content/world/fluesterwald/hazards';
import { FW_PROPS } from '@/data/content/world/fluesterwald/props';
import { FW_REGION } from '@/data/content/world/fluesterwald/region';

const REGION_PACKAGES: (() => Promise<unknown>)[] = [
  () => import('@/data/content/world/aschelande'),
  () => import('@/data/content/world/versunkenes_reich'),
  () => import('@/data/content/world/frostkrone'),
  () => import('@/data/content/world/vergessene_wueste'),
  () => import('@/data/content/world/abgrund'),
  () => import('@/data/content/world/finsternis'),
  () => import('@/data/content/enemies/aschelande'),
  () => import('@/data/content/enemies/versunkenes_reich'),
  () => import('@/data/content/enemies/frostkrone'),
  () => import('@/data/content/enemies/vergessene_wueste'),
  () => import('@/data/content/enemies/abgrund'),
  () => import('@/data/content/enemies/finsternis'),
];

export interface HarnessContentReport {
  /** Region packages that could not be imported (another agent's file is broken right now). */
  failed: string[];
  /** Real content files that had to be registered by the harness (no index registers them yet). */
  fixtures: string[];
}

let loaded: Promise<HarnessContentReport> | null = null;

/** Load the real content and fill the gaps described in the module header. Safe to call more than once. */
export function loadHarnessContent(): Promise<HarnessContentReport> {
  loaded ??= (async () => {
    const report: HarnessContentReport = { failed: [], fixtures: [] };
    for (const load of REGION_PACKAGES) {
      try {
        await load();
      } catch (err) {
        report.failed.push(String(err).slice(0, 160));
      }
    }
    if (DB.difficulties.size === 0) {
      DB.difficulties.addAll(DIFFICULTIES);
      report.fixtures.push('difficulties (world/shared/difficulties.ts)');
    }
    if (!DB.regions.has(FW_REGION.id)) {
      for (const hz of FW_HAZARDS) if (!DB.hazards.has(hz.id)) DB.hazards.add(hz);
      for (const pr of FW_PROPS) if (!DB.props.has(pr.id)) DB.props.add(pr);
      DB.regions.add(FW_REGION);
      report.fixtures.push('region:fluesterwald (world/fluesterwald/region.ts)');
    }
    return report;
  })();
  return loaded;
}
