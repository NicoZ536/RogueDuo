/**
 * Chapter V files: warden files, the boss file of Merek Tholen, the two NG+ fragments (memories from the side of
 * the dead) and the Geleit vignette for D5 'nennen' (lore_epilog_name).
 */
import { DB } from '../../../registry';
import type { LoreDef } from '../../../types';

const R = 'vergessene_wueste' as const;

const entries: LoreDef[] = [
  {
    id: 'lore_akte_grabwaechter',
    title: 'Akte: Der Grabwächter',
    category: 'bossakte',
    region: R,
    order: 20,
    unlockFlag: 'exp_vw_exp1_done',
    text:
      'Siegelwächter des fünften Siegels, erstes Schloss. Ein Stundenwerk-Wächter aus der Werkmeisterei des Archivs, vier Meter hoch, gebaut, um die Gruft unter dem Stundenarchiv zu hüten. Wo bei anderen Werken ein Gesicht sitzt, trägt er eine glatte Platte aus Messing, gefasst wie der Deckel eines Kontobuchs. Seine Hellebarde endet in einem Schlüsselbart.\n\n' +
      'Seine Anweisung war einfach: Er lässt nur ein, wer seinen Namen nennt, und trägt den Namen ins Gruftbuch ein. Das Gruftbuch ist seit Jahrhunderten voll. Der Wächter nimmt trotzdem weiter Namen an. Er hat keinen Ort mehr, an dem er sie ablegen kann, also behält er sie, und was er behält, hat der Nennende nicht mehr.\n\n' +
      'Deshalb heißt in diesem Land niemand mehr. Wer bis zur Gruft kam, hat dort bezahlt.\n\n' +
      'Der Erzarchivar hat ihn vor seine Kammer gestellt, weil er genau wusste, was er tun würde. Ein Schloss, das jeden Schlüssel frisst, ist das sicherste Schloss der Welt.\n\n' +
      'Als sein Federwerk ablief, rieselten aus seiner Brust keine Namen. Nur Sand. Die Namen sind fort. Er hat sie nicht gestohlen. Er hat sie verbraucht.',
  },
  {
    id: 'lore_akte_skarabaeenmutter',
    title: 'Akte: Die Skarabäenmutter',
    category: 'bossakte',
    region: R,
    order: 21,
    unlockFlag: 'exp_vw_exp2_done',
    text:
      'Siegelwächterin des fünften Siegels, zweites Schloss. Die Buchkäfer von Sahrem waren einmal eine Plage, wie Motten eine sind: fingerlang, gierig auf Leim und Pergament, bekämpft mit Zedernöl und Geduld. Die Archivare nannten die Königin eines Nests scherzhaft „die Leserin“.\n\n' +
      'Nach dem Tag der Schwarzen Sonne mahlte der Erzarchivar die Bücher, und was er nicht schnell genug zu Sand bekam, warf er ihr vor. Sie fraß sieben Jahrhunderte lang Chroniken, Briefe, Gedichte, Rechnungen, Kinderfibeln. Sie wuchs, bis sie nicht mehr durch die Türen der Magazine passte, und baute die Buchrücken in ihren Panzer ein, wie Schnecken Steine einbauen.\n\n' +
      'Unter ihren Flügeldecken leuchtet die Schrift dessen, was sie zuletzt verschlungen hat. Ihre Brut trägt Deckel statt Flügeln.\n\n' +
      'Sie hat mehr gelesen als jeder Mensch, der je gelebt hat. Sie hat nichts davon verstanden und nichts davon vergessen. Als ihr Leib aufbrach, war für einen Atemzug alles wieder lesbar, was in ihr war.\n\n' +
      'Der Erzarchivar hat sie vor seine Kammer gesetzt, weil sie alles nimmt, was geschrieben steht. Auch Namen, die nur noch in einem Menschen stehen.',
  },
  {
    id: 'lore_boss_sandverschlinger',
    title: 'Akte: Merek Tholen, der Sandverschlinger',
    category: 'bossakte',
    region: R,
    order: 22,
    text:
      'Erzarchivar von Elarion, Leiter des Stundenarchivs von Sahrem. Fünfter Träger. Siegel des Wissens, das man heute das Siegel des Vergessens nennt.\n\n' +
      'Er fand im Jahr 1251 die Schwelle unter Auren und verbrachte dreißig Jahre damit, sie zu vermessen. Er schrieb die Theorie der Zügelung, den Vertrag der Sieben und die Übertragungsklausel. Er wählte die Träger aus, er übersetzte das Wort, aus dem der Verschlinger wurde, und er sagte dem Ältesten der Altwesen „heilen“, wo er „lenken“ meinte. Er hat es nicht befohlen. Er hat es möglich gemacht.\n\n' +
      'Nach dem Riss beschloss er, dass dieses Wissen nie wieder jemand haben darf. Er begann mit seiner eigenen Abhandlung und hörte nicht mehr auf: Bücher, Abschriften, Straßennamen, die Stadt selbst. Zuletzt mahlte er an sich. Was davon übrig ist, ist ein Hunger aus Sandsteinplatten, Schriftrollenhülsen und Goldtafeln, mit einer zersprungenen Lesebrille aus Sonnenglas, wo einmal ein Gesicht war.\n\n' +
      'Er verliert Wörter mitten im Satz und fragt nach ihnen. Wenn ein Gedanke ihn doch erreicht, spricht er ihn schnell und vollständig, wie früher im Hörsaal, und erschrickt danach.\n\n' +
      'Er wollte vergessen. Alles. Auch sich.\n\n' +
      'Seine Kette hielt er trotzdem. Siebenhundert Jahre. Die Hand gehorchte ihm darin nicht.',
  },
  {
    id: 'lore_epilog_name',
    title: 'Was aus dem Archivar wurde',
    category: 'erinnerung',
    region: R,
    order: 30,
    unlockFlag: 'decision_name_nennen',
    text:
      'Im Land ohne Namen steht ein Wegweiser, den lange niemand lesen konnte. Eines Tages, ohne dass jemand daran rührt, tritt die Schrift wieder aus dem Stein, flach und verwaschen, wie ein Wort, das einem doch noch einfällt: SAHREM, zwei Tagesreisen.\n\n' +
      'In der Rotunde liegt eine Lesebrille im Sand. Ein Glas ist gesprungen. Der Sand um sie herum bewegt sich nicht mehr.\n\n' +
      'Auf der Tafel im Lehrsaal, wo einmal das Kolleg über das Tor im Grund stand, steht in Kreide ein einziger Name, sauber und ohne Schnörkel, so wie man ihn einem Kind vorschreibt, damit es ihn nachmalt.\n\n' +
      'Darunter, in einer kleineren, schieferen Schrift, nachgemalt.',
  },
  {
    id: 'lore_ng_vw_01',
    title: 'Das vierzehnte Paar Ringe',
    category: 'erinnerung',
    region: R,
    order: 40,
    ngPlus: true,
    unlockFlag: 'ngplus_unlocked',
    text:
      'Ich bin Quendel. Ich stehe, wo gehandelt wird. Das ist nicht dasselbe wie leben, aber es hat Öffnungszeiten.\n\n' +
      'Im Frühjahr siebenhundertdrei kommt der Herr I. zum vierzehnten Mal. Er legt das Geld auf den Tisch, bevor ich den Preis sage. Das hat er dreizehn Mal so gemacht.\n\n' +
      'Diesmal fragt er: „Was kosten sie?“\n\n' +
      'Ich sage es ihm. Er nickt, als wäre es zu wenig.\n\n' +
      'Ich lege die Ringe auf die Waage, aus Gewohnheit, Eisen ist Eisen. Die Schale sinkt tiefer, als sie sollte. Ich nehme sie herunter, lege sie wieder auf. Dasselbe. Zwei schlichte Ringe, und sie wiegen wie vier.\n\n' +
      '„Die sind schwer, Herr“, sage ich.\n\n' +
      '„Ja“, sagt er. „Die letzten sind immer schwer.“\n\n' +
      'Er geht. Ich schreibe die Zeile ins Buch. Ich schreibe dazu: das letzte. Ich weiß, dass er das jedes Mal sagt.\n\n' +
      'Diesmal, werte Kundschaft, hat er es zum ersten Mal geglaubt. Das habe ich gewogen. Auf Treu und Waage.',
  },
  {
    id: 'lore_ng_vw_02',
    title: 'Merek, bevor er Sand war',
    category: 'erinnerung',
    region: R,
    order: 41,
    ngPlus: true,
    unlockFlag: 'ngplus_unlocked',
    text:
      'Die erste Stunde danach. Ich stehe in der Rotunde, die Kette in der rechten Hand. Sie zieht nicht. Sie liegt nur da, schwer, wie ein Arm, der eingeschlafen ist.\n\n' +
      'Ich weiß sofort, was geschehen ist. Ich bin der Einzige in Elarion, der es sofort weiß. Das ist der Unterschied zwischen mir und den anderen sechs: Sie halten, weil man es ihnen gesagt hat. Ich halte, weil ich es ausgerechnet habe.\n\n' +
      'Auf dem Pult liegt meine Abhandlung, aufgeschlagen bei Kapitel neun. Ich lese einen Satz. Er ist richtig. Jeder Satz darin ist richtig. Es gibt nichts Grausameres als ein Buch, in dem man keinen Fehler findet.\n\n' +
      'Ich reiße die erste Seite heraus. Sie zerfällt in meiner Hand zu Sand, noch bevor ich sie zerknüllen kann, als hätte sie darauf gewartet.\n\n' +
      'Ich sage zum Pult, zu den leeren Bänken, zu niemandem: „Ich fange bei mir an.“\n\n' +
      'Dann merke ich, dass ich das Wort für das Ding in meiner Hand nicht mehr weiß. Und ich bin, zum ersten Mal seit Jahren, erleichtert.',
  },
];

DB.lore.addAll(entries);
