/**
 * Story-beat dialogs of chapter VII (dlg_sb_fi_1 … _6 with their switch continuations) and the warden exchange
 * dlg_mb_seelenrichter. Flag switches follow bible §0.4: every branch choice carries requiresFlag and exactly one
 * of the mutually exclusive decision flags is always set, so exactly one branch is visible.
 */
import { DB } from '../../../registry';
import type { DialogDef } from '../../../types';
import {
  CHOR,
  EMMERICH,
  ILM,
  LIORA,
  MALGRATH,
  MAREN,
  MEREK,
  N,
  NHAROS,
  OSWIN,
  P1,
  P2,
  RICHTER,
  URDAN,
  YLVARA,
  branch,
  dialog,
} from './helpers';

const defs: DialogDef[] = [];

// ── sb_fi_1 – Die Stadt, die ansteht ─────────────────────────────────────────

defs.push(
  dialog(
    'dlg_sb_fi_1',
    [
      [LIORA, 'Das ist Bertil. Er backt für den Markt. Mir hat er immer den Rand gegeben, weil ich die Mitte nicht mochte.'],
      [LIORA, 'Er hört mich nicht. Er knetet. Das hat er an dem Tag gerade gemacht.'],
      [P1, 'Wohin stehen sie an?'],
      [LIORA, 'Zum Sonnenhof. Zur Tür. Sie waren alle schon unterwegs, als sie stehen blieben.'],
      [CHOR, 'Wir sind es. Ihr geht durch uns hindurch.'],
      [LIORA, 'Jetzt hört ihr sie ohne alles dazwischen. Kein Laub, kein Wasser, kein Sand.'],
      [LIORA, 'Geht um die Reihe herum, nicht hindurch. Wer herausgestoßen wird, verliert seinen Platz. Und sie warten schon so lange.'],
    ],
    {
      choices: [
        branch('Weiter an der Reihe entlang.', 'decision_herold_entlassen', 'dlg_sb_fi_1_a'),
        branch('Weiter an der Reihe entlang.', 'decision_herold_dienst', 'dlg_sb_fi_1_b'),
      ],
    },
  ),
  // Emmerich, released from service in chapter III, has joined the queue.
  dialog('dlg_sb_fi_1_a', [
    [N, 'Weiter vorn steht ein Mann im Wappenrock in der Reihe. Einen Heroldsstab trägt er nicht mehr.'],
    [EMMERICH, 'Ihr. – Ich stehe an. Niemand hat es befohlen.'],
    [EMMERICH, 'Es ist das Erste seit siebenhundert Jahren, das ich nicht verkünde. Es ist sehr still dabei.'],
    [LIORA, 'Du bist dran, wenn du dran bist, Emmerich. Wie alle anderen auch.'],
    [EMMERICH, 'Wie alle anderen. – Das ist gut. Das ist sehr gut.', 'whisper'],
  ]),
  // Emmerich serves the refuge instead.
  dialog('dlg_sb_fi_1_b', [
    [LIORA, 'Hier, an diesem Brunnen, hat an jedem Markttag einer gerufen. Den kennt ihr.'],
    [LIORA, 'Jetzt ruft er bei euch im Torhof. Das ist gut so. Irgendwo sollte noch jemand rufen.'],
  ]),
);

// ── sb_fi_2 – Das Buch des Richters (E3, first part) ─────────────────────────

defs.push(
  dialog('dlg_sb_fi_2', [
    [N, 'Das Sterberegister der Krone. Hunderte Bände in einer Kanzleischrift. Die letzten Seiten sind neuer als der Rest.'],
    [LIORA, 'Er hat weitergeschrieben. Der Richter.'],
    [LIORA, 'Wer am Saum geht, steht hier drin. Bis heute.'],
    [P2, 'Lies vor.'],
    [LIORA, 'Jahr siebenhundertdrei. Der Saum, westlich von Hohenwacht. Zwei, Hand in Hand.'],
    [LIORA, 'Vermerk: „Durchlass verweigert. Festgehalten.“'],
    [LIORA, 'Ihr seid an dem Tag gegangen. Er hat euch nur nicht durchgelassen.'],
    [P1, 'Ilm.'],
    [LIORA, 'Reva hat euch hereingetragen. Ihr wart schon fast drüben. Er hat euch am Tor aneinandergebunden, bevor ihr ganz gehen konntet.'],
    [LIORA, 'Ihr erinnert euch nicht. Das ist keine Schuld. Niemand erinnert sich an den letzten Atemzug.'],
    [CHOR, 'Ihr seid wie wir. Nur zu zweit.'],
    [LIORA, 'Blättert ruhig zurück. Ihr seid nicht die einzigen Zweien in diesem Buch.'],
  ]),
);

