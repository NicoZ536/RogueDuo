/**
 * Chapter IV – Frostkrone: achievements ach_fk_* and cosmetics owned by this package (STORY_BIBLE §11).
 * Cosmetics are granted through RewardDef.cosmetics: cos_title_tauende (mq_fk_3), cos_aura_laternenlicht
 * (dlg_sb_fk_6 branch choices, i.e. story_liora_erkannt), cos_trail_frostatem (D4 „Die Stille bleibt.“).
 */
import { DB } from '../../../registry';
import type { AchievementDef, CosmeticDef } from '../../../types';

const achievements: AchievementDef[] = [
  {
    id: 'ach_fk_siegel',
    name: 'Träger der Stille',
    desc: 'Tragt das vierte Siegel. In der Trophäenhalle: Ylvaras Schleier aus Reif, der nicht taut.',
    icon: 'seal:frost',
    objective: { t: 'flag', flag: 'seal_4_restored', text: 'Tragt das Siegel der Stille.' },
    trophy: true,
  },
  {
    id: 'ach_fk_tauwetter',
    name: 'Tauwetter',
    desc: 'Ihr habt der Eiskönigin gesagt, dass das Eis tauen darf. Zu zweit.',
    icon: 'drop:frost',
    objective: { t: 'flag', flag: 'decision_eis_tauen', text: 'Lasst die Stille Halle tauen.' },
    hidden: true,
  },
  {
    id: 'ach_fk_befund',
    name: 'Befund: geheilt',
    desc: 'Ihr habt Ysolde das Tauherz gegeben. Sie hat es notiert.',
    icon: 'heart:nature',
    objective: { t: 'flag', flag: 'decision_tauherz_ysolde', text: 'Gebt Ysolde das Tauherz.' },
    hidden: true,
  },
];

const cosmetics: CosmeticDef[] = [
  {
    id: 'cos_title_tauende',
    name: '„Tauende“',
    desc: 'So nannte euch die Eiskönigin. Es war keine Anrede. Es war eine Warnung.',
    kind: 'title',
    value: 'Tauende',
    unlockDesc: 'Schließt „Das Siegel der Stille“ ab.',
  },
  {
    id: 'cos_aura_laternenlicht',
    name: 'Laternenlicht',
    desc: 'Ein kleiner, gelber Schein, der vor euch hergeht und wartet.',
    kind: 'aura',
    value: '#f2d58a',
    unlockDesc: 'Erfahrt den Namen des Laternenkinds.',
  },
  {
    id: 'cos_trail_frostatem',
    name: 'Frostatem',
    desc: 'Wo ihr geht, bleibt der Reif ein wenig länger liegen, als er sollte.',
    kind: 'trail',
    value: '#a8d8ff',
    unlockDesc: 'Lasst die Stille Halle, wie sie ist.',
  },
];

DB.achievements.addAll(achievements);
DB.cosmetics.addAll(cosmetics);

export const FK_ACHIEVEMENT_IDS: readonly string[] = achievements.map((d) => d.id);
export const FK_COSMETIC_IDS: readonly string[] = cosmetics.map((d) => d.id);
