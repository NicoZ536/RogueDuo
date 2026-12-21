/**
 * Flüsterwald dialogs played inside the region: story-beat dialogs (dlg_sb_fw_*), the warden exchanges
 * (dlg_mb_*), the boss pre-fight dialog with its NG+ branch and decision D1 (dlg_dec_wald) with one continuation
 * per option (STORY_BIBLE §5 Kapitel I, §6 D1, §7.4).
 *
 * Voices: Urdan never says "ich" (only "der Wald" / "dies alte Holz") and calls the players "Zweiherz";
 * the Laternenkind never says "tot"/"sterben" and says "du und du"; the Chor gets at most one line per dialog.
 */
import { DB } from '../../../registry';
import { CHOR, DORNENKOENIGIN, EMMERICH, LK, NARRATOR, P1, P2, RITTER, URDAN, dialog, l } from './helpers';

// ── fw_exp1 beats ────────────────────────────────────────────────────────────

/** sb_fw_1 – first meeting with the Laternenkind. She does not react to Ilm's name. */
const sb1 = dialog('dlg_sb_fw_1', [
  l(LK, 'Du und du. Gut. Allein hört man sie zu laut.'),
  l(P1, 'Wer bist du?'),
  l(LK, 'Jemand mit einer Laterne. Das reicht hier meistens.'),
  l(LK, 'Wer hat euch geschickt?'),
  l(P2, 'Ilm. Vom Tor der Zuflucht.'),
  l(LK, 'Kommt. Der Weg ist dort. Bleibt nah am Licht – und nah beieinander.'),
  l(LK, 'Die Blätter reden. Hört nicht zu genau hin. Sie meinen nicht euch.'),
]);

/** sb_fw_2 – the mural of the Seven; seed S1 (one face scratched out). She stays outside. */
const sb2 = dialog('dlg_sb_fw_2', [
  l(LK, 'Da drin ist ein Bild. Ich warte hier draußen.'),
  l(P1, 'Warum?'),
  l(LK, 'Ich kenne es schon. Es erzählt es so, wie man es gern hört.'),
  l(P2, 'Einem fehlt das Gesicht.'),
  l(LK, 'Ja. Schon lange.'),
  l(LK, 'Kommt heraus, wenn ihr fertig seid. Ich warte.'),
]);

// ── fw_exp2 beats ────────────────────────────────────────────────────────────

/** sb_fw_3 – Emmerich proclaims the ban-forest decree; first mention of the word "Zügelung". */
const sb3 = dialog(
  'dlg_sb_fw_3',
  [
    l(EMMERICH, 'Höret! Im Namen Oswins des Vierten, König von Elarion, Herr über Hain und Haus!'),
    l(EMMERICH, 'Der Bannwald von Lindholm ist geschlossen. Kein Jäger, kein Holzknecht, kein Pilger betritt den Hain.'),
    l(EMMERICH, 'So bleibt es, bis die Zügelung vollbracht ist. Gegeben zu Auren, im Frühjahr des Jahres zwölfhundertvierundachtzig.'),
    l(EMMERICH, 'Wer dem Erlass zuwiderhandelt, verantwortet sich vor dem Hochrichter der Krone.'),
    l(P1, 'Was ist die Zügelung?'),
    l(EMMERICH, 'Höret! Was die Krone beschlossen hat, wird verkündet. Nicht erklärt.'),
  ],
  {
    choices: [
      { text: 'Wer hört dir hier noch zu?', next: 'dlg_sb_fw_3_a' },
      { text: 'Ihn rufen lassen und weitergehen.' },
    ],
  },
);

const sb3a = dialog('dlg_sb_fw_3_a', [
  l(EMMERICH, 'Höret, ihr Bänke von Lindholm! Höret, ihr Hirsche, ihr Laub, ihr Mauern!'),
  l(EMMERICH, 'Der Herold ruft, und das Reich hört. So ist es Brauch. So bleibt es.'),
  l(LK, 'Lasst ihn rufen. Es ist das Einzige, was ihm geblieben ist.'),
]);

/** sb_fw_4 – the abandoned camp of the ninth pair; seed S3 as a memory echo. */
const sb4 = dialog('dlg_sb_fw_4', [
  l(LK, 'Zwei Schlafrollen. Ein Ring.'),
  l(NARRATOR, 'Über der kalten Asche hängt eine Erinnerung, dünn wie Rauch. Zwei Stimmen am Feuer.'),
  l(NARRATOR, 'Eine Frau, halb im Schlaf: „Ilm sagt, wir sind die Ersten, die es wagen.“'),
  l(NARRATOR, 'Ein Mann lacht leise: „Dann machen wir es ordentlich. Für die Nächsten.“'),
  l(P2, 'Das hat er uns auch gesagt.'),
  l(P1, 'Wo sind die beiden jetzt?'),
  l(LK, 'Weiter. Alle gehen irgendwann weiter. Manche kommen nur nicht an.'),
  l(LK, 'Nehmt das Buch mit. Jemand sollte es bis zum Ende lesen.'),
]);