// ── sb_fi_3 – Die Nacht der Zügelung, von innen ──────────────────────────────

defs.push(
  dialog('dlg_sb_fi_3', [
    [LIORA, 'Ihr habt die Nacht zweimal gesehen. Einmal mit Vaters Augen. Einmal durch Sereths Stimme.'],
    [LIORA, 'Ich zeige sie euch von innen. Da war ich schon gegangen.'],
    [N, 'Kein Hof, keine Ketten. Ein Weg, hell genug, um ihn zu sehen, und weit genug, um nicht zu fragen, wohin.'],
    [LIORA, 'Es war nicht dunkel. Das erzählen alle falsch. Es war ein Weg, und ich war schon ein gutes Stück darauf.'],
    [LIORA, 'Dann ein Ruck. Als hätte mich jemand am Mantel gepackt.'],
    [LIORA, 'Nicht fest. Nur halb.'],
    [LIORA, 'Ich hab ihn durch die Kette gehört. Meister Ilm. Er hat gezählt, wie im Unterricht, wenn er nicht weiterwusste.'],
    [LIORA, 'Ich hab gesagt: Lass mich gehen. Und er hat es getan. Er hat immer getan, worum ich ihn bat.'],
    [P1, 'Und dann?'],
    [LIORA, 'Dann ist alles stehen geblieben. Der Weg auch. Ich hab mich festgehalten, weil auf einmal nichts mehr da war, wohin man gehen konnte.'],
  ]),
);

// ── sb_fi_4 – Am Saum (E3, second part; no decision flag) ────────────────────

defs.push(
  dialog(
    'dlg_sb_fi_4',
    [
      [LIORA, 'Ihr wisst jetzt, dass ihr gegangen seid. Ihr wisst nicht, wie.'],
      [LIORA, 'Im Spiegel habe ich es zugedeckt. Da wart ihr nicht bereit. Jetzt frage ich.'],
      [LIORA, 'Wollt ihr es sehen?'],
    ],
    {
      choices: [
        { text: 'Zeig es uns.', next: 'dlg_sb_fi_4_a', consequence: 'Ihr seht alles. Es dauert.' },
        { text: 'Wir wissen genug.', next: 'dlg_sb_fi_4_b', consequence: 'Nur das Ende.' },
      ],
    },
  ),
  dialog('dlg_sb_fi_4_a', [
    [N, 'Der Saum, im Jahr siebenhundertdrei. Der Boden geht nicht unter. Er rückt vor – eine Kante aus Schatten, schneller als ein Pferd.'],
    [N, 'Zwei laufen. Sie tragen Säcke voller Scherben aus einer Ruine, die es am nächsten Morgen nicht mehr gibt.'],
    [N, 'Einer stürzt. Der andere bleibt stehen, obwohl er hätte weiterlaufen können.'],
    [N, 'Die Kante holt sie ein. Eine Hand greift die andere. Mehr ist nicht zu sehen.'],
    [N, 'Dann Dunkel. Dann Schritte, die tragen. Dann ein kaltes, goldenes Feuer und eine Stimme ganz nah.'],
    [ILM, 'Haltet einander. Lasst nicht los.', 'whisper'],
    [LIORA, 'Das war das Erste, was er zu euch gesagt hat. Ihr hattet es schon getan, bevor er es sagte.'],
    [P2, 'Wir haben nicht losgelassen.'],
    [LIORA, 'Nein. Deshalb seid ihr hier. Und deshalb seid ihr nicht wie die anderen dreizehn.'],
  ]),
  dialog('dlg_sb_fi_4_b', [
    [LIORA, 'Gut. Dann nur das Ende.'],
    [ILM, 'Haltet einander. Lasst nicht los.', 'whisper'],
    [LIORA, 'Ihr hattet euch schon gehalten, bevor er es sagte. Das solltet ihr wissen. Mehr nicht.'],
  ]),
);

