/**
 * Chapter III – boss files (lore_akte_gezeitenwaechter, lore_akte_ertrunkene_hofdame, lore_boss_letzter_koenig),
 * the two NG+ memories from the point of view of the dead (lore_ng_vr_01/02) and the Geleit vignette
 * lore_epilog_krone (unlocked by decision_krone_wahrheit, STORY_BIBLE §7.3).
 */
import { DB } from '../../../registry';
import type { LoreDef } from '../../../types';
import { paras } from './helpers';

const R = 'versunkenes_reich' as const;

const L: LoreDef[] = [
  {
    id: 'lore_akte_gezeitenwaechter',
    title: 'Akte: Der Gezeitenwächter',
    category: 'bossakte',
    region: R,
    order: 14,
    unlockFlag: 'exp_vr_exp1_done',
    text: paras(
      'Bezeichnung: Schleusenmeister der Kronschleusen. Stundenwerk aus Sahrem, Baureihe drei. In den Gassen „der Gezeitenwächter“ genannt.',
      'Bauart: Der Rumpf ist ein Schleusenrad, die vier Arme enden in Ventilen, der Kopf ist eine Bronzeglocke mit einem Auge aus Sonnenglas. Geliefert 1273 E. Z., um Tiefenhall gegen die Frühjahrsflut zu halten. Elf Jahre lang ist kein Keller vollgelaufen.',
      'Befund: Das Werk führt einen einzigen Befehl aus, erteilt am Tag der Schwarzen Sonne unter dem Siegelring des Königs: fluten. Ein Gegenbefehl ist nie eingegangen. Stundenwerk fragt nicht, ob ein Befehl noch Sinn ergibt. Es fragt nur, ob er widerrufen wurde.',
      'Verhalten: Er hält den See auf Höchststand und behandelt jede Absenkung als Störung, die zu beheben ist. Lebende behandelt er wie Treibgut.',
      'Schwachstelle: Drehen sich beide Ventilräder seiner Kammer zugleich, läuft das Wasser ab und sein Werk überhitzt. Eine Hand allein erreicht nie beide Räder.',
      'Nachbemerkung: In seinem Pegelbuch steht als Letztes „Rückfrage: keine.“ Man liest das zweimal und versteht es beim zweiten Mal anders.',
    ),
  },
  {
    id: 'lore_akte_ertrunkene_hofdame',
    title: 'Akte: Dame Irmeline',
    category: 'bossakte',
    region: R,
    order: 15,
    unlockFlag: 'exp_vr_exp2_done',
    text: paras(
      'Name: Dame Irmeline, Erste Kammerfrau und Amme Ihrer Hoheit der Prinzessin. Im Dienst des Hauses Elar seit 1271 E. Z., dem Geburtsjahr der Prinzessin.',
      'Herkunft: Tochter eines Fährmanns vom Kronsee. Kam als Amme an den Hof und blieb, als niemand mehr eine Amme brauchte – weil die Prinzessin sie brauchte.',
      'Befund: Als das Wasser stieg, ging sie die Treppe hinauf statt hinunter, in das Zimmer der Prinzessin, das seit Monaten leer stand. Heute bewacht sie den Vorsaal der Thronhalle und weist jeden ab, der zur Prinzessin will. Sie glaubt, sie sei die Letzte, die weiß, dass das Kind nur schläft.',
      'Verhalten: Formvollendet bis zum letzten Schlag. Sie knickst, bevor sie angreift. Wer laut ist, wird zum Schweigen gebracht. Wer zu nah kommt, wird unter Wasser gehalten, bis er still ist – so, wie man einem Kind die Hand auf den Mund legt, damit es die Schlafende nicht weckt.',
      'Schwachstelle: Sie hält immer nur einen fest. Der andere ist frei, sie zu stören.',
      'Fundsache: In ihrer rechten Hand ein Haarband aus blauer Seide, für ein Kind von etwa dreizehn Jahren.',
    ),
  },
  {
    id: 'lore_boss_letzter_koenig',
    title: 'Akte: Oswin IV., der letzte König',
    category: 'bossakte',
    region: R,
    order: 16,
    text: paras(
      'Name: Oswin, Vierter dieses Namens, genannt der Gütige. Letzter König von Elarion aus dem Hause Elar. Gekrönt 1262 E. Z. in Tiefenhall, vermählt 1265 mit Ylvara von Hochfirn. Eine Tochter, Liora, geboren 1271, gestorben im Lenzmond 1284 am Grauen Fieber.',
      'Was die Chronik sagt: Er ging mit seinem Hof unter, als der Verschlinger die Residenz in die Tiefe riss. Er gilt als der beste König, den Elarion hatte.',
      'Was in Tiefenhall zu finden war: Er befahl die Zügelung. Er ließ die Ketten gießen, die Träger rufen und das Lied lernen, um den Tod seiner Tochter zurückzunehmen – und danach jeden anderen Tod nach dem Willen der Krone. Als es misslang, öffnete er die Kronschleusen über seiner eigenen Stadt, damit das, was aus dem Riss kam, seinen Hof nicht holte. Dann setzte er sich und wartete.',
      'Siebenhundert Jahre lang hielt er Audienz unter Wasser, vor einem Hof, der sich in der Strömung verneigte, neben einem kleinen Stuhl, den er trocken hielt.',
      'Befund: Er war gütig. Das hat nichts verhindert.',
      'Er sprach bis zuletzt von sich in der Mehrzahl. Erst im Sterben sagte er „ich“.',
      'Das dritte Siegel ist getragen.',
    ),
  },

  // ── NG+ – memories from the side of the dead ─────────────────────────────
  {
    id: 'lore_ng_vr_01',
    title: 'Irmeline singt',
    category: 'erinnerung',
    region: R,
    order: 17,
    ngPlus: true,
    unlockFlag: 'ngplus_unlocked',
    text: paras(
      'Aus dem Gedächtnis der Schwelle. Eine Stimme unter vielen, die für einen Augenblick allein spricht.',
      'Ich bin im Wasser, und ich bin nicht im Wasser. Ich bin da, wo alle sind, die nicht weiterkommen. Es ist eng hier. Man steht dicht, und man kennt niemanden, und dann kennt man alle.',
      'Ich singe. Das Lied der Kronschiffer, die dritte Strophe, wie früher am Bett. Die anderen um mich herum summen mit, ohne es zu wollen. Ein Fischer. Ein Gardist, der noch immer die Hände um eine Hellebarde legt, die er nicht mehr hat. Ein Kind, das nicht meins ist.',
      'Ich weiß, dass sie nicht hier ist. Ich spüre, wo sie ist: weiter vorn, ganz am Rand, wo es zieht. Sie hält etwas fest, und es ist schwer, und sie ist müde. Ich komme nicht zu ihr. Es sind zu viele zwischen uns.',
      'Also singe ich lauter. Wer rudert, der rudert. Wer ruht, der ruht.',
      'Wenn sie mich hört, soll sie wissen, dass sie loslassen darf. Dass es ihr niemand übel nimmt. Dass hinten jemand wartet, der das Lied noch kann.',
    ),
  },
  {
    id: 'lore_ng_vr_02',
    title: 'Was der König dem Stuhl erzählte',
    category: 'erinnerung',
    region: R,
    order: 18,
    ngPlus: true,
    unlockFlag: 'ngplus_unlocked',
    text: paras(
      'Aus dem Gedächtnis der Schwelle. Es sind sehr viele Tage, und sie klingen alle gleich.',
      '„Heute kamen keine Bittsteller. Das Wasser stand hoch. Der Herold hat trotzdem gerufen; er ist ein treuer Mann.',
      'Die Kammerfrau sagt, du ruhst. Wir lassen dich ruhen.',
      'Wir haben heute an den Winter gedacht, in dem du das Eis auf dem See sehen wolltest. Du warst sieben. Wir haben dich in den Mantel deiner Mutter gewickelt, und du hast gesagt, das Eis singt. Es hat nicht gesungen. Es hat geknackt. Du hast darauf bestanden, dass es singt.',
      'Wir haben nachgedacht, ob Wir etwas anders hätten tun sollen. Wir sind zu keinem Ergebnis gekommen. Morgen denken Wir weiter.',
      'Die Glocke hat einmal geschlagen. Die Audienz ist eröffnet. Wir warten noch einen Augenblick. Du kommst gewiss gleich.“',
      'Darunter, an einem einzigen Tag nach sehr vielen gleichen Tagen, ganz leise und ohne Wir: „Ich glaube, du kommst nicht.“',
      'Am nächsten Tag beginnt es wieder von vorn.',
    ),
  },

  // ── Geleit vignette (decision D3 „wahrheit“) ─────────────────────────────
  {
    id: 'lore_epilog_krone',
    title: 'Die Glocke schlägt zweimal',
    category: 'erinnerung',
    region: R,
    order: 19,
    unlockFlag: 'decision_krone_wahrheit',
    text: paras(
      'Was aus dem dritten Träger wurde.',
      'Am Kronsee, dort, wo Tiefenhall unter dem Wasser liegt, schlägt eines Tages die Glocke der Wasserpforte ein zweites Mal. Niemand hat sie geläutet. Die Strömung hat den Klöppel bewegt, oder etwas anderes.',
      'Zweimal: Die Audienz ist beendet.',
      'Der Hof, der sich siebenhundert Jahre lang in der Strömung verneigt hat, richtet sich auf, einer nach dem anderen. Sie gehen nicht fort. Sie stehen nur gerade, wie Menschen stehen, wenn der König den Saal verlassen hat und man nicht mehr fürchten muss, etwas falsch zu machen.',
      'In der Zuflucht steht auf Seite neun der Chronik ein neuer Text. Er ist kürzer als der alte und schwerer zu lesen. Fenn singt das Lied vom Gütigen nicht mehr; er singt eine Strophe, in der ein Vater zu fest hält. Die Kinder der Zuflucht mögen sie nicht. Sie verstehen sie trotzdem.',
      'Auf dem Thron von Tiefenhall liegt keine Krone. Daneben steht ein kleiner Stuhl, nass wie alles andere. Es ist ein Stuhl. Mehr muss er nicht mehr sein.',
    ),
  },
];

DB.lore.addAll(L);

export const VR_LORE_AKTEN = L;
