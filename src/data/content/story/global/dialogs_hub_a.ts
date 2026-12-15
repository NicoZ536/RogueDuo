/**
 * Hub dialogs (global package): Brannok, Ysolde, Orrin.
 * Owned ids per docs/STORY_BIBLE.md §8/§16.2: dlg_<npc>_intro, _default_1..3, _ng (+ ending branches _ng_<ending>).
 * Additional global ids (topics reached from the default loops, building-upgrade reactions played as quest
 * completeDialog): dlg_<npc>_thema_*, dlg_<npc>_ausbau_*, dlg_brannok_handwerk, dlg_brannok_mauern.
 */
import { DB } from '../../../registry';
import type { DialogDef } from '../../../types';
import { branch, dialog, leave, topic } from './helpers';

const list: DialogDef[] = [];
const add = (d: DialogDef): void => {
  list.push(d);
};

// ─────────────────────────────────────────────────────────────────────────────
// Brannok – Schmied
// ─────────────────────────────────────────────────────────────────────────────

/** Topic menu of the default loops; `late` = after the chapter-V confession (default_3). */
const brannokTopics = (late = false): ReturnType<typeof topic>[] => [
  topic('„Woran arbeitest du?“', 'dlg_brannok_thema_amboss'),
  late
    ? topic('„Die Klingen an der Wand …“', 'dlg_brannok_thema_wand')
    : topic('„Warum geht Ilm nie vom Tor weg?“', 'dlg_brannok_thema_tor'),
  topic('„Das Zeichen auf deinem Amboss …“', 'dlg_brannok_thema_zeichen', 'seal_2_restored'),
  leave('„Danke, Brannok.“'),
];

add(
  dialog('dlg_brannok_intro', [
    ['brannok', 'Hm. Ihr seid die zwei, die Reva reingetragen hat.'],
    ['brannok', 'Zeigt her. Die Hände, nicht die Gesichter.'],
    ['brannok', 'Schwielen an den richtigen Stellen. Saumgänger. Gut.'],
    ['p1', 'Du kennst uns?'],
    ['brannok', 'Nein. Aber ich kenn Hände. Die lügen so wenig wie Stahl.'],
    ['brannok', 'Hier. Zwei Klingen. Nicht neu – Neues hält da draußen nichts aus.'],
    ['p2', 'Wem gehörten sie?'],
    ['brannok', 'Jetzt euch.'],
    ['brannok', 'Ilm schickt euch raus zu den Siegeln. Kommt ihr mit Scharten wieder, bringt sie her.'],
    ['brannok', 'Und lasst euch von ihm nicht zu lang vollreden. Der Mann steht am Tor, seit ich denken kann.'],
    ['brannok', 'Hab ihn in dreißig Jahren keinen Schritt davon weg gesehen.'],
    ['brannok', 'Hm. Geht schon.'],
  ]),
);

add(
  dialog(
    'dlg_brannok_default_1',
    [
      ['brannok', 'Hm. Klinge her.'],
      ['brannok', 'Die Schneide hat was gefressen, das nicht aus Eisen ist. Ich mach sie heil.'],
      ['brannok', 'Fragen stell ich keine. Noch nicht.'],
    ],
    { choices: brannokTopics() },
  ),
);

add(
  dialog(
    'dlg_brannok_default_2',
    [
      ['brannok', 'Hm. Ihr zwei. Gut.'],
      ['brannok', 'Komisch. Die Klingen kommen schwerer zurück, als sie rausgehen. Ich wieg sie jedes Mal.'],
      ['brannok', 'Stahl lügt nicht. Leute schon. Ich halt mich an den Stahl.'],
    ],
    { choices: brannokTopics() },
  ),
);

add(
  dialog(
    'dlg_brannok_default_3',
    [
      ['brannok', 'Hm. Setzt euch. Nicht lang. Nur so.'],
      ['brannok', 'Was von den anderen übrig ist, hängt jetzt an der Wand. Ich hab’s geölt. Jedes Stück.'],
      ['brannok', 'Ihr kommt jedes Mal wieder. Mehr will ich nicht wissen.'],
    ],
    { choices: brannokTopics(true) },
  ),
);