// ── sb_fi_5 – Die Schwelle (E3, third part) ──────────────────────────────────
// Two chained switches: first `lied` (D6, Nharos' tone), then `ilm` (D11, who stands at the seventh anchor).

defs.push(
  dialog(
    'dlg_sb_fi_5',
    [
      [N, 'Der siebte Anker. Daran sitzt ein Kind, die Laterne im Schoß, beide Hände um ein Kettenende, das nirgends befestigt ist.'],
      [LIORA, 'Du und du. Ihr seid zu früh.'],
      [LIORA, 'Nein – genau richtig. Ich bin nur müde.'],
      [NHAROS, 'Ihr seid da. Wir sehen euch.'],
      [NHAROS, 'Ihr nennt uns Verschlinger. Wir haben nie gegessen. Wir warten.'],
      [NHAROS, 'Nha-Ros. Sprecht es langsam.'],
      [NHAROS, 'Hört ihr, was fehlt? Das Reißen.'],
      [NHAROS, 'Der heimholt. – Holt uns heim.'],
      [P1, 'Wie?'],
      [LIORA, 'Das fragt er nicht nur euch. Das fragt er seit siebenhundert Jahren jeden, der hier vorbeikommt.'],
    ],
    {
      choices: [
        branch('Hört hin.', 'decision_lied_schweigen', 'dlg_sb_fi_5_a'),
        branch('Hört hin.', 'decision_lied_weitersingen', 'dlg_sb_fi_5_b'),
      ],
    },
  ),
  // D6 schweigen: Sereth was allowed to fall silent; the choir hears itself for the first time.
  dialog(
    'dlg_sb_fi_5_a',
    [
      [NHAROS, 'Die Sängerin schweigt. Ihr habt sie gelassen.'],
      [NHAROS, 'Seitdem hören wir uns selbst. Wir sind viele. Wir wussten nicht, wie viele.'],
      [LIORA, 'Ohne das Lied sind sie nur Leute. Leute, die warten.'],
    ],
    {
      choices: [
        branch('Sich umdrehen.', 'decision_ilm_vergeben', 'dlg_sb_fi_5_c'),
        branch('Sich umdrehen.', 'decision_ilm_verstossen', 'dlg_sb_fi_5_d'),
      ],
    },
  ),
  // D6 weitersingen: the players kept the binding song going – the choir is farther and harder.
  dialog(
    'dlg_sb_fi_5_b',
    [
      [NHAROS, 'Ihr habt weitergesungen. Wir haben es gehört. Bis hierher.'],
      [NHAROS, 'Das Lied, das uns bindet. Ihr kennt es jetzt. Ihr habt es nicht aufhören lassen.'],
      [LIORA, 'Sie sind weiter weg als sonst. Ihr habt sie leiser gemacht. Leiser heißt nicht weniger.'],
    ],
    {
      choices: [
        branch('Sich umdrehen.', 'decision_ilm_vergeben', 'dlg_sb_fi_5_c'),
        branch('Sich umdrehen.', 'decision_ilm_verstossen', 'dlg_sb_fi_5_d'),
      ],
    },
  ),
  // D11 vergeben: Ilm leaves the gate for the first time in seven hundred years.
  dialog('dlg_sb_fi_5_c', [
    [N, 'Hinter euch Schritte. Ilm kommt über den Hof. Das Tor der Zuflucht hat er seit siebenhundert Jahren nicht verlassen.'],
    [ILM, 'Ich bin zu spät. Ich war immer zu spät.'],
    [LIORA, 'Du bist gekommen. Das ist neu.'],
    [N, 'Er kniet sich neben sie und legt die Hände um das Kettenende, unter ihre.'],
    [ILM, 'Gib mir die Hälfte, Hoheit. Du hast lange genug allein gehalten.'],
    [LIORA, 'Meister Ilm. – Es ist schwer. Ich hab es dir nie gesagt.'],
  ]),
  // D11 verstoßen: the gate stays empty; Liora holds alone.
  dialog('dlg_sb_fi_5_d', [
    [N, 'Hinter euch bleibt der Hof leer. Niemand kommt.'],
    [LIORA, 'Er bleibt am Tor. Ihr habt es ihm gesagt. Es war richtig, dass es einer gesagt hat.'],
    [LIORA, 'Ich halte allein. Das kann ich. Ich übe seit siebenhundert Jahren.'],
  ]),
);

