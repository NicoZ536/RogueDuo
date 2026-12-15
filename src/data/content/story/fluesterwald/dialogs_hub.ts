/**
 * Flüsterwald dialogs in the hub (Die Letzte Zuflucht): Ilm's briefing for chapter I, the seven one-time
 * reactions to the finished chapter (dlg_<npc>_nach_fw, STORY_BIBLE §4.1 "Bogen"), the Schössling's growth
 * dialogs (§4.2, §8) and the turn-in dialogs of this package's quests.
 *
 * Turn-in dialogs (QuestDef.completeDialog) that are additions to the bible's id list:
 *   dlg_ilm_fw_bericht_1 (mq_fw_1), dlg_ilm_fw_bericht_2 (mq_fw_2), dlg_selma_tagebuch (sq_fw_tagebuch),
 *   dlg_fenn_aldwin_helm (sq_fw_aldwins_abloesung).
 */
import { DB } from '../../../registry';
import { BRANNOK, FENN, ILM, ORRIN, P1, P2, REVA, SCHOESSLING, SELMA, YSOLDE, dialog, l } from './helpers';

// ── Ilm: briefing and reports ────────────────────────────────────────────────

/** Briefing for chapter I; hands over the two soul sparks "aus dem Torfeuer". */
const ilmAuftrag = dialog('dlg_ilm_auftrag_fw', [
  l(ILM, 'Kommt näher, meine Gebundenen. Ans Feuer. Es brennt kalt, ich weiß.'),
  l(ILM, 'Das erste Siegel liegt im Flüsterwald. Unter einem Baum, der älter ist als jede Krone.'),
  l(ILM, 'Es gibt nach. Der Wald flüstert schon bis über den Saum. Noch hört man es nur, wenn der Wind steht.'),
  l(P1, 'Was sollen wir dort tun?'),
  l(ILM, 'Hinein. Bis zum Herzbaum. Und herausfinden, warum es nachgibt.'),
  l(ILM, 'Nehmt das. Zwei Funken aus dem Torfeuer. Fällt einer von euch, holt der andere ihn damit zurück.'),
  l(ILM, 'Mehr kann ich euch nicht mitgeben. Noch nicht.'),
  l(ILM, 'Und haltet einander. Was auch geschieht – lasst nicht los.'),
  l(P2, 'Zusammen.'),
]);

/** Turn-in of mq_fw_1. Ilm does not react to the Laternenkind – he changes the subject. */
const ilmBericht1 = dialog('dlg_ilm_fw_bericht_1', [
  l(ILM, 'Ihr seid zurück. Beide. Gut.'),
  l(ILM, 'Die Dornen haben sich geöffnet. Dann lässt der Wald euch ein. Das tut er nicht für jeden.'),
  l(P1, 'Ein Kind hat uns geführt. Mit einer Laterne.'),
  l(ILM, 'Ruht euch aus. Der nächste Weg führt tiefer, unter die Wurzeln.'),
  l(ILM, 'Dort liegt Lindholm. Ein Jagdschloss der Krone. Was davon übrig ist.'),
  l(ILM, 'Noch hält es.'),
]);

/** Turn-in of mq_fw_2. Ilm leaves out; he does not lie. */
const ilmBericht2 = dialog('dlg_ilm_fw_bericht_2', [
  l(ILM, 'Ein Ritter, der auf seine Ablösung wartet. Ja. Davon gibt es viele, dort draußen.'),
  l(P2, 'Wir fanden ein Lager. Zwei Schlafrollen.'),
  l(ILM, 'Saumgänger. Manche gehen tiefer hinein, als gut für sie ist.'),
  l(ILM, 'Ihr kommt zurück. Das ist der Unterschied.'),
  l(ILM, 'Als Nächstes der Herzbaum. Ruht euch aus, meine Gebundenen. Noch ist Zeit.'),
]);

// ── Chapter reactions (seal_1_restored, not seal_2_restored) ─────────────────

/** Brannok finds root fibres in the steel and says only "Hält." */
const brannok = dialog('dlg_brannok_nach_fw', [
  l(BRANNOK, 'Hm. Zeigt her.'),
  l(BRANNOK, 'Da. In der Schneide. Fasern.'),
  l(P1, 'Vom Wald?'),
  l(BRANNOK, 'Wurzeln. Im Stahl. Wachsen rein, als wär’s Erde.'),
  l(BRANNOK, 'Dreißig Jahre Klingen aus dem Saum. So was nicht.'),
  l(BRANNOK, 'Hm.'),
  l(BRANNOK, 'Hält.'),
]);