add(
  dialog(
    'dlg_brannok_ng',
    [
      ['brannok', 'Hm. Zeigt her. Die Hände, nicht die –'],
      ['brannok', 'Das hab ich schon mal gesagt. Zu euch. Genau so.'],
      ['brannok', 'Der Amboss klingt heute anders. Als hätt er das Stück schon mal unter sich gehabt.'],
      ['p1', 'Hat er.'],
      ['brannok', 'Hm. Dann wird’s diesmal besser.'],
    ],
    {
      choices: [
        branch('ending_siegel', 'Er wiegt eure Klingen länger als nötig.', 'dlg_brannok_ng_siegel'),
        branch('ending_morgengrauen', 'Er sieht zur offenen Tür, nicht zur Esse.', 'dlg_brannok_ng_morgengrauen'),
        branch('ending_durchlass', 'Er zählt eure Hände. Zweimal.', 'dlg_brannok_ng_durchlass'),
        branch('ending_eins', 'Er setzt zu einem Wort an und lässt es fallen.', 'dlg_brannok_ng_eins'),
      ],
    },
  ),
);
add(
  dialog('dlg_brannok_ng_siegel', [
    ['brannok', 'Ich hab geträumt, ihr sitzt irgendwo und haltet was. Rücken an Rücken.'],
    ['brannok', 'Ich hab euch Decken schmieden wollen. Geht nicht, Decken schmieden. Hab’s trotzdem versucht.'],
  ]),
);
add(
  dialog('dlg_brannok_ng_morgengrauen', [
    ['brannok', 'Ich hab von Schatten geträumt. Echten. Die wandern übern Hof.'],
    ['brannok', 'Hab den ganzen Morgen zugesehen und nichts geschmiedet. Erstes Mal im Leben.'],
  ]),
);
add(
  dialog('dlg_brannok_ng_durchlass', [
    ['brannok', 'Ich hab geträumt, die Esse geht aus, und keiner zündet sie wieder an.'],
    ['brannok', 'Zeigt nochmal die Hände. – Vier. Gut.'],
  ]),
);
add(
  dialog('dlg_brannok_ng_eins', [
    ['brannok', 'Wir – ich. Ich wollt „ich“ sagen.'],
    ['brannok', 'Hm. Komisch, wie leicht das andere Wort kommt.'],
  ]),
);

add(
  dialog('dlg_brannok_thema_amboss', [
    ['brannok', 'Nägel. Beschläge. Was die Zuflucht so braucht. Und eure Klingen, wenn ihr sie mal bringt.'],
    ['brannok', 'Erst das Feuer, dann der Schlag, dann das Wasser. Wer die Reihenfolge ändert, kriegt Bruch.'],
    ['brannok', 'Mehr ist Schmieden nicht. Hm. Mehr ist das meiste nicht.'],
  ]),
);
add(
  dialog('dlg_brannok_thema_tor', [
    ['brannok', 'Weil einer da stehen muss. Sagt er.'],
    ['brannok', 'Ilm und ich, wir haben eine Abmachung. Die geht euch nichts an.'],
    ['brannok', 'Hm. Noch nicht.'],
  ]),
);
add(
  dialog('dlg_brannok_thema_wand', [
    ['brannok', 'Ich hab jede umgeschmiedet, bevor ich sie weitergab. Griff neu, Schneide neu. Der Kern blieb.'],
    ['brannok', 'Ilm hat gesagt, es nähm euch den Mut, wenn ihr’s wisst. Hm. Hat’s nicht.'],
    ['brannok', 'Das nehm ich ihm übel. Nicht euch.'],
  ]),
);
add(
  dialog('dlg_brannok_thema_zeichen', [
    ['brannok', 'War schon drauf, als mein Großvater den Amboss gekriegt hat. Und bei dessen Vater auch.'],
    ['brannok', 'Ich hab’s für ein Glückszeichen gehalten. Jetzt weiß ich, wo es noch draufsteht.'],
    ['brannok', 'Auf Gussformen, groß wie Häuser.'],
    ['brannok', 'Ich schlag trotzdem weiter drauf. Was soll ich sonst machen.'],
  ]),
);

