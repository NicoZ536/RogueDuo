/**
 * Chapter II – Aschelande: hub reactions (dlg_<npc>_nach_al ×7 with branches), Ilm's briefing, Reva's special
 * dialog after D7 "verraten", and quest turn-in dialogs (completeDialog) of this package's quests.
 * Order / conditions live in src/data/content/story/npcs.ts.
 */
import { DB } from '../../../registry';
import { NB, dialog } from './helpers';

// ── Ilm: briefing (before seal 2) ───────────────────────────────────────────
const ilmAuftrag = dialog('dlg_ilm_auftrag_al', [
  ['npc_ilm', 'Kommt näher. Ans Feuer. – Ja, es wärmt nicht viel. Es reicht.'],
  ['npc_ilm', 'Das zweite Siegel liegt in der Glutmark. Die Saumgänger sagen Aschelande. Dort hat Elarion einmal seine Klingen geschmiedet.'],
  ['npc_ilm', 'Seit dem Wald glimmt das Torfeuer unruhig. Etwas brennt dort, das längst ausgebrannt sein sollte.'],
  ['p2', 'Was erwartet uns?'],
  ['npc_ilm', 'Hohle. Viele. Sie stehen in Reihen. Lasst sie stehen, wenn sie euch lassen.'],
  ['npc_ilm', 'Und man erzählt von einem, der dort zählt. Hört nicht zu lange hin. Zahlen bleiben hängen.'],
  ['npc_ilm', 'Ihr seid noch müde vom ersten. Ich sehe es. Erschöpfung, meine Gebundenen. Noch.'],
  ['npc_ilm', 'Geht. Und kommt beide wieder.'],
]);

// ── Ilm: after seal 2 (branch maren) ────────────────────────────────────────
const ilmNach = dialog(
  'dlg_ilm_nach_al',
  [
    ['npc_ilm', 'Zwei.'],
    ['npc_ilm', 'Ihr habt es getragen. Ich habe es hier am Tor gespürt – das Feuer ist ruhiger geworden.'],
    ['npc_ilm', 'Noch fünf.'],
    ['npc_ilm', 'Sagt – wart ihr allein dort draußen? In der Asche sieht man Spuren von weit.'],
  ],
  {
    choices: [
      {
        text: '„Allein.“',
        requiresFlag: 'decision_maren_verschweigen',
        next: 'dlg_ilm_nach_al_a',
      },
      {
        text: '„Eine Frau. Mit zwei Ringen an einer Schnur.“',
        requiresFlag: 'decision_maren_verraten',
        next: 'dlg_ilm_nach_al_b',
        reward: { soulShards: 60 },
      },
    ],
  },
);

const ilmNachA = dialog('dlg_ilm_nach_al_a', [
  ['npc_ilm', 'Allein.'],
  ['npc_ilm', 'Gut.'],
  ['npc_ilm', 'Die Asche hält Spuren lange, wisst ihr. Länger als Worte.'],
  ['npc_ilm', 'Ruht euch aus. Ihr seid noch warm vom Feuer.'],
]);

const ilmNachB = dialog('dlg_ilm_nach_al_b', [
  ['npc_ilm', 'Zwei Ringe.'],
  ['npc_ilm', 'Ich danke euch. Das war nicht leicht zu sagen, und ihr habt es trotzdem gesagt.'],
  ['npc_ilm', 'Sie hätte nicht allein dort draußen sein sollen. Ich schicke Reva. Reva kennt die Asche.'],
  ['npc_ilm', 'Nehmt das. Für den Weg. – Nein, keine Fragen heute. Noch nicht.'],
]);

