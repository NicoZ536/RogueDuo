/**
 * World chronicle (global package): lore_chronik_01 … _15 and lore_chronik_11b (docs/STORY_BIBLE.md §10).
 *
 * 01–10 are the official chronicle of the Saumwacht as it stands in the library at the start – the legend, written
 * in one hand for seven hundred years. They must not reveal anything early; their seeds are in what they leave out.
 * They open with the first arrival in the refuge (story_prolog_seen, set by the hub scene after the prologue).
 * 11–15 are Selma's corrections, unlocked by flags, in her own voice.
 */
import { DB } from '../../../registry';
import type { LoreDef } from '../../../types';

const chronik = (id: string, order: number, title: string, text: string, unlockFlag = 'story_prolog_seen'): LoreDef => ({ id, title, category: 'chronik', text, order, unlockFlag });

const list: LoreDef[] = [
  chronik(
    'lore_chronik_01',
    1,
    'Die Gründung Elarions',
    'Aus der Chronik der Saumwacht, Band I, erstes Blatt.\n\n' +
      'Im ersten Jahr der Elarischen Zählung zog Elar, ein Fürst aus den Hügeln am Kronsee, mit dreihundert Familien in das Tal, das später das Herz des Reiches wurde. Das Land gehörte damals niemandem, der eine Urkunde besaß. Es gehörte den Altwesen: dem Volk der Wurzeln, der Gipfel und des Eises, das älter ist als jede Sprache.\n\n' +
      'Elar führte keinen Krieg. Er ging allein in den großen Hain und blieb drei Tage. Als er zurückkam, trug er einen Zweig, der nicht welkte, und brachte den Hainfrieden mit: Die Menschen sollten den Bannwald nicht schlagen, die Altwesen sollten die Felder nicht betreten, und jedes Volk sollte seine Toten nach eigenem Brauch bestatten, ohne dass das andere zusah.\n\n' +
      'Auf dem Hügel, auf dem Elar den Zweig in die Erde steckte, wuchs Auren, die Sonnenstadt. Ihr erster Palast war ein Holzhaus mit einem Hof, groß genug, dass die Mittagssonne ihn ganz ausfüllte. Man nannte ihn den Sonnenhof, und der Name blieb, als längst Marmor auf dem Holz stand.\n\n' +
      'Über die Bräuche der Altwesen schweigt die Chronik. Es heißt nur, dass sie ihre Toten in den Grund hinabtrugen und ohne sie zurückkamen.',
  ),
  chronik(
    'lore_chronik_02',
    2,
    'Sonnenglas und Lichtwerk',
    'Aus der Chronik der Saumwacht, Band I, Abschnitt über die goldene Zeit.\n\n' +
      'Um das Jahr sechshundert Elarischer Zählung entdeckten die Glasbrenner von Sahrem, dass der Sand ihrer Ebene, bei rechter Hitze gebrannt, das Licht nicht nur durchlässt, sondern behält. Eine Scheibe, die einen Sommertag lang in der Sonne lag, leuchtete eine Winternacht lang. Man nannte es Sonnenglas.\n\n' +
      'Aus dem Glas wurde ein Handwerk, aus dem Handwerk eine Kunst, aus der Kunst das Lichtwerk: Laternen ohne Flamme, Leuchttürme ohne Öl, Gewächshäuser, in denen im Hochfirner Winter Pfirsiche reiften. Die Uhrmacher von Sahrem bauten dazu das Stundenwerk – Automaten aus Messing und Glas, die Schleusen hoben, Archive ordneten und Tore bewachten, ohne zu ermüden.\n\n' +
      'Im Jahr 1102 gründeten die Schreiber von Sahrem das Stundenarchiv, „damit nichts, was Elarion je wusste, verloren gehe“. Es war das größte Gedächtnis der bekannten Welt.\n\n' +
      'Sonnenglas wird noch heute gefunden. Es leuchtet schwächer als früher. Saumgänger sagen, es habe den letzten Tag gespeichert, an dem die Sonne schien, und gebe ihn nun sehr sparsam aus.',
  ),
  chronik(
    'lore_chronik_03',
    3,
    'Der Verschlinger',
    'Aus der Chronik der Saumwacht, Band I, Kapitel „Vom Tag der Schwarzen Sonne“.\n\n' +
      'Im Sommer des Jahres 1284 Elarischer Zählung brach aus der Tiefe unter Auren ein Wesen hervor, das kein Mensch vorher gesehen hatte. Die Gelehrten von Sahrem fanden seinen Namen in den Inschriften der Altwesen und übersetzten ihn aus der Alten Zunge: Nharos, der Verschlinger.\n\n' +
      'Er griff am frühen Nachmittag an, als der Mond vor die Sonne trat, und ließ sie nicht wieder frei. In derselben Stunde standen in ganz Elarion die Menschen still. Ihre Leiber blieben, wo sie waren, und taten weiter, was sie zuletzt getan hatten; was in ihnen gewohnt hatte, war fort. Man nennt sie seitdem die Hohlen.\n\n' +
      'Wälder verdarben, Seen stiegen über die Städte, Berge froren zu. Die Hauptstadt verschwand in einer Finsternis, in die kein Licht mehr hineinfiel.\n\n' +
      'Kein Zeuge des Angriffs hat überlebt, um ihn zu beschreiben. Was diese Chronik berichtet, berichtet sie nach dem Zeugnis Ilmars, der als Letzter bei der Hauptstadt stand.\n\n' +
      'Randnotiz in anderer Tinte: „Die Inschriften der Altwesen, aus denen übersetzt wurde, sind nicht erhalten. – S.“',
  ),
  chronik(
    'lore_chronik_04',
    4,
    'Die Sieben Heiligen',
    'Aus der Chronik der Saumwacht, Band I, Kapitel „Von den Sieben“.\n\n' +
      'Als der Verschlinger die Sonne fraß, traten sieben vor, die nicht flohen. Wer sie waren, wird hier nicht aufgeschrieben: Sie wollten nicht verehrt werden, sondern vergessen, damit man sich an ihre Tat erinnere und nicht an ihre Namen.\n\n' +
      'Die Sieben schmiedeten sieben Ketten in einer einzigen Nacht. Sie trugen sie in die Finsternis, jeder an seinen Ort: in den Wald, in die Glut, unter das Wasser, ins Eis, in den Sand, in den Abgrund und ins Herz der Stadt. Dort legten sie die Ketten um den Verschlinger und zogen an.\n\n' +
      'Er wehrte sich. Sie hielten. Und weil eine Kette nur hält, solange eine Hand sie hält, gaben sie ihr Leben in die Ketten hinein. Aus ihren Opfern wurden die Sieben Siegel, die den Verschlinger bis heute binden.\n\n' +
      'Die Saumwacht ehrt sie am Tag der Schwarzen Sonne mit sieben Kerzen, von denen eine nicht angezündet wird.\n\n' +
      'Randnotiz in anderer Tinte: „Warum eine nicht? Die Rolle sagt es nicht. Die Zuflucht tut es seit siebenhundert Jahren, und niemand hat gefragt. – S.“',
  ),
  chronik(
    'lore_chronik_05',
    5,
    'Ilmar der Standhafte',
    'Aus der Chronik der Saumwacht, Band I, Kapitel „Vom Siebten“.\n\n' +
      'Einen der Sieben nennt diese Chronik dennoch beim Namen, weil sein Opfer die Saumwacht begründet hat: Ilmar, den Standhaften.\n\n' +
      'Ilmar trug die siebte Kette, die schwerste, ins Herz der Stadt, an den Ort, an dem der Verschlinger hervorgebrochen war. Er hielt sie, als die anderen sechs schon an ihren Orten gebunden waren, und er hielt sie am längsten. Als er fiel, fiel er nicht, weil er losließ, sondern weil ein Mensch nicht länger halten kann.\n\n' +
      'Sterbend schickte Ilmar seinen treuesten Schüler an den Rand der Finsternis, um dort ein Tor zu bauen und zu bewachen, bis die Siegel nicht mehr gebraucht würden. Dieser Schüler nahm, zu Ilmars Ehre, dessen Namen an. So entstand die Reihe der Torwächter.\n\n' +
      'Auf den Wandbildern der Sieben trägt Ilmar kein Gesicht. Es heißt, er habe darum gebeten, nicht abgebildet zu werden, und man habe seine Züge nach seinem Tod aus Ehrfurcht getilgt.\n\n' +
      'Randnotiz in anderer Tinte: „Getilgt. Nicht: nie gemalt. Die Rolle sagt getilgt. – S.“',
  ),
  chronik(
    'lore_chronik_06',
    6,
    'Die Saumwacht',
    'Aus der Chronik der Saumwacht, Band I, Gründungsrolle (dritte Abschrift).\n\n' +
      'Im dritten Jahr nach der Finsternis gründete Ilm der Erste in der Grenzfeste Hohenwacht den Orden der Saumwacht. Seine Regel hat vier Sätze, und jeder Wächter spricht sie bei seiner Aufnahme:\n\n' +
      '„Wir halten den Rand, damit die Finsternis nicht wächst.\nWir nehmen auf, wer aus ihr kommt, und fragen nicht, woher.\nWir bewahren, was sie übrig lässt.\nWir warten, bis die Siegel nicht mehr gebraucht werden.“\n\n' +
      'Der Torwächter ist das Haupt des Ordens. Er verlässt das Tor nicht, solange er lebt. Stirbt er, so übernimmt sein Nachfolger Amt, Tor und Namen; die Rolle verzeichnet keinen Torwächter, der anders hieß als Ilm.\n\n' +
      'Ilm der Erste starb um das Jahr vierzig nach der Finsternis. Seitdem führt jeder Torwächter die Chronik eigenhändig fort, Jahr um Jahr. Einunddreißig Torwächter sind bis heute verzeichnet.\n\n' +
      'Die Saumwacht ist ein kleiner Orden. Sie hatte nie mehr als sechzig Wächter zugleich. Sie hat dennoch, als einziger Orden der bekannten Welt, ihre Regel in siebenhundert Jahren nicht ein einziges Mal geändert.',
  ),
  chronik(
    'lore_chronik_07',
    7,
    'Die Letzte Zuflucht',
    'Aus der Chronik der Saumwacht, Band III, Beschreibung der Feste.\n\n' +
      'Hohenwacht war einst die nördlichste Grenzfeste des Reiches, ein Wachtposten an der Straße nach draußen. Seit dem Tag der Schwarzen Sonne steht sie genau auf dem Saum: Ihr Torhof liegt im Schatten, ihre Ostmauer im Tageslicht der Welt draußen. Wer auf der Mauerkrone steht, kann mit einem Schritt den Abend verlassen.\n\n' +
      'Die Zuflucht beherbergt etwa zweihundert Menschen: Nachfahren der ersten Flüchtlinge, Saumgänger, Gestrandete, die von draußen kamen und nicht zurückfanden. Sie leben vom Handel mit Relikten, von Gärten unter Sonnenglas und von der Geduld.\n\n' +
      'Um den Torhof stehen die Häuser, die die Zuflucht am Leben halten: Schmiede, Alchemielabor, Artefaktkammer, Bibliothek, Trainingshalle und die Trophäenhalle, in der die Taten der Wächter ausgestellt werden. In der Mitte steht das Expeditionsportal, in dem das Torfeuer brennt – golden, kalt, und nie erloschen.\n\n' +
      'Hinter dem Portal liegt der Ritualkreis, ein Ring aus sieben Steinen. Er ist älter als die Saumwacht. Die Zufluchter betreten ihn nicht. Sie sagen, man höre dort zwei Herzen, auch wenn nur einer drinsteht.',
  ),
  chronik(
    'lore_chronik_08',
    8,
    'Die Siegel brechen',
    'Aus der Chronik der Saumwacht, Band XXIX, Jahr 641 nach der Finsternis.\n\n' +
      'In diesem Jahr flüsterte der Flüsterwald zum ersten Mal über den Saum hinaus. Wächter auf der Westmauer hörten Stimmen aus dem Laub, die Wörter sagten, aber keine Sätze. Drei Wochen später wich der Saum an der Waldkante um eine halbe Meile zurück und rückte in einer einzigen Nacht um eine ganze vor.\n\n' +
      'Der Torwächter erkannte darin, was die Gründungsrolle vorhergesagt hatte: Die Siegel werden müde. Was die Sieben gebunden haben, rüttelt an seinen Ketten, und kein Wächter allein kann zu den Siegelorten gelangen, ohne an der Finsternis zu zerbrechen.\n\n' +
      'Seitdem verzeichnet die Chronik Saumbrüche: plötzliche Vorstöße der Finsternis, die Gehöfte und Wege verschlingen und manchmal Menschen, die dort waren. Sie kommen selten, aber in immer kürzeren Abständen. Der jüngste verzeichnete Saumbruch ereignete sich im Jahr 703.\n\n' +
      'Zwischen den Jahren 641 und 703 ist die Chronik auffällig knapp. Ganze Jahre bestehen aus einer Zeile: „Das Tor hält.“\n\n' +
      'Randnotiz in anderer Tinte: „Zweiundsechzig Jahre in einer Zeile. Man fragt sich, was in die Zeile nicht hineingepasst hat. – S.“',
  ),
  chronik(
    'lore_chronik_09',
    9,
    'Die Seelengebundenen',
    'Aus der Chronik der Saumwacht, Band XXXI, Jahr 703 nach der Finsternis.\n\n' +
      'In diesem Jahr wagte die Saumwacht, was sie seit dem Brechen der Siegel vorbereitet hatte: die Bindung. Zwei Saumgänger, am Saum schwer verwundet, wurden im Ritualkreis durch den Torwächter aneinandergebunden – Seele an Seele, Atem an Atem.\n\n' +
      'Gebundene teilen eine Kraft, die einem Einzelnen nicht gegeben ist. Fällt einer, so hält ihn der andere an der Schwelle fest und zieht ihn zurück. Gemeinsam vermögen sie, was die Finsternis keinem Einzelnen erlaubt: die Siegelorte zu erreichen und die Siegel zu stärken.\n\n' +
      'Zum Zeichen ihres Bundes tragen Gebundene schlichte Ringe aus Eisen. Der Torwächter gibt sie ihnen am ersten Tag und sagt dazu nur: „Haltet einander. Lasst nicht los.“\n\n' +
      'Es ist das erste Paar. So steht es hier, und so soll es gelesen werden: Die Ersten, die es wagen.\n\n' +
      'Randnotiz in anderer Tinte, sehr klein: „Woher hatte das Tor die Ringe schon? Eisen dieser Art wird in der Zuflucht nicht geschmiedet. – S.“',
  ),
  chronik(
    'lore_chronik_10',
    10,
    'Der Saum und das Draußen',
    'Aus der Chronik der Saumwacht, Band XII, Bericht eines Saumgängers, aufgenommen im Jahr 412.\n\n' +
      '„Der Saum ist keine Mauer. Er ist eine Stelle, an der der Nachmittag aufhört. Auf der einen Seite steht die schwarze Sonne, auf der anderen geht eine gewöhnliche unter, und zwischen beiden liegt ein Streifen, breit wie eine Landstraße, in dem es weder Tag noch Nacht ist. Da drinnen fallen Steine langsamer.\n\n' +
      'Draußen gibt es Dörfer, Märkte, Kinder, die nie eine Finsternis gesehen haben. Sie nennen unser Land das Schattenland und erzählen es sich, damit die Kleinen abends nicht zu weit laufen. Dass es wirklich da ist, glauben sie nicht. Wenn ich sage, woher ich komme, lachen sie und bezahlen mich trotzdem, weil Sonnenglas auch im Märchen gut leuchtet.\n\n' +
      'Seit zweihundert Jahren kommt von draußen niemand mehr, um uns zu helfen. Sie haben uns nicht vergessen, weil sie böse wären. Sie haben vergessen, weil es leichter ist.\n\n' +
      'Ich gehe trotzdem jedes Jahr wieder hinein. Draußen fühlt sich der Abend zu kurz an.“',
  ),
  chronik(
    'lore_chronik_11',
    11,
    'Berichtigung I: Die Zügelung',
    'Berichtigung zu Band I, Kapitel „Vom Tag der Schwarzen Sonne“. Eingetragen von Selma, Archivarin, in eigener Hand.\n\n' +
      'Die Chronik berichtet, Nharos sei aus der Tiefe hervorgebrochen und habe Elarion angegriffen. Das ist falsch.\n\n' +
      'Belegt sind: ein Gussauftrag der Krone über sieben Ketten, datiert drei Monate vor dem Tag der Schwarzen Sonne; ein Brief König Oswins IV. an sieben Träger, mit Siegel; das Krankenblatt der Prinzessin Liora, die im Frühjahr 1284 am Grauen Fieber starb; und das Zeugnis zweier Gebundener, die den König in seiner letzten Stunde gehört haben.\n\n' +
      'Daraus folgt: Der König befahl, das Wesen unter Auren zu zügeln, um den Tod seiner Tochter zurückzunehmen – und danach, so sagte er dem Rat, jeden anderen Tod, den die Krone zurücknehmen wollte. Die Ketten wurden nicht in einer Nacht geschmiedet, sondern in einem Frühjahr, auf Befehl. Es gab keinen Angriff. Das Wesen hat sich nicht gewehrt. Es hat aufgehört zu nehmen, als man es ihm befahl.\n\n' +
      'Die Finsternis ist Elarions eigenes Werk.\n\n' +
      'Man hat mich gefragt, ob dieses Blatt vor Band I gehört oder dahinter. Ich habe es davor geheftet. Wer die Legende liest, soll zuerst wissen, dass sie eine ist.',
    'decision_krone_wahrheit',
  ),
  chronik(
    'lore_chronik_11b',
    11.5,
    'Berichtigung I: Die Zügelung (verspätet)',
    'Berichtigung zu Band I. Eingetragen von Selma, Archivarin, in der Nacht nach der Verlesung.\n\n' +
      'Ich trage hier nach, was ich hätte wissen können und nicht wissen wollte. Zwei aus der Zuflucht haben es gewusst, seit sie aus Tiefenhall zurückkamen, und sie haben geschwiegen, weil ein sterbender König sie darum bat. Ich mache ihnen keinen Vorwurf. Ich habe länger geschwiegen und mit weniger Grund.\n\n' +
      'Nharos hat Elarion nicht angegriffen. König Oswin IV. befahl im Frühjahr 1284, das Wesen unter Auren zu zügeln, um seine verstorbene Tochter Liora zurückzuholen. Die Ketten wurden drei Monate vorher gegossen. Das Wesen wehrte sich nicht. Als der Kreis riss, riss es mit, und ganz Elarion blieb mitten im Sterben stehen.\n\n' +
      'Die Zuflucht hat diese Wahrheit heute auf einmal gehört, im Torhof, ohne Vorbereitung. Es gab Geschrei. Ein Wächter hat seinen Mantel ins Torfeuer geworfen. Er hat nicht gebrannt.\n\n' +
      'Man soll eine Berichtigung nicht mit Gefühlen beschweren. Ich schreibe trotzdem eins dazu, weil es belegt ist: Es tat weh, und es war richtig. Beides. In dieser Reihenfolge.',
    'story_ilm_gestanden',
  ),
  chronik(
    'lore_chronik_12',
    12,
    'Berichtigung II: Die Träger',
    'Berichtigung zu Band I, Kapitel „Von den Sieben“. Eingetragen von Selma, in eigener Hand.\n\n' +
      'Die Sieben haben ihr Leben nicht in die Ketten gegeben. Sie halten sie. Seit siebenhundert Jahren, ohne Unterbrechung, an ihren Orten: der Älteste der Altwesen am Herzbaum, der Marschall in der Glutmark, der König unter dem Kronsee, die Königin in Hochfirn, der Erzarchivar in Sahrem, die Hofkantorin über dem Abgrund. Ein Siegel ist kein Bann. Es ist eine Last, die jemand trägt.\n\n' +
      'Belegt durch den Vertrag der Sieben aus dem Stundenarchiv, die sogenannte Übertragungsklausel: Fällt ein Träger, geht seine Last auf den über, der ihn fällt – sofern zwei Seelen sie teilen. Eine einzelne Seele, so der Vertrag, zerreißt daran.\n\n' +
      'Daraus folgt, was niemand gern liest: Was die Chronik seit dem Jahr 703 „Wiederherstellung der Siegel“ nennt, ist keine. Die Siegel werden nicht geheilt. Sie werden weitergegeben. Fünf von ihnen liegen heute in einem einzigen Seelenband, und das Band gehört zwei Menschen aus der Zuflucht.\n\n' +
      'Ich habe das Wort „wiederhergestellt“ in allen Einträgen seit 703 gestrichen. Darüber steht jetzt, wie es der Torwächter immer gesagt hat, ohne dass es jemandem auffiel: „getragen“.',
    'seal_5_restored',
  ),
  chronik(
    'lore_chronik_13',
    13,
    'Berichtigung III: Der Torwächter',
    'Berichtigung zu Band I, Kapitel „Vom Siebten“, und zur Gründungsrolle. Eingetragen von Selma.\n\n' +
      'Es gab keinen Ilmar. Es gab einen Ilm, vierundzwanzig Jahre alt, Schüler des Erzarchivars und Hauslehrer der Prinzessin. Ihm gab man die siebte Kette, im Sonnenhof, genau über dem Wesen.\n\n' +
      'Er hat nicht am längsten gehalten. Er hat als Einziger losgelassen – weil das Kind in der Kette ihn darum bat. Darauf riss der Kreis. Er floh nach Hohenwacht, gründete die Saumwacht und schrieb die Legende, in der er als gefallener Held vorkommt. Das herausgekratzte Gesicht auf dem Wandbild der Sieben ist seines.\n\n' +
      'Es gab keine einunddreißig Torwächter. Es gab einen. Er altert nicht, weil das Ende der siebten Kette in seinem Tor liegt. Alle Bände dieser Chronik bis zum Jahr 703 stehen in seiner Hand. Ich habe es vor elf Jahren bemerkt und nichts gesagt.\n\n' +
      'Seit dem Jahr 644 hat er vierzehn Paare gebunden, um die müden Träger abzulösen und das Kind, das seit dem Tag der Schwarzen Sonne an seiner Stelle hält. Jedem Paar sagte er, es sei das erste.\n\n' +
      'Das alles hat er selbst gesagt, am Tor, ohne um etwas zu bitten. Es ist das erste Zeugnis in dieser Chronik, das von ihm stammt und wahr ist.',
    'story_ilm_gestanden',
  ),
  chronik(
    'lore_chronik_14',
    14,
    'Berichtigung IV: Der Heimholer',
    'Berichtigung zu Band I, Kapitel „Vom Tag der Schwarzen Sonne“, letzter Absatz. Eingetragen von Selma.\n\n' +
      'Nha-Ros. In der Alten Zunge der Altwesen: der heimholt. Die Gelehrten von Sahrem lasen die zweite Silbe als „reißen“, weil es dringlicher klang, und schrieben „der Verschlinger“. Ein Übersetzungsfehler, aus dem eine Weltgeschichte wurde.\n\n' +
      'Unter Elarion lag seit jeher die Schwelle: der Durchgang, durch den die Toten die Welt verlassen. Sie hatte keinen Willen. Als die Zügelung riss, blieb jeder, der in dieser Stunde starb – und das war ganz Elarion –, mitten im Übergang hängen. Die Leiber blieben stehen. Die Seelen steckten in der Tür.\n\n' +
      'Aus Hunderttausenden, die weder zurück noch hindurch konnten, ist in siebenhundert Jahren eine Stimme geworden. Sie sagt „wir“. Was die Chronik den Verschlinger nennt, ist Elarions Tote, die darum bitten, gehen zu dürfen.\n\n' +
      'Wer die Rufe aus der Finsternis nachliest – „Macht auf“, „Wir sind so viele“, „Lasst uns nicht hier“ –, findet keine einzige Drohung, die nicht auch eine Bitte wäre.\n\n' +
      'Ich habe den Namen in allen Bänden stehen lassen. Aber ich habe an jeden Rand dasselbe geschrieben: „Lies es langsam. Hörst du, was fehlt?“',
    'seal_7_restored',
  ),
  chronik(
    'lore_chronik_15',
    15,
    'Die vierzehn Paare',
    'Nachtrag zu Band XXIX–XXXI. Abschrift der Glasschrift aus dem Stundenarchiv von Sahrem, wo der Sand ablegt, was die Welt vergisst.\n\n' +
      '644 – Hedda und Corvin. Gingen in den Abgrund. Ihr Band wurde nie gelöst.\n' +
      '648 – Ansgar und Lioba. Flüsterwald. Einer ließ los.\n' +
      '652 – Rike und Rike, Schwestern mit einem Namen. Kehrten am Saum um. Das Band wurde gelöst; beide starben.\n' +
      '657 – Meinolf und Dette. Vor der Tochter des Hüters.\n' +
      '661 – Sunna und Harro. Verschollen.\n' +
      '666 – Tebbe und Wiland. Vor dem Ritter im Laub.\n' +
      '670 – Ortrun und Faste. Verschollen.\n' +
      '675 – Jorik und Alsa. Im Wurzelgrund.\n' +
      '679 – Tilda und Bero. Flüsterwald. Ihr Tagebuch kam zurück.\n' +
      '683 – Gesa und Immo. Kehrten heim und starben in der Zuflucht an dem, was sie trugen.\n' +
      '687 – Wolter und Hilke. Von Reva ausgebildet.\n' +
      '690 – Arvid und Madlen. Von Reva ausgebildet.\n' +
      '694 – Maren und Joss. Gingen zu Fuß nach Norden.\n' +
      '703 – (Hier hat jemand zwei Zeilen freigelassen. Sie sind noch frei.)\n\n' +
      'Randnotiz in Selmas Hand: „Die Chronik der Saumwacht verzeichnet keines dieser Paare. Das Jahr 683 enthält dort nur die Zeile: ‚Das Tor hält.‘ Man hat die Pflicht, Namen richtig zu schreiben. Ich habe jeden dreimal geprüft. – S.“',
    'story_register_der_dreizehn',
  ),
];

DB.lore.addAll(list);