// Building / quest reactions (QuestDef.completeDialog)
add(
  dialog('dlg_brannok_ausbau_3', [
    ['brannok', 'Hm. Runen. Hab ich nie gemocht. Die leuchten, wenn keiner hinsieht.'],
    ['brannok', 'Aber sie halten, wo Stahl allein nachgibt. Das muss man ihnen lassen.'],
    ['brannok', 'Das Erz habt ihr gebracht. Also gehört ein Stück von der Esse euch.'],
  ]),
);
add(
  dialog('dlg_brannok_ausbau_5', [
    ['brannok', 'Die Esse brennt jetzt mit einem Funken von der alten Sonne.'],
    ['brannok', 'Hm. Ich hätt nicht gedacht, dass ich von der mal was seh. Sie ist kleiner, als man meint.'],
    ['brannok', 'Was ich jetzt schmiede, hält länger als ich. Das ist der Sinn.'],
  ]),
);
add(
  dialog('dlg_brannok_handwerk', [
    ['brannok', 'Zehn Stück. Eigene Arbeit.'],
    ['brannok', 'Nicht schön. Aber gerade. Gerade ist wichtiger.'],
    ['brannok', 'Hm. Wer selber schmiedet, fragt irgendwann, was er da eigentlich hält. Fragt ruhig.'],
  ]),
);
add(
  dialog('dlg_brannok_mauern', [
    ['brannok', 'Alle sieben Häuser auf der dritten Stufe. Ich bin rumgegangen und hab gegen jede Wand geklopft.'],
    ['brannok', 'Hält. Die Zuflucht sieht aus, als wollt sie bleiben.'],
    ['brannok', 'Hm. Das hat sie lang nicht.'],
  ]),
);

// ─────────────────────────────────────────────────────────────────────────────
// Ysolde – Alchemistin
// ─────────────────────────────────────────────────────────────────────────────

const ysoldeTopics = (late = false): ReturnType<typeof topic>[] => [
  late
    ? topic('„Was hält uns eigentlich zusammen?“', 'dlg_ysolde_thema_band')
    : topic('„Was ist in deinen Tränken?“', 'dlg_ysolde_thema_traenke'),
  topic('„Was schreibst du über uns auf?“', 'dlg_ysolde_thema_befund'),
  topic('„Dein Husten.“', 'dlg_ysolde_thema_fieber', 'story_ysolde_fieber'),
  leave('„Wir trinken, was du sagst.“'),
];

add(
  dialog('dlg_ysolde_intro', [
    ['ysolde', 'Ah. Die Neuen. Kommt her, ins Licht. Nein – näher.'],
    ['ysolde', 'Hand her. Beide.'],
    ['ysolde', 'Zwei Körper, ein Puls. Notiert.'],
    ['p2', 'Ist das schlimm?'],
    ['ysolde', '„Schlimm“ ist ein Wort für Leute ohne Messbecher. Es ist ungewöhnlich.'],
    ['ysolde', 'Tut das weh? Nein? Interessant.'],
    ['ysolde', 'Ysolde. Ich braue, was euch auf den Beinen hält. Tränke, Elixiere. Später mehr.'],
    ['ysolde', 'Ihr trinkt, was ich euch gebe, und nur das. Kein Wasser aus den Gebieten. Keine Beeren.'],
    ['ysolde', 'Und nach jeder Expedition kommt ihr her. Ich will wissen, was sich verändert.'],
    ['ysolde', 'Nicht, weil ich mir Sorgen mache. Weil ich Buch führe.'],
  ]),
);

add(
  dialog(
    'dlg_ysolde_default_1',
    [
      ['ysolde', 'Hand her. – Puls gleich. Atem gleich. Notiert.'],
      ['ysolde', 'Habt ihr gegessen? Das war keine Frage. Esst.'],
    ],
    { choices: ysoldeTopics() },
  ),
);

add(
  dialog(
    'dlg_ysolde_default_2',
    [
      ['ysolde', 'Setzt euch. – Nein. Nichts. Das geht vorbei.'],
      ['ysolde', 'Wunden? Zeigt her.'],
      ['ysolde', 'Keine Blasen, keine Ränder. Wieder nicht. Interessant.'],
      ['ysolde', 'Trinkt das. Beide, aus derselben Flasche. Fragt nicht, warum.'],
    ],
    { choices: ysoldeTopics() },
  ),
);

add(
  dialog(
    'dlg_ysolde_default_3',
    [
      ['ysolde', 'Hand her. Ich messe weiter. Jetzt wisst ihr wenigstens, was ich messe.'],
      ['ysolde', 'Das Wasser ist abgekocht, gefiltert, gezählt. Es bleibt, was es ist.'],
      ['ysolde', 'Trinkt trotzdem. Das ist kein Trost. Das ist ein Befund.'],
    ],
    { choices: ysoldeTopics(true) },
  ),
);