// ── Brannok: the smith's mark (branch glut) ─────────────────────────────────
const brannokNach = dialog(
  'dlg_brannok_nach_al',
  [
    ['npc_brannok', 'Hm. Ihr zwei. Kommt her.'],
    ['npc_brannok', 'Selmas Abschrift. Von den Formen. Da, am Rand, die Zeichnung.'],
    ['npc_brannok', 'Hammer im Ring. Drei Kerben drunter.'],
    ['npc_brannok', 'Das ist auf meinem Amboss. Seit ich denken kann.'],
    ['p1', 'Zufall.'],
    ['npc_brannok', 'Stahl lügt nicht. Zeichen auch nicht.'],
    ['npc_brannok', 'Hab nie gefragt, woher. Man fragt nicht nach dem Amboss, an dem man groß wird.'],
  ],
  {
    choices: [
      { text: '„Das Feuer dort ist aus.“', requiresFlag: 'decision_glut_loeschen', next: 'dlg_brannok_nach_al_a' },
      { text: '„Wir haben Glut mitgebracht.“', requiresFlag: 'decision_glut_hueten', next: 'dlg_brannok_nach_al_b' },
    ],
  },
);

const brannokNachA = dialog('dlg_brannok_nach_al_a', [
  ['npc_brannok', 'Aus.'],
  ['npc_brannok', 'Hm. Siebenhundert Jahre, und dann aus. Das muss einer erst mal fertigbringen.'],
  ['npc_brannok', 'Mein Vater hat gesagt: Ein Feuer, das man ausgehen lässt, ist nicht verloren. Es ist fertig.'],
  ['npc_brannok', 'Geht jetzt. Ich muss nachdenken. Mit dem Hammer.'],
]);

const brannokNachB = dialog('dlg_brannok_nach_al_b', [
  ['npc_brannok', 'Aus der Feste?'],
  ['npc_brannok', 'Hm. Gebt her. Die kommt in die Esse, ganz nach hinten.'],
  ['npc_brannok', 'Ich pass drauf auf. Einer muss.'],
  ['npc_brannok', 'Aber merkt euch eins. Die Glut da hat Ketten gegossen. Die Schuld geht nicht raus, nur weil man sie hütet.'],
]);

// ── Ysolde: burns without blisters ──────────────────────────────────────────
const ysoldeNach = dialog('dlg_ysolde_nach_al', [
  ['npc_ysolde', 'Setzt euch. Ärmel hoch. Beide.'],
  ['npc_ysolde', 'Verbrennung, linker Unterarm, handbreit. Beim anderen: rechter Unterarm. Spiegelgleich. Dieselbe Breite.'],
  ['npc_ysolde', 'Keine Blasen. Kein roter Rand. Tut das weh?'],
  ['p2', 'Kaum.'],
  ['npc_ysolde', 'Kaum. Haut, die brennt, wirft Blasen. Das ist keine Meinung, das ist Haut.'],
  ['npc_ysolde', 'Eure tut so, als hätte sie vergessen, wie das geht.'],
  ['npc_ysolde', 'Ich gebe euch Salbe. Nicht weil ihr sie braucht. Weil ich sehen will, ob sie wirkt.'],
  ['npc_ysolde', 'Interessant. Notiert.'],
]);

// ── Orrin: the chain link, then a change of subject ─────────────────────────
const orrinNach = dialog('dlg_orrin_nach_al', [
  ['npc_orrin', 'Ah, die Heimkehrer aus der Asche! Zeigt her, zeigt her – was hat die Glutmark euch geschenkt?'],
  ['npc_orrin', 'Obsidian, schön, schön. Sagen wir … ein halber Winter. Und das da, das Schwarze?'],
  ['p1', 'Ein Glied. Aus der Schlacke.'],
  ['npc_orrin', 'Leg es hin. Nein – nicht da. Weiter weg. Weiter.'],
  ['npc_orrin', 'Das ist nichts für meine Regale. Bringt es dem Schmied.', 'whisper'],
  ['npc_orrin', 'So! Unter uns: Habt ihr meine Kleine hier schon gesehen? Ein Kompass, der nach Süden zeigt. Immer. Stur wie ein Maultier. Ich mag sie.'],
  ['npc_orrin', 'Was wollte ich sagen … Ach. Nichts. Kommt morgen wieder, dann hab ich’s.'],
]);

