/**
 * Hub dialogs (global package): Selma, Reva.
 * Owned ids per docs/STORY_BIBLE.md §8/§16.2: dlg_<npc>_intro, _default_1..3, _ng (+ ending branches _ng_<ending>).
 * Additional global ids: topics (dlg_<npc>_thema_*), building/quest reactions (dlg_<npc>_ausbau_*, quest
 * completeDialogs dlg_selma_luecken, dlg_selma_dritter_weg, dlg_reva_erstes_band, dlg_reva_resonanz,
 * dlg_reva_albtraum, dlg_reva_verdammnis).
 */
import { DB } from '../../../registry';
import type { DialogDef } from '../../../types';
import { branch, dialog, leave, topic } from './helpers';

const list: DialogDef[] = [];
const add = (d: DialogDef): void => {
  list.push(d);
};

// ─────────────────────────────────────────────────────────────────────────────
// Selma – Archivarin
// ─────────────────────────────────────────────────────────────────────────────

const selmaTopics = (late = false): ReturnType<typeof topic>[] => [
  topic('„Erzähl von den Sieben.“', 'dlg_selma_thema_sieben'),
  late
    ? topic('„Was schreibst du jetzt?“', 'dlg_selma_thema_jetzt')
    : topic('„Wer waren die Torwächter vor Ilm?“', 'dlg_selma_thema_waechter'),
  topic('„Die Berichtigung, vorn im Buch …“', 'dlg_selma_thema_berichtigung', 'decision_krone_wahrheit'),
  leave('„Wir bringen dir mehr.“'),
];

add(
  dialog('dlg_selma_intro', [
    ['selma', 'Ihr seid die Gebundenen. Bitte nichts anfassen, worauf Staub liegt. Der Staub ist älter als ihr.'],
    ['selma', 'Selma. Archivarin. Ich führe die Chronik der Saumwacht – und alles, was davor war, soweit es den Weg hierher gefunden hat.'],
    ['p1', 'Wie alt ist die Zuflucht?'],
    ['selma', 'Nicht „ungefähr siebenhundert“. Siebenhundertdrei.'],
    ['selma', 'Man gewöhnt sich Genauigkeit nicht ab, nur weil die Welt untergegangen ist.'],
    ['selma', 'Laut der Gründungsrolle, erste Abschrift, hat der Torwächter Ilm die Saumwacht im dritten Jahr nach der Finsternis gegründet.'],
    ['selma', 'Seitdem trägt jeder Torwächter diesen Namen. Einunddreißig. Ich habe sie alle im Register.'],
    ['selma', 'Was ihr draußen findet – Briefe, Tafeln, Erinnerungen –, bringt es her. Auch Bruchstücke. Gerade Bruchstücke.'],
    ['selma', 'Eine Chronik mit Lücken ist eine Behauptung. Ich möchte, dass sie wieder ein Bericht wird.'],
    ['p2', 'Wir bringen, was wir finden.'],
    ['selma', 'Und lest es, bevor ihr es mir gebt. Man sollte wissen, wofür man den Kopf hinhält.'],
  ]),
);

add(
  dialog(
    'dlg_selma_default_1',
    [
      ['selma', 'Laut Regal vier, drittes Fach, ist das hier eine Abschrift der Legende.'],
      ['selma', 'Laut meinem Gedächtnis ist es eine schlechte. Bringt mir Neues. Das Alte kann ich auswendig.'],
    ],
    { choices: selmaTopics() },
  ),
);

add(
  dialog(
    'dlg_selma_default_2',
    [
      ['selma', 'Leise, bitte. Ich schreibe nach.'],
      ['selma', 'Etwas, das ihr gebracht habt, passt nicht zu etwas, das hier steht.'],
      ['selma', 'Man berichtigt nicht leichtfertig. Man berichtigt gründlich. Oder gar nicht.'],
    ],
    { choices: selmaTopics() },
  ),
);

add(
  dialog(
    'dlg_selma_default_3',
    [
      ['selma', 'Eine Hand. Siebenhundert Jahre. Man kommt sich lächerlich vor, wenn man es laut sagt.'],
      ['selma', 'Ich schreibe weiter. Nicht über ihn – über das, was ihr bringt. Das ist das Einzige, was ich ändern kann.'],
      ['selma', 'Und bitte stellt das Buch nicht zurück. Das mache ich.'],
    ],
    { choices: selmaTopics(true) },
  ),
);