/** Ysolde: the root sap does not act on the players as it should. */
const ysolde = dialog('dlg_ysolde_nach_fw', [
  l(YSOLDE, 'Setzt euch. Ich habe aus dem Flüsterwald etwas destilliert. Wurzelsaft. Schließt einen Schnitt in einer Viertelstunde.'),
  l(YSOLDE, 'An mir getestet. Am Daumen. Fragt nicht.'),
  l(YSOLDE, 'Ein Tropfen auf den Kratzer. – So.'),
  l(YSOLDE, 'Nichts.'),
  l(YSOLDE, 'Er perlt ab. Als gäbe es da keine Wunde, die er schließen müsste.'),
  l(P2, 'Ist das schlecht?'),
  l(YSOLDE, 'Es ist ein Befund. Ob gut oder schlecht, entscheidet man später.'),
  l(YSOLDE, 'Interessant. Notiert.'),
]);

/** Orrin wants a splinter of the Herzbaum. Branch `wald`: the players carry the seal splinter or nothing. */
const orrin = dialog(
  'dlg_orrin_nach_fw',
  [
    l(ORRIN, 'Da sind sie ja! Und? Habt ihr dem alten Orrin etwas mitgebracht? Vom Herzbaum?'),
    l(ORRIN, 'Nur ein Splitterchen. So groß wie ein Fingernagel. Sagen wir … fünf gute Winter. Unter uns: sechs.'),
  ],
  {
    choices: [
      { text: 'Den Splitter vom Herzholz zeigen.', requiresFlag: 'decision_wald_bewahren', next: 'dlg_orrin_nach_fw_a' },
      { text: 'Mit leeren Händen dastehen.', requiresFlag: 'decision_wald_welken', next: 'dlg_orrin_nach_fw_b' },
    ],
  },
);

const orrinA = dialog('dlg_orrin_nach_fw_a', [
  l(ORRIN, 'Oh. Oh, du Schöne.'),
  l(ORRIN, 'Nein – nicht näher. Haltet ihn da. Genau da.'),
  l(ORRIN, 'Hört ihr das nicht? Der summt. Der summt wie …', 'whisper'),
  l(ORRIN, 'Steckt ihn weg. Bitte. Den kauf ich nicht. Den will ich nicht mal im Haus haben.'),
  l(ORRIN, 'Das hab ich in vierzig Jahren nicht gesagt. Merkt euch den Tag.'),
]);

const orrinB = dialog('dlg_orrin_nach_fw_b', [
  l(ORRIN, 'Nichts? Gar nichts? Ihr wart am ältesten Holz der Welt, und …'),
  l(ORRIN, 'Na. Ehrlich seid ihr. Das ist auch etwas wert. Weniger. Aber etwas.'),
  l(ORRIN, 'Hörst du, Kleine? Nichts haben sie mitgebracht. Nicht weinen.'),
  l(P1, 'Er wollte welken. Wir haben ihn gelassen.'),
  l(ORRIN, 'Gelassen. Hm. Das Wort hört man selten in meinem Gewerbe.'),
]);

/** Selma enters the mural into the chronicle and stumbles over the scratched-out face. */
const selma = dialog('dlg_selma_nach_fw', [
  l(SELMA, 'Das Wandbild der Sieben. Lindholm, Ostflügel. Man hat es eingetragen: Chronik, Seite dreiundvierzig.'),
  l(SELMA, 'Sieben Gestalten, sieben Ketten, die schwarze Sonne. So weit stimmt es mit der dritten Abschrift überein.'),
  l(SELMA, 'Nur eines nicht. Ihr sagt, ein Gesicht sei herausgekratzt.'),
  l(P1, 'Mit einer Klinge. Sorgfältig.'),
  l(SELMA, 'Sorgfältig. Ja. Das ist das Wort, das einen stört.'),
  l(SELMA, 'Verwitterung ist nicht sorgfältig. Plünderer sind es auch nicht.'),
  l(SELMA, 'Welches Gesicht?'),
  l(P2, 'Das der Sonne am nächsten.'),
  l(SELMA, 'Nach der dritten Abschrift steht dort Ilmar der Standhafte.'),
  l(SELMA, 'Man wird das prüfen.'),
]);

