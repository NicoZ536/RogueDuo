/**
 * Flüsterwald achievements and cosmetics (STORY_BIBLE §11, column "Paket" = fw).
 * Trophy exhibits (Urdans Borke, Aldwins Helm) are named in the description; AchievementDef has no exhibit field.
 */
import { DB } from '../../../registry';
import type { AchievementDef, CosmeticDef } from '../../../types';

const achievements: AchievementDef[] = [
  {
    id: 'ach_fw_siegel',
    name: 'Wurzelträger',
    desc: 'Das Siegel der Wurzel ist getragen. In der Trophäenhalle: Urdans Borke.',
    icon: 'seal:nature',
    objective: { t: 'flag', flag: 'seal_1_restored', text: 'Tragt das Siegel der Wurzel' },
    trophy: true,
  },
  {
    id: 'ach_fw_ein_same',
    name: 'Ein Same',
    desc: 'Ihr habt den Wald welken lassen.',
    icon: 'seed:nature',
    objective: { t: 'flag', flag: 'decision_wald_welken', text: 'Lasst den Wald welken' },
    hidden: true,
  },
  {
    id: 'ach_fw_abgeloest',
    name: 'Bis zur Ablösung',
    desc: 'Ritter Aldwin ist abgelöst. In der Trophäenhalle: sein Helm, mit dem Laub darin.',
    icon: 'helm:gold',
    objective: { t: 'flag', flag: 'story_aldwin_abgeloest', text: 'Schließt „Abgelöst“ ab' },
    trophy: true,
  },
];

const cosmetics: CosmeticDef[] = [
  {
    id: 'cos_title_zweiherz',
    name: 'Zweiherz',
    desc: 'So nannte euch der Hüter des Herzbaums.',
    kind: 'title',
    value: 'Zweiherz',
    unlockDesc: 'Schließt „Das Siegel der Wurzel“ ab.',
  },
  {
    id: 'cos_fw_herbstlaub',
    name: 'Herbstlaub',
    desc: 'Rotgoldene Blätter, die um euch fallen – und liegen bleiben.',
    kind: 'aura',
    value: 'fx_aura_herbstlaub',
    unlockDesc: 'Lasst den Wald welken.',
  },
];

DB.achievements.addAll(achievements);
DB.cosmetics.addAll(cosmetics);
