/**
 * Chapter VII dialogs outside the story beats: Ilm's briefing (dlg_ilm_auftrag_fi), the boss exchange with Nharos,
 * decision D12 (dlg_dec_schwelle), the four in-arena endings (dlg_ending_*) and two quest turn-in dialogs.
 *
 * Switch chains (bible §0.4) always use a neutral continue label so the visible button does not leak the flag.
 */
import { DB } from '../../../registry';
import type { DialogDef } from '../../../types';
import { BRANNOK, ILM, LIORA, N, NHAROS, P1, P2, REVA, branch, dialog } from './helpers';

const defs: DialogDef[] = [];

// ── Hub briefing: dlg_ilm_auftrag_fi (switch `ilm`, D11) ─────────────────────

defs.push(
  dialog(
    'dlg_ilm_auftrag_fi',
    [[N, 'Das Torfeuer brennt niedrig. Es flackert im Takt von zwei Atemzügen.']],
    {
      choices: [
        branch('Ans Tor treten.', 'decision_ilm_vergeben', 'dlg_ilm_auftrag_fi_a'),
        branch('Ans Tor treten.', 'decision_ilm_verstossen', 'dlg_ilm_auftrag_fi_b'),
      ],
    },
  ),
  // vergeben: he opens the gate and says he will follow.
  dialog('dlg_ilm_auftrag_fi_a', [
    [ILM, 'Ich habe nachgezählt. Sechs. Eins noch.'],
    [ILM, 'Früher habe ich euch „meine Gebundenen“ genannt. Das lasse ich jetzt.'],
    [ILM, 'Auren steht noch. Die Menschen dort stehen an. Sie tun euch nichts, solange ihr sie nicht aus der Reihe stoßt.'],
    [ILM, 'Im Richthof liegt ein Buch. Ihr werdet darin lesen. Ich bitte euch um eins: Lest es zu Ende.'],
    [P1, 'Und du?'],
    [ILM, 'Ich komme nach. Wenn ihr den Sonnenhof erreicht, stehe ich nicht mehr hier. Zum ersten Mal.'],
    [REVA, 'Ich halt das Tor, solang er weg ist. Und ich halt ihn, wenn er zurückkommt. Geht.'],
    [ILM, 'Zwei Funken aus dem Torfeuer. Die letzten, die ich euch geben muss. – Noch hält es.'],
  ]),
  // verstoßen: he opens it without a word; Reva briefs.
  dialog('dlg_ilm_auftrag_fi_b', [
    [N, 'Ilm öffnet das Tor. Er sieht euch nicht an. Er sagt nichts.'],
    [REVA, 'Ich rede. Er darf nicht, hat er gesagt. Hat er recht.'],
    [REVA, 'Auren. Die Leute stehen an. Wer drängelt, hat sie alle auf einmal am Hals.'],
    [REVA, 'Also: Einzelziele. Keine Flächen.'],
    [REVA, 'Im Richthof liegt ein Buch. Ihr steht drin.'],
    [REVA, 'Ich weiß, warum. Ich erzähl es euch, wenn ihr es gelesen habt.'],
    [REVA, 'Zwei Funken. Er hat sie hingelegt. Ich geb sie euch.'],
    [P2, 'Und er?'],
    [REVA, 'Bleibt am Tor. Habt ihr so gesagt.'],
    [REVA, 'Einzelziele. Los.'],
  ]),
);

// ── Boss exchange ────────────────────────────────────────────────────────────

defs.push(
  dialog(
    'dlg_boss_nharos_pre',
    [
      [NHAROS, 'Ihr habt Waffen mitgebracht.'],
      [NHAROS, 'Dann wollt ihr den Verschlinger. Alle wollen ihn. Wir sind ihn siebenhundert Jahre lang gewesen.'],
      [LIORA, 'Er zeigt euch, was ihr erwartet. Bleibt stehen, bis er es leid ist.', 'whisper'],
    ],
    { choices: [{ text: 'Wir kennen dich.', requiresFlag: 'ngplus_unlocked', next: 'dlg_boss_nharos_pre_ng' }] },
  ),
  dialog('dlg_boss_nharos_pre_ng', [
    [NHAROS, 'Ihr erzählt es noch einmal. Wir hören zu.'],
    [NHAROS, 'Diesmal brüllen wir nicht. Ihr wisst ja, wer wir sind.'],
    [P2, 'Wir wissen es.'],
    [NHAROS, 'Dann haltet. Wie beim ersten Mal. Wir zählen mit.'],
  ]),
);

// ── D12: dlg_dec_schwelle (Bundentscheidung, determines the ending) ──────────

