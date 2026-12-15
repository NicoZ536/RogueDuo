/**
 * Chapter VI – achievements and cosmetics owned by the 'abgrund' package (docs/STORY_BIBLE.md §11).
 * Cosmetics are granted by rewards in this package: cos_title_die_zuhoeren (D6 *schweigen*, dlg_dec_lied),
 * cos_glow_leere (mq_ab_3), cos_trail_kettenlicht (sq_orrin_glied).
 */
import { DB } from '../../../registry';
import type { AchievementDef, CosmeticDef } from '../../../types';

const achievements: AchievementDef[] = [
  {
    id: 'ach_ab_siegel',
    name: 'Wortträger',
    desc: 'Tragt das Siegel des Wortes. Ausstellungsstück: Sereths Stimmgabel.',
    icon: 'bell:void',
    objective: { t: 'flag', flag: 'seal_6_restored', text: 'Tragt das sechste Siegel' },
    trophy: true,
  },
  {
    id: 'ach_ab_stille',
    name: 'Es ist genug',
    desc: 'Lasst die Stimme der Leere schweigen.',
    icon: 'void:gold',
    objective: { t: 'flag', flag: 'decision_lied_schweigen', text: 'Beendet das Lied der Sieben Ketten' },
    hidden: true,
  },
  {
    id: 'ach_ab_erstes_paar',
    name: 'Hedda und Corvin',
    desc: 'Gebt dem ersten Paar ein Fach mit Namen. Ausstellungsstück: zwei verschmolzene Ringe.',
    icon: 'ring:soul',
    objective: { t: 'flag', flag: 'story_erstes_paar_geehrt', text: 'Schließt „Hedda und Corvin“ ab' },
    trophy: true,
  },
  {
    id: 'ach_ilm_vergeben',
    name: 'Bis ans Ende',
    desc: 'Nehmt den Torwächter mit, bis zur letzten Kette.',
    icon: 'handshake:gold',
    objective: { t: 'flag', flag: 'decision_ilm_vergeben', text: 'Vergebt Ilm' },
    hidden: true,
  },
  {
    id: 'ach_ilm_verstossen',
    name: 'Am Tor',
    desc: 'Lasst den Torwächter stehen, wo er siebenhundert Jahre stand.',
    icon: 'gate:void',
    objective: { t: 'flag', flag: 'decision_ilm_verstossen', text: 'Verstoßt Ilm' },
    hidden: true,
  },
];

const cosmetics: CosmeticDef[] = [
  {
    id: 'cos_title_die_zuhoeren',
    name: 'Die zuhören',
    desc: 'Titel. Für zwei, die einer Stimme bis zum Ende zugehört haben – und dann Stille geschenkt.',
    kind: 'title',
    value: 'Die zuhören',
    unlockDesc: 'Im Abgrund: „Schweig. Es ist genug.“',
  },
  {
    id: 'cos_glow_leere',
    name: 'Glanz der Leere',
    desc: 'Waffenschimmer in Magenta-Violett, wie das Licht aus Sereths Riss.',
    kind: 'weapon_glow',
    value: '#c04fd0',
    unlockDesc: 'Schließt die Hauptquest „Das Siegel des Wortes“ ab.',
  },
  {
    id: 'cos_trail_kettenlicht',
    name: 'Kettenlicht',
    desc: 'Eine Spur aus kaltem Gold, im Takt des Torfeuers glimmend.',
    kind: 'trail',
    value: '#d9b36a',
    unlockDesc: 'Schließt die Nebenquest „Das fehlende Glied“ ab.',
  },
];

DB.achievements.addAll(achievements);
DB.cosmetics.addAll(cosmetics);
