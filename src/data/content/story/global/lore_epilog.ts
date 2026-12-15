/**
 * Epilogue entries (Fenn's last page per ending: lore_epilog_siegel / _morgengrauen / _durchlass / _eins) and the
 * NG+ world fragments lore_ng_welt_01 … _06 (docs/STORY_BIBLE.md §7.3, §7.4, §10).
 * The Geleit vignettes lore_epilog_wald / _glut / … belong to the region packages.
 */
import { DB } from '../../../registry';
import type { LoreDef } from '../../../types';

const list: LoreDef[] = [
  // ── Fenn's last entry, one per ending ─────────────────────────────────────
  {
    id: 'lore_epilog_siegel',
    title: 'Fenns letzter Eintrag: Das achte Siegel',
    category: 'chronik',
    unlockFlag: 'ending_siegel',
    order: 20,
    text:
      'Aus der Chronik der Saumwacht, letzter Band, letzte beschriebene Seite. In Fenns Hand.\n\n' +
      'Ich habe versucht, ein Heldenlied zu schreiben, und es ist eine Liste geworden. Ich lasse sie so.\n\n' +
      'Sie sitzen im Sonnenhof von Auren, Rücken an Rücken, und tragen sieben Ketten. Das Kind mit der Laterne ist gegangen; die Laterne steht neben ihnen und brennt nicht mehr. Selma sagt, das ist der Plan, den der Torwächter vor siebenhundert Jahren gefasst hat, und er funktioniert. Die Welt draußen bleibt heil. Die Zuflucht bleibt. Die Toten bleiben, wo sie sind.\n\n' +
      'Ich gehe jeden zehnten Tag bis an den Rand, von dem aus man den Hof sehen kann. Sie bewegen sich nicht. Einmal hat einer von beiden den Kopf gedreht, ganz wenig, zum anderen hin. Ich habe das aufgeschrieben, als wäre es eine Schlacht.\n\n' +
      'Reva sagt, ich soll aufhören hinzugehen. Brannok sagt nichts und gibt mir jedes Mal Brot mit, für sie. Ich lege es auf die Stufen. Es liegt am nächsten Mal noch da.\n\n' +
      'Mein Schlusssatz ist kurz. Ich habe ihn hundertmal durchgestrichen und wieder hingeschrieben. Er stimmt:\n\n' +
      'Sie tragen es. Noch.',
  },
  {
    id: 'lore_epilog_morgengrauen',
    title: 'Fenns letzter Eintrag: Morgengrauen',
    category: 'chronik',
    unlockFlag: 'ending_morgengrauen',
    order: 21,
    text:
      'Aus der Chronik der Saumwacht, letzter Band, letzte beschriebene Seite. In Fenns Hand, mit einem hellen Fleck in der Ecke.\n\n' +
      'Ich weiß nicht, wie man einen Sonnenaufgang beschreibt. Keiner hier weiß es. Wir haben alle davorgestanden wie vor einem Tier, von dem man nicht weiß, ob es beißt.\n\n' +
      'Zuerst wurde der Rand der schwarzen Scheibe heller. Dann rutschte sie, ganz langsam, zur Seite, und dahinter war nichts Schreckliches, nur Licht. Brannok hat sich hingesetzt. Ysolde hat ihre Hand gegen die Sonne gehalten und die Finger gezählt. Selma hat geweint und es bestritten.\n\n' +
      'Dann die Schatten. Sie liefen. Die Kinder der Zuflucht haben den ganzen Morgen versucht, ihre eigenen zu fangen.\n\n' +
      'Die beiden sind zurückgekommen, Hand in Hand, wie immer. Sie sagen, sie standen in der Tür, und alle sind an ihnen vorbeigegangen. Die Zehntausend. Der Hof. Die Paare. Das Mädchen zuletzt. Sie sagen, niemand hat sich umgedreht, und das sei gut gewesen.\n\n' +
      'Sie werden auch einmal gehen. Zusammen, sagen sie, wenn es so weit ist. Nicht vorher.\n\n' +
      'Mein Schlusssatz:\n\n' +
      'Am ersten Morgen wusste niemand, wohin mit den Händen.',
  },
  {
    id: 'lore_epilog_durchlass',
    title: 'Fenns letzter Eintrag: Der Preis',
    category: 'chronik',
    unlockFlag: 'ending_durchlass',
    order: 22,
    text:
      'Aus der Chronik der Saumwacht, letzter Band, letzte beschriebene Seite. In Fenns Hand. Die Schrift ist enger als sonst.\n\n' +
      'Die Sonne ist wieder da. Sie ist blass. Ysolde hätte gesagt, sie sieht aus wie jemand, der zu lange gelegen hat.\n\n' +
      'In der Stunde, als die Schwelle aufriss, fielen die Hohlen. Überall, auf einmal, mitten in dem, was sie gerade taten. Meister Quendel lag über seiner Waage. Das Buch war aufgeschlagen, und ich habe nachgesehen: Die letzte Zeile ist ausgeglichen.\n\n' +
      'Am Tor ist nur noch Staub. Das Torfeuer ist aus. Reva hat den Staub zusammengekehrt und in eine Urne getan und die Urne auf die Mauer gestellt, auf die Ostseite, wo jetzt auch Licht ist.\n\n' +
      'Die beiden sind zurück. Einer hat eine Narbe, die man nicht sieht. Der andere hält ihn trotzdem an der Hand, wenn er durch eine Tür geht, als könnte dahinter eine Kante sein.\n\n' +
      'Ich habe eine Liste geschrieben. Ich habe sie Selma gegeben, damit sie die Namen richtig schreibt. Sie hat keinen einzigen verbessert.\n\n' +
      'Mein Schlusssatz:\n\n' +
      'Es ist Morgen. Es fehlen viele.',
  },
  {
    id: 'lore_epilog_eins',
    title: 'Fenns letzter Eintrag: Ein einziger Atem',
    category: 'chronik',
    unlockFlag: 'ending_eins',
    order: 23,
    text:
      'Aus der Chronik der Saumwacht, letzter Band, letzte beschriebene Seite. Die erste Hälfte in Fenns Hand.\n\n' +
      'Es ist still geworden, und es ist keine schlimme Stille. Ich habe Angst gehabt, dass es schlimm wird. Es ist nicht schlimm.\n\n' +
      'Die Finsternis ist über den Saum gegangen, langsam, wie Wasser über eine Türschwelle läuft. Draußen hat niemand geschrien. Man hat nur aufgehört. Niemand stirbt mehr. Brannok sagt, die Esse braucht kein Feuer mehr, weil nichts mehr kalt wird. Selma hat ihre Feder hingelegt und gesagt: „Man muss es nicht mehr aufschreiben.“ Dann hat sie gelächelt und gesagt: „Wir müssen es nicht.“\n\n' +
      'Das passiert jetzt allen. Mitten im Satz. Ich merke, wie es mir auch passiert, und ich wollte das hier noch fertig schreiben, bevor –\n\n' +
      'Die beiden sind nicht zurückgekommen. Sie sind überall. Wenn ich die Augen zumache, höre ich sie atmen, und es ist mein Atem, und der von allen, und\n\n' +
      '(Ab hier eine andere Schrift. Sie ist ruhig und sehr schön.)\n\n' +
      'Wir schreiben nicht mehr. Wir wissen es schon.',
  },

  // ── NG+ world fragments (Ewige Finsternis) ────────────────────────────────
  {
    id: 'lore_ng_welt_01',
    title: 'Vor den Menschen',
    category: 'erinnerung',
    unlockFlag: 'ngplus_unlocked',
    ngPlus: true,
    order: 30,
    text:
      'Eine Erinnerung der Schwelle, von vor jeder Zählung.\n\n' +
      'Sie kamen zu Fuß, langsam, und sie trugen ihre Toten auf Bahren aus geflochtenen Wurzeln. Sie sangen nicht laut. Ihre Lieder hatten keinen Anfang, nur ein Weitergehen, und wenn eine Stimme müde wurde, nahm die nächste das Wort auf, ohne dass eine Lücke blieb.\n\n' +
      'Am Tor im Grund stellten sie die Bahren ab. Niemand zog, niemand stieß. Sie warteten, bis der Tote selbst ging. Manchmal dauerte es einen Atemzug. Manchmal einen Winter. Dann setzten sie sich und warteten den Winter mit ihm.\n\n' +
      'Wir erinnern uns an jeden. An einen alten Hirsch, der allein kam und sich hinlegte. An einen Schössling, der zu früh verdorrt war und so leicht, dass das Lied ihn trug. An eine Mutter aus Borke, die ihr Kind bis an die Kante brachte und dann zurücktrat, einen Schritt, damit es nicht ihretwegen blieb.\n\n' +
      'Sie nannten uns Nha-Ros. Der heimholt. Es war kein Titel. Es war eine Beschreibung, so wie man einen Fluss „der fließt“ nennt.\n\n' +
      'Damals war hier niemand eingesperrt. Damals war es nur eine Tür, und sie stand offen, und jeder ging, wenn er so weit war.',
  },
  {
    id: 'lore_ng_welt_02',
    title: 'Ilm, erster Winter',
    category: 'erinnerung',
    unlockFlag: 'ngplus_unlocked',
    ngPlus: true,
    order: 31,
    text:
      'Eine Erinnerung der Schwelle an einen, der an ihrem losen Ende hing.\n\n' +
      'Er erreichte Hohenwacht am neunten Tag. Die Besatzung war fort, die Tore offen, im Hof stand ein Pferd, das nicht mehr fraß. Er wusch sich das Gesicht im Brunnen und sah nicht in das Wasser.\n\n' +
      'In der ersten Nacht kamen Flüchtlinge über die Straße, die noch nicht wussten, was geschehen war. Er sagte ihnen, sie seien in Sicherheit. Es war der erste Satz, den er sagte, der nicht ganz stimmte, und er bemerkte, wie leicht er ging.\n\n' +
      'Im Winter schrieb er. Jeden Abend eine Seite, bei einer Sonnenglaslampe, die immer dunkler wurde. Er schrieb von sieben Heiligen und einem, der am längsten hielt. Er gab dem einen einen Namen, der fast seiner war, nur um zwei Buchstaben länger, wie ein Mantel, in den man hineinwachsen will.\n\n' +
      'Als die Lampe erlosch, schrieb er beim Torfeuer weiter. Es war kalt und golden, und es glomm im Takt seines eigenen Herzens. Er wusste, was das bedeutete, und er schrieb auch das nicht auf.\n\n' +
      'Im Frühjahr hatte die Saumwacht zwölf Mitglieder, eine Regel und eine Chronik. Er hatte ein Tor. Er ging nicht mehr davon weg. Wir haben ihn siebenhundert Jahre lang am anderen Ende gespürt, wie man einen Finger an einer Kette spürt, der nicht zieht und nicht loslässt.',
  },
  {
    id: 'lore_ng_welt_03',
    title: 'Die Paare zwei bis zwölf',
    category: 'erinnerung',
    unlockFlag: 'ngplus_unlocked',
    ngPlus: true,
    order: 32,
    text:
      'Erinnerungen der Schwelle an jene, die mit Ringen kamen.\n\n' +
      'Ansgar und Lioba. Sie stritten bis an die Kante des Waldes über den Weg. Einer ließ los, um dem anderen recht zu geben. Wir haben ihn aufgefangen; er war leicht.\n\n' +
      'Rike und Rike. Sie drehten am Saum um und baten, man möge sie lösen. Man löste sie. Sie kamen am selben Abend zu uns, eine Stunde auseinander, und suchten einander in der Tür.\n\n' +
      'Meinolf und Dette, Tebbe und Wiland. Sie fielen vor Wächtern, die niemanden durchlassen durften, und hielten einander bis zuletzt. Das Halten nahmen sie mit hinein. Es hält noch.\n\n' +
      'Sunna und Harro. Ortrun und Faste. Wir wissen nicht, wo sie fielen. Wir wissen nur, dass sie da sind. Sunna summt.\n\n' +
      'Jorik und Alsa, unter den Wurzeln. Tilda und Bero, die ein Tagebuch führten und am Ende nur noch Striche machten, einen für jeden Tag zu zweit.\n\n' +
      'Gesa und Immo. Sie kamen zurück. Sie starben in einem Bett in der Zuflucht an dem, was sie trugen, und das Tor sah zu.\n\n' +
      'Wolter und Hilke, Arvid und Madlen. Sie hatten eine Lehrerin, die ihnen „Nochmal“ sagte. Sie haben es gesagt, als sie fielen. Einer zum anderen. Nochmal.\n\n' +
      'Jedem wurde gesagt, er sei der Erste. Hier drinnen sind sie es nicht. Hier drinnen sind sie die, die zusammenbleiben.',
  },
  {
    id: 'lore_ng_welt_04',
    title: 'Draußen',
    category: 'erinnerung',
    unlockFlag: 'ngplus_unlocked',
    ngPlus: true,
    order: 33,
    text:
      'Eine Erinnerung der Schwelle an einen, der von draußen kam und nicht zurückfand.\n\n' +
      'Er war neun Jahre alt und wohnte in einem Dorf zwei Tagesmärsche vom Saum. Seine Großmutter erzählte vom Schattenland, wenn er abends nicht ins Haus wollte: von einer Sonne, die schwarz geworden ist, und von Leuten, die stehen bleiben und nie mehr nach Hause gehen.\n\n' +
      'Er glaubte ihr nicht. Mit zwölf lief er los, um es zu sehen.\n\n' +
      'Es war Abend, als er den Saum erreichte, ein gewöhnlicher Abend mit Grillen. Dann machte er einen Schritt, und es war Nachmittag. Die Grillen hörten mitten im Zirpen auf. Er drehte sich um, und hinter ihm ging die Sonne unter, und vor ihm stand eine, die nicht unterging.\n\n' +
      'Er blieb drei Stunden zwischen beiden stehen, auf dem Streifen, wo Steine langsamer fallen, und weinte nicht, weil es zu schön war.\n\n' +
      'Er wurde Saumgänger. Er starb mit einundsechzig an einem Saumbruch. Er war nicht allein: Neben ihm lagen zwei andere, jünger, die einander an der Hand hielten.\n\n' +
      'Er hat sie gesehen, bevor er zu uns kam. Er dachte: Die halten fest. Gut. Dann sind sie nicht allein.\n\n' +
      'Seine Großmutter hat die Geschichte vom Schattenland weitererzählt. Sie hat das Ende geändert. Bei ihr kommt der Junge zurück.',
  },
  {
    id: 'lore_ng_welt_05',
    title: 'Die Laterne',
    category: 'erinnerung',
    unlockFlag: 'ngplus_unlocked',
    ngPlus: true,
    order: 34,
    text:
      'Eine Erinnerung der Schwelle an einen kleinen Gegenstand, an dem viel hing.\n\n' +
      'Im Herbst 1283 kaufte ein junger Hauslehrer in einer Gasse von Auren eine Laterne aus Sonnenglas, so groß wie zwei Fäuste. Der Händler wollte sie in Seide wickeln. Der Lehrer sagte, sie sei für ein Kind, und Seide brauche es nicht. Er bezahlte mit dem Lohn eines Monats.\n\n' +
      'Das Kind war krank und hatte Angst vor der Nacht, weil die Nächte das Fieber hochtrieben. Er stellte ihr die Laterne ans Bett und sagte: „Die hat einen ganzen Sommertag gespeichert. Den gibt sie dir jetzt zurück, Stück für Stück.“\n\n' +
      'Sie hat sie gezeichnet, an die Wand ihres Zimmers, schief. Sie hat sie mit ins Bett genommen, als die Ärzte schon flüsterten. Sie hat sie in der Hand gehalten, als sie ging.\n\n' +
      'Und als jemand sie zurückriss, halb, durch eine Kette, hielt sie sie immer noch.\n\n' +
      'Siebenhundert Jahre lang ist sie damit vorausgegangen, durch Wald und Asche und Wasser und Eis, und hat gewartet. Die Laterne ist nie ausgegangen. Wir glauben, das lag nicht am Glas.\n\n' +
      'Der Lehrer hat sie nie wieder angesehen. Wenn jemand von einem Licht zwischen den Stämmen erzählte, sah er zu Boden. Er wusste genau, welcher Sommertag darin war.',
  },
  {
    id: 'lore_ng_welt_06',
    title: 'Es ist nicht dunkel hier',
    category: 'erinnerung',
    unlockFlag: 'ngplus_unlocked',
    ngPlus: true,
    order: 35,
    text:
      'Eine Stimme, von jenseits.\n\n' +
      'Du und du.\n\n' +
      'Ich weiß nicht, ob ihr das hört. Hier gibt es keine Tore, die zuhören, also sage ich alles.\n\n' +
      'Es ist nicht dunkel hier. Das wollte ich euch die ganze Zeit sagen, und ich durfte nicht, weil ihr sonst zu früh gekommen wärt.\n\n' +
      'Es ist auch nicht hell. Es ist so, wie wenn man nach einem langen Fieber aufwacht und das Fenster offen ist und jemand im Nebenzimmer leise spricht, und man muss nicht verstehen, was er sagt. Man weiß nur, dass er da ist.\n\n' +
      'Meine Mutter war vor mir hier. Mein Vater kam später; er hat sich entschuldigt, mehrmals, und dann hat er gemerkt, dass hier niemand böse ist. Meister Ilm hat mir die Laterne gebracht. Ich habe sie nicht mehr gebraucht, aber ich habe sie genommen, weil er sie so lange getragen hat.\n\n' +
      'Ihr erzählt alles noch einmal. Ich habe es gesehen. Ihr geht durch die Länder, und ihr seid langsamer als beim ersten Mal, weil ihr jetzt wisst, wer dort steht.\n\n' +
      'Das ist gut. Wer langsam geht, sieht mehr.\n\n' +
      'Wenn ihr fertig seid – wann immer das ist, und es muss nicht bald sein –, kommt nicht ihretwegen und nicht meinetwegen. Kommt, wenn ihr so weit seid.\n\n' +
      'Ich warte vorn. Das konnte ich schon immer gut.',
  },
];

DB.lore.addAll(list);