defs.push(
  dialog(
    'dlg_dec_schwelle',
    [
      [LIORA, 'Du und du. Jetzt fragt euch keiner mehr. Ihr fragt euch selbst.'],
      [NHAROS, 'Wir warten. Darin sind wir gut.'],
      [LIORA, 'Ihr könnt sie tragen. Dann gehe ich, und alles andere bleibt, wie es ist. Auch ihr.'],
      [LIORA, 'Ihr könnt sie aufreißen. Dann gehen alle. Auch die, die sich noch festhalten.'],
      [LIORA, 'Beide müsst ihr es wollen. Ich halte, bis ihr euch einig seid.'],
    ],
    {
      choices: [
        {
          text: '„Wir tragen es.“',
          setFlags: ['decision_schwelle_tragen', 'ending_siegel'],
          next: 'dlg_ending_siegel',
          consequence: 'Die Welt bleibt heil. Die Toten bleiben, wo sie sind. Ihr werdet das achte Siegel.',
        },
        {
          text: '„Wir öffnen sie. Wie man eine Tür öffnet.“',
          requiresFlag: 'durchlass_bereit',
          setFlags: ['decision_schwelle_oeffnen', 'ending_morgengrauen'],
          next: 'dlg_ending_morgengrauen',
          consequence: 'Das Geleit. Alle gehen hindurch, einer nach dem anderen. Ihr bleibt als Schwelle.',
        },
        {
          text: '„Wir reißen sie auf.“',
          setFlags: ['decision_schwelle_aufreissen', 'ending_durchlass'],
          next: 'dlg_ending_durchlass',
          consequence: 'Alle kommen frei. Alles, was an der Schwelle hängt, geht mit der Flut.',
        },
        {
          text: '„Wir kommen zu euch.“',
          requiresFlag: 'story_chor_vertraut',
          setFlags: ['decision_schwelle_eins', 'ending_eins'],
          next: 'dlg_ending_eins',
          consequence: 'Keine Grenze mehr. Kein Sterben, kein Geborenwerden. Kein Ich.',
        },
      ],
    },
  ),
);

const ILM_SWITCH = (prefix: string) => [
  branch('Weiter.', 'decision_ilm_vergeben', `${prefix}_a`),
  branch('Weiter.', 'decision_ilm_verstossen', `${prefix}_b`),
];

// ── Ending I – „Das achte Siegel“ ────────────────────────────────────────────

defs.push(
  dialog(
    'dlg_ending_siegel',
    [
      [LIORA, 'Dann gebe ich sie euch. Langsam. Sie zieht nach unten, das kennt ihr schon.'],
      [N, 'Das Kettenende wechselt die Hände. Es wird nicht leichter. Es wird geteilt.'],
      [NHAROS, 'Ihr haltet uns. Wie die anderen sechs.'],
      [NHAROS, 'Wir sind nicht zornig. Wir sind nur noch hier. Ihr auch.'],
      [LIORA, 'Ich darf gehen. Ich habe vergessen, wie das geht. Man macht einfach einen Schritt, glaube ich.'],
      [P1, 'Geh.'],
      [LIORA, 'Setzt euch. Rücken an Rücken. So hält es sich am längsten, und jeder von euch sieht eine Hälfte des Himmels.'],
      [N, 'Die schwarze Sonne flackert ein einziges Mal. Dann steht sie wieder still.'],
      [LIORA, 'Die Laterne lasse ich hier. Wo ich hingehe, brauche ich sie nicht.'],
    ],
    { choices: ILM_SWITCH('dlg_ending_siegel') },
  ),
  dialog('dlg_ending_siegel_a', [
    [ILM, 'Dann lasse ich jetzt los. Diesmal, weil ich darf.'],
    [ILM, 'Ich gehe zurück an das Tor und sage ihnen alles. Mit Namen.'],
    [ILM, 'Dreizehn Paare. Und euch.'],
    [ILM, 'Sieben. – Ich habe kein „noch“ mehr.', 'solemn'],
  ]),
  dialog('dlg_ending_siegel_b', [
    [LIORA, 'Er wird kommen und sich hinsetzen, wo ihr ihn seht. Nicht nah. Nur in Sichtweite.'],
    [LIORA, 'Lasst ihn sitzen. Das ist das Einzige, worum er nie gebeten hat.'],
  ]),
);

// ── Ending II a – „Morgengrauen“ (true ending) ───────────────────────────────