add(
  dialog(
    'dlg_ysolde_ng',
    [
      ['ysolde', 'Hand her. Beide. – Zwei Körper, ein …'],
      ['ysolde', 'Merkwürdig. Ich weiß, was ich messen werde, bevor ich messe.'],
      ['ysolde', 'Ich habe diese Zeile schon einmal notiert. Gleiche Tinte. Gleiche Hand.'],
      ['p1', 'Was steht da?'],
      ['ysolde', 'Dass ihr wiederkommt. Interessant.'],
    ],
    {
      choices: [
        branch('ending_siegel', 'Sie hält eure Handgelenke, ohne zu zählen.', 'dlg_ysolde_ng_siegel'),
        branch('ending_morgengrauen', 'Sie blinzelt, als wäre es zu hell.', 'dlg_ysolde_ng_morgengrauen'),
        branch('ending_durchlass', 'Sie blättert in ihrem Buch nach einer Seite, die fehlt.', 'dlg_ysolde_ng_durchlass'),
        branch('ending_eins', 'Ihr Satz endet nicht da, wo er sollte.', 'dlg_ysolde_ng_eins'),
      ],
    },
  ),
);
add(
  dialog('dlg_ysolde_ng_siegel', [
    ['ysolde', 'Im Traum hatte ich euch am Puls. Er schlug sehr langsam. Gleichmäßig.'],
    ['ysolde', 'Wie bei etwas, das wartet und weiß, worauf.'],
  ]),
);
add(
  dialog('dlg_ysolde_ng_morgengrauen', [
    ['ysolde', 'Ich habe geträumt, ich stehe in der Sonne und messe meinen eigenen Schatten.'],
    ['ysolde', 'Er war länger als ich. Lächerlich. Notiert.'],
  ]),
);
add(
  dialog('dlg_ysolde_ng_durchlass', [
    ['ysolde', 'Ich habe geträumt, das Labor steht leer, und jemand anderes führt mein Buch.'],
    ['ysolde', 'Saubere Schrift. Nicht meine.'],
  ]),
);
add(
  dialog('dlg_ysolde_ng_eins', [
    ['ysolde', 'Wir messen – ich messe. Verzeihung.'],
    ['ysolde', 'Symptom: Das falsche Fürwort fühlt sich richtig an. Notiert.'],
  ]),
);

add(
  dialog('dlg_ysolde_thema_traenke', [
    ['ysolde', 'Heilkraut. Geisterwasser. Geduld.'],
    ['ysolde', 'Und eine Zutat, die ich nicht nenne. Sonst trinkt ihr es nicht.'],
    ['ysolde', 'Das war ein Scherz. Halb. Trinkt.'],
  ]),
);
add(
  dialog('dlg_ysolde_thema_band', [
    ['ysolde', 'Messbar: ein Puls, ein Atem, eine Temperatur, die nicht zur Jahreszeit passt.'],
    ['ysolde', 'Nicht messbar: warum es hält, wenn einer von euch fällt. Ich habe es aufgegeben, das erklären zu wollen.'],
    ['ysolde', 'Ich notiere nur noch, dass es hält. Jedes Mal. Interessant – und das meine ich diesmal freundlich.'],
  ]),
);
add(
  dialog('dlg_ysolde_thema_befund', [
    ['ysolde', 'Seite eins: zwei Saumgänger, Herzschlag gleich, Körpertemperatur … niedrig. Nicht gefährlich niedrig. Niedrig.'],
    ['ysolde', 'Seitdem jede Rückkehr. Gewicht, Atem, Wunden. Eure Wunden schließen sich wie Türen, nicht wie Haut.'],
    ['ysolde', 'Ich führe so ein Buch auch über mich. Das ist kürzer.'],
  ]),
);
add(
  dialog('dlg_ysolde_thema_fieber', [
    ['ysolde', 'Graues Fieber. Hier sagen sie Saumfieber, als klänge es dann kleiner.'],
    ['ysolde', 'Ich zähle die Symptome wie bei euch. Husten am Morgen, Kälte in den Fingern, Schlaf ohne Träume.'],
    ['ysolde', 'Es beruhigt, wenn man etwas zählen kann. Ihr wisst das inzwischen auch.'],
  ]),
);

add(
  dialog('dlg_ysolde_ausbau_3', [
    ['ysolde', 'Ein Laboratorium. Mit Abzug. Ich muss nie wieder Dämpfe einatmen, die zurückatmen.'],
    ['ysolde', 'Schriftrollen kann ich jetzt auch. Tinte ist nur ein Trank, der stillhält.'],
    ['ysolde', 'Danke. Notiert. – Doch. Das schreibe ich auf.'],
  ]),
);
add(
  dialog('dlg_ysolde_ausbau_5', [
    ['ysolde', 'Das Große Werk. Meine Lehrerin hat davon gesprochen wie von einem Ort, an den man nie kommt.'],
    ['ysolde', 'Ich bin da. Sie nicht.'],
    ['ysolde', 'Eine Ladung mehr für jeden von euch. Verschwendet sie nicht an Kratzer.'],
  ]),
);