// ── fw_exp3 beats ────────────────────────────────────────────────────────────

/** sb_fw_5 – the whispering becomes a chorus; memory echo: the archivist talks Urdan into "healing". */
const sb5 = dialog('dlg_sb_fw_5', [
  l(CHOR, 'Macht auf. Wir sind so viele.'),
  l(P1, 'Wer spricht da?'),
  l(LK, 'Die Blätter. Und was in den Blättern hängt.'),
  l(LK, 'Weiter gehe ich nicht. Er kennt mich. Es würde ihm wehtun.'),
  l(NARRATOR, 'Im Holz des Vorraums eine Erinnerung, älter als der Weg hierher. Zwei Stimmen am Stamm.'),
  l(URDAN, 'Das Tor im Grund ist nicht krank, Gelehrter. Es nimmt, was gehen will. So war es immer.', 'solemn'),
  l(NARRATOR, 'Die andere Stimme spricht freundlich und schnell, wie man mit Kranken spricht.'),
  l(NARRATOR, '„Es ist krank, Ältester. Wir wollen es heilen. Dafür brauchen wir nur die Zustimmung des Landes.“'),
  l(URDAN, 'Heilen. Ein gutes Wort. Der Wald hat lange keines gehört.', 'solemn'),
  l(URDAN, 'Dann heilt. Der Wald sagt Ja.', 'solemn'),
  l(LK, 'Geht. Ich bleibe hier. Warten kann ich.'),
]);

/** sb_fw_6 – after the fight, in the seal chamber. Branch `wald` (both flags covered). */
const sb6 = dialog(
  'dlg_sb_fw_6',
  [
    l(LK, 'Jetzt kann ich herein. Er sieht nicht mehr hin.'),
    l(LK, 'Hört ihr? Sie flüstern noch.'),
  ],
  {
    choices: [
      { text: 'Der Same liegt warm in der Hand.', requiresFlag: 'decision_wald_welken', next: 'dlg_sb_fw_6_a', reward: { lore: ['lore_fw_09'] } },
      { text: 'Im Stamm glimmt das Herzholz.', requiresFlag: 'decision_wald_bewahren', next: 'dlg_sb_fw_6_b', reward: { lore: ['lore_fw_09'] } },
    ],
  },
);

const LK_AUFGEHALTEN = 'Er hat sie nicht eingesperrt. Er hat sie aufgehalten. Das ist ein Unterschied, den ihr noch brauchen werdet.';

const sb6a = dialog('dlg_sb_fw_6_a', [
  l(LK, 'Ein Same. Das Letzte, was er hatte. Er hat es euch gegeben, nicht dem Wald.'),
  l(LK, 'Tragt ihn vorsichtig. Irgendwo muss etwas anfangen dürfen.'),
  l(P1, 'Wer flüstert da?'),
  l(LK, LK_AUFGEHALTEN),
  l(LK, 'Ich warte draußen. Was jetzt kommt, macht ihr zu zweit.'),
]);

const sb6b = dialog('dlg_sb_fw_6_b', [
  l(LK, 'Das Herzholz glimmt. Es wird lange glimmen. Hier dauert alles lange.'),
  l(LK, 'Der Wald flüstert weiter. Ihr habt es so gewollt. Das ist nicht falsch. Es ist nur laut.'),
  l(P1, 'Wer flüstert da?'),
  l(LK, LK_AUFGEHALTEN),
  l(LK, 'Ich warte draußen. Was jetzt kommt, macht ihr zu zweit.'),
]);

// ── Seal wardens ─────────────────────────────────────────────────────────────

/** fw_exp1 finale – Urdan's first sapling protects her father. */
const mbDornen = dialog('dlg_mb_dornenkoenigin', [
  l(DORNENKOENIGIN, 'Ihr tretet laut auf, ihr zwei. Der Wald hört jeden Schritt.'),
  l(DORNENKOENIGIN, 'Vater schläft schlecht. Geht leise oder gar nicht.'),
  l(P1, 'Wir müssen zum Herzbaum.'),
  l(DORNENKOENIGIN, 'Das haben andere auch gesagt. Die Dornen haben sich jeden gemerkt.'),
  l(DORNENKOENIGIN, 'Dann eben nicht leise.', 'sad'),
]);

/** fw_exp2 finale – Aldwin reads his watch order, haltingly. Seed for S4. */
const mbRitter = dialog('dlg_mb_hohler_ritter', [
  l(RITTER, 'Halt. Im Namen … im Namen der Krone.'),
  l(RITTER, 'Befehl an Aldwin, Ritter der Kronwache. Kein Mensch betritt den Hain von Lindholm.'),
  l(RITTER, 'Kein Mensch. Bis … bis zur Ablösung.'),
  l(RITTER, 'Seid ihr … die Ablösung?'),
  l(P2, 'Nein.'),
  l(RITTER, 'Nein. Natürlich nicht.', 'sad'),
  l(RITTER, 'Dann gilt der Befehl.'),
]);

