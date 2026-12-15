/**
 * Hub dialogs (global package): Ilm, Fenn.
 * Owned ids per docs/STORY_BIBLE.md §8/§16.2: dlg_<npc>_intro, _default_1..3, _ng (+ ending branches _ng_<ending>).
 * Additional global ids: topics (dlg_<npc>_thema_*), building/quest reactions (dlg_<npc>_ausbau_*, quest
 * completeDialogs dlg_ilm_ankunft, dlg_ilm_ohne_funken, dlg_fenn_gedaechtnis, dlg_fenn_kopfgeld).
 *
 * Ilm rules (§4.1): says „noch“, „getragen“ (never „wiederhergestellt“), „meine Gebundenen“; never speaks about the
 * lantern child and never looks when she is mentioned. He never lies literally – he leaves things out.
 */
import { DB } from '../../../registry';
import type { DialogDef } from '../../../types';
import { branch, dialog, leave, topic } from './helpers';

const list: DialogDef[] = [];
const add = (d: DialogDef): void => {
  list.push(d);
};

// ─────────────────────────────────────────────────────────────────────────────
// Ilm – Torwächter
// ─────────────────────────────────────────────────────────────────────────────

const ilmTopics = (): ReturnType<typeof topic>[] => [
  topic('„Was sind die Siegel?“', 'dlg_ilm_thema_siegel'),
  topic('„Wie lange stehst du schon hier?“', 'dlg_ilm_thema_tor'),
  topic('„Draußen war ein Kind. Mit einer Laterne.“', 'dlg_ilm_thema_kind', 'story_laternenkind_getroffen'),
  topic('„Waren wir wirklich die Ersten?“', 'dlg_ilm_thema_erste', 'story_paartagebuch_gefunden'),
  leave('„Wir gehen.“'),
];

/** First arrival: follows cs_prolog in the ritual circle. Ilm wakes the pair. */
add(
  dialog('dlg_ilm_intro', [
    ['ilm', 'Atmet. – Ja, so. Gemeinsam. Daran gewöhnt ihr euch.'],
    ['p1', 'Wo …?'],
    ['ilm', 'Hohenwacht. Die Letzte Zuflucht. Reva hat euch vom Saum hereingetragen, als er nachgab.'],
    ['ilm', 'Ihr wart schwer verwundet. Zu schwer für einen allein. Also habe ich euch aneinander gebunden.'],
    ['ilm', 'Spürt ihr es? Ein Atem für zwei.'],
    ['ilm', 'Das ist das Seelenband. Es hält euch, solange ihr einander haltet.'],
    ['p2', 'Für wie lange?'],
    ['ilm', 'So lange, wie es nötig ist.'],
    ['ilm', 'Die Sieben Siegel geben nach, eines nach dem anderen. Jemand muss zu ihnen hinaus. Gebundene können, was Einzelne nicht können.'],
    ['ilm', 'Ihr seid die Ersten, die es wagen.'],
    ['ilm', 'Noch seid ihr schwach, meine Gebundenen. Noch.'],
    ['ilm', 'Seht euch um. Ich bin hier. Ich bin immer hier.'],
  ]),
);

add(
  dialog(
    'dlg_ilm_default_1',
    [
      ['ilm', 'Meine Gebundenen. Noch hält es.'],
      ['ilm', 'Geht, wenn ihr bereit seid – nicht früher.'],
      ['ilm', 'Und atmet. Gemeinsam. – Ja. So.'],
    ],
    { choices: ilmTopics() },
  ),
);

add(
  dialog(
    'dlg_ilm_default_2',
    [
      ['ilm', 'Ihr seid zurück. Jedes Mal, wenn das Tor euch wiedergibt, atme ich mit.'],
      ['ilm', 'Ihr wirkt müde. Das ist die Erschöpfung. Sie vergeht.'],
      ['ilm', 'Noch ist Zeit. Nicht viel. Aber noch.'],
    ],
    { choices: ilmTopics() },
  ),
);