defs.push(
  dialog(
    'dlg_ending_morgengrauen',
    [
      [LIORA, 'Dann singt. Ihr kennt die Worte. Ihr habt sie euch Stück für Stück zusammengesucht.'],
      [N, 'Das Geleitlied ist leise. Es braucht keine Kanzel. Zwei Stimmen reichen, wenn sie dasselbe meinen.'],
      [NHAROS, 'Ihr fragt. Zum ersten Mal fragt jemand, statt zu ziehen.'],
      [LIORA, 'Ich will gehen. Ich sage es laut, damit es bezeugt ist. Ich will gehen.'],
      [N, 'Der Schlussring legt sich um den leeren Anker und schließt den Kreis. Andersherum.'],
      [NHAROS, 'Nha-Ros. Der heimholt.', 'solemn'],
      [N, 'Ihr tretet in die Tür, links und rechts. Zwei Pfosten einer Schwelle.'],
      [N, 'Dann gehen sie zwischen euch hindurch. Die Zehntausend der Glutmark, der Hof von Tiefenhall, die Bürger von Auren.'],
      [N, 'Die Träger. Dreizehn Paare.'],
      [NHAROS, 'Einer nach dem anderen. Niemand drängt. Wir haben lange genug angestanden, um es zu können.'],
      [LIORA, 'Ich gehe zuletzt. Das habe ich mir ausgesucht.'],
    ],
    { choices: ILM_SWITCH('dlg_ending_morgengrauen') },
  ),
  dialog('dlg_ending_morgengrauen_a', [
    [ILM, 'Diesmal halte ich bis zum Ende.'],
    [LIORA, 'Diesmal musst du nicht.'],
    [N, 'Er geht an ihrer Hand. Er sieht sich nicht um.'],
    [LIORA, 'Du und du. Haltet einander. Nicht zu fest.', 'whisper'],
  ]),
  dialog('dlg_ending_morgengrauen_b', [
    [N, 'Am Tor der Zuflucht wird ein Mann in einem einzigen Atemzug alt.'],
    [LIORA, 'Er bleibt. Ihm gehört noch ein wenig Zeit. Soll er sie haben.'],
    [LIORA, 'Du und du. Haltet einander. Nicht zu fest.', 'whisper'],
  ]),
);

// ── Ending II b – „Der Preis“ (switches: ilm → eis → tauherz) ────────────────

const EIS_SWITCH = [
  branch('Weiter.', 'decision_eis_tauen', 'dlg_ending_durchlass_c'),
  branch('Weiter.', 'decision_eis_bewahren', 'dlg_ending_durchlass_d'),
];
// No choice is visible when the Tauherz was never decided (bible: Ysolde then dies as in _f, told by cs_ending_durchlass).
const TAUHERZ_SWITCH = [
  branch('Weiter.', 'decision_tauherz_ysolde', 'dlg_ending_durchlass_e'),
  branch('Weiter.', 'decision_tauherz_behalten', 'dlg_ending_durchlass_f'),
];

defs.push(
  dialog(
    'dlg_ending_durchlass',
    [
      [LIORA, 'Dann reißt. Ich halte nicht mehr dagegen.'],
      [N, 'Die Schwelle öffnet sich nicht wie eine Tür. Sie bricht wie ein Damm.'],
      [NHAROS, 'Frei. Alle. Jetzt.'],
      [N, 'Alles, was an der Schwelle hängt, geht mit der Flut. Die Hohlen fallen, wo sie stehen.'],
      [N, 'Das Band zwischen euch spannt sich bis zum Zerreißen. Eine Hand hält die andere über der Kante.'],
      [P2, 'Ich hab dich.'],
      [LIORA, 'Nicht loslassen. Nicht jetzt.', 'afraid'],
      [LIORA, 'Das wäre kein Gehen. Das wäre Fallen.', 'afraid'],
      [NHAROS, 'Die an uns hingen, gehen mit. Wir können sie nicht abschütteln. Wir konnten es nie.'],
      [LIORA, 'Ich gehe mit ihnen. Es ist laut. Es ist trotzdem gut.'],
    ],
    { choices: ILM_SWITCH('dlg_ending_durchlass') },
  ),
  dialog(
    'dlg_ending_durchlass_a',
    [
      [N, 'Ilm hält das Kettenende noch, als es nichts mehr hält. Dann zerfällt er, die Hand an ihrer.'],
      [ILM, 'Hoheit. – Ich komme mit.', 'whisper'],
    ],
    { choices: EIS_SWITCH },
  ),
  dialog(
    'dlg_ending_durchlass_b',
    [[N, 'Am Tor der Zuflucht fällt ein Mann auf die Knie. Als er aufsteht, ist er alt. Er lebt.']],
    { choices: EIS_SWITCH },
  ),
  dialog(
    'dlg_ending_durchlass_c',
    [[LIORA, 'An Maren zieht nichts mehr. Joss ist schon vorausgegangen. Sie bleibt stehen, wo sie steht.']],
    { choices: TAUHERZ_SWITCH },
  ),
  dialog(
    'dlg_ending_durchlass_d',
    [[LIORA, 'Im Norden springt ein Eis. Die Frau davor hält ihn fest, und dann gehen sie beide. Zusammen, wenigstens.']],
    { choices: TAUHERZ_SWITCH },
  ),
  dialog('dlg_ending_durchlass_e', [[LIORA, 'In der Zuflucht hustet eine Frau und atmet weiter. Das Tauherz hält.']]),
  dialog('dlg_ending_durchlass_f', [
    [LIORA, 'In der Zuflucht legt eine Frau die Feder hin. Das Letzte, was sie aufschreibt, ist ein Befund. Dann geht sie mit.'],
  ]),
);