add(
  dialog(
    'dlg_selma_ng',
    [
      ['selma', 'Laut der ersten Abschrift … nein. Laut gar keiner Abschrift.'],
      ['selma', 'Ich habe euch schon einmal begrüßt. Ich weiß es, wie man weiß, wo ein Buch steht, ohne hinzusehen.'],
      ['selma', 'Die Chronik hat eine Seite mehr als gestern. In meiner Hand. Ich habe sie nicht geschrieben.'],
      ['p1', 'Was steht darauf?'],
    ],
    {
      choices: [
        branch('ending_siegel', 'Sie hält die Seite gegen das Torfeuer.', 'dlg_selma_ng_siegel'),
        branch('ending_morgengrauen', 'Sie hält die Seite ins Fenster.', 'dlg_selma_ng_morgengrauen'),
        branch('ending_durchlass', 'Sie liest stumm, die Lippen bewegen sich.', 'dlg_selma_ng_durchlass'),
        branch('ending_eins', 'Sie dreht die Seite um. Auch die Rückseite ist beschrieben.', 'dlg_selma_ng_eins'),
      ],
    },
  ),
);
add(
  dialog('dlg_selma_ng_siegel', [
    ['selma', 'Zwei Namen und ein Wort: „noch“.'],
    ['selma', 'Man könnte meinen, jemand hätte nicht gewusst, wie man so etwas beendet.'],
  ]),
);
add(
  dialog('dlg_selma_ng_morgengrauen', [
    ['selma', 'Die Stunde eines Sonnenaufgangs. Auf die Minute genau.'],
    ['selma', 'Ich habe nie einen gesehen. Und doch stimmt die Minute. Ich weiß es.'],
  ]),
);
add(
  dialog('dlg_selma_ng_durchlass', [
    ['selma', 'Eine Liste. Lang. Ich kenne jeden Namen darauf.'],
    ['selma', 'Und ich vermisse keinen. Das ist das Unheimliche daran.'],
  ]),
);
add(
  dialog('dlg_selma_ng_eins', [
    ['selma', 'Ein einziges Wort, mitten auf dem Blatt: „wir“.'],
    ['selma', 'Keine Quelle. Keine Abschrift. Man ist versucht, es gelten zu lassen.'],
  ]),
);

add(
  dialog('dlg_selma_thema_sieben', [
    ['selma', 'Laut Gründungsrolle: sieben Heilige, sieben Ketten, sieben Siegel. Sie gaben ihr Leben.'],
    ['selma', 'Beim Namen genannt wird nur einer: Ilmar, der Standhafte. Die anderen heißen dort nur „die Heiligen“.'],
    ['selma', 'Man hat nie gefragt, warum ausgerechnet der Gründer der Saumwacht nur den Siebten kannte.'],
    ['selma', 'Ich frage es auch nicht. Ich notiere nur, dass man es nicht gefragt hat.'],
  ]),
);
add(
  dialog('dlg_selma_thema_waechter', [
    ['selma', 'Einunddreißig Torwächter, alle namens Ilm. Jeder hat die Chronik fortgeführt.'],
    ['selma', 'Gründlich. Ordentlich. Man könnte sagen: einheitlich.'],
    ['selma', 'Mehr möchte man darüber heute nicht sagen. Vielleicht ein andermal.'],
  ]),
);
add(
  dialog('dlg_selma_thema_jetzt', [
    ['selma', 'Randnotizen. In meiner eigenen Hand, mit Datum und Quelle.'],
    ['selma', 'Wo die Chronik behauptet, schreibe ich daneben, was belegt ist. Es ist meistens weniger.'],
    ['selma', 'Man nennt das Kommentar. Ich nenne es: die Wände abklopfen.'],
  ]),
);
add(
  dialog('dlg_selma_thema_berichtigung', [
    ['selma', 'Berichtigung I liegt jetzt vorn im Buch. Wer die Chronik aufschlägt, liest zuerst, was nicht stimmt.'],
    ['selma', 'Man hat mich gefragt, ob das klug ist. Man hat mich nicht gefragt, ob es richtig ist.'],
    ['selma', 'Es ist richtig. Klug ist etwas für Leute, die nichts aufschreiben müssen.'],
  ]),
);

add(
  dialog('dlg_selma_ausbau_3', [
    ['selma', 'Wir können jetzt aufbewahren, was ihr gesehen habt – nicht nur, was ihr gelesen habt.'],
    ['selma', 'Ein Archiv der Augenblicke. Man wird demütig, wenn man so etwas verschlagwortet.'],
  ]),
);
add(
  dialog('dlg_selma_ausbau_5', [
    ['selma', 'Ein verbotener Flügel. Ich habe ihn so genannt, damit niemand hineingeht, der nicht muss.'],
    ['selma', 'Darin liegt, was die Finsternis schreibt, wenn sie sich erinnert.'],
    ['selma', 'Nein, das ist keine Redensart. Ich habe Proben. Die Tinte ist kalt.'],
  ]),
);
add(
  dialog('dlg_selma_luecken', [
    ['selma', 'Vierzig Einträge. Ich habe sie in die Lücken gestellt, in die sie gehören.'],
    ['selma', 'Laut meiner Zählung fehlen noch einhundertfünfzehn. Laut meinem Gefühl sind es mehr.'],
    ['selma', 'Man dankt nicht gern laut. Hier. Nehmt das. Das ist der Dank.'],
  ]),
);
add(
  dialog('dlg_selma_dritter_weg', [
    ['selma', 'Die Zustimmung des Landes. Eine Zeugin, die gehen will.'],
    ['selma', 'Die Worte des Geleits. Und ein Ring, der andersherum schließt.'],
    ['selma', 'Ich habe es viermal nachgelesen und einmal laut gesagt. Es bleibt dabei: Es ist vollständig.'],
    ['selma', 'Man hat siebenhundert Jahre lang einen Riegel beschrieben. Das hier ist eine Tür.'],
    ['p1', 'Und wenn sie nicht aufgeht?'],
    ['selma', 'Dann schreibe ich das auf. Genau. Aber erst danach.'],
  ]),
);