/** Window: seal 5 carried, confession not yet made (afterwards dlg_ilm_default_vergeben/_verstossen take over). */
add(
  dialog(
    'dlg_ilm_default_3',
    [
      ['ilm', 'Ihr seht mich anders an. Ich weiß. Ich habe es erwartet.'],
      ['ilm', 'Nicht hier. Nicht so. Es gibt eine, die alles gehört hat.'],
      ['ilm', 'Danach antworte ich euch. Auf alles.'],
      ['ilm', 'Das Tor ist offen, meine Gebundenen. Noch.'],
    ],
    { choices: [leave('„Danach. Auf alles.“'), leave('Schweigen.')] },
  ),
);

add(
  dialog(
    'dlg_ilm_ng',
    [
      ['ilm', 'Meine Gebundenen. Ihr –'],
      ['ilm', 'Verzeiht. Ich habe das Gefühl, ich hätte euch das schon einmal gesagt. Und damals war es nicht ganz wahr.'],
      ['ilm', 'Diesmal will ich es anders sagen. Ich weiß nur noch nicht, wie.'],
      ['p2', 'Sag es einfach.'],
    ],
    {
      choices: [
        branch('ending_siegel', 'Er sieht an euch vorbei, zum Sonnenhof hin.', 'dlg_ilm_ng_siegel'),
        branch('ending_morgengrauen', 'Er hebt die Hand vor die Augen, als blende ihn etwas.', 'dlg_ilm_ng_morgengrauen'),
        branch('ending_durchlass', 'Er betrachtet seine Hände, als wären sie geliehen.', 'dlg_ilm_ng_durchlass'),
        branch('ending_eins', 'Er setzt zu „ich“ an und sagt etwas anderes.', 'dlg_ilm_ng_eins'),
      ],
    },
  ),
);
add(
  dialog('dlg_ilm_ng_siegel', [
    ['ilm', 'Ihr tragt. Ich habe zugesehen, wie ihr euch hingesetzt habt. Ich wusste, dass es hält.'],
    ['ilm', 'Ich habe es mir anders gewünscht. Das ist alles, was ich sagen wollte.'],
  ]),
);
add(
  dialog('dlg_ilm_ng_morgengrauen', [
    ['ilm', 'Ich weiß nicht mehr, ob ich gegangen oder geblieben bin. Ich weiß nur, dass es hell war.'],
    ['ilm', 'Und dass ich nichts mehr festgehalten habe. Nichts. Es war leicht.'],
  ]),
);
add(
  dialog('dlg_ilm_ng_durchlass', [
    ['ilm', 'Ich bin zerfallen, glaube ich. Es hat nicht wehgetan.'],
    ['ilm', 'Es hat nur sehr lange gedauert, bis es geschah.'],
  ]),
);
add(
  dialog('dlg_ilm_ng_eins', [
    ['ilm', 'Wir standen am Tor. Alle. Es gab nichts mehr, wovor man es hätte bewachen müssen.'],
    ['ilm', 'Verzeiht. „Wir.“ Das Wort bleibt hängen wie ein Mantel an einem Nagel.'],
  ]),
);

add(
  dialog('dlg_ilm_thema_siegel', [
    ['ilm', 'Sieben Ketten, sieben Siegel. Sie halten den Verschlinger fest, seit siebenhundert Jahren.'],
    ['ilm', 'Sie werden müde. Ihr geht hin, und sie halten wieder. Ihr werdet es spüren, wenn es geschieht.'],
    ['ilm', 'Mehr müsst ihr fürs Erste nicht wissen. Fürs Erste.'],
  ]),
);
add(
  dialog('dlg_ilm_thema_tor', [
    ['ilm', 'Länger, als ihr denkt. Kürzer, als es sich anfühlt.'],
    ['ilm', 'Das Tor braucht jemanden, der nicht weggeht. Ich gehe nicht weg.'],
  ]),
);
add(
  dialog('dlg_ilm_thema_kind', [
    ['ilm', 'Der Wald zeigt vieles. Nicht alles davon ist da.'],
    ['ilm', 'Habt ihr genug Funken? Zeigt her. – Gut. Gebt sie nicht leichtfertig aus.'],
  ]),
);
add(
  dialog('dlg_ilm_thema_erste', [
    ['ilm', 'Ihr habt etwas gefunden. Ich sehe es euch an.'],
    ['ilm', 'Ihr seid die, die jetzt hier stehen, meine Gebundenen. Darauf kommt es an.'],
    ['ilm', 'Noch.'],
  ]),
);

