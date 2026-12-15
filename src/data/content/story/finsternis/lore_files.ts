/**
 * Chapter VII files: the two seal wardens' files, the boss file of Nharos, and the two NG+ memories told from the
 * side of the dead (bible §7.4, §10).
 */
import { DB } from '../../../registry';
import type { LoreDef } from '../../../types';

const p = (...paragraphs: string[]): string => paragraphs.join('\n\n');

const defs: LoreDef[] = [
  {
    id: 'lore_akte_seelenrichter',
    title: 'Akte: Aldous Kren, der Seelenrichter',
    category: 'bossakte',
    region: 'finsternis',
    order: 20,
    text: p(
      'Siegelwächter vor dem Richthof von Auren.',
      'Wer er war: Hochrichter von Elarion, Vorsitz des Hochgerichts zu Auren seit 1266 E. Z. Ruf: unbestechlich, langsam, gründlich. Er hat nie ein Urteil gesprochen, ohne die Akte zweimal gelesen zu haben, und nie eines zurückgenommen.',
      'Was man ihm auftrug: Nach der Zügelung sollte das Sterben der Krone unterstehen (vgl. „Erlass über das Sterben“, Entwurf). Jemand musste entscheiden, wer gehen darf. Der König wählte den Mann, der nie zurücknahm.',
      'Was er tat: Er legte das Register einen Tag zu früh an, und er hat es nie geschlossen. Als die Stadt stehen blieb, schrieb er weiter – erst die Namen der Anstehenden, dann ohne Namen, dann nur noch Striche. Bis heute trägt er die ein, die am Saum hängen bleiben, obwohl niemand mehr einen Antrag stellt. Er weiß, wer festhält. Er durfte es nie verhandeln.',
      'Wie er kämpft: mit der Waage. Wer mehr Leben hat, wird zuerst gerichtet. Wer allein im Kreis steht, wird „zum Gehen verurteilt“. Tritt der Partner mit in den Kreis, kippt das Urteil: Fürsprache war im alten Recht von Elarion ein Grund zur Aufhebung. Er hält sich daran. Er hält sich an alles.',
      'Was man nach dem Kampf versteht: In seinem Buch standet ihr längst. Nicht als Angeklagte. Als offener Fall.',
    ),
  },
  {
    id: 'lore_akte_knochenkoloss',
    title: 'Akte: Der Knochenkoloss',
    category: 'bossakte',
    region: 'finsternis',
    order: 21,
    text: p(
      'Siegelwächter auf dem Knochenfeld vor dem Palasttor.',
      'Wer er ist: kein Wesen. Zweitausendeinhundertvierzehn Menschen, die am Tag der Schwarzen Sonne auf dem Vorplatz standen, um die Verfinsterung zu sehen – Glaser, Bäcker, Wachen mit ihren Familien, die Waisen vom Färberhof, die Kantorei. Sie standen der Schwelle am nächsten, als sie riss.',
      'Was geschah: Hinter ihnen setzte sich die ganze Stadt in Bewegung, zur selben Tür. Die vorderen Reihen konnten nicht weiter und nicht zurück. Siebenhundert Jahre Druck von hinten machen aus Menschen eine Masse und aus einer Masse etwas, das aufsteht.',
      'Was er bewacht: nichts. Er steht nicht vor dem Siegel. Er steht vor dem Palast, weil er dorthin wollte. Wer in den Sonnenhof will, muss an ihm vorbei, so wie in Auren jeder an jemandem vorbeimuss, der vor ihm ansteht.',
      'Wie er kämpft: wie eine Menge kämpft. Breit, schwer, ohne Kopf. Die beiden Lichter in seinen Schultern sind Sonnenglaslaternen der Glaserzunft; sie brennen noch. Fällt er zur Hälfte, schiebt er sich wieder zusammen. Fallen beide Hälften rasch, gehen die Einzelnen auseinander – und stellen sich wieder an.',
      'Besonderheit: Solange er kämpft, schweigt der Chor. Es ist die einzige Stille in Auren. Liora sagt dazu nur: „Sie stehen so eng. Da ist kein Platz für Stimmen.“',
      'Was man nach dem Kampf versteht: Die Stadt selbst ist aufgestanden. Sie wusste nur nicht, wohin.',
    ),
  },
  {
    id: 'lore_boss_nharos',
    title: 'Akte: Nharos, der Verschlinger',
    category: 'bossakte',
    region: 'finsternis',
    order: 22,
    text: p(
      'Richtig: Nha-Ros, der heimholt. Siegel des Herzens, Sonnenhof von Auren.',
      'Was die Chronik sagt: „Vor siebenhundert Jahren brach Nharos, der Verschlinger, aus der Tiefe unter Elarion hervor und fraß die Sonne an einem einzigen Nachmittag.“ (Chronik der Zuflucht, alte Fassung. Die Berichtigung liegt bei.)',
      'Was er ist: die Schwelle. Der Durchgang, durch den die Toten die Welt verlassen. Kein Ungeheuer, kein Gott, kein Wille – bis zum Tag der Schwarzen Sonne. Seitdem stecken in ihm alle, die an jenem Nachmittag unterwegs waren, und alle, die seither in der Finsternis gegangen sind. Aus ihren Stimmen ist eine geworden. Sie sagt „wir“.',
      'Woher der Name kommt: Die Altwesen nannten das Tor im Grund Nha-Ros. Merek Tholen las „ros“ als „reißen“, weil es dringlicher klang. So wurde aus dem Heimholer der Verschlinger. Ein Übersetzungsfehler, der siebenhundert Jahre gehalten hat.',
      'Was er will: dass es aufhört. Er kennt nur einen Weg: die Grenze ganz auflösen. Wo keine Schwelle ist, bleibt niemand an ihr hängen.',
      'Wie er kämpft: zuerst, wie die Legende es verlangt – brüllend, groß, ein Maul aus Gebein. Dann als das, was er ist: Gesichter, Hände, sieben Ketten. Dann mit dem, was euch zusammenhält. Am Ende kämpft er nicht mehr. Er ist eine Tür, und jemand muss sie halten.',
      'Was er nie getan hat: gelogen. Jede seiner Zeilen war eine Bitte. „Macht auf.“ – „Wir sind so viele.“ – „Lasst uns nicht hier.“',
    ),
  },
  {
    id: 'lore_ng_fi_01',
    title: 'Der Bäcker von Auren',
    category: 'erinnerung',
    region: 'finsternis',
    order: 30,
    ngPlus: true,
    unlockFlag: 'ngplus_unlocked',
    text: p(
      'Aus dem Gedächtnis der Schwelle. Eine Stimme unter vielen, die sich einen Augenblick lang allein erinnert.',
      'Ich knete. Das ist das Letzte, was meine Hände wussten, also tun sie es. Falten, drücken, drehen. Zwölf. Dann von vorn.',
      'Mein Leib steht in der Backstube. Ich bin nicht in ihm. Ich bin hier, bei den anderen, und von hier aus sehe ich ihn wie ein Brot, das zu lange im Ofen war: Die Form stimmt noch.',
      'Frau Wiltrud steht an der Ecke Zinngasse. Der Seiler Ohm vor dem Richtstuhl. Die Spatzen, denen ich den Rand gegeben habe, sind längst durch. Tiere sehen sich nicht um.',
      'Einmal kamen zwei durch meine Backstube. Lebendig, halb. Sie nahmen mir das Blech aus den Händen, vorsichtig, wie man einem Schlafenden das Buch aus der Hand nimmt. Ich habe es losgelassen. Ich hatte vergessen, dass man das darf.',
      'Seitdem stehe ich mit leeren Händen. Es ist leichter. Es ist nicht gut. Aber es ist leichter.',
      'Wenn ihr wieder hier seid – und ihr seid wieder hier, sonst würde ich mich nicht so deutlich erinnern –, dann sagt dem Mädchen mit der Laterne, dass der Rand im Fenster liegt. Er liegt da noch. Ich habe ihn nie weggenommen. Man weiß ja nie.',
    ),
  },
  {
    id: 'lore_ng_fi_02',
    title: 'Zwei am Saum',
    category: 'erinnerung',
    region: 'finsternis',
    order: 31,
    ngPlus: true,
    unlockFlag: 'ngplus_unlocked',
    text: p(
      'Aus dem Gedächtnis der Schwelle. Fünf Stimmen, die noch nicht lange „wir“ sagen.',
      'Wir waren sieben in der Zollstation, jeder für sich, wie Saumgänger eben arbeiten. Der Rand kam. Wir liefen. Wir kamen nicht weit.',
      'Dann lagen wir da, alle sieben, und es war nicht kalt, nur still. Von der Schwelle her zog es, freundlich, wie es immer gezogen hat. Fünf von uns ließen sich ziehen. Wir sahen uns nicht um. Wir kamen trotzdem nicht durch. Die Tür klemmt seit siebenhundert Jahren; wer jetzt kommt, bleibt hängen wie die anderen. Jetzt sind wir die anderen.',
      'Zwei von uns sahen sich nicht um, weil sie einander ansahen. Eine Hand hatte die andere. Wir dachten: Die kommen gleich nach.',
      'Sie kamen nicht. Eine Frau mit Narben hob sie auf, beide zugleich, trug sie fort, fluchte bei jedem Schritt und zählte die Schritte. An uns ging sie vorbei. Sie sah uns an. Wir glauben, sie hat es nicht vergessen.',
      'Wir sind ihr nicht böse. Wir sind niemandem böse. Wir hätten nur gern gewusst, wie es ist, wenn man getragen wird.',
      'Ihr wisst es. Erzählt es uns, wenn ihr kommt. Wir hören zu.',
    ),
  },
];

DB.lore.addAll(defs);
