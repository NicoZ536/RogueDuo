/**
 * Chapter III – hub dialogs: Ilm's briefing (dlg_ilm_auftrag_vr), the seven one-time chapter reactions
 * (dlg_<npc>_nach_vr, branch `krone` for Brannok, Selma, Fenn), the hub crier after D8 (dlg_emmerich_zuflucht)
 * and the turn-in dialogs of this package's side quests.
 *
 * Reveal discipline (STORY_BIBLE §14.3): nobody here says that the bearers still live, that the load passes on,
 * that Ilm is a bearer, or that the players died. Reva leaves out the decisive part on purpose.
 */
import { DB } from '../../../registry';
import type { DialogDef } from '../../../types';
import { dialog } from './helpers';

const D: DialogDef[] = [
  // ── Ilm: briefing ────────────────────────────────────────────────────────
  dialog('dlg_ilm_auftrag_vr', [
    ['npc_ilm', 'Zwei getragen. Noch fünf.'],
    ['npc_ilm', 'Das dritte Siegel liegt unter Wasser. Tiefenhall, am Kronsee. Dort wurden die Könige gekrönt.'],
    ['npc_ilm', 'Als das Land riss, hat jemand die Schleusen geöffnet. Die Stadt ist ertrunken, aber nicht verfallen.'],
    ['p2', 'Wer öffnet Schleusen über einer Stadt?'],
    ['npc_ilm', 'Das werdet ihr dort erfahren. Fragt den Hof. Er ist noch versammelt.'],
    ['npc_ilm', 'Unter Wasser trägt die Stimme weit. Wenn ihr Glocken hört – geht weiter. Sie läuten nicht für euch.'],
    ['npc_ilm', 'Atmet zusammen, wenn das Wasser steigt. Noch hält es.'],
  ]),

  // ── Ilm: after the chapter – the first time without comfort ──────────────
  dialog('dlg_ilm_nach_vr', [
    ['npc_ilm', 'Drei.'],
    ['npc_ilm', 'Ihr habt ihn gesehen. Den König.'],
    ['p1', 'Er hat gewartet. Siebenhundert Jahre.'],
    ['npc_ilm', 'Ja.'],
    ['npc_ilm', 'Er war ein guter König. Das ist das Schlimme.'],
    ['npc_ilm', 'Ein schlechter Mann hätte irgendwann aufgehört zu warten.'],
    ['npc_ilm', 'Das Tor hält. Mehr habe ich heute nicht für euch.'],
  ]),

  // ── Brannok – branch krone ───────────────────────────────────────────────
  dialog(
    'dlg_brannok_nach_vr',
    [
      ['npc_brannok', 'Hm. Ihr riecht nach Brackwasser.'],
      ['npc_brannok', 'Und ihr schaut wie zwei, die was gesehen haben, das kein Eisen ist.'],
    ],
    {
      choices: [
        { text: 'Ihr erzählt ihm vom König.', requiresFlag: 'decision_krone_wahrheit', next: 'dlg_brannok_nach_vr_wahrheit' },
        { text: 'Ihr sagt nichts.', requiresFlag: 'decision_krone_legende', next: 'dlg_brannok_nach_vr_legende' },
      ],
    },
  ),
  dialog('dlg_brannok_nach_vr_wahrheit', [
    ['npc_brannok', 'Der Gütige. Meine Großmutter hatte sein Bild über dem Herd.'],
    ['npc_brannok', 'Hat jeden Morgen davor den Kopf geneigt. Jeden Morgen.'],
    ['npc_brannok', 'Für ein Kind. Für ein einziges Kind hat er das ganze Land an die Kette gelegt.', 'angry'],
    ['npc_brannok', 'Stahl lügt nicht. Könige schon.'],
    ['npc_brannok', 'Gebt mir die Klingen. Ich muss jetzt auf was draufschlagen.'],
  ]),
  dialog('dlg_brannok_nach_vr_legende', [
    ['npc_brannok', 'Hm.'],
    ['npc_brannok', 'Ihr tragt was mit euch rum. Nicht nur Eisen.'],
    ['npc_brannok', 'Ich frag nicht. Aber ein Riss im Stahl wird nicht kleiner, wenn man nicht hinschaut.'],
    ['npc_brannok', 'Legt die Waffen hin. Die wenigstens krieg ich heil.'],
  ]),

  // ── Ysolde – the cough she covers ────────────────────────────────────────
  dialog('dlg_ysolde_nach_vr', [
    ['npc_ysolde', 'Setzen. Beide. Wie war das Atmen da unten?'],
    ['p1', 'Es ging. Danach wurde es schwer.'],
    ['npc_ysolde', 'Schwer wo? Brust? Kehle? Bei euch beiden an derselben Stelle. Interessant.'],
    ['npc_ysolde', 'Wer Wasser in der Lunge spürt, hat einen schnelleren Puls. Eurer bleibt, wo er ist. Beide.'],
    ['npc_ysolde', '– Verzeihung. Staub. Die Regale hier sind zu trocken.'],
    ['npc_ysolde', 'Das hier zweimal täglich. Fragen stellt ihr mir später. Notiert.'],
  ]),

  // ── Orrin – Sonnenglas, and no answers about himself ─────────────────────
  dialog('dlg_orrin_nach_vr', [
    ['npc_orrin', 'Ihr wart in Tiefenhall! Habt ihr die Fenster gesehen? Ganze Scheiben Sonnenglas, unter Wasser, und sie leuchten noch!'],
    ['npc_orrin', 'Sand aus Sahrem, gebrannt, bis er das Licht nicht mehr hergibt. Siebenhundert Jahre Nachmittag, und es zehrt noch vom letzten Morgen.'],
    ['npc_orrin', 'Unter uns: Eine Scheibe davon ist mehr wert als diese Kammer. Sagen wir … zwanzig gute Winter.'],
    ['p2', 'Woher weißt du so viel darüber?'],
    ['npc_orrin', 'Ich? Gelesen. Gehört. Hier und da. – Seht euch die Kleine an, wie die heute glänzt. Ja, du. Du glänzt.'],
    ['npc_orrin', 'Wenn ihr Quallen seht, mit Glocken aus Glas – bringt mir eine. Für die Kammer. Nicht für mich. Natürlich nicht.'],
  ]),

  // ── Selma – branch krone: Berichtigung I or an empty page ────────────────
  dialog(
    'dlg_selma_nach_vr',
    [
      ['npc_selma', 'Tiefenhall. Laut der zweiten Abschrift ging die Residenz „in den Fluten des Verschlingers“ unter.'],
      ['npc_selma', 'Man würde gern wissen, ob die Abschrift recht hat.'],
    ],
    {
      choices: [
        { text: 'Ihr erzählt ihr von der Nacht der Zügelung.', requiresFlag: 'decision_krone_wahrheit', next: 'dlg_selma_nach_vr_wahrheit' },
        { text: 'Ihr schweigt.', requiresFlag: 'decision_krone_legende', next: 'dlg_selma_nach_vr_legende' },
      ],
    },
  ),
  dialog('dlg_selma_nach_vr_wahrheit', [
    ['npc_selma', 'Langsamer. Ich schreibe mit.'],
    ['npc_selma', '„Kein Angriff. Ein Befehl, gegeben von Oswin dem Vierten, zum Zweck der …“ – Zügelung. Danke.'],
    ['npc_selma', 'Man stellt fest, dass einem die Hand zittert. Das ist unerheblich.'],
    ['npc_selma', 'Ich lege ein neues Blatt an. „Berichtigung I.“ Ich fürchte, die Zählung wird weitergehen.'],
    ['npc_selma', 'Seite neun der Chronik ist hiermit ungültig. Man muss das laut sagen, sonst gilt es nicht.'],
  ]),
  dialog('dlg_selma_nach_vr_legende', [
    ['npc_selma', 'Ihr sagt nichts. Gut.'],
    ['npc_selma', 'Dann lege ich ein Blatt ein und lasse es leer. Mit Datum.'],
    ['npc_selma', 'Ein leeres Blatt ist kein Fehler. Es ist eine Frage, die man aufhebt.'],
    ['npc_selma', 'Wenn ihr sie eines Tages beantworten wollt: Sie liegt hinter Seite neun.'],
  ]),

  // ── Reva – the Saumbruch, minus the part that matters ────────────────────
  dialog('dlg_reva_nach_vr', [
    ['npc_reva', 'Stellung. – Nein. Heute nicht. Setzt euch.'],
    ['npc_reva', 'Ich hab euch reingetragen. Wisst ihr das?'],
    ['npc_reva', 'Saumbruch. Der Rand ist in einer Stunde eine halbe Meile vorgerückt. Ich war draußen auf Streife.'],
    ['npc_reva', 'Ihr lagt im Geröll. Nebeneinander. Hand in Hand, so fest, dass ich eure Finger nicht auseinanderbekam.'],
    ['npc_reva', 'Also hab ich euch zusammen getragen. Zwei Stunden. Ich hab die Schritte gezählt.'],
    ['p2', 'Und dann?'],
    ['npc_reva', 'Dann hat Ilm übernommen.'],
    ['npc_reva', 'Hoch. Stellung, Paar. Nochmal.'],
  ]),

  // ── Fenn – branch krone: three stanzas torn, or the song stays smooth ────
  dialog(
    'dlg_fenn_nach_vr',
    [
      ['npc_fenn', 'Ihr seid zurück! Ich hab – also – ich hab schon angefangen. Die Strophe über den König.'],
      ['npc_fenn', '„Der Gütige saß im gläsernen Saal und wartete treu auf …“ – auf wen eigentlich? Hat er das gesagt?'],
    ],
    {
      choices: [
        { text: 'Ihr erzählt ihm, worauf der König gewartet hat.', requiresFlag: 'decision_krone_wahrheit', next: 'dlg_fenn_nach_vr_wahrheit' },
        { text: 'Ihr lasst ihn weiterschreiben.', requiresFlag: 'decision_krone_legende', next: 'dlg_fenn_nach_vr_legende' },
      ],
    },
  ),
  dialog('dlg_fenn_nach_vr_wahrheit', [
    ['npc_fenn', 'Auf seine Tochter. Und dafür hat er …'],
    ['npc_fenn', 'Also – nein. Anders. Das ist kein Heldenlied mehr.'],
    ['npc_fenn', 'Die hier. Und die. Und die da, die war gut, die mochte ich.'],
    ['npc_fenn', 'Drei Strophen. Schreibt man so etwas auf, wenn es wahr ist? Ich glaube … ja. Gerade dann.'],
  ]),
  dialog('dlg_fenn_nach_vr_legende', [
    ['npc_fenn', 'Gut! Dann lasse ich „treu“ stehen. Das klingt.'],
    ['npc_fenn', '„… und wartete treu, bis das Wasser ihn nahm.“ Ist das schön? Ich finde, das ist schön.'],
    ['npc_fenn', 'Ihr schaut so. War es nicht schön?'],
    ['p1', 'Schreib weiter.'],
  ]),

  // ── Emmerich in the hub (decision_herold_dienst) ─────────────────────────
  dialog('dlg_emmerich_zuflucht', [
    ['npc_emmerich', 'Höret! Im Namen der Zuflucht!'],
    ['npc_emmerich', 'Der Brunnen im Torhof führt wieder Wasser. Wer schöpft, schöpfe für zwei.'],
    ['npc_emmerich', 'Meister Brannok bittet, den Amboss nicht als Bank zu benutzen. Der Herold schließt sich der Bitte an.'],
    ['npc_emmerich', 'Gegeben in der Letzten Zuflucht, am heutigen Tage. – Es ist immer der heutige Tag. Ich habe nachgesehen.'],
  ]),

  // ── Side-quest turn-ins (QuestDef.completeDialog) ────────────────────────
  dialog('dlg_emmerich_letzter_erlass', [
    ['npc_emmerich', 'Höret. Der Erlass vom Tag der Schwarzen Sonne. Er brach ab.'],
    ['npc_emmerich', '„Was immer man draußen hört, man öffne nicht –“'],
    ['npc_emmerich', '– die Tür. So hätte er geendet. Man öffne nicht die Tür.'],
    ['npc_emmerich', 'Gehorchen kann ihm keiner mehr. Aber jetzt ist er zu Ende gerufen.'],
  ]),
  dialog('dlg_selma_irmeline', [
    ['npc_selma', 'Das Gebetbuch der Amme. Man sieht, dass es nass war. Und man sieht, dass sie es jeden Tag aufgeschlagen hat.'],
    ['npc_selma', 'Die Spieluhr spielt das Lied der Kronschiffer, sagt ihr. Laut der dritten Abschrift ein Ruderlied, das man Kindern zum Einschlafen sang.'],
    ['npc_selma', 'Ich trage Dame Irmeline unter „Hofstaat“ ein. Nicht unter „Wächter“. Das ist man ihr schuldig.'],
  ]),
  dialog('dlg_orrin_sonnenglas', [
    ['npc_orrin', 'Seht her! Eine Glocke aus reinem Sonnenglas. Und sie leuchtet. In meiner Kammer!'],
    ['npc_orrin', 'Ein Licht, das man aufheben kann. Für später. Das hat mir schon immer gefallen.'],
    ['p1', 'Woher kennst du Sonnenglas so gut?'],
    ['npc_orrin', 'Ach, Händler reden. Hier und da. – Nehmt das, bevor ich es mir anders überlege.'],
  ]),
];

DB.dialogs.addAll(D);

export const VR_HUB_DIALOGS = D;