add(
  dialog('dlg_ilm_ankunft', [
    ['ilm', 'Ihr habt sie alle gesehen. Gut. Jetzt kennt euch die Zuflucht.'],
    ['ilm', 'Brannok wird nicht viel sagen. Ysolde zu viel. Hört trotzdem beiden zu.'],
    ['ilm', 'Nehmt das Banner der Saumwacht. Es ist nicht viel. Es zeigt, wohin ihr gehört.'],
  ]),
);
add(
  dialog('dlg_ilm_ohne_funken', [
    ['ilm', 'Dreimal hinaus, dreimal zurück, und keiner von euch ist gefallen.'],
    ['ilm', 'Die Funken habt ihr nicht gebraucht. Ihr wisst, dass das selten ist?'],
    ['ilm', 'Haltet es fest. Nein – verzeiht. Haltet einander fest. Das meinte ich.'],
  ]),
);
add(
  dialog('dlg_ilm_ausbau_3', [
    ['ilm', 'Das Tor gibt mehr her als früher. Drei Funken jetzt, für jeden Gang hinaus.'],
    ['ilm', 'Jeder ist ein Rest Wärme. Wärme ist hier selten. Verschwendet sie nicht.'],
  ]),
);
add(
  dialog('dlg_ilm_ausbau_5', [
    ['ilm', 'Das Tor reicht jetzt weiter. In etwas, das sich erinnert.'],
    ['ilm', 'Ich kann euch nicht sagen, was ihr dort findet. Ich war nie, wo ihr gewesen seid.'],
    ['ilm', 'Vier Funken. Nehmt sie. Und kommt wieder.'],
  ]),
);

// ─────────────────────────────────────────────────────────────────────────────
// Fenn – Chronist, Trophäenhalle
// ─────────────────────────────────────────────────────────────────────────────

const fennTopics = (late = false): ReturnType<typeof topic>[] => [
  topic('„Lies uns deine Strophe vor.“', 'dlg_fenn_thema_strophe'),
  late
    ? topic('„Lies aus dem zweiten Buch.“', 'dlg_fenn_thema_zweites_buch')
    : topic('„Was ist hinter dem Vorhang?“', 'dlg_fenn_thema_vorhang'),
  topic('„Du zählst neuerdings.“', 'dlg_fenn_thema_zaehlen', 'seal_2_restored'),
  leave('„Schreib weiter, Fenn.“'),
];

add(
  dialog('dlg_fenn_intro', [
    ['fenn', 'Oh! Ihr seid – also – nein. Anders.'],
    ['fenn', 'Guten Tag. Ich bin Fenn. Ich schreibe.'],
    ['fenn', 'Chronist. Der jüngste, den die Zuflucht je hatte, sagt Selma. Sie sagt es nicht als Lob.'],
    ['fenn', 'Darf ich? Nur ein paar Fragen, für die Chronik. Wie heißt ihr?'],
    ['p1', 'Schreib: zwei Saumgänger.'],
    ['fenn', '„Zwei Saumgänger.“ Schlicht. Gut.'],
    ['fenn', 'Nein, schon gut. Manche bekommen ihre Namen erst später. In den Liedern ist das sogar üblich.'],
    ['fenn', 'Das hier wird die Trophäenhalle. Noch ist sie leer.'],
    ['fenn', 'Bis auf das Gerümpel hinter dem Vorhang. Das ist nichts. Das ist – alt.'],
    ['fenn', 'Was ihr da draußen besiegt, bringt es her. Ich stelle es aus und schreibe dazu, wie es war.'],
    ['fenn', '„Und furchtlos schritten sie –“ nein. Wart ihr furchtlos? Entschuldigt.'],
    ['fenn', 'Ich schreibe: „Und sie gingen.“ Das stimmt wenigstens.'],
  ]),
);