// ── Selma: the date does not fit the chronicle ──────────────────────────────
const selmaNach = dialog('dlg_selma_nach_al', [
  ['npc_selma', 'Ich habe geprüft.'],
  ['npc_selma', 'Das Siegel ist echt. Das Papier stammt aus der Kanzleimühle von Auren. Die Tinte hat das Alter, das sie haben soll.'],
  ['npc_selma', 'Das Datum stimmt.'],
  ['p2', 'Dann stimmt die Chronik nicht.'],
  ['npc_selma', 'Man sagt nicht „stimmt nicht“. Man sagt: Sie lässt etwas aus.'],
  ['npc_selma', 'Drei Monate lässt sie aus. Das ist viel Papier für eine Lücke.'],
  ['npc_selma', 'Ich prüfe weiter. Die ältesten Bände. Die Gründungstexte.'],
  ['npc_selma', '… Die Gründungstexte vielleicht nicht. Noch nicht.'],
]);

// ── Reva: ranks ─────────────────────────────────────────────────────────────
const revaNach = dialog('dlg_reva_nach_al', [
  ['npc_reva', 'Ihr lebt. Gut.'],
  ['npc_reva', 'Ihr habt da draußen Soldaten gesehen. In Reih und Glied.'],
  ['p1', 'Hunderte.'],
  ['npc_reva', 'Reihe ist gut für ein Heer. Für euch ist Reihe falsch. In einer Reihe wartet einer auf den anderen.'],
  ['npc_reva', 'Paar heißt: Keiner wartet. Stellung. Schulter an Schulter.'],
  ['npc_reva', 'Zu langsam. Nochmal.'],
  ['npc_reva', 'Zwölf. Dreizehn. – Besser. Nochmal.'],
]);

// ── Fenn: the counting ──────────────────────────────────────────────────────
const fennNach = dialog('dlg_fenn_nach_al', [
  ['npc_fenn', 'Ihr seid zurück! Ich habe schon angefangen. „Im Glutland focht das Paar mit Flammen …“'],
  ['npc_fenn', 'Nein. Anders.'],
  ['npc_fenn', 'Stimmt es, dass er gezählt hat? Jeden einzeln?'],
  ['p2', `Bis 9${NB}412.`],
  ['npc_fenn', 'Neuntausendvierhundertzwölf. Wenn jeder nur eine Zeile bekommt, sind das zweihundert Seiten. Ich habe es ausgerechnet.'],
  ['npc_fenn', 'Ein Heldenlied hat zwölf Strophen.'],
  ['npc_fenn', 'Wie schreibt man über einen Sieg, wenn vorher neuntausend Namen kommen?'],
  ['npc_fenn', 'Entschuldigt. Ich schreibe erst die Namen. Den Sieg danach. Falls noch Platz ist.'],
]);

// ── Reva: Maren (only after D7 "verraten") ──────────────────────────────────
const revaMaren = dialog('dlg_reva_maren', [
  ['npc_reva', 'Paar. Kommt her. Nicht in die Halle. Hier.'],
  ['npc_reva', 'Ilm hat mich in die Asche geschickt. Wegen eurer Frau mit den Ringen.'],
  ['npc_reva', 'Ich hab sie gefunden. Drei Tage östlich der Glutwerke, bei den Kühltrögen.'],
  ['p1', 'Und?'],
  ['npc_reva', 'Sie hatte das Messer schon draußen. Dann hat sie mich erkannt. Dann hat sie es weggesteckt. Das war schlimmer.'],
  ['npc_reva', 'Ich kenne sie. Hab sie hier geschliffen, in dieser Halle. Sie und noch einen.'],
  ['npc_reva', 'Ich hab sie laufen lassen. Ilm hab ich gesagt, die Spur war kalt.'],
  ['npc_reva', 'Jetzt wisst ihr was über mich, das er nicht weiß. Damit sind wir quitt.'],
  ['npc_reva', 'Mehr gibt es heute nicht. Stellung.'],
]);

// ── Quest turn-in dialogs (QuestDef.completeDialog) ─────────────────────────

