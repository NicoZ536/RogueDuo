/**
 * Chapter V lore: lore_vw_01 … lore_vw_14 (catalogue in docs/STORY_BIBLE.md §10; lore_vw_14 is this package's
 * addition – Merek's transcription of the Geleitlied, granted by D5 'nennen').
 *
 * Revelation timing: entries found before sb_vw_5 (01–05, 09–13) never state that the bearers still live or that
 * a burden passes on, and no entry names Ilm as a bearer.
 */
import { DB } from '../../../registry';
import type { LoreDef } from '../../../types';

const R = 'vergessene_wueste' as const;

const entries: LoreDef[] = [
  {
    id: 'lore_vw_01',
    title: 'Wegweiser ohne Schrift',
    category: 'erinnerung',
    region: R,
    order: 1,
    text:
      '„Halt still.“ – „Ich halte still. Was machst du da?“\n\n' +
      'Eine Frau kniet vor einem Stein am Weg, der einmal ein Wegweiser war. Die Pfeile kann man noch ertasten, die Schrift darauf nicht mehr. Sie zieht ein Messer und setzt es an.\n\n' +
      '„Eine Kerbe für dich. Eine für mich.“\n\n' +
      '„Wir wissen doch, dass wir zwei sind.“\n\n' +
      '„Jetzt noch.“ Sie drückt, bis der Stein knirscht. „Hinter der zweiten Düne wusste ich nicht mehr, wie die Stadt heißt, zu der wir wollen. Hinter der dritten nicht mehr, wie ich meine Mutter genannt habe. Ich will nicht hinter der vierten stehen und mich fragen, warum ich einen Ring trage.“\n\n' +
      'Der Mann sagt nichts. Er legt seine Hand neben ihre, und sie ziehen die zweite Kerbe gemeinsam, schief und zu tief.\n\n' +
      '„Wenn einer von uns hier wieder vorbeikommt und nicht mehr weiß, warum“, sagt sie, „dann zählt er. Eins. Zwei. Dann weiß er es wieder.“\n\n' +
      '„Und wenn er allein vorbeikommt?“\n\n' +
      'Sie steckt das Messer weg. In die Kerben rieselt schon der Sand, fein wie Mehl.\n\n' +
      '„Dann zählt er trotzdem bis zwei. Und schneidet nach.“',
  },
  {
    id: 'lore_vw_02',
    title: 'Quendels Kontobuch, Seite 14',
    category: 'dokument',
    region: R,
    order: 2,
    text:
      'Kontobuch des Quendel, Krämer der Krone. Seite 14.\n' +
      'Kunde: Herr I., Hohenwacht. Ware: Bundringe, Eisen, schlicht, ohne Gravur. Je ein Paar.\n\n' +
      '644 – ein Paar – bar.\n' +
      '648 – ein Paar – bar.\n' +
      '652 – ein Paar – bar. Kunde fragt, ob man die Ringe lösen kann. Auskunft: Eisen nicht.\n' +
      '657 – ein Paar – bar.\n' +
      '661 – ein Paar – bar.\n' +
      '666 – ein Paar – bar.\n' +
      '670 – ein Paar – bar.\n' +
      '675 – ein Paar – bar.\n' +
      '679 – ein Paar – bar.\n' +
      '683 – ein Paar – bar. Kunde kommt spät im Jahr. Sieht müde aus. Sagt: „Ihr auch, Meister Quendel.“\n' +
      '687 – ein Paar – bar.\n' +
      '690 – ein Paar – bar.\n' +
      '694 – ein Paar – angeschrieben. Erstmals. Beglichen 695.\n' +
      '703 – ein Paar – bar. Kunde sagt: das letzte. Kunde sagt das jedes Mal.\n\n' +
      'Summe: vierzehn Paar. Seite ausgeglichen.\n\n' +
      'Randvermerk, andere Tinte: Die Seite ja. Das Buch nicht. Der Herr kauft immer zwei. Nach einem dritten hat er nie gefragt. Offene Posten siehe Seite eins.',
  },
  {
    id: 'lore_vw_03',
    title: 'Vorlesung über das Tor im Grund',
    category: 'dokument',
    region: R,
    order: 3,
    text:
      'M. Tholen, Erzarchivar. Kolleg für das vierte Jahr. Über das Tor im Grund. Nur zur Abschrift im Haus.\n\n' +
      'I. Die Altwesen bringen ihre Toten seit jeher an einen Ort, den sie das Tor im Grund nennen. Ich habe ihn gefunden: unter Auren, unter dem Sonnenhof. Eine Fuge in der Welt, so breit wie ein Atemzug.\n\n' +
      'II. Das Tor nimmt. Es nimmt das Kind und den Greis, den Mörder und den Arzt, in keiner Ordnung, die ein Archivar gelten lassen könnte. Es hat keinen Willen. Das ist kein Trost. Das ist ein Mangel.\n\n' +
      'III. Was keinen Willen hat, kann einen geliehenen tragen. Sieben Ketten an sieben Ankern, gehalten von sieben, deren jeder einen Teil des Landes verkörpert: Wurzel, Glut, Krone, Stille, Wissen, Wort, Herz. Dazu ein Lied, das die Ketten stimmt.\n\n' +
      'IV. Ergebnis: Das Tor nimmt nur noch, wen man ihm gibt.\n\n' +
      'V. Einwand aus dem Hörsaal, dritte Reihe: „Und wer gibt?“ – Antwort: Wer heute schon über Leben und Tod entscheidet. Nur ehrlicher. Die Krone.\n\n' +
      'Anmerkung für die Abschreiber: Den Altwesen ist dieses Kolleg nicht vorzulegen. Sie würden das Wort „lenken“ missverstehen. Für sie sagen wir „heilen“.',
  },
  {
    id: 'lore_vw_04',
    title: 'Der Lehrsaal',
    category: 'erinnerung',
    region: R,
    order: 4,
    text:
      'Der Saal riecht nach Lampenöl und nassem Schiefer. Dreihundert Federn kratzen; als der Erzarchivar die Hand hebt, hören sie gleichzeitig auf. Er spricht ohne Blatt. Er hält dieses Kolleg seit zwanzig Jahren und streicht jedes Jahr einen Satz.\n\n' +
      'In der dritten Reihe steht einer, obwohl alle sitzen. Er hat Tinte an den Fingern und Kreidestaub am Ärmel, von einer anderen Tafel in einem anderen Haus: Nachmittags unterrichtet er im Palast ein Kind, und er kommt immer zu spät zurück.\n\n' +
      '„Und wenn einer nicht bleiben will?“\n\n' +
      'Einige lachen. Der Erzarchivar nicht. Er sieht seinen Schüler lange an, so wie man ein Buch ansieht, das man selbst geschrieben hat und nicht mehr ganz versteht.\n\n' +
      '„Setz dich, Ilm.“\n\n' +
      'Der Schüler setzt sich nicht. Er dreht sich zur Tür, als hätte ihn dort jemand gerufen, und für einen Atemzug liegt sein Gesicht im Lampenlicht.\n\n' +
      'Es ist kein junges Gesicht und kein altes. Dieselbe Falte zwischen den Brauen, derselbe Mund, der sich ein Wort verbeißt. Es ist das Gesicht, das heute am Tor der Zuflucht steht und sagt: Noch hält es.',
  },
  {
    id: 'lore_vw_05',
    title: 'Register der Dreizehn',
    category: 'dokument',
    region: R,
    order: 5,
    text:
      'Glastafel im Gewölbe unter dem Stundenarchiv. Die Schrift sitzt im Glas, nicht darauf. Wer mit dem Finger darüberfährt, spürt nichts.\n\n' +
      '644 – Hedda und Corvin. Gingen nach unten.\n' +
      '648 – Ansgar und Lioba. Einer ließ los.\n' +
      '652 – Rike und Rike. Kehrten am Saum um. Wurden gelöst. Gingen beide.\n' +
      '657 – Meinolf und Dette. Dornen.\n' +
      '661 – Sunna und Harro. –\n' +
      '666 – Tebbe und Wiland. Vor einem Ritter, den keiner ablöste.\n' +
      '670 – Ortrun und Faste. –\n' +
      '675 – Jorik und Alsa. Unter den Wurzeln.\n' +
      '679 – Tilda und Bero. Zwei Schlafrollen.\n' +
      '683 – Gesa und Immo. Kamen heim. Blieben nicht lange.\n' +
      '687 – Wolter und Hilke. –\n' +
      '690 – Arvid und Madlen. –\n' +
      '694 – Maren und Joss. Nach Norden, zu Fuß.\n' +
      '703 –\n\n' +
      'Die vierzehnte Zeile ist da. Sie ist leer. Das Glas darunter ist so glatt, als warte es.',
  },
  {
    id: 'lore_vw_06',
    title: 'Der Vertrag der Sieben',
    category: 'dokument',
    region: R,
    order: 6,
    text:
      'Vertrag der Sieben. Gegeben zu Auren im Frühjahr 1284 elarischer Zeitrechnung, auf Befehl Seiner Majestät Oswin des Vierten. Aufgesetzt von M. Tholen, Erzarchivar.\n\n' +
      '§ 1. Sieben Träger ziehen am Tag der Schwarzen Sonne je eine Kette an. Es tragen: die Kette der Wurzel – Urdan, Ältester der Altwesen, für die Zustimmung des Landes. Die Kette der Glut – Malgrath, Marschall von Elarion. Die Kette der Krone – Oswin IV., König. Die Kette der Stille – Ylvara von Hochfirn, Königin. Die Kette des Wissens – Merek Tholen, Erzarchivar. Die Kette des Wortes – Sereth, Hofkantorin. Die Kette des Herzens – (der Name ist aus dem Blatt geschliffen, sauber, bis auf die Fasern).\n\n' +
      '§ 2. Die Kantorin stimmt die Ketten mit dem Lied. Solange das Lied klingt, halten sie.\n\n' +
      '§ 3. Kein Träger lässt los, ehe die Krone es erlaubt.\n\n' +
      '§ 4. Bedingung der Königin: Misslingt das Werk, so lässt man das Kind gehen. – Am Rand, in anderer Hand: Es misslingt nicht. O.\n\n' +
      '(§ 5 und § 6 sind zu Sand zerfallen.)\n\n' +
      '§ 7. Übertragung. Fällt ein Träger, ehe das Werk vollbracht ist, so geht seine Last auf den über, der ihn fällt – sofern zwei Seelen sie teilen. Eine einzelne Seele zerreißt daran. Dies gilt, solange die Ketten liegen.\n\n' +
      'Darunter sieben Siegel in Wachs. Vier davon sind gesprungen.',
  },
  {
    id: 'lore_vw_07',
    title: 'Randnotiz: nha-ros',
    category: 'dokument',
    region: R,
    order: 7,
    text:
      'Am Rand einer Wörterliste der Alten Zunge, in Mereks Hand:\n\n' +
      'nha – heim, nach Hause. Auch: Herd.\n' +
      'ros – holen? reißen? Die Altwesen sprechen es weich. In den Steinen steht dafür das Zeichen einer offenen Hand.\n\n' +
      'Ich wähle reißen. Es klingt dringlicher.\n\n' +
      'Für die Eingabe an den Rat: „Nharos, der Verschlinger.“',
  },
  {
    id: 'lore_vw_08',
    title: 'Tagebuch des Archivars, letzte lesbare Seite',
    category: 'tagebuch',
    region: R,
    order: 8,
    text:
      'Drittes Jahr danach. Oder viertes. Ich zähle nicht mehr; das ist schon ein Fortschritt.\n\n' +
      'Heute habe ich die Abhandlung gemahlen. Meine. Vierhundert Seiten über das Tor im Grund, in sauberer Schrift. Es ging schnell. Was man gründlich geschrieben hat, zerfällt gründlich.\n\n' +
      'Danach die Abschriften. Danach die Bücher, die meine Bücher zitieren, und die Bücher, die jene zitieren. Wissen ist ein Netz. Man muss es ganz auftrennen, sonst knüpft es einer neu.\n\n' +
      'Die Stadt hilft mir. Sahrem vergisst schneller, seit ich es will. Gestern wusste ich nicht mehr, wie die Gasse hieß, in der ich geboren bin. Ich habe sie nicht vermisst.\n\n' +
      'Den Vertrag kann ich nicht mahlen. Die Hand, die ihn hält, gehorcht mir nicht. Sie gehört zu dem, was ich trage, und das trägt sich nicht ab.\n\n' +
      'Der Junge ist fort. Ich glaube, er lebt. Ich wünsche es ihm nicht.\n\n' +
      'Wenn ich meinen Namen vergessen habe, bin ich fertig. Ich übe schon. Ich schreibe ihn nicht mehr aus.\n\n' +
      'M. T.\n\n' +
      'M.',
  },
  {
    id: 'lore_vw_09',
    title: 'Die Stadt der tausend Schreiber',
    category: 'legende',
    region: R,
    order: 9,
    text:
      'In Sahrem, so erzählte man, lernten die Kinder zuerst schreiben und dann laufen, und wer sich verlief, schrieb den Weg nach Hause einfach auf.\n\n' +
      'Die Stadt lag auf weißem Sand, der in der Sonne so heiß wurde, dass er in den Gruben der Glasbrenner von selbst zu fließen begann. Aus ihm brannten sie das Sonnenglas, das Licht speichert wie ein Krug Wasser, und mit dem Sonnenglas zahlten sie für Pergament, Tinte und Ruhe.\n\n' +
      'Im Jahr 1102 gründete der Rat das Stundenarchiv. Tausend Schreiber trugen darin ein, was in Elarion geschah, Stunde um Stunde: wer geboren wurde, was das Korn kostete, wann es regnete. Als die Schreiber nicht mehr reichten, baute man ihnen Diener aus Messing und Federn, die die Regale abstaubten und die Lampen füllten.\n\n' +
      'Man sagte, in Sahrem gehe nichts verloren. Man sagte es gern und oft.\n\n' +
      'Der letzte Eintrag im Stundenbuch nennt eine Uhrzeit am Nachmittag und darunter das Wort „dunkel“. Danach hat niemand weitergeschrieben. Es kam keine neue Stunde.',
  },
  {
    id: 'lore_vw_10',
    title: 'Wartungsbuch des Stundenwerks',
    category: 'dokument',
    region: R,
    order: 10,
    text:
      'Wartungsbuch der Werkmeisterei, Stundenarchiv Sahrem. Geführt von Werkmeisterin Hadwig.\n\n' +
      'Diener 1 bis 40: Lesesäle. Abstauben zur vollen Stunde, Lampen zur halben. Nicht auf Leser reagieren. Leser sind kein Staub.\n\n' +
      'Diener 41 bis 52: Magazine. Bücher, die nicht im Verzeichnis stehen, gehören nicht ins Regal. Sie werden entfernt.\n\n' +
      'Wächter der Gruft (das große Werk): lässt nur ein, wer seinen Namen nennt. Der Name wird ins Gruftbuch eingetragen. Auf Anweisung des Erzarchivars: ohne Namen kein Zutritt, auch nicht für mich.\n\n' +
      'Nachtrag, ohne Datum: Lampen ohne Öl. Diener füllen weiter. Leser keine. Diener stauben weiter.\n\n' +
      'Nachtrag: Gruftbuch voll. Wächter nimmt weiter Namen an. Wohin damit? Nicht vorgesehen.\n\n' +
      'Nachtrag, andere Hand, kaum lesbar: Er hat meinen genommen. Ich weiß, dass ich ihn gesagt habe. Ich weiß nicht, welcher es war.\n\n' +
      'Diener 41 bis 52 haben das Verzeichnis entfernt. Es stand nicht im Verzeichnis.',
  },
  {
    id: 'lore_vw_11',
    title: 'Was der Sand nimmt',
    category: 'legende',
    region: R,
    order: 11,
    text:
      'Saumgänger erzählen es einander am Feuer, und wer es erzählt, schaut dabei in die Glut, nicht in die Gesichter.\n\n' +
      'Alles, was in der Welt vergessen wird, sagen sie, fällt nicht einfach weg. Es wird leicht. So leicht, dass der Wind es trägt, über den Saum, über die Aschelande, über das Gebirge, bis in das Land ohne Namen. Dort sinkt es nieder und wird Sand. Ein vergessener Geburtstag ist ein Korn. Eine Stadt ist eine Düne.\n\n' +
      'Und weil der Sand dort unter der schwarzen Sonne liegt und nie abkühlt, schmilzt er mit der Zeit und erstarrt zu Glas. In dem Glas steht dann wieder, was es war. Wer lange genug hineinsieht, liest den Namen seiner Großmutter. Oder den eigenen.\n\n' +
      'Deshalb, sagen die Alten, nimmt man aus dem Land ohne Namen nichts mit nach Hause, nicht einmal Erinnerungen. Sie wehen einem auf dem Rückweg aus den Taschen.\n\n' +
      'Und man sagt dort keinen Namen laut, den man behalten will.',
  },
  {
    id: 'lore_vw_12',
    title: 'Glasschrift: ein Gesicht',
    category: 'erinnerung',
    region: R,
    order: 12,
    text:
      'Das Gesicht im Glas hat Kratzspuren, als hätte man es durch Dornen gezogen. Wer die Hand darauflegt, sieht, woher sie kommen.\n\n' +
      'Nacht, in einer Ruine im Wald. Eine Lampe auf dem Boden, abgeschirmt mit einem Mantel. Ein Mann steht vor einem Wandbild: sieben Gestalten mit Ketten, in ihrer Mitte eine schwarze Sonne. Er hat ein Messer, aber er benutzt es nicht wie einer, der zerstören will. Er arbeitet sorgfältig, Strich für Strich, wie ein Restaurator, der eine Übermalung abnimmt.\n\n' +
      'Zuerst die Augen. Dann den Mund. Die Stirn zuletzt.\n\n' +
      'Als er fertig ist, steht er lange davor. Sechs Gesichter sehen auf die Stelle, an der keines mehr ist. Er hebt die Lampe, prüft, ob man noch etwas erkennt, und nickt.\n\n' +
      '„Noch nicht“, sagt er leise. Zu wem, ist nicht zu sehen.\n\n' +
      'Dann wischt er die Klinge am Ärmel ab. Was er in dieser Nacht loswerden wollte, hat der Wind später hierhergetragen, Korn für Korn.',
  },
  {
    id: 'lore_vw_13',
    title: 'Brief des Schülers',
    category: 'dokument',
    region: R,
    order: 13,
    text:
      'An den Erzarchivar M. Tholen, Sahrem. Aus Auren, im dritten Monat nach dem Fieber.\n\n' +
      'Meister,\n\n' +
      'Ihr habt mir eine Aufgabe zugedacht, und ich habe Ja gesagt, weil man Euch Ja sagt. Ich schreibe, weil ich es nicht zurücknehmen kann und es trotzdem nicht stehen lassen will.\n\n' +
      'Hoheit hat mich im Winter gefragt, was hinter dem Tod ist. Ich habe gesagt: Ich weiß es nicht. Sie fand die Antwort gut. Sie sagte, dann müsse sie sich vor nichts Bestimmtem fürchten.\n\n' +
      'Ihr wisst es auch nicht, Meister. Ihr habt das Tor vermessen, nicht das, was dahinter liegt. Und doch wollt Ihr es lenken, und der König will sie zurück, und niemand im Rat hat gefragt, ob sie zurück will.\n\n' +
      'Ich werde da sein, wo Ihr mich hinstellt, und tun, was Ihr verlangt. Aber ich bitte Euch: Schreibt in Euren Vertrag einen Satz, der erlaubt, dass man aufhört.\n\n' +
      'Euer Schüler, I.\n\n' +
      'Darunter, in Mereks Hand, mit Rotstift: Abgelehnt. Wer aufhören darf, hört auf.',
  },
  {
    id: 'lore_vw_14',
    title: 'Mereks Niederschrift: Das Geleitlied',
    category: 'dokument',
    region: R,
    order: 14,
    unlockFlag: 'decision_name_nennen',
    text:
      'Ein Blatt unter dem Pult der Rotunde. Es ist das einzige im Archiv, das keinen Sand angesetzt hat, als hätte er es mit beiden Händen festgehalten, während er alles andere zerrieb.\n\n' +
      'Oben, in junger, steiler Schrift: „Totenlied der Altwesen, aufgenommen am Tor im Grund, nach dem Vortrag eines Hüters des Hains. Vier Zeilen. Die Melodie ist nicht festzuhalten; sie steigt, wo man fallen erwartet.“\n\n' +
      'Darunter die vier Zeilen in der Alten Zunge, sauber gesetzt, jede Silbe betont. Daneben die Übertragung, Wort für Wort, ohne Glättung. Er hat nichts daran verschönert. Es ist das einzige Mal, dass er nichts verbessert hat.\n\n' +
      'Am Rand, älter: „Man singt es nicht für die Toten. Man singt es mit ihnen. Wer singt, hält die Tür, bis der Letzte hindurch ist, und lässt sie dann los.“\n\n' +
      'Am Rand, jünger, quer über die Übertragung: „Das Gegenteil meines Werks. Nicht vorzulegen.“ Die Linie, mit der er es durchstreichen wollte, setzt an und bricht ab, nach zwei Fingerbreit.\n\n' +
      'Ganz unten, zittrig, später: „Wenn es einer findet, soll er es lernen. Zu zweit. Allein bekommt man den Ton nicht.“',
  },
];

DB.lore.addAll(entries);
