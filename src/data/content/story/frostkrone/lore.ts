/**
 * Chapter IV – Frostkrone: regional lore lore_fk_01 … lore_fk_13 (STORY_BIBLE §10).
 * Found via StoryBeatDef.lore (see ./beats.ts) or as lore_tablet / memory_echo finds in the named expeditions.
 */
import { DB } from '../../../registry';
import type { LoreDef } from '../../../types';

const R = 'frostkrone' as const;

const defs: LoreDef[] = [
  {
    id: 'lore_fk_01',
    title: 'Marens Lagerbuch',
    category: 'tagebuch',
    region: R,
    order: 1,
    text: `Lagerbuch. Maren und Joss. Nordpass, Herbst 694 n. F.

Dritte Nacht. Vorräte: Zwieback für neun Tage, Talg, Lampenöl, eine Flasche voll, eine halb. Joss sagt, ich soll nicht jeden Abend zählen. Er zählt dafür die Sterne, die man hier oben nicht sieht, und kommt jedes Mal auf eins.

Vierte Nacht. Der Wind steht. Der Schnee auch. Schaut man hin, fällt er wieder. Joss hat es ausprobiert, bis ihm die Augen tränten. Er sagt, der Schnee ist schüchtern.

Fünfte Nacht. Ich schreibe es auf, damit es dasteht: Nach jedem Wächter wurde es schwerer. Nicht die Beine, nicht das Gepäck. Etwas zwischen uns, das man nicht absetzen kann. Ilm nannte es Müdigkeit. Er sagte, das vergeht. Es ist nicht vergangen. Es ist mehr geworden, jedes Mal ein Stück.

Joss sagt, dann tragen wir eben Müdigkeit. Zu zweit wiegt sie die Hälfte. Ich habe es nachgerechnet. Es stimmt nicht.

Sechste Nacht. Morgen die Feste. Joss hat seinen Riemen wieder nicht festgezogen. Ich habe es ihm gesagt. Er hat gelacht und gesagt, ich klinge wie seine Lehrerin.

[Darunter, in anderer Tinte, ohne Datum:]
Neun Tage Zwieback. Ich habe sie nie aufgegessen.`,
  },
  {
    id: 'lore_fk_02',
    title: 'Der Gefrorene Zug',
    category: 'erinnerung',
    region: R,
    order: 2,
    text: `Der Weg hinunter ist leichter als der Weg hinauf. Die Bahre ist leer. Vier Männer tragen sie trotzdem auf den Schultern, weil keiner sie als Erster absetzen will.

Wendel hat das Horn unter dem Arm. Oben an der Gruft hat er zu laut gespielt, und keiner hat es ihm gesagt. Die Königin am wenigsten. Sie ist oben geblieben, bei dem Eis, und hat die Tür hinter ihnen schließen lassen.

Ebba trägt zwei Mäntel. Der zweite ist klein und blau und gehört niemandem mehr. Sie hat vergessen, ihn hineinzulegen. Oder sie hat es nicht vergessen.

Halb den Pass hinunter bleibt der Schnee stehen. Nicht der Wind – der Schnee. Die Flocken hängen vor den Gesichtern wie Staub in einem Sonnenstrahl, nur dass keine Sonne da ist. Über dem Grat ist sie schwarz geworden, mitten am Nachmittag, mit einem hellen Ring wie ein Auge, das nicht blinzelt.

Wendel will etwas sagen. Er öffnet den Mund. Es kommt kein Atem heraus, und es geht keiner hinein.

Es ist kalt. Dann ist es nicht mehr kalt. Dann ist da nur noch der Rückweg, der nicht weitergeht, und vierzehn Leute und vier an der Bahre, die alle im selben Augenblick merken, dass sie nicht nach Hause kommen.`,
  },
  {
    id: 'lore_fk_03',
    title: 'Wiegenlied von Hochfirn',
    category: 'legende',
    region: R,
    order: 3,
    text: `In den Bergdörfern unter Hochfirn singt man es den Kindern, wenn der erste Schnee liegt. Es hat nur zwei Strophen. Wer nach der dritten fragt, bekommt zur Antwort, ein Kind, das eine dritte hören will, sei noch nicht müde genug.

Schlaf, mein Licht, der Firn hält Wacht,
der Wind legt sich ins Tal.
Was du heut hattest, hält die Nacht,
und morgen noch einmal.

Schlaf, mein Licht, die Tür ist zu,
das Eis hält still das Haus.
Und gehst du einst, so geh in Ruh –
ich lösch die Lampe aus.

Die letzte Zeile, sagen die alten Frauen, singt man leiser als den Rest. Man singt sie nicht für das Kind. Man singt sie für sich.`,
  },
  {
    id: 'lore_fk_04',
    title: 'Die Bedingung',
    category: 'erinnerung',
    region: R,
    order: 4,
    text: `Auren, Lenzmond 1284. Ein Zimmer im Ostflügel, die Läden geschlossen, damit kein Licht auf das Bett fällt. Das Bett ist leer. Auf der Bahre daneben liegt eine dünne Schicht Reif, die nicht schmilzt, obwohl im Kamin ein Feuer brennt.

Ylvara steht an der Bahre, Oswin an der Tür. Er ist nicht näher gekommen, seit der Arzt gegangen ist.

„Merek sagt, es wird gelingen“, sagt er.
„Merek sagt viel. Ich frage dich.“
„Es wird gelingen.“

Sie legt die Hand auf das Eis, und es wird dicker, langsam, wie ein Atemzug, der nicht aufhört.

„Ich lasse sie nach Hochfirn bringen. In die Stille Halle. Dort hält das Eis, solange ich es will.“ Sie sieht ihn nicht an. „Und ich will eine Bedingung. Wenn es misslingt, lässt du sie gehen.“

„Es misslingt nicht.“
„Sag den Satz.“
„Wenn es misslingt, lassen Wir sie gehen.“
„Nicht Wir. Du.“

Er sagt es nicht. Er geht hinaus und schließt die Tür so leise, dass sie es nicht hören soll. Sie hört es trotzdem. Sie hat es ihr Leben lang gehört, wenn jemand etwas nicht sagt.`,
  },
  {
    id: 'lore_fk_05',
    title: 'Tjarks Wachbuch',
    category: 'dokument',
    region: R,
    order: 5,
    text: `Wachbuch der Leibwache Ihrer Majestät, Feste Hochfirn. Geführt von Hauptmann Tjark.

Wonnemond 1284 E. Z., erster Tag. Ankunft des Zuges aus Auren. Die Prinzessin in die Stille Halle verbracht. Ihre Majestät bleibt. Der Zug kehrt um, vierzehn und vier an der Bahre. Wendel wegen des Horns ermahnt.
Zweiter Tag. Ihre Majestät hat nicht gegessen. Wache vor der Halle verdoppelt.
Dritter Tag. Ihre Majestät wünscht Ruhe.
Vierter Tag. Am Nachmittag Verfinsterung. Der Zug auf dem Pass steht still. Die Männer im Hof stehen still. Ich stehe nicht still. Ihre Majestät hat mir die Hand auf die Schulter gelegt. Kalt.

[Ohne Datum, untereinander, sehr viele Male:]
Wache. Keine Vorkommnisse. Ihre Majestät wünscht Ruhe.

[Ohne Datum:]
Zwei Fremde am Nordtor. Ringe aus Eisen. Laut. Der Mann blutet aus der Seite. Ich halte ihn fest, bis Ihre Majestät kommt. Sie sagt, das Eis hilft. Die Frau läuft. Ich lasse sie laufen.
Nicht befohlen. Gemeldet: nein.

[Ohne Datum:]
Wache. Keine Vorkommnisse.`,
  },
  {
    id: 'lore_fk_06',
    title: 'Joss’ Brief',
    category: 'tagebuch',
    region: R,
    order: 6,
    text: `Maren,

wenn du das liest, bin ich langsamer gewesen als du. Das ist neu. Bisher war ich immer der Schnellere, du hast es nur nie zugegeben.

Ich schreibe nachts. Du schläfst und zählst im Schlaf. Ich habe mitgezählt: Zwieback, Talg, Öl, Zwieback. Mich hast du wieder vergessen.

Also zähle ich selbst. Eins: Du stellst den Kessel immer so, dass der Henkel zu mir zeigt. Zwei: Du sagst „Hört zu“, auch wenn nur ich da bin. Drei: Du hast in der Zuflucht als Einzige nicht gefragt, ob wir das überleben. Du hast gefragt, wie weit es ist.

Ilm sagt, das Schwere vergeht. Ich glaube ihm nicht. Aber ich glaube dir, und du sagst nichts dazu, also weiß ich es.

Wenn es nicht vergeht, dann trag meine Hälfte nicht. Leg sie irgendwo hin, wo es schön ist, und geh weiter. Du kannst das. Du kannst alles, was man allein kann. Du magst es nur nicht.

Ich schicke den hier nicht ab. Es gibt keinen Boten. Ich stecke ihn in meinen linken Handschuh. Da suchst du nie.

Eins.
J.`,
  },
  {
    id: 'lore_fk_07',
    title: 'Vom Wyrm und dem Mädchen',
    category: 'legende',
    region: R,
    order: 7,
    text: `Man erzählt in Hochfirn, die Tochter des Bergfürsten sei mit sieben Jahren auf den Gletschersee gelaufen, weil sie wissen wollte, wie tief das Blau unter dem Eis reicht. Das Eis wusste es besser als sie und gab nach.

Unter dem See schlief der Wyrm der Nordgipfel, so alt wie die Berge und ebenso langsam. Er wachte auf, weil etwas Warmes in sein Wasser fiel. Er hob das Mädchen mit dem Kopf ans Ufer und legte sich um sie, bis sie aufhörte zu zittern. Dann sagte er, und es dauerte einen halben Tag: „Du bist sehr laut. Komm wieder.“

Sie kam wieder, jeden Winter. Sie lernte von ihm, wie man das Eis bittet, statt ihm zu befehlen. Er lernte von ihr, dass man Dinge auch schnell sagen kann. Er hat es nie geübt.

Als sie nach Süden ging, um Königin zu werden, folgte er ihr bis an die Grenze des Schnees und keinen Schritt weiter.

Als sie viele Winter später zurückkam, trug man eine Bahre vor ihr her. Der Wyrm stand auf, ging dem Zug voraus bis vor das Tor von Hochfirn und legte sich dort quer, wie ein Hund vor eine Tür. Man sagt, seitdem sei er nicht mehr aufgestanden.`,
  },
  {
    id: 'lore_fk_08',
    title: 'Gruftregister der Könige',
    category: 'dokument',
    region: R,
    order: 8,
    text: `Register der Stillen Halle zu Hochfirn. Geführt vom Gruftwart.

Eingelegt: Haldor, Bergfürst von Hochfirn, im neunundsechzigsten Jahr. Beigesetzt nach dem Brauch.
Eingelegt: Sigrun, seine Frau, im einundsiebzigsten Jahr. Beigesetzt nach dem Brauch.
Eingelegt: Arnulf, ihr Sohn, im vierunddreißigsten Jahr, geblieben im Lawinenwinter. Beigesetzt nach dem Brauch.
Eingelegt: ein Hund ohne Namen, der Arnulf aus der Lawine gegraben hat, zu spät. Beigesetzt zu seinen Füßen, auf Wunsch der Familie. Der Brauch wurde nicht befragt.

[Eine leere Seite. Dann in sorgfältigerer Schrift:]
Eingelegt im Wonnemond 1284 E. Z.: Liora von Elar, Prinzessin von Elarion, Tochter Oswins des Vierten und der Ylvara von Hochfirn. Verstorben im Lenzmond desselben Jahres am Grauen Fieber, im dreizehnten Jahr.
Nicht beigesetzt. Auf Befehl Ihrer Majestät verwahrt.

[Am Rand, nachgetragen, andere Hand:]
Die Halle ist auf Befehl Ihrer Majestät zu schließen. Der Gruftwart wird nicht mehr gebraucht.`,
  },
  {
    id: 'lore_fk_09',
    title: 'Was gefroren ist',
    category: 'dokument',
    region: R,
    order: 9,
    text: `Aufzeichnungen über das zeitlose Eis. Von eigener Hand. Nicht für den Rat.

Gewöhnliches Eis ist Wasser, das wartet. Es wartet auf Wärme, und wenn sie kommt, gibt es nach. Zeitloses Eis wartet auf nichts. Man bittet es nicht um Kälte, sondern um Dauer. Es ist dieselbe Bitte, nur länger.

Erster Versuch: eine Rose aus dem Garten von Auren. Nach vierzig Tagen unverändert. Duft nach dem Auftauen: keiner.
Zweiter Versuch: ein Sperling, der gegen das Fenster flog. Nach vierzig Tagen unverändert. Nach dem Auftauen: kein Sperling. Ein Ding in der Form eines Sperlings.

Folgerung: Das Eis hält den Leib. Es hält nicht, was im Leib war.

Merek sagt, darauf komme es nicht an. Das andere hole er zurück, und dann brauche es einen Leib, in den es zurückkehren kann. Er sagt das, wie er alles sagt – als wäre es schon geschehen.

Ich lege sie trotzdem ins Eis. Nicht, weil ich ihm glaube. Weil ich nicht weiß, was ich sonst mit meinen Händen tun soll.

[Nachtrag, viel später, andere Tinte:]
Es ist nichts verloren gegangen. Kein Haar. Kein Tag. Ich weiß nicht mehr, warum ich das einmal für dasselbe gehalten habe wie Trost.`,
  },
  {
    id: 'lore_fk_10',
    title: 'Joss',
    category: 'erinnerung',
    region: R,
    order: 10,
    text: `Die Galerie ist lang und hell, und überall stehen Leute, die sich nicht bewegen. Joss findet das komisch, bis er merkt, dass er es nicht komisch findet.

Dann kommt der Hauptmann aus dem Seitengang, und dann ist da diese Hitze in der Seite, die keine Hitze ist.

Er hört Maren etwas rufen. Er hört sich selbst „Lauf!“ rufen, lauter, und ist froh, dass er lauter ist. Sie läuft. Natürlich läuft sie. Sie hat immer auf ihn gehört, wenn er recht hatte, und nur dann.

Der Hauptmann hält ihn. Nicht grob. Wie man jemanden hält, der sonst fällt. Eine Frau kommt, sehr leise, in einem Kleid aus Reif. Sie legt ihm die Hand auf die Wunde, und es tut nicht mehr weh.

„Das Eis hilft“, sagt sie. „Es hält, was sonst verloren geht.“

Joss streckt die Hand aus, nach vorn, dahin, wo Maren eben noch war. Er zählt. Eins.

Zwei kommt nicht mehr. Das macht nichts. Er wollte ohnehin bei eins bleiben.`,
  },
  {
    id: 'lore_fk_11',
    title: 'Das Gesicht im Eis',
    category: 'erinnerung',
    region: R,
    order: 11,
    text: `Jeden Morgen, den es nicht gibt, tritt sie an den Sarg und sieht nach.

Die Stirn: glatt. Das Fieber ist aus ihr heraus, das hat das Eis getan, und es ist das Einzige, was es für sie tun konnte. Die Wimpern: alle da. Der kleine Schnitt am Daumen vom Brotmesser: nicht verheilt, wird nie verheilen. Das Haar: so, wie sie es zuletzt gekämmt hat, mit dem Kamm aus Horn, den das Kind nicht mochte.

Sie zählt nicht die Tage. Es gibt keine. Sie zählt die Wimpern.

Eines fehlt, und sie weiß es seit dem ersten Morgen. Die Hände sind gefaltet um eine Form, in die eine Laterne gepasst hätte. Die kleine aus Sonnenglas, die das Kind bei sich hatte, die ganze Krankheit lang, auch im Schlaf. Als sie die Kleine ins Eis legte, war die Laterne nicht mehr da.

Niemand hatte sie weggenommen. Sie hat alle gefragt. Sie hat sie sehr lange gefragt.

Manchmal, wenn sie summt, glaubt sie, draußen vor der Halle ein kleines Licht zu sehen. Sie geht nicht nachsehen. Es könnte fortgehen, wenn sie hinsieht.`,
  },
  {
    id: 'lore_fk_12',
    title: 'Ihr Name',
    category: 'erinnerung',
    region: R,
    // Handed out by the after-boss dialog; the flag keeps it out of the random finds before the reveal.
    unlockFlag: 'story_liora_erkannt',
    order: 12,
    text: `Liora. Man sagt es mit offenem Mund am Ende, als wollte man noch etwas dazusagen. Meine Mutter hat es so gesagt. Mein Vater hat es kürzer gesagt, weil er immer zu tun hatte.

Als ich krank war, haben sie es oft gesagt. Leise, an der Tür, als hätten sie Angst, ich würde antworten und es würde mich anstrengen. Ich habe trotzdem geantwortet. Bis ich gegangen bin.

Danach hat es lange niemand mehr gesagt. Auf dem Weg nicht. Draußen am Tor nicht. Er dort sagt es nicht. Er sagt überhaupt nichts zu mir. Ich glaube, er hat Angst, dass ich antworte.

Die Hohlen sagen es nicht, weil sie nichts mehr sagen. Der Chor sagt „wir“. Wir ist ein guter Name für viele. Für eine ist er zu groß.

Jetzt habt ihr ihn gehört. Du und du. Ihr seid die Ersten seit sehr langer Zeit.

Ich meine das nicht so, wie er es meint, wenn er es sagt. Ich meine es genau.`,
  },
  {
    id: 'lore_fk_13',
    title: 'Auftrag an das dreizehnte Paar',
    category: 'dokument',
    region: R,
    order: 13,
    text: `Für Maren und Joss, gebunden im Torhof der Letzten Zuflucht, im Herbst 694 nach der Finsternis.

Ihr seid die Ersten, die es wagen. Ich schreibe es auf, damit ihr es lesen könnt, wenn ihr es nicht mehr glaubt.

Euer Weg führt nach Norden, über den Pass nach Hochfirn. Das vierte Siegel gibt nach. Findet heraus, was daran rüttelt, und tragt es, wenn ihr könnt.

Was ihr nach jedem Wächter spürt, ist Erschöpfung. Sie gehört zum Band. Sie vergeht.

Bleibt nah beieinander. Die Kälte nimmt sich zuerst, wer allein steht.

Zwei Funken aus dem Torfeuer. Haltet sie in der Faust, nicht in der Tasche.

Wo der Schnee in der Luft stehen bleibt, sprecht miteinander. Nicht viel. Es genügt, dass der andere antwortet.

Kommt zurück, bevor das Öl ausgeht. Ich zähle mit.

Ich bin am Tor. Ich bin immer am Tor.

– Ilm, Torwächter der Saumwacht`,
  },
];

DB.lore.addAll(defs);

export const FK_LORE_IDS: readonly string[] = defs.map((d) => d.id);