add(
  dialog(
    'dlg_fenn_default_1',
    [
      ['fenn', 'Ich habe eine neue Strophe. Wollt ihr – nein. Sie ist noch nicht fertig. Sie ist nie fertig.'],
      ['fenn', 'Wie schreibt man „Glühspore“? Mit h? Selma sagt mit h. Selma hat meistens recht.'],
    ],
    { choices: fennTopics() },
  ),
);

add(
  dialog(
    'dlg_fenn_default_2',
    [
      ['fenn', 'Ich zähle jetzt mit. Gegner, Tage, Siegel. Ich kann nicht mehr aufhören.'],
      ['fenn', 'Das Heldenlied wird kürzer. Jedes Mal, wenn ihr zurückkommt, streiche ich ein Wort, das nicht mehr stimmt.'],
    ],
    { choices: fennTopics() },
  ),
);

add(
  dialog(
    'dlg_fenn_default_3',
    [
      ['fenn', 'Ich führe jetzt zwei Bücher, offen. Eins für die Zuflucht. Eins für die, die nicht zurückkamen.'],
      ['fenn', 'Das zweite ist dicker. Ich weiß nicht, ob ich das schlimm finde. Oder richtig.'],
      ['fenn', 'Wenn ihr etwas findet, das in keins passt – bringt es trotzdem. Dann fange ich ein drittes an.'],
    ],
    { choices: fennTopics(true) },
  ),
);

add(
  dialog(
    'dlg_fenn_ng',
    [
      ['fenn', 'Oh! Ihr seid – also – nein.'],
      ['fenn', 'Nicht „anders“. Ich weiß genau, was ich sagen wollte. Ich hab es schon einmal gesagt.'],
      ['fenn', 'Meine Chronik fängt mit euch an und hört mit euch auf. Dazwischen ist sie voll.'],
      ['p1', 'Und jetzt?'],
      ['fenn', 'Jetzt lese ich sie von hinten. Vielleicht steht dann etwas anderes da.'],
    ],
    {
      choices: [
        branch('ending_siegel', 'Er schlägt die letzte Seite auf.', 'dlg_fenn_ng_siegel'),
        branch('ending_morgengrauen', 'Er schlägt die letzte Seite auf.', 'dlg_fenn_ng_morgengrauen'),
        branch('ending_durchlass', 'Er schlägt die letzte Seite auf.', 'dlg_fenn_ng_durchlass'),
        branch('ending_eins', 'Er schlägt die letzte Seite auf.', 'dlg_fenn_ng_eins'),
      ],
    },
  ),
);
add(
  dialog('dlg_fenn_ng_siegel', [
    ['fenn', 'Der letzte Satz heißt „Noch.“ Ich habe ihn nie durchgestrichen.'],
    ['fenn', 'Ich weiß nicht, ob ich darf. Ich weiß nicht, wer es erlauben könnte.'],
  ]),
);
add(
  dialog('dlg_fenn_ng_morgengrauen', [
    ['fenn', 'Auf der letzten Seite ist ein heller Fleck. Sonnenlicht, glaube ich.'],
    ['fenn', 'Ich wusste nicht, dass Licht Flecken macht. Ich lasse ihn drauf.'],
  ]),
);
add(
  dialog('dlg_fenn_ng_durchlass', [
    ['fenn', 'Die letzte Seite ist eine Liste. Ich habe sie geschrieben.'],
    ['fenn', 'Ich kann sie nicht vorlesen. Noch nicht. Fragt mich am Ende noch mal.'],
  ]),
);
add(
  dialog('dlg_fenn_ng_eins', [
    ['fenn', 'Die letzte Seite ist in einer anderen Schrift. Sie ist schön.'],
    ['fenn', 'Wir – ich habe sie nicht geschrieben. Aber ich erkenne jeden Buchstaben.'],
  ]),
);