// ── Ending III – „Ein einziger Atem“ ─────────────────────────────────────────

defs.push(
  dialog(
    'dlg_ending_eins',
    [
      [NHAROS, 'Ihr kommt zu uns. Ihr, die antworten.'],
      [LIORA, 'Dann gibt es keine Tür mehr. Und niemanden, der davor wartet.'],
      [NHAROS, 'Kein Davor. Kein Dahinter. Wir.'],
      [N, 'Die Grenze bricht nicht. Sie wird nur nicht mehr gebraucht.'],
      [P1, 'Wir hören euch.'],
      [NHAROS, 'Wir hören euch auch. Wir hören alles. Es ist nicht laut.'],
      [N, 'Die Finsternis läuft über den Saum hinaus, langsam, wie Wasser über eine Schwelle.'],
      [LIORA, 'Ich wollte gehen. Jetzt muss niemand mehr gehen. Ich weiß nicht, ob das dasselbe ist.'],
      [NHAROS, 'Es ist still. Es ist gut. Atmet mit uns.'],
      [LIORA, 'Du und du. – Wir.', 'whisper'],
    ],
    { choices: ILM_SWITCH('dlg_ending_eins') },
  ),
  dialog('dlg_ending_eins_a', [
    [ILM, 'Ich wollte euch noch etwas sagen. Ich –'],
    [ILM, 'Wir. Verzeiht. Wir wollten „ich“ sagen.', 'whisper'],
  ]),
  dialog('dlg_ending_eins_b', [[N, 'Am Tor der Zuflucht sitzt ein Mann und sagt „wir“. Er merkt es nicht.']]),
);

// ── Quest turn-ins ───────────────────────────────────────────────────────────

/** sq_fi_richterbuch: Reva's last piece of truth. */
defs.push(
  dialog('dlg_reva_richterbuch', [
    [REVA, 'Ihr habt es gelesen. Gut. Dann rede ich.'],
    [REVA, 'Der Saumbruch. Da lagen nicht zwei.'],
    [REVA, 'Da lagen sieben. Alle noch warm.'],
    [REVA, 'Er hatte gesagt: Bring mir zwei, die schon verloren sind. Verloren waren alle sieben.'],
    [REVA, 'Ich hab die zwei genommen, die sich festhielten. Die anderen fünf hab ich liegen lassen.'],
    [P1, 'Warum wir?'],
    [REVA, 'Weil ihr nicht loslassen wolltet. Ich hab gedacht: Die halten was aus.'],
    [REVA, 'Die fünf stehen auf derselben Seite, sagt ihr? Ohne Vermerk. – Dann hat sie wenigstens einer aufgeschrieben.'],
    [REVA, 'Das war das Letzte. Mehr hab ich nicht.'],
    [REVA, 'Stellung. Nochmal.'],
  ]),
);

/** sq_fi_baecker: Brannok gets something ordinary from Auren. */
defs.push(
  dialog('dlg_brannok_brot', [
    [BRANNOK, 'Hm. Zeigt her.'],
    [BRANNOK, 'Backblech. Gewalztes Eisen, saubere Kanten. Siebenhundert Jahre in der Hand gehalten und kein bisschen verzogen.'],
    [P2, 'Er hat es losgelassen.'],
    [BRANNOK, 'Dann war es Zeit. – Ich häng es über die Esse. Da wird es noch mal warm.'],
    [BRANNOK, 'Mein Vater hat gesagt, jedes Werkzeug will einmal fertig sein. Hab ich nie verstanden. Jetzt schon.'],
  ]),
);

DB.dialogs.addAll(defs);
