/**
 * Chapter V achievements and cosmetics (bible §11, package column 'vw'). Registered here because quest rewards
 * and dialog choices of this package reference the cosmetic ids.
 * Unlock wiring: cos_title_namenlos (mq_vw_3 reward), cos_title_vierzehnte (choice reward in dlg_sb_vw_5),
 * cos_trail_sandschrift (sq_vw_leere_seiten reward), cos_banner_vierzehn (sq_vw_namen_der_dreizehn reward).
 */
import { DB } from '../../../registry';
import type { AchievementDef, CosmeticDef } from '../../../types';

const achievements: AchievementDef[] = [
  {
    id: 'ach_vw_siegel',
    name: 'Träger des Vergessens',
    desc: 'Ihr habt das fünfte Siegel getragen. In der Trophäenhalle liegt ein Federkiel, an dem kein Name mehr klebt.',
    icon: 'feather:gold',
    objective: { t: 'flag', flag: 'seal_5_restored', text: 'Tragt das Siegel des Vergessens.' },
    trophy: true,
  },
  {
    id: 'ach_vw_merek',
    name: 'Merek Tholen',
    desc: 'Ihr habt ihm seinen Namen zurückgegeben. Er wollte ihn nicht.',
    icon: 'book:gold',
    objective: { t: 'flag', flag: 'decision_name_nennen', text: 'Nennt den Sandverschlinger bei seinem Namen.' },
    hidden: true,
  },
  {
    id: 'ach_vw_dreizehn',
    name: 'Dreizehn Namen',
    desc: 'An der Wand der Trophäenhalle stehen die Paare, die vor euch gingen. So viele, wie euch geblieben sind.',
    icon: 'duo:gold',
    objective: { t: 'flag', flag: 'story_namen_an_der_wand', text: 'Bringt mit Fenn die Namen der Dreizehn an die Wand.' },
    trophy: true,
  },
];

const cosmetics: CosmeticDef[] = [
  {
    id: 'cos_title_namenlos',
    name: '„Namenlos“',
    desc: 'Ein Titel aus einem Land, in dem niemand mehr heißt.',
    kind: 'title',
    value: 'Namenlos',
    unlockDesc: 'Schließt „Das Siegel des Vergessens“ ab.',
  },
  {
    id: 'cos_title_vierzehnte',
    name: '„Das vierzehnte Paar“',
    desc: 'Die Zeile unter den Dreizehn war nicht leer. Sie war für euch.',
    kind: 'title',
    value: 'Das vierzehnte Paar',
    unlockDesc: 'Lest den Vertrag der Sieben.',
  },
  {
    id: 'cos_trail_sandschrift',
    name: 'Sandschrift',
    desc: 'Hinter euch schreibt der Sand für einen Augenblick mit – und verweht es wieder.',
    kind: 'trail',
    value: '#3fd0c0',
    unlockDesc: 'Füllt Selmas leere Seiten.',
  },
  {
    id: 'cos_banner_vierzehn',
    name: 'Banner der vierzehn Ringe',
    desc: 'Vierzehn Paar schlichte Eisenringe auf nachtviolettem Grund. Dreizehn sind ausgefüllt.',
    kind: 'banner',
    value: 'banner_vierzehn',
    unlockDesc: 'Bringt mit Fenn die Namen der Dreizehn an die Wand.',
  },
];

DB.achievements.addAll(achievements);
DB.cosmetics.addAll(cosmetics);
