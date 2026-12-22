/**
 * Das versunkene Königreich (vr) — environment hazards (docs/REGION_BRIEFS.md §3.2).
 *
 * All scripts live in src/sim/regions/versunkenes_reich/hazards.ts; `vr_current` and `vr_electrified_water` extend the
 * generic `current` / `electrified_water` (sluice wheels, arena control, ground marking). Exact rules and the meaning of every param:
 * docs/regions/versunkenes_reich.md, "Engine-Anforderungen" (d).
 * `coeff` values are multiples of the sim's level-scaled hazard damage unit; `*Pct` values are fractions of max hp.
 */
import type { HazardDef } from '../../../types';

export const VR_HAZARDS: HazardDef[] = [
  {
    id: 'hz_current',
    name: 'Strömung',
    desc: 'Eine Strömungsbahn schiebt alles, was darin steht, mit drei Metern pro Sekunde in Pfeilrichtung. Wird ein Schleusenrad gedreht, kehrt sie sich um.',
    script: 'vr_current',
    params: { speed: 3, flipWithSluice: 1, flipWarn: 2, flyingImmune: 1, dashImmune: 1 },
    visual: 'vr_current',
    affectsEnemies: true,
  },
  {
    id: 'hz_flood',
    name: 'Flutender Raum',
    desc: 'Der Wasserstand wechselt in Zyklen; drei Sekunden vorher läuten die Pegelglocken. Hochwasser bremst um 30 % und durchnässt, manche Wege liegen nur bei Niedrigwasser frei.',
    script: 'vr_flood',
    params: { period: 20, highTime: 8, warn: 3, slow: 0.3, wetDuration: 6, startHigh: 0 },
    status: 'wet',
    visual: 'vr_flood',
    affectsEnemies: false,
  },
  {
    id: 'hz_moving_platform',
    name: 'Bewegte Plattform',
    desc: 'Flöße und Hubböden fahren auf Schienen über das Tiefwasser und halten kurz an den Stegen. Wer ins Tiefwasser gerät, verliert Lebenspunkte und wird an den Rand zurückgesetzt.',
    script: 'vr_moving_platform',
    params: { speed: 2.5, dockTime: 2.5, halfSize: 1.5, departWarn: 1, fallDamagePct: 0.12, resetInvuln: 1 },
    dtype: 'physical',
    visual: 'vr_raft',
    affectsEnemies: false,
  },
  {
    id: 'hz_electrified_water',
    name: 'Elektrisiertes Wasser',
    desc: 'Sonnenglas-Leitungen laden das Becken in Pulsen auf: Erst flackert das Wasser anderthalb Sekunden, dann schlägt es zu. Durchnässte trifft der Schlag um die Hälfte härter.',
    script: 'vr_electrified_water',
    params: { period: 6, warn: 1.5, active: 1, tick: 0.5, coeff: 1.1, wetBonus: 0.5, shockChance: 1, shockDuration: 3 },
    dtype: 'lightning',
    status: 'shock',
    visual: 'vr_electrified_water',
    affectsEnemies: true,
  },
  {
    id: 'hz_deep_water',
    name: 'Tiefwasser',
    desc: 'Der Kronsee hat keinen Grund, den man sehen könnte. Tiefwasser ist nicht begehbar – nur was fliegt oder schwebt, kreuzt es.',
    script: 'vr_deep_water',
    params: { fallDamagePct: 0.12, resetDelay: 0.6, resetInvuln: 1, enemyDamagePct: 0.25 },
    dtype: 'physical',
    visual: 'vr_deep_water',
    affectsEnemies: true,
  },
];