// ─────────────────────────────────────────────────────────────────────────────
// Reva – Trainingshalle
// ─────────────────────────────────────────────────────────────────────────────

const revaTopics = (late = false): ReturnType<typeof topic>[] =>
  late
    ? [topic('„Sag uns ihre Namen.“', 'dlg_reva_thema_namen'), leave('„Nochmal.“')]
    : [
        topic('„Wie hast du uns gefunden?“', 'dlg_reva_thema_saum'),
        topic('„Hast du schon andere ausgebildet?“', 'dlg_reva_thema_schueler'),
        leave('„Nochmal.“'),
      ];

add(
  dialog('dlg_reva_intro', [
    ['reva', 'Da seid ihr ja. Stehen könnt ihr. Gut.'],
    ['reva', 'Reva. Ich hab euch reingeholt, vom Saum. Ihr wart nicht leicht.'],
    ['p1', 'Danke.'],
    ['reva', 'Nicht danken. Stellung. Nebeneinander, eine Armlänge.'],
    ['reva', 'Zu weit. Näher. Noch näher, Paar.'],
    ['reva', 'Ihr kämpft ab jetzt nicht mehr wie zwei Leute. Fällt einer, holt ihn der andere zurück.'],
    ['reva', 'Fallen beide, ist es vorbei. Also fallt ihr nicht beide. Nie. Wiederholen.'],
    ['p2', 'Wir fallen nicht beide.'],
    ['reva', 'Nochmal.'],
    ['reva', 'Gut. Draußen sagt’s euch keiner zweimal. Hier sag ich’s, bis ihr es im Schlaf könnt.'],
  ]),
);

add(
  dialog(
    'dlg_reva_default_1',
    [
      ['reva', 'Stellung. – Zu langsam. Nochmal.'],
      ['reva', 'Einer zieht, der andere deckt. Dann tauschen. Zehnmal.'],
    ],
    { choices: revaTopics() },
  ),
);

add(
  dialog(
    'dlg_reva_default_2',
    [
      ['reva', 'Ihr werdet besser. Das sag ich nicht oft. Ich sag’s auch jetzt nicht nochmal.'],
      ['reva', 'Aber ihr kommt langsamer zurück. Beide gleich. Als hättet ihr was auf den Schultern.'],
      ['reva', 'Nochmal. Bis es nicht mehr schwer aussieht.'],
    ],
    { choices: revaTopics() },
  ),
);

add(
  dialog(
    'dlg_reva_default_3',
    [
      ['reva', 'Stellung. Dass ihr jetzt alles wisst, heißt nicht, dass ihr nachlassen dürft.'],
      ['reva', 'Drei Paare hab ich rausgeschickt. Ihr seid die, die zurückkommen. Jedes Mal.'],
      ['reva', 'Nochmal. Ich zähl mit.'],
    ],
    { choices: revaTopics(true) },
  ),
);