// ─────────────────────────────────────────────────────────────────────────────
// Orrin – Artefaktmeister
// ─────────────────────────────────────────────────────────────────────────────

const orrinTopics = (late = false): ReturnType<typeof topic>[] => [
  topic('„Wer ist Grete?“', 'dlg_orrin_thema_grete'),
  late
    ? topic('„Was steht auf den neuen Schildchen?“', 'dlg_orrin_thema_schildchen')
    : topic('„Woher kommst du eigentlich?“', 'dlg_orrin_thema_herkunft'),
  topic('„Warum schaust du so oft zum Tor?“', 'dlg_orrin_thema_torfeuer', 'seal_2_restored'),
  leave('„Wir lassen euch allein.“'),
];

add(
  dialog('dlg_orrin_intro', [
    ['orrin', 'Langsam, langsam! Nicht einfach reinstolpern, die Kleinen erschrecken sich.'],
    ['orrin', 'Das hier ist Grete. Die beißt. Der da hinten ist der Herr Doktor. Der beißt nicht, der schaut nur.'],
    ['p1', 'Das sind … Steine.'],
    ['orrin', 'Steine! Hörst du das, Grete?'],
    ['orrin', 'Artefakte. Jedes hat einen Willen. Manche haben zwei.'],
    ['orrin', 'Orrin. Artefaktmeister. Ich kaufe nicht, ich verkaufe nicht. Ich hüte.'],
    ['orrin', 'Ihr bringt mir, was draußen glimmt. Ich sag euch, was es ist, und mach es wach. Gegen eine Kleinigkeit.'],
    ['orrin', 'Wie viel? Sagen wir … drei gute Winter. Unter uns: Bei euch mach ich’s günstiger.'],
    ['orrin', 'Warum? Ihr habt dieselbe Farbe wie das Torfeuer, wenn man genau hinsieht. Ich seh genau hin.'],
    ['orrin', 'Berufskrankheit. – Und jetzt raus, bevor Grete Gefallen an euch findet.'],
  ]),
);

add(
  dialog(
    'dlg_orrin_default_1',
    [
      ['orrin', 'Ah, meine Lieferanten! Was habt ihr? Nein, nichts sagen – lasst mich schätzen.'],
      ['orrin', 'Sagen wir … ein halber Winter. Unter uns: Es ist mehr wert. Aber ich bin arm.'],
    ],
    { choices: orrinTopics() },
  ),
);

add(
  dialog(
    'dlg_orrin_default_2',
    [
      ['orrin', 'Leise. Der Herr Doktor hat schlecht geschlafen. Das Sonnenglas da drüben summt nachts.'],
      ['orrin', 'Was ihr mitbringt, wird älter, je weiter ihr geht. Älter und schwerer.'],
      ['orrin', 'Das gefällt mir nicht. Und mir gefällt fast alles.'],
    ],
    { choices: orrinTopics() },
  ),
);

add(
  dialog(
    'dlg_orrin_default_3',
    [
      ['orrin', 'Ah. Die zwei, die jetzt wissen, dass der alte Orrin ein Schmuggler war. Kommt trotzdem rein.'],
      ['orrin', 'Ich hab angefangen, die Kleinen zu beschriften. Woher sie kommen. Wem sie gehörten. Bei manchen weiß ich’s noch.'],
      ['orrin', 'Unter uns: Das ist teurer als jedes Stück hier. Ich zahl’s trotzdem.'],
    ],
    { choices: orrinTopics(true) },
  ),
);