/** Reva: "Ihr lebt. Gut. Nochmal." */
const reva = dialog('dlg_reva_nach_fw', [
  l(REVA, 'Paar. Her zu mir.'),
  l(REVA, 'Arme hoch. Drehen. – Kein Blut. Ein paar Kratzer. Der Wald war nicht gnädig. Ihr wart schnell.'),
  l(REVA, 'Der Ritter im Hain. Hat er salutiert, bevor er zuschlug?'),
  l(P1, 'Einmal.'),
  l(REVA, 'Alte Kronwache. Die schlagen sauber.'),
  l(REVA, 'Habt ihr einander gedeckt? Beide Seiten?'),
  l(P2, 'Meistens.'),
  l(REVA, '„Meistens“ reicht genau einmal nicht.'),
  l(REVA, 'Ihr lebt. Gut.'),
  l(REVA, 'Nochmal.'),
]);

/** Ilm counts (S9: "getragen", never "wiederhergestellt"). Branch `wald`: seed or splinter. */
const ilm = dialog(
  'dlg_ilm_nach_fw',
  [
    l(ILM, 'Kommt her. Lasst euch ansehen.'),
    l(ILM, 'Eins. Noch sechs.'),
    l(ILM, 'Ihr steht anders als vorher. Beide. Als trüget ihr etwas auf der Schulter.'),
    l(P1, 'Es ist schwer geworden.'),
    l(ILM, 'Ja. Das gehört dazu. Man gewöhnt sich daran.'),
    l(ILM, 'Der Hüter ist gefallen. Er war sehr alt. Älter als alles, was je aufgeschrieben wurde.'),
  ],
  {
    choices: [
      { text: 'Den Samen zeigen.', requiresFlag: 'decision_wald_welken', next: 'dlg_ilm_nach_fw_a' },
      { text: 'Den Splitter zeigen.', requiresFlag: 'decision_wald_bewahren', next: 'dlg_ilm_nach_fw_b' },
    ],
  },
);

const ilmA = dialog('dlg_ilm_nach_fw_a', [
  l(ILM, 'Ein Same von ihm.'),
  l(ILM, 'Pflanzt ihn hier im Torhof, wenn ihr wollt. Halb Licht, halb Schatten. Hier wächst wenig.'),
  l(ILM, 'Vielleicht wächst das.'),
  l(ILM, 'Ruht jetzt. Das erste Siegel ist getragen. Noch hält es.'),
]);

const ilmB = dialog('dlg_ilm_nach_fw_b', [
  l(ILM, 'Ein Splitter vom Herzholz.'),
  l(ILM, 'Gebt gut darauf acht. Er stammt von etwas, das sehr lange festgehalten hat.'),
  l(ILM, 'Ruht jetzt. Das erste Siegel ist getragen. Noch hält es.'),
]);

/** Fenn's first stanza – too smooth. He starts the second page. */
const fenn = dialog('dlg_fenn_nach_fw', [
  l(FENN, 'Ihr seid zurück! Wartet – nicht weggehen. Ich habe etwas geschrieben.'),
  l(FENN, 'Die erste Strophe. Für die Halle. Also – hört zu.'),
  l(FENN, '„Zwei zogen aus ins Flüsterholz, die Herzen fest, die Klingen stolz. Sie brachen, was den Hain bedroht, und trugen Licht in Waldes Not.“'),
  l(FENN, 'Also – nein. „Brachen, was den Hain bedroht.“ War das so?'),
  l(P1, 'Er wollte schlafen.'),
  l(FENN, 'Schlafen. Der Hüter.'),
  l(FENN, 'Darauf reimt sich nichts, was in ein Heldenlied passt.'),
  l(FENN, 'Ich lasse die Strophe so. Vorerst. Ilm sagt, Lieder sollen Mut machen.'),
  l(FENN, 'Aber das mit dem Schlafen schreibe ich auf. Auf eine andere Seite.'),
]);

// ── Der Schössling (only with decision_wald_welken; hub placement checks the flag) ──

const keim = dialog('dlg_schoessling_keim', [
  l(SCHOESSLING, 'Erde.'),
  l(P1, 'Mehr Erde?'),
  l(SCHOESSLING, '… Erde.'),
]);

const spross = dialog('dlg_schoessling_spross', [
  l(SCHOESSLING, 'Zweiherz. Da seid ihr.'),
  l(SCHOESSLING, 'Ich bin gewachsen. Eine Hand breit. Das Licht hier ist dünn.'),
  l(SCHOESSLING, 'Ich träume vom Wald. Vom alten. Dort war es laut.'),
  l(SCHOESSLING, 'Hier ist es leise. Leise ist gut.'),
  l(P2, 'Erinnerst du dich an ihn?'),
  l(SCHOESSLING, 'An alles. Ich weiß nur nicht, wohin damit.'),
]);

