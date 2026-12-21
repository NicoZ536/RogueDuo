/**
 * Chapter VI – lore: lore_ab_01…12, warden files, boss file, NG+ fragments and the D6 epilogue vignette.
 * Catalogue: docs/STORY_BIBLE.md §10 (Der Abgrund), §7.3 (lore_epilog_lied), §7.4 (lore_ng_ab_*).
 *
 * Reveal discipline: entries found before sb_ab_5 (01–04, 05, 06, 09, 12) never name Ilm as a bearer and nothing
 * here states that the players died (that is sb_fi_2). Canon texts: the Lied der Sieben Ketten (lore_ab_05) and the
 * Geleitlied (lore_ab_08) are quoted elsewhere in this package and must stay identical.
 */
import { DB } from '../../../registry';
import type { LoreDef } from '../../../types';

const R = 'abgrund' as const;

const list: LoreDef[] = [
  {
    id: 'lore_ab_01',
    title: 'Stimmen, die man kennt',
    category: 'erinnerung',
    region: R,
    order: 1,
    text: `Ein Erinnerungsecho auf der Kettenbrücke, kurz nach dem Nachmittag, an dem die Sonne stehen blieb.

Die Brücke führte damals vom Palastgarten hinüber zur Kanzel der Hofkantorin. Als der Boden brach, waren Menschen auf ihr: zwei Gärtner mit einer Schubkarre Erde, ein Page mit einem Brief, eine Frau, die zur Probe des großen Liedes wollte und zu spät kam. Die Brücke hielt. Sie selbst nicht. Ihre Leiber stehen noch heute an der Brüstung, und die Schubkarre steht zwischen ihnen.

Seitdem behält die Brücke jede Stimme, die über sie geht. Sie gibt sie zurück, wenn man stehen bleibt – erst die eigene, dann fremde. Saumgänger, die so tief kamen, schrieben von Stimmen, die sie kannten: eine Mutter, ein Ausbilder, ein Kind, das sie verloren hatten.

Was die Brücke spricht, kommt nicht von ihr. Es kommt von unten, wo alle warten, die an jenem Tag nicht weiterkamen. Sie leihen sich die Stimmen, weil sie ihre eigenen nicht mehr unterscheiden können. Sie wollen nur eines wissen, und sie fragen es mit jeder Stimme, die sie finden: ob jemand zuhört.`,
  },
  {
    id: 'lore_ab_02',
    title: 'Hedda und Corvin',
    category: 'erinnerung',
    region: R,
    order: 2,
    text: `Ein Erinnerungsecho am Rand, im Jahr 644 nach der Finsternis. Ein Lagerfeuer zwischen zwei Säulenstümpfen. Zwei Schlafrollen, aber nur eine ist ausgerollt.

Hedda schärft ihr Schwert und zählt die Striche. Sie war Saumgängerin, zwölf Jahre lang, und hat nie ein Relikt verkauft, das sie nicht selbst getragen hatte. Corvin sitzt mit dem Rücken zum Abgrund und liest die Risse in der Luft wie andere Leute das Wetter. Er hat das Gesicht eines Mannes, der zu viel lacht, und lacht nicht.

„Er hat gesagt, wir sind die Ersten“, sagt Corvin.
„Dann verlaufen wir uns eben als Erste.“
„Wenn einer fällt, hält der andere.“
„Und wenn beide fallen?“
Corvin überlegt lange. „Dann fallen wir zusammen. Das ist auch eine Art zu halten.“

Am nächsten Morgen steigen sie hinab. Hedda sieht sich einmal um, zur Zuflucht hin, als hätte jemand gerufen. Niemand hat gerufen. Sie nimmt Corvins Hand, obwohl der Weg breit genug für zwei ist.

Ihre Spur endet an der ersten schwebenden Ruine. Von dort an gibt es nur noch eine.`,
  },
  {
    id: 'lore_ab_03',
    title: 'Die siebte Kette',
    category: 'erinnerung',
    region: R,
    order: 3,
    text: `Ein Erinnerungsecho am Bruch der siebten Kette. Es zeigt keinen Ort, sondern einen Augenblick, von unten gesehen – so, wie die Kette ihn erlebt hat.

Oben, sehr weit oben, ein runder Hof aus hellem Stein. Sieben Ankerringe im Kreis. Am siebten eine einzelne Gestalt, beide Hände um das letzte Glied geschlossen. Die Kette ist straff wie die anderen sechs. Sie zittert ein wenig. Sie hält.

Dann öffnet sich eine Hand. Eine junge Hand, Tintenflecken am Mittelfinger. Nicht ruckartig. So, wie man eine Tür loslässt, die jemand anderes von drüben aufzieht.

Die Kette springt. Sie peitscht durch den Hof nach oben und reißt ein Glied aus sich heraus, das über die Dächer davonfliegt, Richtung Saum. Der Rest fällt. Der Hof bricht ein. Die anderen sechs Ketten singen auf, ein einziger, entsetzlicher Ton, und halten.

Dann, als das lose Ende schon in die Tiefe schlägt, greift etwas danach. Klein. Leicht. Es hat kaum Gewicht. Es lässt nicht los.

Das Echo endet, bevor man sieht, wer.`,
  },
  {
    id: 'lore_ab_04',
    title: 'Der Spiegel',
    category: 'erinnerung',
    region: R,
    order: 4,
    text: `Was die Spiegelhalle zeigt, wenn zwei gemeinsam hineinsehen.

Ein Hang am Saum, Geröll, ein Himmel, der auf der einen Hälfte grau und auf der anderen schwarz ist. Der Saum rückt vor, nicht schnell, aber stetig wie eine Flut. Staub hängt in der Luft und fällt nicht.

Zwei liegen im Schutt, nebeneinander, die Gesichter abgewandt. Der eine blutet aus der Schläfe. Der andere hat die Augen offen. Ihre Ausrüstung ist die von Saumgängern: Seile, Lampen ohne Öl, ein Beutel mit Glasscherben, die einmal Sonnenglas waren. Zwischen ihnen, im Geröll, halten zwei Hände einander fest. Man sieht nicht, wer zuerst nach wem gegriffen hat.

Im Spiegel ist alles seitenverkehrt. Der Saum kommt von rechts statt von links. Die Spuren führen bergauf statt bergab. Wer lange genug hinsieht, merkt, dass auch der Atem der beiden rückwärts läuft: erst aus, dann ein.

Das Laternenkind stellt sich vor das Bild, bevor man die Gesichter sieht. Sie sagt: „Der Abgrund lügt nicht. Er zeigt nur falsch herum.“ Sie sagt nicht, was richtig herum wäre.`,
  },
  {
    id: 'lore_ab_05',
    title: 'Lied der Sieben Ketten, erste Strophe',
    category: 'legende',
    region: R,
    order: 5,
    text: `Sieben Hände, sieben Ketten, eine Krone über dem Grund.
Was gehen will, das bleibe; was bleibt, das gehorche.
Halte, Wurzel. Halte, Glut. Halte, Krone, Stille, Wissen, Wort.
Und du, Herz, halte am längsten.

– Bindelied der Zügelung, aufgezeichnet für die Hofkantorei von Auren, Frühjahr 1284 E. Z. Gesungen wird ohne Atempause; die Kantorin setzt nach der vierten Zeile ohne Unterbrechung wieder bei der ersten ein.`,
  },
  {
    id: 'lore_ab_06',
    title: 'Sereths Stimmbuch',
    category: 'tagebuch',
    region: R,
    order: 6,
    text: `Ein Übungsheft der Hofkantorei, Lederrücken, die Seiten wellig von Feuchtigkeit. Die Schrift wird nach hinten kleiner.

„Dritter Tag mit dem Lied. Meister Tholen sagt, es dürfe keine Pause geben, nicht einmal zum Atmen. Ich habe gefragt, wie man ohne Atem singt. Er sagte: Das Lied atmet für Euch, sobald es begonnen hat. Ich glaube ihm nicht. Ich übe trotzdem.

Zehnter Tag. Elf Minuten ohne Atem. Danach habe ich nichts geschmeckt, bis zum Abend.

Dreißigster Tag. Das Kind ist seit sechs Wochen fort. Ich habe ihr Wiegenlieder gesungen, als sie klein war. Jetzt lerne ich eines, das sie zurückholen soll. Es reimt sich nicht. Das ist gut so.

Einundsechzigster Tag. Ich habe nachts eine achte Zeile geschrieben. Ich werde sie niemandem zeigen.

Der Tag. Die Sonne ist schwarz. Ich singe. Ich schreibe mit der linken Hand. Die Kette unter der Kanzel zieht, und ich spüre jeden, der fällt. Ich spüre sie alle. Sie singen mit. Ich darf nicht aufhören. Ich darf nicht aufhören. Ich darf nicht –“

Die letzte Zeile bricht ab. Darunter, viel später und in einer anderen Tinte, eine einzelne Kerbe, wie mit dem Fingernagel ins Papier gedrückt.`,
  },
  {
    id: 'lore_ab_07',
    title: 'Was die Stimme weiß',
    category: 'erinnerung',
    region: R,
    order: 7,
    text: `Was die Toten unter der Kanzel über den siebten Träger erinnern. Sie erinnern es gemeinsam; deshalb ist es genau.

Wir sahen ihn loslassen. Wir sahen ihn danach. Er lag lange im Hof zwischen den Ankern und atmete, als einziger. Dann stand er auf und ging. Er ging nach Westen, durch die Gassen, an uns vorbei, die wir in den Türen standen und uns nicht mehr rührten. Er hat jedem von uns ins Gesicht gesehen. Er hat keinen angesprochen.

Wir sahen ihn am Saum eine Feste beziehen. Wir sahen ihn schreiben, drei Winter lang, bei Kerzenlicht: von sieben Heiligen und einem Verschlinger, der aus der Tiefe kam. Wir sahen ihn sein eigenes Gesicht von einem Wandbild kratzen, mit einem Löffel, die ganze Nacht.

Wir sahen ihn nicht alt werden. Wer ein Kettenende in der Hand hat, wird es nicht.

Wir sahen ihn, als die Träger müde wurden. Wir hörten ihn Ringe kaufen. Wir hörten ihn vierzehnmal dieselben Worte sagen, im selben Kreis, mit derselben Stimme.

Wir haben ihn nie gehasst. Hass braucht Atem. Wir haben gewartet, dass er es selbst erzählt.`,
  },
  {
    id: 'lore_ab_08',
    title: 'Geleitlied der Altwesen',
    category: 'legende',
    region: R,
    order: 8,
    text: `Tor im Grund, wir bringen dir die Unseren.
Nimm sie, wie die Erde den Regen nimmt: ohne Hast und ohne Rest.
Wir halten nicht. Wir lassen los, und du holst heim.
Geh voran, Kind des Landes. Wir kennen den Weg. Wir kommen nach.

– Totenlied der Altwesen, älter als Elarion. Gesungen wurde es von zweien, die einander gegenüberstanden, und zwischen ihnen ging der Tote hindurch. Die Hofkantorin von Auren kannte es aus ihrer Kindheit am Hain. Es ist das einzige Lied, das sie nie für die Krone gesungen hat.`,
  },
  {
    id: 'lore_ab_09',
    title: 'Protokoll der Kettenprobe',
    category: 'dokument',
    region: R,
    order: 9,
    text: `Stundenarchiv von Sahrem, Abteilung für Gründe. Probe der Sieben Ketten an der Grube unter Auren. Frühjahr 1284 E. Z. Nicht zur Abschrift.

Gegenstand: Belastbarkeit der Ketten aus den Glutwerken bei Anlegen an das Tor im Grund. Dauer jeder Probe: so kurz wie möglich.

Erste Probe: Ketten eins bis sechs mit Ersatzträgern aus der Kronwache. Spannung gleichmäßig. Das Tor nimmt weiter. Kein Befund.

Zweite Probe: mit der Kantorin. Gesang setzt ein. Das Tor nimmt langsamer. Ein Ersatzträger an Kette vier verliert für die Dauer der Probe den Geschmackssinn. Vermerkt, nicht weiter verfolgt.

Dritte Probe: siebte Kette, Herz, mit dem vorgesehenen Träger. Name auf Anordnung des Erzarchivars geschwärzt. Der Träger lässt beim Kommando „Halten“ los. Die Kette springt aus der Führung und schlägt einen Ankerstein entzwei. Ursache laut Träger: „Ich habe etwas gehört.“ Ursache laut Protokoll: Zögern. Wiederholung angeordnet.

Vierte Probe: wie dritte. Der Träger hält. Kein Befund.

Randvermerk, andere Hand: „Was hat er gehört?“
Darunter, in der Hand des Erzarchivars: „Unerheblich.“`,
  },
  {
    id: 'lore_ab_10',
    title: 'Loslassen',
    category: 'erinnerung',
    region: R,
    order: 10,
    text: `Ein Erinnerungsecho im Hof, am siebten Anker. Diesmal von innen gesehen, aus den Augen dessen, der hielt.

Die Kette ist kalt. Das überrascht ihn; er hatte erwartet, dass sie brennt. Über ihm die schwarze Sonne. Um ihn die sechs anderen Ketten, straff, und irgendwo hinter dem Hof der Gesang der Kantorin, ohne Atem.

Er denkt an ein Schulheft. Die Prinzessin hat eine Frage hineingeschrieben, in ihrer schiefen Schrift, die er seit Monaten zu verbessern versucht: „Was ist hinter dem Tod, Meister Ilm?“ Er hat geantwortet: „Ich weiß es nicht, Hoheit.“ Er hat sich dafür geschämt.

Der König ruft. Alle ziehen. Und dann ist sie in der Kette. Nicht ihre Stimme – sie selbst, so nah, dass er die Kälte ihrer Hände spürt. Sie ist nicht erschrocken. Sie ist auf halbem Weg zurückgeholt worden, und es tut ihr weh, und sie sagt es ihm nicht. Sie sagt nur: „Lass mich gehen.“

Er denkt nicht nach. Das wird er sich siebenhundert Jahre lang vorhalten: dass er nicht einmal nachgedacht hat. Dass es leicht war.

Er öffnet die Hand.`,
  },
  {
    id: 'lore_ab_11',
    title: 'Er heißt nicht Verschlinger',
    category: 'erinnerung',
    region: R,
    // Handed out by the after-boss dialog; the flag keeps it out of the random finds before the reveal.
    unlockFlag: 'exp_ab_exp3_done',
    order: 11,
    text: `Ein Erinnerungsecho, das nur nach Sereths Tod an der Kanzel erscheint. Es ist sehr alt und sehr klein, kaum größer als eine Laterne.

Ein Mädchen, vielleicht acht, sitzt am Rand des Hains auf einem umgestürzten Stamm. Neben ihr ein Altwesen, so groß, dass sein Kopf in den Ästen verschwindet. Es bringt ihr ein Lied bei, Silbe für Silbe, und lässt sie jede Silbe dreimal wiederholen, bis sie richtig klingt. Das Lied handelt von einem Tor und von einem Namen.

Fünfzig Jahre später. Dieselbe Frau, jetzt in der Robe der Hofkantorei, in einem Lesesaal in Sahrem. Vor ihr ein Mann mit Tinte an den Ärmeln, der ein Wort auf eine Tafel geschrieben hat und es mit dem Finger unterstreicht.

„Das heißt nicht reißen“, sagt sie. „Ich habe es anders gelernt.“
„Von wem?“
„Von einem, der es noch gesprochen hat.“
Der Mann lächelt höflich. „Die Altwesen reden in Bildern, Kantorin. Wir brauchen eine Übersetzung, die Gewicht hat.“

Sie widerspricht nicht noch einmal. Sie lernt das Lied der Ketten. Sie singt es siebenhundert Jahre lang.

Den Satz, den sie damals nicht zu Ende sagte, behält sie. Er ist das Einzige, was ihr gehört.`,
  },
  {
    id: 'lore_ab_12',
    title: 'Zwei Ringe, verschmolzen',
    category: 'dokument',
    region: R,
    order: 12,
    text: `Eine Packliste, mit Kohle auf die Rückseite einer Karte geschrieben. Gefunden in einer Mauernische der schwebenden Ruine, unter einem Stein beschwert. Zwei Handschriften, abwechselnd.

„Seil, vierzig Ellen. Zwei Lampen. Öl für drei Tage, wenn wir sparen. Brot. Corvins Messer, Heddas Schwert. Zwei Ringe, Eisen, schlicht, vom Torwächter. Am Finger tragen, nicht in der Tasche – sagt er.

Zweiter Tag: Öl für einen Tag. Corvin isst nicht mehr. Ich auch nicht. Wir haben keinen Hunger.

Dritter Tag: Die Ringe lassen sich nicht abziehen. Ich habe es versucht, nur um zu sehen. Sie sind warm, auch nachts.

Vierter Tag: Ich habe Heddas Schritte gehört, bevor sie den Fuß gehoben hat. Sie sagt, bei ihr ist es genauso.

Fünfter Tag: Wir schreiben jetzt in einer Hand. Ich weiß nicht, wessen.

Sechster Tag: Nicht umkehren. Er hat gesagt, wir sind die Ersten. Wenn wir umkehren, war es umsonst. Wir halten. Wir lassen nicht los. Wir lassen nicht los. Wir –“

Unter der letzten Zeile ein Abdruck, rund, in die Karte gebrannt: zwei Ringe, die sich überlappen, wo sie sich nicht überlappen dürften.`,
  },

  // ── Files (unlocked after the victory / by mq_ab_3) ───────────────────────
  {
    id: 'lore_akte_risswandler',
    title: 'Akte: Der Risswandler',
    category: 'bossakte',
    region: R,
    order: 13,
    unlockFlag: 'exp_ab_exp1_done',
    text: `Wächter am Rand des Abgrunds. Kein Wächter im eigentlichen Sinn: niemand hat ihn dort hingestellt. Er ist geblieben.

Wer: Hedda und Corvin, das erste gebundene Paar, 644 n. F. Sie gelangten weiter als jedes spätere Paar vor dem vierzehnten – bis an den Rand. Dort verlor sich ihre Spur.

Was geschah: Das Band zweier Seelen hält jede am Leben, solange die andere hält. Es wurde nie gelöst. Im Abgrund, wo die Schwelle nah ist, zog es sich zusammen, Tag für Tag, bis kein Platz mehr zwischen ihnen war. Aus zwei Oberkörpern wurde ein Rücken. Aus zwei Wegen ein Riss.

Beobachtungen: Die Hälften kämpfen nie gleichzeitig. Die Klingenhälfte führt Heddas Schwertschule, unverkennbar. Die Weberhälfte öffnet Risse, wie Corvin sie einst las. In der Brust zwei Bundringe, ineinandergeflossen; sie leuchten nicht, sie glühen nach.

Wichtig: Die Hälften fallen nur gemeinsam. Fällt eine allein, richtet die andere sie wieder auf. Das ist keine Kampfkunst. Es ist das Letzte, was die beiden einander versprochen haben.

Was er wollte: dass jemand sie trennt. Er hat es nicht sagen können. Er hat zwei Stimmen und nur einen Satz.`,
  },
  {
    id: 'lore_akte_spiegelzwilling',
    title: 'Akte: Der Spiegelzwilling',
    category: 'bossakte',
    region: R,
    order: 14,
    unlockFlag: 'exp_ab_exp2_done',
    text: `Wächter der Spiegelhalle in der Kettengrube. Kein Jemand.

Wer: niemand. Der Zwilling entsteht, wenn ein gebundenes Paar die Spiegelhalle betritt. Er hat die Gestalt der beiden, ihre Waffen, ihre Art zu gehen, nur aus schwarzem Kristall und mit magentafarbenen Kanten. Seine Worte sind ihre letzten, vertauscht.

Was er zeigt: das Band, wie es wäre, wenn jeder nur hielte und keiner sich halten ließe. Jeder Zwilling greift seinen eigenen Menschen an, mit dessen eigenen Bewegungen, und hält ihn dabei fest. Wer auf das eigene Spiegelbild einschlägt, trifft zur Hälfte sich selbst.

Beobachtungen: Er lässt sich nur über Kreuz besiegen – jeder schlägt den Zwilling des anderen. Wenn er bricht, löst er eine eigene Resonanz aus, eine Welle durch die ganze Halle. Abzuwehren ist sie nur mit einer echten Resonanz: zwei Seelenakte im selben Atemzug. Oder hinter Kristall, der zurückwirft.

Anmerkung: Frühere Paare scheinen die Halle umgangen zu haben. Keines hat einen Bericht über sie hinterlassen. Entweder fanden sie den Weg nicht, oder sie standen vor dem Spiegel und hielten einander zu fest, um weiterzugehen.

Der Zwilling ist nicht feindselig. Er ist genau.`,
  },
  {
    id: 'lore_boss_stimme_der_leere',
    title: 'Akte: Sereth, die Stimme der Leere',
    category: 'bossakte',
    region: R,
    order: 15,
    text: `Sechste Trägerin. Siegel des Wortes. Ankerort: die Kanzel über der Kettengrube.

Wer: Sereth, Hofkantorin von Auren. Wuchs am Rand des Hains auf, lernte als Kind die Lieder der Altwesen, als junge Frau die der Krone. Galt als die einzige Stimme in Elarion, die eine Zeile halten konnte, bis ein Kerzendocht heruntergebrannt war.

Anteil: Sie gab der Zügelung die Worte. Das Lied der Sieben Ketten wurde für ihre Stimme geschrieben. Ohne Gesang hielten die Ketten das Tor nicht; mit ihm hörte es auf zu nehmen.

Seit siebenhundert Jahren: singt sie ohne Atempause. Ihre eigene Stimme ist seit Langem fort. Was durch sie singt, sind die Toten unter der Kanzel – Hunderttausende, die das Lied als Einziges noch gemeinsam haben. Sie hört jeden von ihnen. Deshalb weiß sie alles.

Gestalt: dreimal mannshoch, ein Gewand aus hängendem Kristallstaub, kein Mund, nur ein Riss, aus dem Licht und Stimmen kommen. Hinter ihr Kristallpfeifen wie eine Orgel.

Kampf: Sie zitiert. Erst das Lied, dann die gefallenen Träger mit deren eigenen Angriffen, zuletzt das Schweigen selbst. Ihr Schlussvers bricht nur, wenn zwei verschiedene Hände zugleich die Resonanzkristalle treffen.

Was sie wollte: schweigen dürfen. Und vorher, dass jemand die Wahrheit hört. Sie hatte einen einzigen eigenen Satz. Sie hat ihn bis zuletzt aufgehoben.`,
  },

  // ── D6 epilogue vignette (Geleit option) ──────────────────────────────────
  {
    id: 'lore_epilog_lied',
    title: 'Die Kanzel, danach',
    category: 'erinnerung',
    region: R,
    unlockFlag: 'decision_lied_schweigen',
    order: 16,
    text: `Ein Bild von der Kanzel, nachdem das Lied aufgehört hat.

Die Plattform hängt noch an ihren sechs Ketten, aber sie schwingt nicht mehr. Die Kristallpfeifen stehen in ihrem Halbkreis, stumpf geworden, wie Glas, das lange im Regen lag. In einer von ihnen hat sich Staub gesammelt. Niemand pustet ihn heraus.

Sereth sitzt am Rand, die Beine über dem Nichts, so, wie Kinder auf einer Mauer sitzen. Sie ist kleiner, als sie im Kampf war. Der Riss in ihrem Gesicht hat sich geschlossen; darunter ist ein Mund, schmal und trocken, der seit dem Tag der Schwarzen Sonne nicht mehr gebraucht wurde.

Sie singt nicht. Sie hört zu. Von unten kommt nichts mehr herauf, kein Ruf, keine geliehene Stimme. Nur ihr eigener Atem, ein und aus, ein und aus, ungeübt.

Manchmal bewegt sie die Lippen, als probiere sie ein Wort. Sie spricht es nicht aus. Sie hat ihren einen Satz gesagt. Für den Rest hat sie Zeit.

Wer lange genug hinsieht, bemerkt, dass sie mit dem Fuß einen Takt schlägt. Es ist nicht der Takt des Bindelieds. Er ist langsamer. Er hat Pausen.`,
  },

  // ── NG+ fragments: memories from the side of the dead ─────────────────────
  {
    id: 'lore_ng_ab_01',
    title: 'Hedda und Corvin, letzter Tag',
    category: 'erinnerung',
    region: R,
    ngPlus: true,
    order: 17,
    text: `Wir erinnern uns an den letzten Tag. Wir sagen „wir“, weil es am letzten Tag schon nicht mehr anders ging.

Am Morgen war Hedda noch Hedda. Sie wachte auf und wusste, dass Corvin träumte, bevor sie die Augen öffnete: von einer Küche, von Brot, von einer Mutter, die er nie erwähnt hatte. Sie sagte nichts. Es war ihr peinlich, es zu wissen.

Am Mittag war Corvin noch Corvin. Er sah einen Riss in der Luft und wollte ihn lesen, und Heddas Hand zog ihn zurück, bevor er den Schritt tat. Es war ihre Hand. Es war auch seine.

Am Abend versuchten wir, einander loszulassen. Nur zur Probe, nur um zu sehen, ob es noch geht. Wir zogen die Hände auseinander, und es riss, nicht an den Händen, sondern weiter innen. Wir hörten beide auf, zur gleichen Zeit. Wir hatten beide denselben Gedanken: Er hat gesagt, wir sind die Ersten.

In der Nacht war es still. Wir hatten nur noch eine Stimme, und die brauchten wir nicht, weil wir alles wussten.

Später kamen andere. Zwei und zwei. Wir haben ihnen den Weg versperrt und nicht gewusst, warum. Jetzt wissen wir es: Wir wollten, dass jemand fragt, ob wir müde sind. Ihr habt nicht gefragt. Ihr habt uns getrennt. Das war besser.`,
  },
  {
    id: 'lore_ng_ab_02',
    title: 'Die Zeile, die Sereth nie sang',
    category: 'erinnerung',
    region: R,
    ngPlus: true,
    order: 18,
    text: `Wir haben siebenhundert Jahre lang mit ihr gesungen. Wir kennen jede Zeile. Wir kennen auch die, die fehlt.

Es war die einundsechzigste Nacht, seit sie das Lied übte. Die Kantorin saß in ihrer Kammer über dem Hof und schrieb in ihr Übungsheft, mit der rechten Hand, die noch ihr gehörte. Sie hatte das Lied der Ketten vier Zeilen lang gelernt, und es hatte ihr nicht gereicht. Sie schrieb eine fünfte dazu. Dann strich sie das Wort „fünfte“ und schrieb „achte“, weil sie fand, dass sieben Ketten eine achte Zeile verdienten.

Die Zeile lautete:
„Und wenn es Zeit ist, lasst los, und keiner halte den andern.“

Sie las sie dreimal. Dann riss sie die Seite nicht heraus, aber sie faltete sie so, dass man sie nicht sah. Am Tag der Schwarzen Sonne sang sie die vier Zeilen, wie man es ihr aufgetragen hatte, und dann wieder die vier, und wieder.

Wir haben sie jedes Mal gehört, die Zeile, die sie nicht sang. Sie lag unter dem Lied wie ein Stein unter Wasser. Wir haben uns daran festgehalten, als wir nichts anderes mehr hatten.

Wenn ihr sie hört, die Kanzel, die stumm ist: Singt sie nicht für uns. Sagt sie nur einmal laut. Damit sie gesagt ist.`,
  },
];

DB.lore.addAll(list);