// ── Boss: Urdan ──────────────────────────────────────────────────────────────

/** Pre-fight dialog; seed S2 ("Schwelle" stays unexplained). Ends with the NG+ branch (STORY_BIBLE §7.4). */
const bossPre = dialog(
  'dlg_boss_waldhueter_pre',
  [
    l(URDAN, 'Zweiherz.'),
    l(URDAN, 'Ihr riecht nach der Schwelle, Zweiherz. Der Wald kennt den Geruch. Er hat ihn siebenhundert Herbste lang nicht loswerden dürfen.'),
    l(P1, 'Wir sind wegen des Siegels hier.'),
    l(URDAN, 'Siegel. So nennen es die Kurzlebigen. Der Wald nennt es: festhalten.'),
    l(URDAN, 'Und was ihr den Verschlinger nennt, hatte einmal einen anderen Namen. Der Wald hat ihn nicht vergessen. Nur ihr.'),
    l(URDAN, 'Dies alte Holz hält einen Riss zu, seit die Sonne stehen blieb. In jedem Blatt hängt eine Stimme. Der Wald hört sie alle.'),
    l(URDAN, 'Ihr wollt, dass das Knarren aufhört. Der Wald will es auch.'),
    l(URDAN, 'Aber Holz gibt nicht nach, weil man es bittet. Kommt, Zweiherz. Der Wald ist müde. Er wehrt sich trotzdem.'),
  ],
  {
    choices: [{ text: 'Wir kennen dich.', requiresFlag: 'ngplus_unlocked', next: 'dlg_boss_waldhueter_pre_ng' }],
  },
);

const bossPreNg = dialog('dlg_boss_waldhueter_pre_ng', [
  l(URDAN, 'Zweiherz. Der Wald hat von euch geträumt.'),
  l(URDAN, 'Ein Traum, in dem ihr schon einmal hier standet. Und das alte Holz trotzdem fallen musste.'),
  l(URDAN, 'Dann noch einmal. Langsam diesmal. Der Wald möchte es sehen.'),
]);

/** D1 – played inside cs_boss_waldhueter_death. Each option sets its own flag; the Geleit option sets key_geleit. */
const decWald = dialog(
  'dlg_dec_wald',
  [
    l(URDAN, 'Hört. Das Knarren hört auf.'),
    l(URDAN, 'Siebenhundert Herbste hat in diesem Wald nichts welken dürfen. Kein Blatt. Kein Hirsch. Kein Freund.'),
    l(URDAN, 'Das ist kein Leben, Zweiherz. Das ist ein Atem, den man anhält.'),
    l(URDAN, 'Schließt ihr gleich den Riss, wird er wiegen. Der Wald weiß, wie viel. Ihr lernt es noch.'),
    l(URDAN, 'Lasst den Wald welken.', 'solemn'),
    l(URDAN, 'Oder bewahrt ihn. Dann flüstert er weiter, wie er geflüstert hat. Dies alte Holz nimmt es euch nicht übel. Dafür ist es zu müde.'),
  ],
  {
    choices: [
      {
        text: 'Der Wald darf gehen.',
        setFlags: ['decision_wald_welken', 'key_geleit'],
        reward: { cosmetics: ['cos_fw_herbstlaub'] },
        consequence: 'Der Wald wird welken. Etwas Neues darf wachsen.',
        next: 'dlg_dec_wald_welken',
      },
      {
        text: 'Wir bewahren ihn.',
        setFlags: ['decision_wald_bewahren'],
        reward: {
          items: [{ rarity: 'legendary', kind: 'artifact', artifact: 'art_siegelsplitter' }],
          materials: { mat_fw_fluesterholz: 6 },
        },
        consequence: 'Der Wald bleibt, wie er ist – und flüstert weiter.',
        next: 'dlg_dec_wald_bewahren',
      },
    ],
  },
);

const decWelken = dialog('dlg_dec_wald_welken', [
  l(URDAN, 'Gut.'),
  l(URDAN, 'Dann nehmt dies. Ein Same. Der letzte. Der Wald hat ihn lange zurückgehalten.'),
  l(URDAN, 'Pflanzt ihn, wo Licht und Schatten aneinanderstoßen. Er wird sich an alles erinnern. Verzeiht ihm das.'),
  l(URDAN, 'Es wird Herbst, Zweiherz. Endlich.', 'whisper'),
]);

const decBewahren = dialog('dlg_dec_wald_bewahren', [
  l(URDAN, 'So sei es. Das Holz hält.'),
  l(URDAN, 'Nehmt den Splitter. Er stammt vom Herzen des Stammes. Er wird nicht welken. Nichts von hier welkt.'),
  l(URDAN, 'Und wenn der Wald euch nachts ruft, Zweiherz – hört nicht zu genau hin.', 'whisper'),
]);

DB.dialogs.addAll([sb1, sb2, sb3, sb3a, sb4, sb5, sb6, sb6a, sb6b, mbDornen, mbRitter, bossPre, bossPreNg, decWald, decWelken, decBewahren]);
