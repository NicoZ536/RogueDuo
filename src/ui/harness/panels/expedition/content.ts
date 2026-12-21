/**
 * HARNESS / TESTS ONLY — makes sure the registry holds what the expedition panels need.
 *
 * `@/data` is the real content entry. While the world / enemy areas of some regions are not wired into it yet,
 * their region packages are imported directly (each registers itself; a package that is already loaded is a
 * no-op). Only what does not exist as content at all is filled from clearly marked fixtures:
 *  - the five difficulty grades (ids from docs/CONTENT_IDS.md; numbers are harness start values),
 *  - the Flüsterwald region (names / ids from docs/STORY_BIBLE.md §4).
 * Fixtures are skipped as soon as real definitions are registered.
 */
import '@/data';
import { DB } from '@/data/registry';
import type { DifficultyDef, RegionDef } from '@/data/types';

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

const FIXTURE_DIFFICULTIES: DifficultyDef[] = [
  { id: 'wanderer', order: 0, name: 'Wanderer', desc: 'Der Weg, wie er gedacht ist: fordernd, aber gnädig. Für die erste Reise durch die verfinsterte Welt.', enemyHp: 1, enemyDmg: 1, enemyLevelBonus: 0, lootQuality: 1, xpMul: 1, goldMul: 1, eliteAffixes: [1, 1], eliteChance: 0.08, modifierSlots: 0, forcedModifiers: 0, color: '#e8dfc8' },
  { id: 'veteran', order: 1, name: 'Veteran', desc: 'Gegner halten mehr aus und schlagen härter zu. Bosse setzen neue Angriffsfolgen ein.', enemyHp: 1.5, enemyDmg: 1.3, enemyLevelBonus: 2, lootQuality: 1.2, xpMul: 1.25, goldMul: 1.2, eliteAffixes: [1, 2], eliteChance: 0.12, unlockFlag: 'exp_fw_exp3_done', modifierSlots: 1, forcedModifiers: 0, color: '#8fd17a' },
  { id: 'albtraum', order: 2, name: 'Albtraum', desc: 'Eliten tragen zwei Affixe, Fehler werden sofort bestraft. Ein zufälliger Modifikator ist Pflicht.', enemyHp: 2.2, enemyDmg: 1.7, enemyLevelBonus: 4, lootQuality: 1.45, xpMul: 1.6, goldMul: 1.45, eliteAffixes: [2, 2], eliteChance: 0.16, unlockFlag: 'seal_3_restored', modifierSlots: 2, forcedModifiers: 1, color: '#a45ee6' },
  { id: 'verdammnis', order: 3, name: 'Verdammnis', desc: 'Nur für eingespielte Seelenpaare: Bosse nutzen ihr volles Repertoire, Eliten bis zu drei Affixe.', enemyHp: 3.2, enemyDmg: 2.2, enemyLevelBonus: 6, lootQuality: 1.8, xpMul: 2, goldMul: 1.8, eliteAffixes: [2, 3], eliteChance: 0.2, unlockFlag: 'seal_5_restored', modifierSlots: 3, forcedModifiers: 1, color: '#e0525b' },
  { id: 'ewige_finsternis', order: 4, name: 'Ewige Finsternis', desc: 'Nach dem Finale beginnt die Welt von vorn – dunkler. Neue Gegnerfähigkeiten, veränderte Bossphasen, exklusive Beute.', enemyHp: 4.5, enemyDmg: 2.8, enemyLevelBonus: 8, lootQuality: 2.3, xpMul: 2.6, goldMul: 2.2, eliteAffixes: [3, 3], eliteChance: 0.25, unlockFlag: 'ngplus_unlocked', modifierSlots: 3, forcedModifiers: 2, ngPlus: true, color: '#ff4d6d' },
];

const FIXTURE_FLUESTERWALD: RegionDef = {
  id: 'fluesterwald',
  order: 1,
  name: 'Flüsterwald',
  subtitle: 'Siegel der Wurzel',
  desc: 'Ein Zwielicht aus Stämmen unter der schwarzen Sonne. Der Wald flüstert bis über den Saum – und unter seinem ältesten Baum gibt das erste Siegel nach.',
  levels: [1, 10],
  roomGen: 'gen_fluesterwald',
  themes: [],
  enemies: [],
  minibosses: ['fw_mb_dornenkoenigin', 'fw_mb_hohler_ritter'],
  boss: 'boss_waldhueter',
  hazards: [],
  weather: [],
  mechanics: [],
  music: { explore: 'music_fw_explore', combat: 'music_fw_combat', elite: 'music_fw_elite' },
  ambience: 'ambient_fw',
  materials: ['mat_fw_fluesterholz', 'mat_fw_gluehspore'],
  expeditions: [
    { id: 'fw_exp1', name: 'Der Saum des Waldes', desc: 'Geht hinein, so weit der Wald euch lässt. Am Rand des Äußeren Hains wächst eine Dornenwand über den Weg.', layers: 8, finale: 'miniboss', finaleEnemy: 'fw_mb_dornenkoenigin', completeFlag: 'exp_fw_exp1_done', storyBeats: [], mainQuest: 'mq_fw_1', enemyLevel: 1 },
    { id: 'fw_exp2', name: 'Unter den Wurzeln', desc: 'Hinter der Dornenwand liegt ein verfallenes Jagdschloss. Seine Gesellschaft steht noch immer zum Anlegen bereit.', layers: 9, finale: 'miniboss', finaleEnemy: 'fw_mb_hohler_ritter', requiresFlag: 'exp_fw_exp1_done', completeFlag: 'exp_fw_exp2_done', storyBeats: [], mainQuest: 'mq_fw_2', enemyLevel: 5 },
    { id: 'fw_exp3', name: 'Das Siegel der Wurzel', desc: 'Ein Siegel bricht nicht von selbst. Unter dem ältesten Baum wartet, was daran rüttelt.', layers: 10, finale: 'boss', finaleEnemy: 'boss_waldhueter', requiresFlag: 'exp_fw_exp2_done', completeFlag: 'exp_fw_exp3_done', storyBeats: [], mainQuest: 'mq_fw_3', enemyLevel: 9 },
  ],
  color: '#1f3326',
  icon: 'tree:nature',
};

export interface HarnessContentReport {
  /** Region packages that could not be imported (another agent's file is broken right now). */
  failed: string[];
  /** Fixture kinds that had to be used. */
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
      DB.difficulties.addAll(FIXTURE_DIFFICULTIES);
      report.fixtures.push('difficulties');
    }
    if (!DB.regions.has('fluesterwald')) {
      DB.regions.add(FIXTURE_FLUESTERWALD);
      report.fixtures.push('region:fluesterwald');
    }
    return report;
  })();
  return loaded;
}