add(
  dialog(
    'dlg_reva_ng',
    [
      ['reva', 'Da seid ihr ja. Stehen könnt –'],
      ['reva', 'Hm. Das hab ich schon mal gesagt. Genau so. Genau hier.'],
      ['reva', 'Egal. Stellung. – Ihr steht schon richtig. Das hab ich euch nicht gezeigt.'],
      ['p1', 'Doch.'],
      ['reva', 'Dann nochmal. Für mich.'],
    ],
    {
      choices: [
        branch('ending_siegel', 'Sie stellt sich hinter euch, als müsste sie stützen.', 'dlg_reva_ng_siegel'),
        branch('ending_morgengrauen', 'Sie kneift die Augen zusammen, obwohl es dämmrig ist.', 'dlg_reva_ng_morgengrauen'),
        branch('ending_durchlass', 'Ihre Hand greift nach eurem Arm und lässt ihn wieder los.', 'dlg_reva_ng_durchlass'),
        branch('ending_eins', 'Sie zählt, aber die Zahlen klingen wie ein Lied.', 'dlg_reva_ng_eins'),
      ],
    },
  ),
);
add(
  dialog('dlg_reva_ng_siegel', [
    ['reva', 'Ich hab geträumt, ich trag euch wieder. Nicht rein. Raus, zu so einem Hof.'],
    ['reva', 'Und dann setzt ihr euch, und ich darf nicht helfen. Das war das Schlimmste.'],
  ]),
);
add(
  dialog('dlg_reva_ng_morgengrauen', [
    ['reva', 'Ich hab geträumt, ich steh am Tor und wart auf niemanden. Und es ist hell.'],
    ['reva', 'Ich hatte vergessen, wie man da die Augen zusammenkneift.'],
  ]),
);
add(
  dialog('dlg_reva_ng_durchlass', [
    ['reva', 'Ich hab geträumt, einer von euch hängt über einer Kante, und der andere hält.'],
    ['reva', 'Ich hab gezählt. Bis ich wach war. Er hat nicht losgelassen.'],
  ]),
);
add(
  dialog('dlg_reva_ng_eins', [
    ['reva', 'Wir … Stellung. Ich wollte „Stellung“ sagen.'],
    ['reva', 'Das Wort klang auf einmal, als gehörte es allen.'],
  ]),
);

add(
  dialog('dlg_reva_thema_saum', [
    ['reva', 'Saumbruch. Der Rand ist in einer Nacht eine Meile vorgerückt. Ich war draußen. Ihr auch.'],
    ['reva', 'Ich hab euch gefunden. Beide. Nebeneinander, die Hände ineinander.'],
    ['reva', 'Den Rest erzähl ich, wenn ihr müde genug seid, um nicht nachzufragen. Stellung.'],
  ]),
);
add(
  dialog('dlg_reva_thema_schueler', [
    ['reva', 'Ein paar. Lange her.'],
    ['reva', 'Das letzte Paar ist zu Fuß nach Norden. Mehr sag ich dazu nicht.'],
    ['reva', 'Stellung. Ihr seid hier, die nicht.'],
  ]),
);

add(
  dialog('dlg_reva_thema_namen', [
    ['reva', 'Wolter und Hilke. Arvid und Madlen. Maren und Joss.'],
    ['reva', 'Ich sag sie jeden Morgen, bevor ich die Halle aufschließ. Einmal. Nicht nochmal.'],
    ['reva', 'Ab jetzt sag ich eure dazu. Nicht als Letzte in der Reihe. Als die, die noch stehen.'],
  ]),
);
add(
  dialog('dlg_reva_ausbau_3', [
    ['reva', 'Eine Kampfgrube. Echte Gegner, echtes Blut. Eures, wenn ihr schlampt.'],
    ['reva', 'Wer hier fällt, steht wieder auf. Draußen nur, wenn der andere zieht. Merkt euch das Ziehen.'],
  ]),
);
add(
  dialog('dlg_reva_ausbau_5', [
    ['reva', 'Halle der Echos. Alles, was ihr da draußen besiegt habt, steht hier noch mal auf. Als Schatten.'],
    ['reva', 'Ich mag’s nicht. Es greift an wie damals, nur ohne Grund.'],
    ['reva', 'Aber es hilft. Nochmal, Paar. So lang, bis ihr keinen mehr fürchtet.'],
  ]),
);
add(
  dialog('dlg_reva_erstes_band', [
    ['reva', 'Gesehen. Einer fällt, der andere zieht. Beide schlagen zugleich zu.'],
    ['reva', 'So. Ab jetzt ist das kein Glück mehr, sondern Gewohnheit.'],
    ['p2', 'Nochmal?'],
    ['reva', 'Nochmal. – Gut gefragt.'],
  ]),
);
add(
  dialog('dlg_reva_resonanz', [
    ['reva', 'Fünfundzwanzig Mal zugleich. Ich hab jedes gezählt.'],
    ['reva', 'Wisst ihr, was das ist? Das ist kein Kampf mehr. Das ist ein Atem.'],
  ]),
);
add(
  dialog('dlg_reva_albtraum', [
    ['reva', 'Albtraum. Und ihr seid wiedergekommen.'],
    ['reva', 'Die Gegner da draußen wissen inzwischen, wie ihr kämpft. Gut. Dann lernt, wie sie lernen.'],
  ]),
);
add(
  dialog('dlg_reva_verdammnis', [
    ['reva', 'Verdammnis. Ich war nie so weit draußen. Keiner von meinen war es.'],
    ['reva', 'Ihr schon. Und ihr steht hier und atmet.'],
    ['reva', 'Kein „Nochmal“ heute. Setzt euch. Das ist ein Befehl.'],
  ]),
);

DB.dialogs.addAll(list);