// ── sb_fi_6 – Vor der Wahl (after phase V, before D12) ───────────────────────
// Switches: Maren (D4 × D7), then an echo menu for every guiding decision (key_* sources).

const ECHO_MENU = 'dlg_sb_fi_6_e';

defs.push(
  dialog(
    'dlg_sb_fi_6',
    [
      [N, 'Die Tür steht. Nichts greift an. Es ist so still, dass man zwei Atemzüge hört, die denselben Takt haben.'],
      [LIORA, 'Wartet. Er wartet auch. Darin ist er geübt.'],
      [N, 'Am Fuß des siebten Ankers liegt ein gefalteter Brief mit dem Siegel des Hauses Elar. Er wurde nie geöffnet.'],
      [LIORA, 'Das ist Vaters Hand. Er hat ihn nie abgeschickt. Ich lag ja im Zimmer nebenan.'],
      [LIORA, 'Hebt ihn auf. Lest ihn später. Wenn ich ihn jetzt lese, halte ich wieder fest.'],
      [P2, 'Wir heben ihn auf.'],
    ],
    {
      choices: [
        // The letter is picked up here (lore_fi_13); both branches carry it so that it cannot be missed.
        { ...branch('Zum Rand des Hofs sehen.', 'decision_eis_tauen', 'dlg_sb_fi_6_a'), reward: { lore: ['lore_fi_13'] } },
        { ...branch('Nach Norden sehen.', 'decision_eis_bewahren', 'dlg_sb_fi_6_c'), reward: { lore: ['lore_fi_13'] } },
      ],
    },
  ),
  dialog(
    'dlg_sb_fi_6_a',
    [[N, 'Hinten, wo die Reihe der Anstehenden auf den Hof stößt, rührt sich etwas.']],
    {
      choices: [
        branch('Hinsehen.', 'decision_maren_verschweigen', 'dlg_sb_fi_6_b'),
        branch('Hinsehen.', 'decision_maren_verraten', 'dlg_sb_fi_6_d'),
      ],
    },
  ),
  // D4 tauen + D7 verschweigen: Maren came to watch.
  dialog(
    'dlg_sb_fi_6_b',
    [
      [N, 'Eine hagere Frau steht am Rand, eine Schulter steif. An ihrem Hals zwei Eisenringe an einer Schnur.'],
      [MAREN, 'Hört zu. Ich bin nicht hier, um zu helfen.'],
      [MAREN, 'Ich bin nur da, damit einer zusieht, der weiß, was es kostet.'],
      [MAREN, 'Joss ist gegangen. In meinen Armen. Warm war er nicht mehr.'],
      [MAREN, 'Aber er hat gezählt. Bis zwei.'],
      [P1, 'Bleib.'],
      [MAREN, 'Mach ich. Bis zum Schluss.'],
      [MAREN, 'Dann geh ich. Zu Fuß, wie wir gekommen sind.'],
    ],
    { choices: [{ text: 'Den Ketten lauschen.', next: ECHO_MENU }] },
  ),
  // D4 bewahren: Maren stayed with Joss' ice.
  dialog(
    'dlg_sb_fi_6_c',
    [
      [LIORA, 'Im Norden steht eine Frau vor einem Eis und wartet. Sie hat es sich ausgesucht.'],
      [LIORA, 'Lasst sie. Wer wartet, ist nicht verloren. Nur langsam.'],
    ],
    { choices: [{ text: 'Den Ketten lauschen.', next: ECHO_MENU }] },
  ),
  // D4 tauen + D7 verraten: a gap in the queue, nobody in it.
  dialog(
    'dlg_sb_fi_6_d',
    [
      [N, 'In der Reihe ist eine Lücke, eine Person breit. Niemand steht darin.'],
      [LIORA, 'Manche kommen nicht. Das ist auch eine Antwort. Ihr müsst sie nicht verstehen.'],
    ],
    { choices: [{ text: 'Den Ketten lauschen.', next: ECHO_MENU }] },
  ),
  // Echo menu: every guiding decision left a voice in its loosened chain.
  dialog(
    ECHO_MENU,
    [[N, 'Die sechs Ketten klingen nach. In manchen ist noch eine Stimme.']],
    {
      choices: [
        { text: 'Der Kette der Wurzel lauschen.', requiresFlag: 'decision_wald_welken', next: 'dlg_sb_fi_6_f' },
        { text: 'Der Kette der Glut lauschen.', requiresFlag: 'decision_glut_loeschen', next: 'dlg_sb_fi_6_g' },
        { text: 'Der Kette der Krone lauschen.', requiresFlag: 'decision_krone_wahrheit', next: 'dlg_sb_fi_6_h' },
        { text: 'Der Kette der Stille lauschen.', requiresFlag: 'decision_eis_tauen', next: 'dlg_sb_fi_6_i' },
        { text: 'Der Kette des Vergessens lauschen.', requiresFlag: 'decision_name_nennen', next: 'dlg_sb_fi_6_j' },
        { text: 'Der Kette des Wortes lauschen.', requiresFlag: 'decision_lied_schweigen', next: 'dlg_sb_fi_6_k' },
        { text: 'Wir sind bereit.', consequence: 'Die Wahl folgt.' },
      ],
    },
  ),
);

