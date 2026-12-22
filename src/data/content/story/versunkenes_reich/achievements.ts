/**
 * Chapter III – achievements and cosmetics owned by this package (STORY_BIBLE §11, column „Paket“ = vr).
 * cos_title_bittsteller is granted by mq_vr_3, cos_banner_haus_elar by D3 „legende“ (dlg_dec_krone).
 */
import { DB } from '../../../registry';
import type { AchievementDef, CosmeticDef } from '../../../types';

const A: AchievementDef[] = [
  {
    id: 'ach_vr_siegel',
    name: 'Kronenträger',
    desc: 'Das dritte Siegel getragen. In der Trophäenhalle steht ein kleiner Stuhl.',
    icon: 'crown:frost',
    objective: { t: 'flag', flag: 'seal_3_restored', text: 'Tragt das Siegel der Krone' },
    trophy: true,
  },
  {
    id: 'ach_vr_wahrheit',
    name: 'Im Namen von niemandem',
    desc: 'Ihr habt dem letzten König seine Legende nicht gelassen.',
    icon: 'scroll:holy',
    objective: { t: 'flag', flag: 'decision_krone_wahrheit', text: 'Entscheidet, dass die Zuflucht die Wahrheit erfährt' },
    hidden: true,
  },
  {
    id: 'ach_vr_herold',
    name: 'Höret',
    desc: 'Emmerich ruft jetzt für die Zuflucht.',
    icon: 'horn:gold',
    objective: { t: 'flag', flag: 'decision_herold_dienst', text: 'Gebt dem Herold einen neuen Dienst' },
    hidden: true,
  },
  {
    id: 'ach_vr_stab',
    name: 'Dienst beendet',
    desc: 'Emmerich hat den Heroldsstab abgelegt. Er hängt jetzt in der Trophäenhalle.',
    icon: 'scepter:gold',
    objective: { t: 'flag', flag: 'decision_herold_entlassen', text: 'Entlasst den Herold aus seinem Dienst' },
    hidden: true,
    trophy: true,
  },
];

const C: CosmeticDef[] = [
  {
    id: 'cos_title_bittsteller',
    name: 'Bittsteller der Krone',
    desc: 'Vorgelassen zur letzten Audienz von Tiefenhall.',
    kind: 'title',
    value: 'Bittsteller der Krone',
    unlockDesc: 'Schließt „Das Siegel der Krone“ ab.',
  },
  {
    id: 'cos_banner_haus_elar',
    name: 'Banner des Hauses Elar',
    desc: 'Fahlgoldene Sonne auf nachtblauem Grund. Wer es trägt, trägt auch, was es verschweigt.',
    kind: 'banner',
    value: 'banner_haus_elar',
    unlockDesc: 'Lasst dem letzten König seine Legende.',
  },
];

DB.achievements.addAll(A);
DB.cosmetics.addAll(C);
