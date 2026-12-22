/**
 * Flüsterwald lore (STORY_BIBLE §10 "Flüsterwald"): lore_fw_01..12, both warden files, the boss file of Urdan,
 * the two NG+ memories "from the side of the dead" and the Geleit vignette lore_epilog_wald.
 *
 * Fundorte: beats via StoryBeatDef.lore (01, 02, 03, 04, 09, 10); random lore_tablet / memory_echo finds in the
 * expeditions named in §10 (05, 06, 07, 08, 11, 12); quest rewards / after the fight (files).
 * Nothing here states that the bearers still live or that their burden passes on (§14.3).
 */
import { DB } from '../../../registry';
import type { LoreDef } from '../../../types';

const R = 'fluesterwald' as const;

const lore: LoreDef[] = [
  {
    id: 'lore_fw_01',
    title: 'Der Hainfrieden',
    category: 'legende',
    region: R,
    order: 1,
    text: `Wie man es sich in den Dörfern am Saum erzählt:

Als Elar, der erste König, mit seinem Volk aus dem Süden kam, stand der Wald schon da, und in seiner Mitte stand einer, der älter war als der Wald. Elar wollte roden. Der Alte sagte nichts. Er wartete, bis die Axt im ersten Stamm steckte, und dann wartete er weiter, bis Elar begriff, dass der Stamm nicht blutete und trotzdem nicht starb.

Drei Tage saßen sie unter dem Herzbaum. Am vierten schnitt Elar sich in die Hand und legte sie auf die Rinde, und der Alte legte einen Zweig in die Wunde. So wurde der Hainfriede geschlossen, und er hatte drei Teile:

Nichts wird gefällt, was nicht von selbst fällt.
Was die Krone im Grund des Landes tun will, tut sie nicht ohne die Zustimmung des Landes.
Die Erstgeborenen tragen ihre Toten zum Tor im Grund, ungehindert, solange Elarion steht.

Elars Narbe sah aus wie ein kleiner Zweig. Man sagt, alle Könige aus dem Hause Elar trugen sie, auch die, die sich nie in die Hand geschnitten hatten.

Die Erstgeborenen erzählen den Schluss anders. Bei ihnen endet die Geschichte nicht mit dem Bund, sondern mit dem, was der Alte sagte, als Elar ging: „Ihr seid kurz. Das ist kein Fehler. Vergesst es nur nicht.“`,
  },
  {
    id: 'lore_fw_02',
    title: 'Bannwald-Erlass',
    category: 'dokument',
    region: R,
    order: 2,
    text: `Erlass der Krone, angeschlagen am Tor von Lindholm. Abschrift.

Im Namen Oswins des Vierten, König von Elarion, Herr über Hain und Haus, Hüter des Hainfriedens:

Der Bannwald von Lindholm samt Äußerem Hain und Wurzelgrund ist mit dem heutigen Tag geschlossen. Kein Jäger, kein Holzknecht, kein Köhler, kein Pilger betritt den Hain. Wer Holz darin hat, lasse es liegen. Wer Vieh darin hat, treibe es heraus.

Die Erstgeborenen des Hains sind von diesem Bann ausgenommen. Man begegne ihnen mit Achtung und spreche sie nicht an.

Die Kronwache stellt einen Posten am Hainweg. Der Posten weicht nicht, bis er abgelöst wird.

Dieser Bann gilt, bis die Zügelung vollbracht ist. Danach wird der Hain in größerer Ordnung wieder geöffnet, als er je war.

Wer dem Erlass zuwiderhandelt, verantwortet sich vor dem Hochrichter der Krone.

Gegeben zu Auren, im Frühjahr des Jahres 1284. Gesiegelt mit dem kleinen Siegel.

Unter dem Anschlag, mit Kohle, in kleiner Schrift: „Für das Bankett soll trotzdem gejagt werden. Wie passt das zusammen?“`,
  },
  {
    id: 'lore_fw_03',
    title: 'Das Wandbild der Sieben',
    category: 'legende',
    region: R,
    order: 3,
    text: `Inschrift unter dem Wandbild im Ostflügel von Lindholm. Die Farbe ist verblasst; die Buchstaben wurden nachgezogen, mehrmals, von verschiedenen Händen.

„Am Tag der Schwarzen Sonne brach Nharos, der Verschlinger, aus der Tiefe unter Elarion hervor und fraß die Sonne an einem einzigen Nachmittag.
Da traten sieben vor, die man seither die Heiligen nennt. Sie schmiedeten sieben Ketten und banden den Verschlinger, und sie gaben ihr Leben dafür.
Ihre Opfer wurden zu den Sieben Siegeln, und die Siegel halten.
Der siebte und standhafteste war Ilmar, der erste Wächter der Saumwacht.
Wer hier vorbeigeht, verneige sich. Ihr Schlaf schützt den euren.“

Das Bild darüber zeigt sieben Gestalten im Kreis um eine schwarze Scheibe mit goldenem Rand. Jede hält eine Kette, und alle Ketten laufen zur Mitte. Sechs Gesichter sind abgeblättert, wie Farbe eben abblättert.

Das siebte, das der Sonne am nächsten steht, ist abgekratzt: mit einer Klinge, in kurzen, gleichmäßigen Zügen, bis auf den Putz. Der Putz darunter ist so alt wie das übrige Bild. Es ist nicht gestern geschehen. Aber es ist auch nicht von selbst geschehen.`,
  },
  {
    id: 'lore_fw_04',
    title: 'Tagebuch eines Paares, erste Seite',
    category: 'tagebuch',
    region: R,
    order: 4,
    text: `Erste Seite. Ich schreibe das auf, damit wir es nicht vergessen, denn Bero vergisst schon jetzt.

Wir sind im Kreis aufgewacht, im Hof von Hohenwacht, Hand in Hand, und keiner von uns wollte loslassen. Ich weiß nicht mehr, wie wir dorthin gekommen sind. Ich weiß, dass Bero vorher Bero war und ich Tilda, und dass wir am Saum nach Kupfer gesucht haben. Danach ist ein Loch, und am anderen Ende des Lochs stand ein freundlicher Mann und sagte: „Atmet. Gemeinsam.“

Er heißt Ilm. Er hat uns Ringe gegeben, schlichtes Eisen, und sagt, die gehören jetzt zu uns wie die Hände. Er hat uns erklärt, was wir sind. Ich verstehe die Hälfte. Bero sagt, die Hälfte reicht für zwei.

Ilm sagt, wir sind die Ersten, die es wagen.

Heute sind wir in den Wald gegangen. Bero hat gelacht, als ein Wolf auf ihn zusprang, weil ich den Wolf schon hatte, bevor er ihn sah. So geht das jetzt mit uns. Ich spüre, wenn er Angst hat. Er spürt, wenn ich lüge. Also lüge ich nicht mehr.

Im Jahr 679 nach der Finsternis, Flüsterwald, erstes Lager.
T.`,
  },
  {
    id: 'lore_fw_05',
    title: 'Tagebuch eines Paares, letzte Seite',
    category: 'tagebuch',
    region: R,
    order: 5,
    text: `Letzte Seite, glaube ich. Das Papier ist fast aus.

Die Dornenfrau hat uns durchgelassen, beim zweiten Mal. Der Ritter auch. Er hat etwas gesagt, bevor er fiel. Es klang wie ein Dank, aber vielleicht war es nur sein Befehl. Seitdem ist es schwer. Nicht in den Beinen. Darunter.

Es wird schwerer. Ilm sagt, das vergeht.

Bero redet im Schlaf mit den Blättern und gibt ihnen Antwort. Er sagt, sie kennen unsere Namen. Ich habe ihm gesagt, er soll nicht antworten. Er sagt, das wäre unhöflich.

Heute haben wir den Baum gesehen. Er ist so groß, dass man nicht merkt, wann man vor ihm steht. Aus dem Boden kommt Licht, das nicht wärmt. Davor haben viele gesungen, ohne Mund, und sie haben gesagt: auf. Macht auf.

Morgen gehen wir hinein. Wenn einer von uns nicht mehr kann, trägt ihn der andere. Das haben wir uns versprochen, mit den Ringen in der Hand, wie Kinder. Bero hat gefragt: „Und wenn beide nicht mehr können?“

Ich habe nichts gesagt. Ich lüge ja nicht mehr.

Falls jemand das findet: Wir waren zu zweit. Wir sind –`,
  },
  {
    id: 'lore_fw_06',
    title: 'Was die Blätter sagen',
    category: 'erinnerung',
    region: R,
    order: 6,
    text: `Ein Erinnerungsecho im Forsthaus am Hainweg. Die Försterin sitzt am Tisch, die Feder in der Hand. Sie schreibt seit siebenhundert Jahren an derselben Seite.

Mittag. Die Sonne ist schwarz geworden, wie der Hof es angekündigt hat. Die Hunde liegen unter dem Tisch und rühren sich nicht.

Kurz nach Mittag fangen die Blätter an zu reden. Nicht rauschen. Reden. Ich schreibe mit, was ich verstehe, weil mein Vater gesagt hat, der Wald spricht nur, wenn es einer aufschreiben muss.

… kalt …
… wo ist …
… Mutter …
… die Hand …
… nicht weiter …
… so viele …
… auf …

Die Stimmen kommen aus dem Boden in die Wurzeln und aus den Wurzeln in die Blätter. Es werden mehr, je länger die Sonne schwarz bleibt. Eine davon kenne ich. Ich will nicht wissen, woher.

Ich sollte hinunter ins Dorf. Ich sollte aufstehen und nachsehen.

Ich schreibe nur noch dieses eine Wort zu Ende.`,
  },
  {
    id: 'lore_fw_07',
    title: 'Jagdbuch von Lindholm',
    category: 'dokument',
    region: R,
    order: 7,
    text: `Jagdbuch des Hofjagdamts zu Lindholm. Letzte beschriebene Seite.

Dritter Sommermond. Zwei Keiler, eine Bache geschont. Der Bann gilt für alle, nur nicht für die Küche des Hofes. So steht es im Nachsatz, den der Bote brachte.

Fünfter Sommermond. Order aus Auren: zwölf Hirsche für das Bankett der Vollendung, zu liefern am Abend des schwarzen Tages. Der Oberjägermeister fragt, welche Vollendung. Der Bote weiß es nicht. Er sagt, es werde ein Fest, wie es noch keines gab.

Sechster Sommermond. Die Erstgeborenen sind fort aus dem Äußeren Hain. Niemand hat sie gehen sehen. Das Wild ist unruhig und zieht nach Norden.

Siebter Sommermond. Vor Tag hinaus, achtzehn Mann und die Hunde. Der Hofastronom hat gesagt, um Mittag wird die Sonne schwarz, eine Stunde lang. Bis dahin sollen wir die Hirsche haben.

Mittag. Die Sonne wird schwarz. Wir stehen am Hang über der Lichtung, der große Hirsch unter uns, keine dreißig Schritt. Wir legen an.

Das Wild bleibt stehen.`,
  },
  {
    id: 'lore_fw_08',
    title: 'Aldwins Wachbefehl',
    category: 'dokument',
    region: R,
    order: 8,
    text: `Befehl der Kronwache, auf Pergament, zweimal gefaltet und im linken Handschuh verwahrt.

„An Aldwin, Ritter der Kronwache, zweite Lanze.
Er bezieht Posten am Hainweg vor Lindholm. Kein Mensch betritt den Hain. Er weicht nicht, bis er abgelöst wird. Die Ablösung nennt die Parole ‚Vollbracht‘.
Gezeichnet für den Hauptmann der Kronwache, im Frühjahr 1284.“

Auf der Rückseite, in einer ungeübten, sehr geraden Hand:

„Bezogen am Morgen des siebten Sommermonds. Das Wild ist unruhig. Der Hofastronom sagt, um Mittag wird es dunkel. Ich halte den Weg.“

Darunter Striche, in Fünferbündeln, über die ganze Rückseite und bis in den Rand hinein, dann auf der Vorderseite zwischen den Zeilen des Befehls weiter. Irgendwann hören die Bündel auf. Die Striche stehen einzeln, weit auseinander, als hätte der Schreiber jedes Mal lange überlegt, ob es sich noch lohnt.

Gezählt wurde nichts, was sich zählen lässt. Es gibt hier keine Tage.

Der letzte Strich ist nicht mit Kohle gezogen. Er ist mit dem Stiel eines Blattes in den Staub auf dem Pergament gedrückt.`,
  },
  {
    id: 'lore_fw_09',
    title: 'Lied vom Tor im Grund',
    category: 'legende',
    region: R,
    order: 9,
    text: `Totenlied der Erstgeborenen, aufgeschrieben von einem Schreiber des Hofes im Jahr 812 nach Elars Zählung. Er hörte es zweimal und verstand es einmal. Seine Anmerkungen stehen in Klammern.

Wir tragen dich nicht fort, wir tragen dich hin.
Die Wurzel kennt den Weg, die Wurzel geht voraus.
Lass das Laub hier, lass den Namen hier.
Lass die Hand los, die dich hält –
sie hält dich nicht mehr fest, sie hält dich nur noch.
(Der Unterschied ist den Sängern wichtig. Ich habe ihn nicht verstanden.)

Tor im Grund, wir stehen am Rand.
Tor im Grund, du nimmst, was gehen will.
Tor im Grund, …
(Hier folgt ein Wort der Alten Zunge, zwei Silben. Die Sänger wollten es nicht übertragen. Einer sagte, es sei kein Name, sondern etwas, das man tut.)

Wir halten nicht. Wir geleiten.
Wir halten nicht. Wir geleiten.

(Danach schweigen alle so lange, wie der Tote alt war, gezählt in Herbsten. Bei den Erstgeborenen kann das Tage dauern. Ich bin vorher gegangen. Es ist das einzige Mal, dass ich mich für meine Eile geschämt habe.)`,
  },
  {
    id: 'lore_fw_10',
    title: 'Der Hüter und der Archivar',
    category: 'erinnerung',
    region: R,
    order: 10,
    text: `Ein Erinnerungsecho im Vorraum des Herzbaums. Es riecht nach Harz und nach Tinte.

Der Fremde kommt im Frühjahr vor der Schwarzen Sonne, allein, ohne Wache, mit nassen Schuhen und einer Mappe unter dem Mantel. Er verneigt sich, wie man sich vor Königen verneigt. Das alte Holz bemerkt es und mag es nicht.

Er nennt sich Erzarchivar. Er redet schnell. Er hat Zeichnungen dabei: das Tor im Grund, von unten gesehen, mit Maßen. Niemand hat das Tor je gemessen.

„Es ist krank, Ältester“, sagt er. „Es nimmt zu viele, zu früh. Ganze Gassen in Auren. Kinder. Ihr hört es doch selbst.“

Der Hüter hört es. Seit dem Herbst kommen viele aus Auren zum Tor, und viele davon sind klein. Das sagt er dem Fremden nicht.

„Wir wollen es heilen“, sagt der Erzarchivar. „Sieben Ketten, sieben Träger, ein Lied. Es wird ihm nicht wehtun. Wir brauchen nur die Zustimmung des Landes.“

Lange Stille. Das Harz läuft.

„Heilen“, sagt der Hüter. „Ein gutes Wort. Der Wald hat lange keines gehört.“

Er legt einen Zweig auf die Mappe. Das ist das Ja.

Der Fremde lächelt und geht schnell, wie jemand, der fürchtet, man könnte es sich anders überlegen.`,
  },
  {
    id: 'lore_fw_11',
    title: 'Notiz einer Saumgängerin',
    category: 'tagebuch',
    region: R,
    order: 11,
    text: `Lose Blätter in einer Wachstuchhülle, gefunden in einem hohlen Stamm am Äußeren Hain.

Dritter Tag im Flüsterwald. Gestern habe ich einen Pfad geschlagen, zwei Stunden mit dem Haumesser durch Brombeeren und junge Birken. Heute früh ist der Pfad nicht mehr da. Nicht zugewachsen. Nicht da. Die Birken stehen, wo sie standen, mit denselben Kerben in der Rinde, die ich gestern hineingehauen habe. Die Kerben sind verheilt.

Vierter Tag. Ein Wolf, grau, mit eingerissenem Ohr. Ich habe ihn am Bach erschlagen. Heute Mittag stand er wieder am Bach. Dasselbe Ohr. Er hat getrunken und mich angesehen, als wüsste er, wie es ausgeht, und als wäre es ihm gleich.

Fünfter Tag. Ich habe aufgehört, Wölfe zu zählen. Ich zähle jetzt mich: Finger, Zähne, Atemzüge. Solange das stimmt, bin ich noch draußen.

Sechster Tag. Der Wald flüstert lauter als im letzten Jahr. Die Alten in Hohenwacht sagen, das kommt, weil da drin etwas müde wird. Ich glaube eher, da drin wird etwas wach.

Ich gehe zurück, mit leeren Händen. Für ein Stück Flüsterholz zahlt man in der Zuflucht gut. Aber man muss es hinaustragen, und hier drin lässt sich nichts abbrechen, das nicht über Nacht nachwächst.`,
  },
  {
    id: 'lore_fw_12',
    title: 'Die Tochter des Hüters',
    category: 'legende',
    region: R,
    order: 12,
    text: `Was die Erstgeborenen von der Dornenkönigin erzählen, in der Übertragung eines Hainpriesters.

Der Hüter hatte keinen Anfang, aber er hatte einen ersten Herbst. In diesem Herbst ließ er einen Samen fallen, und weil er nicht wusste, wohin damit, ließ er ihn neben sich fallen. Daraus wuchs sie.

Sie wuchs schief, denn sie wuchs zu ihm hin. Ihre ersten Dornen trieb sie, als ein Bär sich an seiner Rinde schabte. Der Hüter hatte nichts dagegen gehabt; Bären schaben sich nun einmal. Sie schon.

Seitdem hält sie den Rand. Grausam ist sie nicht. Sie fragt jeden, der kommt, und sie fragt nur einmal. Wer leise geht, darf gehen. Wer laut geht, geht nicht weiter, und im nächsten Frühjahr blüht das Dornicht an dieser Stelle dichter.

Die Erstgeborenen nennen sie nicht Königin. Sie haben für sie ein Wort, das zugleich „Tochter“ und „Zaun“ bedeutet.

Man sagt, sie spricht mit dem Hüter nur im Winter, wenn alles still ist, und dann fragt sie ihn, ob er gut schläft.

Die Hainpriester schreiben, er habe immer Ja gesagt. Die Saumgänger, die heute noch an den Dornen vorbeikommen, sagen, sie frage inzwischen nicht mehr. Sie sagt es gleich selbst: Vater schläft schlecht.`,
  },
  {
    id: 'lore_akte_dornenkoenigin',
    title: 'Akte: Die Dornenkönigin',
    category: 'bossakte',
    region: R,
    order: 13,
    unlockFlag: 'exp_fw_exp1_done',
    text: `Geführt im Archiv der Letzten Zuflucht, nach dem Bericht des Paares und der Überlieferung der Hainpriester.

Wesen: Altwesen. Nach der Legende der erste Schössling des Hüters. Die Erstgeborenen nennen sie mit einem Wort, das „Tochter“ und „Zaun“ zugleich bedeutet.

Ort: der Dornenring am Rand des Äußeren Hains.

Erscheinung: eine hohe Gestalt aus Ranken, Rinde und geschlossenen Blüten. Die Blüten öffnen sich erst, wenn sie angreift. Die Dornspitzen leuchten türkis.

Verhalten: Sie spricht vor dem Kampf, langsam und ohne Drohung. Sie warnt einmal. Sie greift erst an, wenn man weitergeht. Ihre Worte, nach Aussage des Paares: „Vater schläft schlecht. Geht leise oder gar nicht.“

Nach dem Kampf: Sie verwelkt nicht. Sie wird grün und still, wie ein Strauch im Frühjahr, und die Dornenwand öffnet sich.

Offene Fragen: Wen meint sie mit „Vater“? Das Paar sagt: den Hüter. Wovor schützt sie ihn? Das Paar sagt: vor uns. Man hält diese Antwort für unvollständig.

Vermerk: In den Dornen hängen Stofffetzen. Reisemäntel, nach Schnitt und Farbe aus verschiedenen Jahrzehnten. Niemand in der Zuflucht vermisst einen Mantel. Man hat trotzdem nachgefragt.`,
  },
  {
    id: 'lore_akte_hohler_ritter',
    title: 'Akte: Der Hohle Ritter',
    category: 'bossakte',
    region: R,
    order: 14,
    unlockFlag: 'exp_fw_exp2_done',
    text: `Geführt im Archiv der Letzten Zuflucht, nach dem Bericht des Paares; Kampfbeobachtungen ergänzt durch Reva.

Wesen: Hohler. Rüstung der Kronwache, zweite Lanze, nach dem Zeichen auf der Brustplatte. Darin kein Leib. Laub.

Name: Aldwin. So steht es in seinem Wachbefehl, den man in seinem linken Handschuh fand.

Ort: der Hainweg vor Lindholm.

Verhalten: Er verliest seinen Befehl, stockend, als müsse er jedes Wort suchen. Er fragt, ob man die Ablösung sei. Dann salutiert er. Erst dann greift er an.

Kampf: alte Schule der Kronwache. Schildstoß, Klingenbogen, keine Finte. Reva sagt: „Sauber. So lernt das heute keiner mehr.“

Nach dem Kampf: Die Rüstung fällt in sich zusammen. Der Helm rollt. Darin ist nur Laub, trocken, Schicht auf Schicht, aus vielen Herbsten.

Befund: Er war kein Wächter des Waldes und kein Diener des Verschlingers. Er war ein Posten der Krone, aufgestellt mit dem Bannwald-Erlass im Frühjahr 1284, und niemand hat ihn je abgelöst. Die Parole wäre „Vollbracht“ gewesen.

Vermerk: Fenn bittet darum, den Helm in der Trophäenhalle aufzustellen. Man hat nichts dagegen. Man bittet nur darum, das Laub darin zu lassen.`,
  },
  {
    id: 'lore_boss_waldhueter',
    title: 'Akte: Urdan, der uralte Waldhüter',
    category: 'bossakte',
    region: R,
    order: 15,
    text: `Geführt im Archiv der Letzten Zuflucht, nach dem Bericht des Paares.

Wesen: Altwesen. Der Älteste der Erstgeborenen. Älter als Elarion – nach eigener Aussage älter als der Wald, der ihn trägt.

Name: Urdan, nach den Hainpriestern. Er selbst nennt keinen Namen. Er sagt „der Wald“ oder „dies alte Holz“, nie „ich“.

Ort: der Herzbaum im Wurzelgrund. Seine Wurzeln reichen in einen Spalt, aus dem Licht dringt wie aus der Korona.

In der Überlieferung: Er schloss mit König Elar den Hainfrieden. Ohne die Zustimmung des Landes tat die Krone nichts im Grund. Diese Zustimmung gab er.

Seit der Finsternis: Er hielt den Riss unter dem Herzbaum mit seinen Wurzeln zu. In seinem Wald kann nichts sterben. Es fault und wächst nach.

Sprechweise: langsam, in Jahreszeiten. Er nennt das Paar „Zweiherz“ und sagt: „Ihr riecht nach der Schwelle.“ Das Wort „Schwelle“ kommt in keiner Abschrift der Chronik vor.

Kampf: Im letzten Abschnitt ließ er die Wurzeln los. Das Paar sagt, es sei kein Angriff gewesen. Es habe ausgesehen wie Erschöpfung.

Letzter Wunsch: „Lasst den Wald welken.“

Vermerk: Man hat das Wort „Tor im Grund“ in allen Abschriften gesucht. Es steht in keiner. Es steht nur in einem Totenlied, das niemand mehr singt.`,
  },
  {
    id: 'lore_ng_fw_01',
    title: 'Was der Hirsch sah',
    category: 'erinnerung',
    region: R,
    ngPlus: true,
    unlockFlag: 'ngplus_unlocked',
    order: 16,
    text: `Eine Erinnerung aus der Ewigen Finsternis. Sie gehört keinem Menschen.

Der Hirsch steht auf der Lichtung, weil er immer dort steht, wenn die Sonne am höchsten ist. Vom Hang her riecht es nach Hund und Eisen. Er weiß, was das heißt. Er hebt den Kopf.

Dann wird es dunkel, und die Männer am Hang atmen aus.

Er sieht es. Kein Mensch sieht es, aber er sieht es: Aus jedem Mund steigt etwas, warm und hell wie Atem im Winter, und geht den Hang hinab, an ihm vorbei, zum Grund. Achtzehn. Er zählt nicht, aber er weiß, wie viele es sind. Sie gehen ruhig. Einer streift ihn an der Flanke, wie man im Gedränge einen Fremden streift.

Auf halbem Weg bleiben sie stehen.

Nicht, weil sie wollen. Etwas zieht an ihnen, von unten und von oben zugleich. Sie hängen zwischen Hang und Grund wie Laub zwischen Ast und Boden, das nicht fallen darf.

Der Hirsch wartet auf den Pfeil. Der Pfeil kommt nicht. Er wartet siebenhundert Jahre und hat nichts gegen die Männer.

Er möchte nur, dass einer von ihnen endlich unten ankommt.`,
  },
  {
    id: 'lore_ng_fw_02',
    title: 'Die Dornenkönigin träumt',
    category: 'erinnerung',
    region: R,
    ngPlus: true,
    unlockFlag: 'ngplus_unlocked',
    order: 17,
    text: `Eine Erinnerung aus der Ewigen Finsternis.

Im Winter, wenn alles still ist, träumt der Dornenring.

Sie träumt von Vater, wie er war, als der Wald noch welken durfte: im Herbst rot bis in die Wurzeln, im Winter kahl und zufrieden. Sie träumt von den Toten der Erstgeborenen, die an ihr vorbei zum Tor im Grund getragen wurden. Jeden hat sie durchgelassen. Leise gingen sie alle.

Dann träumt sie die Paare.

Sie kamen zu zweit und rochen nach dem Tor, so wie Vater danach roch. Sie gingen laut, weil sie Angst hatten. Ein Mann mit rissigen Händen. Eine Frau, die sang, um nicht zu weinen. Sie hat sie gefragt, einmal, wie sie jeden fragt. Sie haben geantwortet: „Wir müssen zum Herzbaum.“ Das sagen alle.

Sie hat den Rand gehalten. Das ist es, was sie ist.

Im Traum fragt sie Vater, ob er gut schläft, und zum ersten Mal seit siebenhundert Wintern antwortet er nicht, weil er schläft.

Dann kommt ihr ein Gedanke, der für eine Hecke zu groß ist: dass man einen Zaun auch öffnen kann. Dass ein Zaun, den man nie öffnet, eine Mauer ist.

Sie wacht davon nicht auf. Sie blüht nur ein wenig früher.`,
  },
  {
    id: 'lore_epilog_wald',
    title: 'Herbst im Flüsterwald',
    category: 'erinnerung',
    region: R,
    unlockFlag: 'decision_wald_welken',
    order: 18,
    text: `Im ersten Herbst nach siebenhundert Jahren fällt im Flüsterwald das Laub und bleibt liegen.

Es fällt nicht auf einmal. Es fällt, wie Laub fällt: zuerst die Birken am Rand, dann die Eichen am Hainweg, zuletzt das Dornicht, das sich lange ziert und dann doch rot wird. Die Pfade, die Saumgänger schlagen, bleiben bis zum nächsten Morgen geschlagen. Ein grauer Wolf mit eingerissenem Ohr legt sich am Bach hin und steht nicht mehr auf.

Der große Hirsch auf der Lichtung unter Lindholm hebt den Kopf, als hätte ihn jemand gerufen. Dann geht er den Hang hinab, bis in den Grund, und dreht sich nicht um.

Im Wurzelgrund steht der Herzbaum, kahl und so groß, dass man nicht merkt, wann man vor ihm steht. Er rührt sich nicht mehr. Das Knarren hat aufgehört.

Es ist sehr still, und es ist nicht schlimm.

In der Zuflucht, im Torhof, wo Licht und Schatten aneinanderstoßen, treibt zur selben Stunde ein Schössling sein erstes Blatt. Es ist rot.`,
  },
];

DB.lore.addAll(lore);