const BACK = [{ text: 'Weiter lauschen.', next: ECHO_MENU }];
defs.push(
  dialog('dlg_sb_fi_6_f', [[URDAN, 'Zweiherz. Der Wald welkt. Es ist ein guter Herbst.', 'solemn'], [URDAN, 'Das alte Holz hat lange darauf gewartet.', 'solemn']], { choices: BACK }),
  dialog('dlg_sb_fi_6_g', [[MALGRATH, 'Zählung beendet. Weggetreten, Rekruten. Ohne Nummer.', 'solemn']], { choices: BACK }),
  dialog('dlg_sb_fi_6_h', [[OSWIN, 'Sagt ihr, dass ich den Brief geschrieben habe. Nur das. Mehr verdiene ich nicht zu sagen.', 'sad']], { choices: BACK }),
  dialog('dlg_sb_fi_6_i', [[YLVARA, 'Es taut, ihr Tauenden. Ich höre Wasser. Es klingt wie Atem.', 'whisper']], { choices: BACK }),
  dialog('dlg_sb_fi_6_j', [[MEREK, 'Ich habe „reißen“ geschrieben. Es hieß „holen“.'], [MEREK, 'Streicht es für mich. Meine Hand ist … Sand.']], { choices: BACK }),
  dialog('dlg_sb_fi_6_k', [[N, 'Aus der sechsten Kette kommt kein Wort. Nur vier Töne, gesummt, heiser. Die ersten des Geleitlieds.']], { choices: BACK }),
);

// ── Seal warden: fi_mb_seelenrichter (finale of fi_exp1) ─────────────────────

defs.push(
  dialog('dlg_mb_seelenrichter', [
    [RICHTER, 'Vortreten. Beide. Das Gericht tagt.'],
    [RICHTER, 'Namen.'],
    [P2, 'Wozu?'],
    [RICHTER, 'Zur Ordnung. Ohne Namen kein Eintrag. Ohne Eintrag kein Gehen.'],
    [RICHTER, 'So hat es die Krone verfügt.'],
    [N, 'Er blättert. Die Feder aus Knochen hält inne.'],
    [RICHTER, 'Gleichgültig. Ihr steht bereits in meinem Buch.'],
    [RICHTER, 'Der Antrag auf Durchlass ist abgelehnt. Die Sitzung bleibt eröffnet. Sie bleibt immer eröffnet.'],
  ]),
);

DB.dialogs.addAll(defs);