/** mq_al_1 – Brannok weighs the chain link from the slag. */
const brannokKettenglied = dialog('dlg_brannok_al_kettenglied', [
  ['npc_brannok', 'Hm. Legt’s auf den Amboss. Langsam.'],
  ['npc_brannok', 'Gegossen. Nicht geschmiedet. Am Stück, ohne Naht.'],
  ['npc_brannok', 'Wer gießt Ketten? Kette schmiedet man. Glied für Glied.'],
  ['p1', 'Und wenn sie so groß sein muss?'],
  ['npc_brannok', 'Dann braucht man Formen. So groß wie ein Haus.'],
  ['npc_brannok', 'Und einen, der bezahlt. So was gießt keiner aus eigenem Willen.'],
  ['npc_brannok', 'Lasst es hier. Ich seh’s mir an, wenn’s still ist.'],
]);

/** mq_al_2 – Selma receives the copy of the casting order. */
const selmaGussauftrag = dialog('dlg_selma_al_gussauftrag', [
  ['npc_selma', 'Ihr habt mir etwas mitgebracht. Zeigt her. – Bitte nicht knicken.'],
  ['npc_selma', 'Ein Gussauftrag. Siegel der Krone, Kanzleischrift. Lenzmond zwölfhundertvierundachtzig.'],
  ['npc_selma', 'Lenzmond.'],
  ['npc_selma', 'Laut der dritten Abschrift der Chronik kam der Verschlinger im Brachmond. Ohne Vorzeichen.'],
  ['p1', 'Drei Monate.'],
  ['npc_selma', 'Drei Monate. Man bestellt keine Ketten für einen Feind, der noch nicht gekommen ist.'],
  ['npc_selma', 'Es sei denn, jemand hat sich im Datum geirrt. Ich prüfe das.'],
]);

/** sq_al_schmiedezeichen – Brannok learns whose mark is on his anvil. */
const brannokSchmiedezeichen = dialog('dlg_brannok_al_schmiedezeichen', [
  ['npc_brannok', 'Hm. Zeigt her, was ihr gefunden habt.'],
  ['npc_brannok', '„Brann, Formenbauer. Zeichen: Hammer im Ring, drei Kerben.“'],
  ['npc_brannok', 'Brann.'],
  ['npc_brannok', 'Mein Großvater hieß Brann. Dessen Großvater auch. Bei uns heißt jeder Dritte so.'],
  ['npc_brannok', 'Der Amboss ging immer an den Ältesten. Mit dem Zeichen drauf. Keiner hat gesagt, wer’s eingeschlagen hat.'],
  ['p1', 'Jetzt weißt du es.'],
  ['npc_brannok', 'Hm. Jetzt weiß ich’s.'],
  ['npc_brannok', 'Stahl lügt nicht. Aber er erzählt auch nichts, wenn man ihn nicht fragt.'],
]);

/** sq_al_heerliste – Fenn learns what numbers are. */
const fennHeerliste = dialog('dlg_fenn_al_heerliste', [
  ['npc_fenn', 'Ich habe sie abgeschrieben. Die Namen. Nicht alle – die, die ihr mitgebracht habt.'],
  ['npc_fenn', 'Gerhart Lomm, Lanzenträger. Jannik Sehl, Trommler. Ida Marr, Feldschreiberin.'],
  ['npc_fenn', 'Wisst ihr, was seltsam ist? Beim Abschreiben wird man langsamer. Bei jedem Namen ein bisschen.'],
  ['p2', 'Gut so.'],
  ['npc_fenn', 'Ich habe die Strophe über die Glutmark gestrichen. Da stehen jetzt die Namen.'],
  ['npc_fenn', 'Das ist kein Lied mehr. – Ist das schlimm? Dass es kein Lied mehr ist?'],
]);

DB.dialogs.addAll([
  ilmAuftrag,
  ilmNach,
  ilmNachA,
  ilmNachB,
  brannokNach,
  brannokNachA,
  brannokNachB,
  ysoldeNach,
  orrinNach,
  selmaNach,
  revaNach,
  fennNach,
  revaMaren,
  brannokKettenglied,
  selmaGussauftrag,
  brannokSchmiedezeichen,
  fennHeerliste,
]);