const baum = dialog('dlg_schoessling_baum', [
  l(SCHOESSLING, 'Zweiherz. Setzt euch in meinen Schatten. Ich habe jetzt einen.'),
  l(SCHOESSLING, 'Urdan hat mir ein Bild gelassen. Ein Tor im Grund. Die Toten des Waldes gehen hindurch, langsam, wie Laub auf einem Bach.'),
  l(SCHOESSLING, 'Damals hat niemand festgehalten. Es war nicht traurig. Es war Herbst.'),
  l(SCHOESSLING, 'Ihr tragt schwer. Das Holz in mir kennt dieses Gewicht.'),
  l(SCHOESSLING, 'Legt es ab, wenn ihr dürft. Nicht vorher.'),
]);

/** The land's consent to the Geleit (after Ilm's confession). */
const zeugnis = dialog('dlg_schoessling_zeugnis', [
  l(SCHOESSLING, 'Zweiherz. Kommt nah. Das hier ist nicht für die Mauern.'),
  l(SCHOESSLING, 'Der Mann am Tor hat gesprochen. Das Holz hat zugehört. Bis zum Ende.'),
  l(SCHOESSLING, 'Ihr sucht einen Weg, den der Wald früher kannte. Die Tür öffnen, nicht ketten.'),
  l(SCHOESSLING, 'Dafür braucht es die Zustimmung des Landes. Das Land hat schon einmal zugestimmt.'),
  l(SCHOESSLING, 'Urdan hat Ja gesagt, als man ihn belog. Ich sage Ja, weil man mich gefragt hat.', 'solemn'),
  l(P1, 'Danke.'),
  l(SCHOESSLING, 'Dankt nicht. Geht. Und wenn es so weit ist – lasst mich Schatten werfen.'),
]);

const schoesslingNg = dialog('dlg_schoessling_ng', [
  l(SCHOESSLING, 'Zweiherz.'),
  l(SCHOESSLING, 'Das Wort war schon einmal in meinem Mund. Es schmeckt nach Herbst.'),
  l(SCHOESSLING, 'Der Wald hat von euch geträumt. Jetzt träume ich mit.'),
  l(SCHOESSLING, 'Geht ruhig noch einmal. Das Holz erinnert sich für euch.'),
]);

// ── Quest turn-ins ───────────────────────────────────────────────────────────

/** sq_fw_tagebuch – Selma reads the last page; the chronicle knows no pair before the players. */
const selmaTagebuch = dialog('dlg_selma_tagebuch', [
  l(SELMA, 'Die letzte Seite. Danke. Man liest so etwas besser im Sitzen.'),
  l(SELMA, 'Tilda und Bero. Im Jahr sechshundertneunundsiebzig im Kreis erwacht. So steht es da, in ihrer Hand.'),
  l(SELMA, 'Die Chronik kennt kein Paar vor euch. Kein einziges.'),
  l(P2, 'Und jetzt?'),
  l(SELMA, 'Jetzt legt man es ab. Unter „ungeklärt“.'),
  l(SELMA, 'Das Fach ist voller, als einem lieb ist.'),
]);

/** sq_fw_aldwins_abloesung – the helmet in the trophy hall; Reva spoke the relief with the old watchword. */
const fennHelm = dialog('dlg_fenn_aldwin_helm', [
  l(FENN, 'Der Helm hängt. Dritte Nische links, auf Augenhöhe. Das Laub habe ich dringelassen.'),
  l(FENN, 'Reva war da. Sie hat vor ihm gestanden und die Parole gesagt: „Vollbracht. Ritter Aldwin, abgelöst.“'),
  l(FENN, 'Dann hat sie salutiert. Ich habe Reva noch nie salutieren sehen.'),
  l(P1, 'Was schreibst du darunter?'),
  l(FENN, '„Aldwin, Kronwache. Hielt seinen Posten.“ – Also – nein. Anders.'),
  l(FENN, '„Aldwin, Kronwache. Wurde abgelöst.“ Das stimmt. Das reicht.'),
]);

DB.dialogs.addAll([
  ilmAuftrag,
  ilmBericht1,
  ilmBericht2,
  brannok,
  ysolde,
  orrin,
  orrinA,
  orrinB,
  selma,
  reva,
  ilm,
  ilmA,
  ilmB,
  fenn,
  keim,
  spross,
  baum,
  zeugnis,
  schoesslingNg,
  selmaTagebuch,
  fennHelm,
]);