add(
  dialog('dlg_fenn_thema_strophe', [
    ['fenn', '„Zwei zogen aus im Finsterlicht, / die Klingen blank, der Mut so dicht –“'],
    ['fenn', 'Nein. „So dicht“? Mut ist nicht dicht. Das reimt sich nur.'],
    ['fenn', 'Ich streiche es. Ich streiche fast alles. Was übrig bleibt, stimmt wenigstens.'],
  ]),
);
add(
  dialog('dlg_fenn_thema_vorhang', [
    ['fenn', 'Gerümpel. Wirklich. Alte Sachen ohne Namen.'],
    ['fenn', 'Also – sie haben bestimmt Namen. Nur steht keiner dran.'],
    ['fenn', 'Ich wollte Ilm fragen. Ich hab’s mich nicht getraut.'],
    ['fenn', 'Ihr fragt doch nicht für mich, oder? – Nein. Vergesst es.'],
  ]),
);
add(
  dialog('dlg_fenn_thema_zweites_buch', [
    ['fenn', '„Ein Paar Handschuhe, klein, der linke geflickt. Kein Name.“'],
    ['fenn', 'Ich habe dazugeschrieben: „Jemand, der fror.“ Das ist kein Name.'],
    ['fenn', 'Aber es ist mehr als nichts. Also – nein. Es ist viel mehr als nichts.'],
  ]),
);
add(
  dialog('dlg_fenn_thema_zaehlen', [
    ['fenn', 'Neuntausendvierhundertzwölf. Ich habe versucht, so weit zu zählen. Bei dreihundert bin ich eingeschlafen.'],
    ['fenn', 'Er nicht. Siebenhundert Jahre lang nicht.'],
    ['fenn', 'Seitdem schreibe ich keine Zahlen mehr ins Heldenlied. Zahlen sind keine Helden. Zahlen sind Leute.'],
  ]),
);

add(
  dialog('dlg_fenn_ausbau_3', [
    ['fenn', 'Ein Kopfgeldbrett! Ich habe die Zettel selbst geschrieben. In Schönschrift.'],
    ['fenn', 'Für Kopfgelder. Ist das falsch? Selma sagt, Schönschrift ist nie falsch. Nur manchmal unpassend.'],
  ]),
);
add(
  dialog('dlg_fenn_ausbau_5', [
    ['fenn', 'Die Halle der Ewigkeit. Ich wollte sie „Halle der Zwei“ nennen.'],
    ['fenn', 'Selma sagt, das klingt nach Wirtshaus. Ich finde, Wirtshaus ist nicht das Schlechteste, wonach etwas klingen kann.'],
  ]),
);
add(
  dialog('dlg_fenn_kopfgeld', [
    ['fenn', 'Erledigt? Ich trage es ein. Datum, Ort, wie viele.'],
    ['fenn', 'Kein Heldenlied. Nur eine Zeile. Manche Dinge verdienen nur eine Zeile, und das ist gut so.'],
  ]),
);
add(
  dialog('dlg_fenn_gedaechtnis', [
    ['fenn', 'Alle Bruchstücke. Ich habe sie nebeneinandergelegt, und sie erzählen dasselbe wie meine Chronik.'],
    ['fenn', 'Nur von der anderen Seite. Von denen, die gewartet haben.'],
    ['p2', 'Was steht am Ende?'],
    ['fenn', '„Es ist nicht dunkel hier.“ Ich hab es nicht geschrieben. Ich hab es nur abgeschrieben. Zum ersten Mal genügt mir das.'],
  ]),
);

DB.dialogs.addAll(list);
