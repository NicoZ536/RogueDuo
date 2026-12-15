/**
 * Chapter II – Aschelande: achievements and cosmetics owned by this package (docs/STORY_BIBLE.md §11).
 * Registered here because the chapter's quests and decisions reward these cosmetics.
 */
import { DB } from '../../../registry';
import type { AchievementDef, CosmeticDef } from '../../../types';
import { NB } from './helpers';

const achievements: AchievementDef[] = [
  {
    id: 'ach_al_siegel',
    name: 'Glutträger',
    desc: 'Das Siegel der Glut ist getragen. In der Trophäenhalle liegt Malgraths Zählstab.',
    icon: 'seal:fire',
    objective: { t: 'flag', flag: 'seal_2_restored', text: 'Tragt das Siegel der Glut.' },
    trophy: true,
  },
  {
    id: 'ach_al_weggetreten',
    name: 'Wegtreten',
    desc: 'Ihr habt dem Marschall den Befehl gegeben, auf den er siebenhundert Jahre gewartet hat.',
    icon: 'banner:fire',
    objective: { t: 'flag', flag: 'decision_glut_loeschen', text: 'Lasst die Zählung enden.' },
    hidden: true,
  },
  {
    id: 'ach_al_heerliste',
    name: 'Zehntausend',
    desc: 'Fenn hat die Namen abgeschrieben, bevor er den Sieg aufschrieb.',
    icon: 'journal:fire',
    objective: { t: 'flag', flag: 'story_heerliste', text: 'Schließt „Zehntausend Namen“ ab.' },
  },
];

const cosmetics: CosmeticDef[] = [
  {
    id: 'cos_title_rekrut',
    name: `Rekrut Nr. 9${NB}413`,
    desc: 'Eine Nummer, die siebenhundert Jahre lang frei war.',
    kind: 'title',
    value: `Rekrut Nr. 9${NB}413`,
    unlockDesc: 'Schließt „Das Siegel der Glut“ ab.',
  },
  {
    id: 'cos_title_abgeloest',
    name: 'Abgelöst',
    desc: 'Für die, die einen Befehl beenden, statt ihn auszuführen.',
    kind: 'title',
    value: 'Abgelöst',
    unlockDesc: 'Entscheidet in der Scheiterfeste: „Niemand. Wegtreten, Marschall.“',
  },
  {
    id: 'cos_trail_asche',
    name: 'Aschespur',
    desc: 'Wo ihr geht, sinkt feine graue Asche nieder und bleibt einen Atemzug lang liegen.',
    kind: 'trail',
    value: '#9a8f86',
    unlockDesc: 'Schließt „Zehntausend Namen“ für Fenn ab.',
  },
];

DB.achievements.addAll(achievements);
DB.cosmetics.addAll(cosmetics);
