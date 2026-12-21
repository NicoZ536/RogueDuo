/**
 * Chapter III – story dialogs inside the region: beat dialogs (dlg_sb_vr_*), seal wardens (dlg_mb_*),
 * boss_letzter_koenig (dlg_boss_letzter_koenig_*), decisions D3 (dlg_dec_krone) and D8 (dlg_dec_herold).
 *
 * Voices (STORY_BIBLE §3.3, §4.2): Oswin speaks in the pluralis majestatis and says „ich“ only after his defeat;
 * the Laternenkind never says „tot“/„sterben“, only „gehen“; Emmerich speaks only in proclamation formulas until
 * the king is dead (dlg_dec_herold is the first time he falls out of the formula).
 */
import { DB } from '../../../registry';
import type { DialogDef } from '../../../types';
import { dialog } from './helpers';

const KOENIG = 'boss_letzter_koenig';
const KIND = 'npc_laternenkind';
const HEROLD = 'npc_emmerich';

const D: DialogDef[] = [
  // ── sb_vr_1 – Die Glocken unter Wasser (S12) ─────────────────────────────
  dialog('dlg_sb_vr_1', [
    [HEROLD, 'Höret! Höret!'],
    [HEROLD, 'Im Namen Oswins des Vierten, König von Elarion, Herr über Kronsee und Tiefenhall!'],
    [HEROLD, 'Zur Audienz vorgelassen werden: zwei, die schon gegangen sind.'],
    ['p1', 'Gegangen? Wir stehen hier.'],
    [HEROLD, 'Der Herold verkündet jeden, wie er vor der Tür steht. So will es die Hofordnung.'],
    [HEROLD, 'Die Audienz ist eröffnet. Die Bittsteller mögen sich gedulden.'],
    ['npc_chor', 'Wir gedulden uns auch. So lange schon. Kommt herunter.', 'whisper'],
  ]),

  // ── sb_vr_2 – Das Kinderzimmer (S11) ──────────────────────────────────────
  dialog('dlg_sb_vr_2', [
    ['p2', 'Da. An der Wand.'],
    [KIND, 'Die ist schief. Ich weiß.'],
    ['p1', 'Wer hat sie gemalt?'],
    [KIND, 'Jemand, der im Bett liegen musste. Von dort sieht die Wand anders aus.'],
    [KIND, 'Kommt. Hier wartet nichts mehr.'],
  ]),

  // ── sb_vr_3 – Hofstaat: memory echo of the council (played inside cs_vr_rat_der_sieben) ─────────────
  dialog('dlg_sb_vr_3', [
    [KOENIG, 'Die Ärzte sind fertig. Wir sind es nicht. Merek – sagt dem Rat, was Ihr Uns gesagt habt.'],
    ['boss_sandverschlinger', 'Es gibt einen Weg, Majestät. Sieben Ketten. Sieben Träger. Ein Lied.'],
    ['boss_sandverschlinger', 'Was man bindet, gehorcht der Krone. Auch das Gehen.'],
    ['boss_ylvara', 'Du bringst sie nicht zurück, Oswin.'],
    ['boss_ylvara', 'Du hältst nur alle anderen fest.'],
    [KOENIG, 'Marschall?'],
    [KOENIG, 'Der Marschall schweigt. Das nehmen Wir als Ja.'],
    [KOENIG, 'Es ist beschlossen. Zuerst für Unsere Tochter. Dann für alle.'],
  ]),

  // ── sb_vr_4 – Der Brief an die Sieben ────────────────────────────────────
  dialog('dlg_sb_vr_4', [
    [KIND, 'Das ist seine Schrift. Er hat immer zu fest aufgedrückt.'],
    [KIND, '„Auf dass die Krone künftig entscheide, wer geht.“'],
    [KIND, 'Wer geht.'],
    ['p2', 'Da steht: zuerst für seine Tochter.'],
    [KIND, 'Lest selbst weiter. Ich habe genug gelesen.'],
  ]),

  // ── sb_vr_5 – Der leere Stuhl ─────────────────────────────────────────────
  dialog('dlg_sb_vr_5', [
    ['p2', 'Ein Kinderstuhl. Neben dem Thron.'],
    ['p1', 'Kennst du ihn?'],
    [KIND, 'Fragt mich nicht. Noch nicht.'],
  ]),

  // ── sb_vr_6 – Die letzte Audienz: after-scene in the throne hall, branch on D3 ───────────────────────
  dialog(
    'dlg_sb_vr_6',
    [
      [KIND, 'Die Luftblase ist geplatzt. Jetzt wird der Stuhl nass, wie alles hier.'],
      [KIND, 'Er hat siebenhundert Jahre darauf geachtet. Jetzt muss es keiner mehr.'],
    ],
    {
      choices: [
        { text: 'Sie werden es erfahren.', requiresFlag: 'decision_krone_wahrheit', next: 'dlg_sb_vr_6_a', reward: { lore: ['lore_vr_12'] } },
        { text: 'Niemand wird es erfahren.', requiresFlag: 'decision_krone_legende', next: 'dlg_sb_vr_6_b', reward: { lore: ['lore_vr_12'] } },
      ],
    },
  ),
  dialog('dlg_sb_vr_6_a', [
    [KIND, 'Ihr wollt es ihnen sagen. Auch, dass er gut war?'],
    ['p1', 'Auch das.'],
    [KIND, 'Gut. Das eine ist ohne das andere nicht wahr.'],
  ]),
  dialog('dlg_sb_vr_6_b', [
    [KIND, 'Ihr schweigt für ihn. Das hat er sich gewünscht.'],
    [KIND, 'Schweigen wird nicht leichter, wenn man es teilt. Nur leiser.'],
    [KIND, 'Passt auf, dass ihr nicht anfangt zu warten. Er hat auch so angefangen.'],
  ]),

  // ── Seal wardens ─────────────────────────────────────────────────────────
  dialog('dlg_mb_gezeitenwaechter', [['vr_mb_gezeitenwaechter', 'Fluten.']]),

  dialog('dlg_mb_ertrunkene_hofdame', [
    ['vr_mb_ertrunkene_hofdame', 'Halt. Nicht weiter. Schuhe aus, und leise auf dem Gang.'],
    ['vr_mb_ertrunkene_hofdame', 'Die Prinzessin empfängt nicht. Sie ruht.'],
    ['p1', 'Wir suchen den König.'],
    ['vr_mb_ertrunkene_hofdame', 'Seine Majestät sitzt bei ihr, wenn die Audienz vorüber ist. Sie ist nie vorüber.'],
    ['vr_mb_ertrunkene_hofdame', 'Ihr tragt den Staub von draußen herein. Mit dem Staub kommt das Fieber. Geht.', 'angry'],
  ]),

  // ── boss_letzter_koenig – before the fight (+ NG+ branch) ─────────────────
  dialog(
    'dlg_boss_letzter_koenig_pre',
    [
      [HEROLD, 'Höret! Vor Seine Majestät treten: zwei, die schon gegangen sind.'],
      [KOENIG, 'Wir danken für euer Erscheinen. Die Audienz ist kurz heute; das Wasser steht hoch.'],
      [KOENIG, 'Sagt – ist sie mit euch gekommen?'],
      ['p1', 'Wer?'],
      [KOENIG, 'Sie ist nur kurz hinausgegangen. Ihr Stuhl ist trocken geblieben, seht ihr? Dafür haben Wir gesorgt.'],
      [KOENIG, 'Man sagt Uns, ihr kommt, um zu nehmen, was Wir halten. Das dürfen Wir nicht gestatten. Nicht, bevor sie heimkommt.'],
    ],
    {
      choices: [
        { text: 'Sie ist nicht mit uns gekommen.', next: 'dlg_boss_letzter_koenig_pre_warten' },
        { text: 'Wir kennen dich.', requiresFlag: 'ngplus_unlocked', next: 'dlg_boss_letzter_koenig_pre_ng' },
      ],
    },
  ),
  dialog('dlg_boss_letzter_koenig_pre_warten', [
    [KOENIG, 'Dann warten Wir weiter.'],
    [KOENIG, 'Der Hof möge die Bittsteller hinausgeleiten. Mit allen Ehren.'],
  ]),
  dialog('dlg_boss_letzter_koenig_pre_ng', [
    [KOENIG, 'Ihr. Wir haben von euch geträumt. Unter Wasser träumt man langsam.'],
    [KOENIG, 'Wir fragen nicht mehr, ob sie mit euch gekommen ist. Das wissen Wir jetzt.'],
    [KOENIG, 'Sagt Uns nur eines: Geht es ihr gut?', 'sad'],
    [KOENIG, 'Ihr müsst nicht antworten. Euer Schweigen ist freundlich. Das genügt Uns.'],
    [KOENIG, 'Dann bringen Wir es zu Ende. Noch einmal. Besser machen werden Wir es nicht.'],
  ]),

  // ── D3 – dlg_dec_krone (Bundentscheidung), inside cs_boss_letzter_koenig_death ─────────────────────
  dialog(
    'dlg_dec_krone',
    [
      [KOENIG, 'Hört mich an. Ihr beide. Einer allein soll das nicht entscheiden.'],
      [KOENIG, 'Draußen glauben sie an ein Ungeheuer. An sieben Heilige. An einen gütigen König, der mit seiner Stadt unterging.'],
      [KOENIG, 'Sagt ihnen nicht, dass es meinetwegen war.'],
      [KOENIG, 'Lasst ihnen die Legende. Sie ist das Einzige von mir, das man noch lieben kann.'],
    ],
    {
      setFlags: ['story_e1'],
      choices: [
        {
          text: '„Sie sollen es wissen.“',
          setFlags: ['decision_krone_wahrheit', 'key_zeugin'],
          reward: { coopPoints: 1, lore: ['lore_chronik_11'] },
          consequence: 'Die Zuflucht wird die Wahrheit hören – von euch. Und jemand, der zuhört, wird erfahren, warum.',
          next: 'dlg_dec_krone_wahrheit',
        },
        {
          text: '„Die Legende bleibt.“',
          setFlags: ['decision_krone_legende'],
          reward: {
            characterPoints: 1,
            items: [{ rarity: 'legendary', kind: 'artifact', artifact: 'art_fluch_des_koenigs' }],
            cosmetics: ['cos_banner_haus_elar'],
          },
          consequence: 'Ihr nehmt seine Krone und sein Geheimnis mit. Niemand wird euch helfen, es zu tragen.',
          next: 'dlg_dec_krone_legende',
        },
      ],
    },
  ),
  dialog('dlg_dec_krone_wahrheit', [
    [KOENIG, 'So sei es. Sagt es laut. Ich habe es nie gekonnt.'],
    [KOENIG, 'Und sagt ihr, dass ich gewartet habe. Nur das. Nicht, wie lange.'],
    [KOENIG, 'Die Krone lasst hier. Sie war schwer genug.'],
  ]),
  dialog('dlg_dec_krone_legende', [
    [KOENIG, 'Danke.'],
    [KOENIG, 'Nehmt die Krone. Zeigt sie ihnen, und sie werden nicht fragen. Das konnte sie immer.'],
    [KOENIG, 'Schweigen ist leicht. Am Anfang.'],
  ]),

  // ── D8 – dlg_dec_herold, inside cs_vr_exp3_outro ─────────────────────────
  dialog(
    'dlg_dec_herold',
    [
      [HEROLD, 'Höret! Im Namen Oswins des Vierten –'],
      [HEROLD, 'Höret. – Ich weiß nicht, was.', 'sad'],
      [HEROLD, 'In wessen Namen rufe ich jetzt? Es ist keiner mehr da.'],
      ['p2', 'Was willst du?'],
      [HEROLD, 'Wollen ist nicht vorgesehen. Ein Herold wird geschickt.'],
    ],
    {
      choices: [
        {
          text: '„Dein Dienst ist zu Ende.“',
          setFlags: ['decision_herold_entlassen'],
          consequence: 'Er wird den Stab ablegen. Wohin er danach geht, entscheidet er zum ersten Mal selbst.',
          next: 'dlg_dec_herold_entlassen',
        },
        {
          text: '„Ruf für die Zuflucht.“',
          setFlags: ['decision_herold_dienst'],
          consequence: 'Die Zuflucht bekommt einen Herold, der nicht schläft. Er wird rufen, was man ihm aufträgt.',
          next: 'dlg_dec_herold_dienst',
        },
      ],
    },
  ),
  dialog('dlg_dec_herold_entlassen', [
    [HEROLD, 'Zu Ende.'],
    [HEROLD, 'Siebenhundert Jahre vor leeren Bänken. Man wird müde vom Stehen. Das wusste ich nicht.'],
    [HEROLD, 'Nehmt den Stab. Er gehört dem, der als Letzter zugehört hat.'],
  ]),
  dialog('dlg_dec_herold_dienst', [
    [HEROLD, 'Für die Zuflucht.'],
    [HEROLD, 'Ich kenne die Zuflucht nicht. Aber ich kenne das Rufen.'],
    [HEROLD, 'Höret! – Ja. Das geht noch.'],
  ]),
];

DB.dialogs.addAll(D);

export const VR_STORY_DIALOGS = D;