add(
  dialog(
    'dlg_orrin_ng',
    [
      ['orrin', 'Langsam, langsam – nicht reinstolpern, die Kleinen …'],
      ['orrin', 'Hm? Nein. Die Kleinen erschrecken sich gar nicht. Sie kennen euch.'],
      ['orrin', 'Und Grete beißt nicht. Grete beißt sonst jeden.'],
      ['p2', 'Sie erinnert sich.'],
      ['orrin', 'Dann ist sie klüger als ich. Unter uns: Das war sie immer.'],
    ],
    {
      choices: [
        branch('ending_siegel', 'Er staubt ein leeres Fach ab, in dem nichts liegt.', 'dlg_orrin_ng_siegel'),
        branch('ending_morgengrauen', 'Er hält euch ein Stück hin, ohne einen Preis zu nennen.', 'dlg_orrin_ng_morgengrauen'),
        branch('ending_durchlass', 'Er sieht über eure Schultern, als käme noch jemand.', 'dlg_orrin_ng_durchlass'),
        branch('ending_eins', 'Er vergisst, ein Stück zu schätzen.', 'dlg_orrin_ng_eins'),
      ],
    },
  ),
);
add(
  dialog('dlg_orrin_ng_siegel', [
    ['orrin', 'Ich hab geträumt, an meiner Wand hängt eine Laterne ohne Licht. Gehört mir nicht.'],
    ['orrin', 'Ich hab sie trotzdem jeden Tag abgestaubt. Man weiß ja nie, wer sie abholt.'],
  ]),
);
add(
  dialog('dlg_orrin_ng_morgengrauen', [
    ['orrin', 'Ich hab geträumt, ich verschenk was. Alles. Und hab dabei gelacht. Ich!'],
    ['orrin', 'Grete hat sich geschämt. Für mich, nicht für sich.'],
  ]),
);
add(
  dialog('dlg_orrin_ng_durchlass', [
    ['orrin', 'Ich hab geträumt, die Kammer ist voll und keiner kommt mehr, um was abzuholen.'],
    ['orrin', 'Sagen wir … ein sehr langer Winter.'],
  ]),
);
add(
  dialog('dlg_orrin_ng_eins', [
    ['orrin', 'Ich hab geträumt, alles gehört allen. Kein einziger Handel.'],
    ['orrin', 'Es war schrecklich friedlich. Wir – ich hab’s fast gemocht.'],
  ]),
);

add(
  dialog('dlg_orrin_thema_grete', [
    ['orrin', 'Grete war meine Erste. Ich hab sie … gefunden.'],
    ['orrin', 'Gefunden, ja. Am Rand, unter einem Wagen.'],
    ['orrin', 'Der Wagen gehörte jemandem. Grete nicht. Grete gehört sich selbst.'],
    ['orrin', 'Sie beißt, weil sie damals schon gebissen hat. Manche Dinge ändern sich nicht. Ich zum Beispiel.'],
  ]),
);
add(
  dialog('dlg_orrin_thema_herkunft', [
    ['orrin', 'Von draußen. Von einem Fluss. Die Namen sind da draußen anders, ihr würdet sie nicht kennen.'],
    ['orrin', 'Ich hab Dinge über den Saum gebracht. In die andere Richtung, meistens.'],
    ['orrin', 'Und jetzt seid ihr dran mit Fragen, und ich bin dran mit Gehen. Grete, wir gehen.'],
  ]),
);
add(
  dialog('dlg_orrin_thema_schildchen', [
    ['orrin', '„Kerzenhalter. Aus einem Haus in der Glutmark. Die Familie hieß Ebe.“'],
    ['orrin', '„Ring, schlicht. Gehörte einem Fährmann am Kronsee. Name unbekannt. Er hatte kleine Finger.“'],
    ['orrin', 'Sagen wir … für jedes Schildchen einen Winter weniger Schlaf. Unter uns: Es lohnt sich.'],
  ]),
);
add(
  dialog('dlg_orrin_thema_torfeuer', [
    ['orrin', 'Das Torfeuer glimmt im Takt. Wie ein Herz, das sich nicht entscheiden kann.'],
    ['orrin', 'Manche Dinge glimmen mit, wenn man sie nah genug ranhält.'],
    ['orrin', 'Fragt nicht, welche. Unter uns: Ich frag mich das selbst nicht gern.'],
  ]),
);

add(
  dialog('dlg_orrin_ausbau_3', [
    ['orrin', 'Hört ihr das? Nein, natürlich nicht. Die Kleinen hören einander jetzt!'],
    ['orrin', 'Grete und der Herr Doktor streiten seit einer Stunde. Wunderbar. Endlich Gesellschaft.'],
    ['orrin', 'Sagen wir … die Kammer ist jetzt zwei Winter wärmer.'],
  ]),
);
add(
  dialog('dlg_orrin_ausbau_5', [
    ['orrin', 'Eine Kammer der Krone. Siebenhundert Jahre zu spät für die Krone.'],
    ['orrin', 'Und genau rechtzeitig für mich. Ich hab ganz hinten einen Platz freigehalten.'],
    ['orrin', 'Für ein Stück, das ich nicht behalten werde. Unter uns: Komisch, wofür man alles baut.'],
  ]),
);

DB.dialogs.addAll(list);
