/**
 * Chapter V hub dialogs: Ilm's briefing, the two "forgotten desert" scenes (until seal 5) and the seven
 * one-time reactions after the chapter (dlg_<npc>_nach_vw – the chapter of confessions, bible §4.1).
 *
 * Branches: Ysolde (D9, optional), Reva (D7, always set), Fenn (D5, always set). Also the turn-in dialog of
 * sq_vw_namen_der_dreizehn (D5 branch: all thirteen names or only three).
 */
import { DB } from '../../../registry';
import { dialog } from './helpers';

DB.dialogs.addAll([
  // ───────────────────────────────────────────── briefing (seal 4 carried, seal 5 not)
  dialog('dlg_ilm_auftrag_vw', [
    ['npc_ilm', 'Kommt näher. Ans Feuer. – So.'],
    ['npc_ilm', 'Südlich vom Saum liegt Sand. Früher lag dort Sahrem. Eine Stadt, in der mehr geschrieben als gegessen wurde.'],
    ['npc_ilm', 'Das fünfte Siegel ist dort. Unter dem Archiv.'],
    ['p1', 'Was wartet dort?'],
    ['npc_ilm', 'Ein Archiv, das sich selbst bewacht. Und einer, der zu viel wusste.'],
    ['npc_ilm', 'Wer aus der Wüste zurückkommt, erzählt nichts. Nicht, weil er schweigt. Er vergisst es auf dem Heimweg.'],
    ['npc_ilm', 'Erschreckt nicht, wenn man euch hier fragt, wo ihr gewesen seid. Man wird es nicht wissen. Ihr vielleicht auch nicht.'],
    ['npc_ilm', 'Zwei Funken aus dem Torfeuer. Haltet sie dicht am Leib.'],
    ['npc_ilm', 'Vier habt ihr getragen. Noch drei. – Geht. Ich bin hier.'],
  ]),

  // ───────────────────────────────────────────── the hub forgets (exp_vw_exp1_done, not seal_5_restored)
  dialog('dlg_selma_vw_vergessen', [
    ['npc_selma', 'Ah. Ihr. Man hat euch heute noch gar nicht gesehen. – Oder?'],
    ['p2', 'Wir waren fort. In der Wüste.'],
    ['npc_selma', 'In der Wüste. Gewiss. Dann hätte man es eingetragen. Man trägt jede Rückkehr ein.'],
    ['npc_selma', 'Das Register der Expeditionen. Hier. Das Datum steht oben, in meiner Hand.'],
    ['npc_selma', 'Darunter ist nichts. Nicht ausradiert, nicht verwischt. Leer, als hätte man nie die Feder angesetzt.'],
    ['npc_selma', 'Erzählt es noch einmal. Langsam. Man schreibt mit.'],
    ['npc_selma', '…', 'afraid'],
    ['npc_selma', 'Verzeiht. Wovon spracht ihr eben?'],
    ['npc_selma', 'Eine fehlende Seite kann man suchen. Eine leere nicht. Man merkt sich das.'],
  ]),

  dialog('dlg_fenn_vw_leere_seite', [
    ['npc_fenn', 'Da seid ihr ja! Ich wollte gerade die neue Strophe … Moment.'],
    ['npc_fenn', 'Ich hatte sie. Ich weiß, dass ich sie hatte. Drei Zeilen über – über Sand? Kann das sein?'],
    ['npc_fenn', 'Die Seite ist leer. Seht ihr? Die Tinte. Ysolde mischt sie mir, vielleicht hat sie sich vermessen.'],
    ['p1', 'Wir waren in der Wüste.'],
    ['npc_fenn', 'Wüste. Ja. Mit ü. Ich schreib’s mir an den Rand, damit –'],
    ['npc_fenn', 'So. Steht da. – Steht nicht da. Ich hab doch eben …'],
    ['npc_fenn', 'Also – nein. Anders. Ich nehme Selmas Tinte. Die schwarze. Und ihr erzählt mir alles von vorn, wenn ihr wiederkommt.'],
    ['npc_fenn', 'Ich lass die Seite frei. Für alle Fälle.'],
  ]),

  // ───────────────────────────────────────────── reactions after the chapter (seal 5 carried, not seal 6)
  dialog('dlg_brannok_nach_vw', [
    ['npc_brannok', 'Hm. Kommt rein. Tür zu.'],
    ['npc_brannok', 'Hab die Truhe hinten aufgemacht. Dreißig Jahre nicht.'],
    ['npc_brannok', 'Klingen. Ein Streitkolben, ein Bogen ohne Sehne.'],
    ['npc_brannok', 'Zweiundzwanzig Stück.'],
    ['p2', 'Wem gehörten die?'],
    ['npc_brannok', 'Paaren. Vor euch.'],
    ['npc_brannok', 'Was von ihnen zurückkam, kam auf meinen Amboss. Vierundzwanzig waren’s. Von den Letzten kam nichts.'],
    ['npc_brannok', 'Zwei hab ich umgeschmiedet. Die habt ihr am ersten Tag in die Hand gekriegt.'],
    ['npc_brannok', 'Ilm hat gesagt, es nähm euch den Mut. Ich hab’s ihm versprochen.'],
    ['npc_brannok', 'Stahl lügt nicht. Ich schon, dreißig Jahre lang.'],
    ['npc_brannok', 'Nehmt nichts davon. Ihr solltet’s nur gesehen haben.'],
  ]),

  dialog(
    'dlg_ysolde_nach_vw',
    [
      ['npc_ysolde', 'Setzt euch. Beide. Ärmel hoch.'],
      ['npc_ysolde', 'Ihr kommt aus der Wüste und wisst etwas, das ihr vorher nicht wusstet. Man sieht es an den Pupillen. Notiert.'],
      ['npc_ysolde', 'Dann bin ich dran. Die Tränke, die ich euch mische. Der Grundstoff ist kein Quellwasser.'],
      ['npc_ysolde', 'Es ist Schwellenwasser. Es hält euer Band zusammen. Ilm bringt es mir in einem Krug. Woher, hat er nie gesagt.'],
      ['p1', 'Seit wann?'],
      ['npc_ysolde', 'Seit eurem ersten Tag. Und davor beim dreizehnten Paar, nach derselben Rezeptur. Sie stand schon im Buch, als ich kam.'],
      ['npc_ysolde', 'Ich hätte fragen müssen, wozu ein lebender Mensch so etwas braucht. Ich habe es nicht getan. Es war zu interessant.'],
      ['npc_ysolde', 'Das ist kein Befund. Das ist eine Ausrede. Notiert.'],
    ],
    {
      choices: [
        { text: 'Und du? Wie geht es dir?', requiresFlag: 'decision_tauherz_ysolde', next: 'dlg_ysolde_nach_vw_a' },
        { text: 'Dein Husten.', requiresFlag: 'decision_tauherz_behalten', next: 'dlg_ysolde_nach_vw_b' },
        { text: 'Wir gehen.' },
      ],
    },
  ),
  dialog('dlg_ysolde_nach_vw_a', [
    ['npc_ysolde', 'Gesund. Seit dem Tauherz. Ich huste nicht mehr und ertappe mich dabei, wie ich darauf warte.'],
    ['npc_ysolde', 'Ihr habt mir etwas gegeben, das ihr selbst gebraucht hättet. Ich mische euch etwas Besseres als Schwellenwasser. Das ist kein Versprechen. Es ist eine Notiz.'],
  ]),
  dialog('dlg_ysolde_nach_vw_b', [
    ['npc_ysolde', 'Unverändert. Das Fieber ist geduldig. Ich auch.'],
    ['npc_ysolde', 'Ihr habt das Tauherz behalten. Richtig so. Ein Befund mit Zukunft geht vor.'],
  ]),

  dialog('dlg_orrin_nach_vw', [
    ['npc_orrin', 'Ah, meine Lieben. Kommt, kommt. Nein, nichts anfassen. Heute nicht.'],
    ['npc_orrin', 'Ihr habt da draußen Dinge gelesen, die man besser nicht liest. Dann les ich euch auch was vor. Unter uns.'],
    ['npc_orrin', 'Ich bin nicht hergekommen, weil ich Zuflucht brauchte. Ich kam mit einem Karren voll Ware, die mir nicht gehörte.'],
    ['npc_orrin', 'Reliktschmuggel. Vierzig Jahre. Sonnenglas aus Gräbern. Ringe von Fingern, die sie nicht mehr brauchten.'],
    ['p2', 'Warum bist du geblieben?'],
    ['npc_orrin', 'Das Torfeuer. Sagen wir … aus Geschäftssinn.'],
    ['npc_orrin', 'Das war halb gelogen. Die andere Hälfte erzähl ich euch, wenn ich mutiger bin. Sagen wir … zwei gute Winter.'],
    ['npc_orrin', 'So. Jetzt wisst ihr’s. Ich schulde euch nichts mehr. Fast nichts.'],
  ]),

  dialog('dlg_selma_nach_vw', [
    ['npc_selma', 'Die Wüstenseiten haben sich gefüllt. Heute früh. In meiner Hand, Wort für Wort, was ihr berichtet habt.'],
    ['npc_selma', 'Man hatte also nicht vergessen. Man hatte es nur nicht.'],
    ['npc_selma', 'Dann schuldet man euch etwas, das man nie vergessen konnte. Leider.'],
    ['npc_selma', 'Die Gründungstexte der Saumwacht. Siebenhundertdrei Jahre. Einunddreißig Torwächter, die alle Ilm hießen.'],
    ['npc_selma', 'Eine Handschrift. Dasselbe g mit der offenen Schleife. Durch alle Jahrhunderte.'],
    ['p1', 'Seit wann weißt du es?'],
    ['npc_selma', 'Seit neun Jahren. Man hat geschwiegen. Man hatte Angst, was aus der Zuflucht wird, wenn man fragt.'],
    ['npc_selma', 'Ich frage ihn nicht. Noch nicht. Aber ich habe aufgehört, ihm die Federn zu schneiden.'],
  ]),

  dialog(
    'dlg_reva_nach_vw',
    [
      ['npc_reva', 'Stellung. – Nein. Heute nicht. Setzt euch.'],
      ['npc_reva', 'Ich hab euch vom Saum reingetragen. Das wisst ihr. Ich war nicht zufällig da draußen.'],
      ['npc_reva', 'Ilm hat mich geschickt. Er hat gesagt: Bring mir zwei, die schon verloren sind.'],
      ['npc_reva', 'Ihr lagt da, Hand in Hand. Ich wusste, dass euch keiner mehr flickt. Ich hab euch trotzdem getragen.'],
      ['p2', 'Und die vor uns?'],
      ['npc_reva', 'Wolter und Hilke. Arvid und Madlen. Maren und Joss. Alle hier geschliffen. Keiner kam zurück.'],
      ['npc_reva', 'Ich hab euch härter rangenommen als die. Hat nichts mit Mögen zu tun. – Doch. Hat es.'],
    ],
    {
      choices: [
        { text: 'Du hast Maren laufen lassen.', requiresFlag: 'decision_maren_verraten', next: 'dlg_reva_nach_vw_a' },
        { text: 'Weiß Maren das?', requiresFlag: 'decision_maren_verschweigen', next: 'dlg_reva_nach_vw_b' },
      ],
    },
  ),
  dialog('dlg_reva_nach_vw_a', [
    ['npc_reva', 'Hab ich. Weil ich da schon halb wusste, was ich euch heute sag.'],
    ['npc_reva', 'Das war das letzte Mal, dass ich für ihn wen eingefangen hab. Nochmal mach ich das nicht.'],
  ]),
  dialog('dlg_reva_nach_vw_b', [
    ['npc_reva', 'Sie weiß es. Sie hat nie gefragt. Sie hat mich nur angesehen, als sie gegangen ist.'],
    ['npc_reva', 'Sie hatte recht, die Zuflucht zu meiden. Sagt ihr das, wenn ihr sie seht. Von mir.'],
  ]),

  dialog('dlg_ilm_nach_vw', [
    ['npc_ilm', 'Ihr steht anders. – Nein. Ihr steht vor mir. Nicht mehr neben mir.'],
    ['p1', 'Wir haben den Vertrag gelesen.'],
    ['npc_ilm', 'Ja.'],
    ['p2', 'Erklär es.'],
    ['npc_ilm', 'Nein.'],
    ['npc_ilm', 'Nicht, weil ich es euch nicht schulde. Weil ich es nicht kann, ohne zu lügen. Und euch belüge ich nicht.'],
    ['npc_ilm', 'Ich habe ausgelassen. Das ist etwas anderes. Ich weiß, dass es für euch nicht anders klingt.'],
    ['npc_ilm', 'Fragt die Stimme. Im Abgrund. Sie hat alles gehört, was in jener Nacht gesagt wurde.'],
    ['npc_ilm', 'Fünf. Zwei noch. – Ich bin hier. Ich gehe nirgendwohin.'],
  ]),

  dialog(
    'dlg_fenn_nach_vw',
    [
      ['npc_fenn', 'Ich muss euch was zeigen. Jetzt, bevor ich’s mir anders überlege. Hinter den Vorhang.'],
      ['npc_fenn', 'Fächer. Dreizehn. Ein Kamm, ein Handschuh, eine Flöte, zwei Ringe an einer Schnur. Keine Namen. Nirgends.'],
      ['npc_fenn', 'Und das hier. Meine zweite Chronik. Da schreib ich rein, was nicht ins Lied passt.'],
      ['npc_fenn', 'Ich hab Ilm nie gefragt. Ich hab gedacht, wenn ich’s aufschreibe, muss ich nicht fragen.'],
      ['p1', 'Wir haben ihre Namen gesehen.'],
      ['npc_fenn', 'Ihr – wirklich? Dann sagt sie mir. Langsam. Ich will keinen falsch schreiben.'],
    ],
    {
      choices: [
        { text: 'Alle dreizehn.', requiresFlag: 'decision_name_nennen', next: 'dlg_fenn_nach_vw_a' },
        { text: 'Es sind nur drei geblieben.', requiresFlag: 'decision_name_verwehen', next: 'dlg_fenn_nach_vw_b' },
      ],
    },
  ),
  dialog('dlg_fenn_nach_vw_a', [
    ['npc_fenn', 'Hedda und Corvin. Ansgar und Lioba. Rike und – zweimal Rike? Gut. Zweimal Rike.'],
    ['npc_fenn', 'Dreizehn Zeilen. Die vierzehnte lass ich frei. Nicht für euch. Nur … frei.'],
    ['npc_fenn', 'Die gehören an die Wand. Hier, neben die Fächer. Helft ihr mir?'],
  ]),
  dialog('dlg_fenn_nach_vw_b', [
    ['npc_fenn', 'Tilda und Bero. Maren und Joss. Und zweimal Rike – ja, so was bleibt hängen.'],
    ['npc_fenn', 'Zehn Zeilen, in die ich nichts schreiben kann. Ich lass sie trotzdem stehen. Leer ist auch ein Eintrag.'],
    ['npc_fenn', 'Wenigstens drei an die Wand. Helft ihr mir?'],
  ]),

  // ───────────────────────────────────────────── turn-in of sq_vw_namen_der_dreizehn
  dialog(
    'dlg_sq_vw_namen_der_dreizehn_ende',
    [
      ['npc_fenn', 'Fertig. Ich hab jeden Buchstaben zweimal nachgezogen. Damit der Sand nicht drankommt.'],
      ['npc_fenn', 'Ilm ist heute früh vorbeigegangen. Er ist stehen geblieben. Lange. Gesagt hat er nichts.'],
    ],
    {
      choices: [
        { text: 'Lies sie vor.', requiresFlag: 'decision_name_nennen', next: 'dlg_sq_vw_namen_der_dreizehn_ende_a' },
        { text: 'Lies vor, was blieb.', requiresFlag: 'decision_name_verwehen', next: 'dlg_sq_vw_namen_der_dreizehn_ende_b' },
      ],
    },
  ),
  dialog('dlg_sq_vw_namen_der_dreizehn_ende_a', [
    ['npc_fenn', 'Dreizehn Paare. Sechsundzwanzig Namen. Ich hab gezählt, als wären es meine.'],
    ['npc_fenn', '„Und sie gingen.“ Das schreib ich drunter. Das stimmt für alle.'],
  ]),
  dialog('dlg_sq_vw_namen_der_dreizehn_ende_b', [
    ['npc_fenn', 'Drei Paare. Und zehn glatte Steine dazwischen. Ich hab sie trotzdem eingesetzt.'],
    ['npc_fenn', 'Wer vorbeigeht, soll sehen, dass da jemand fehlt. Das ist auch eine Art Name.'],
  ]),
]);
