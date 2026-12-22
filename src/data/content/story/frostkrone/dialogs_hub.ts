/**
 * Chapter IV – Frostkrone: hub dialogs owned by this package (STORY_BIBLE §8, §16.1):
 * dlg_ilm_auftrag_fk, dlg_<npc>_nach_fk ×7, dlg_ysolde_fieber, dlg_ysolde_tauherz (D9, + continuations).
 * Maren at the gate: dlg_maren_tor(_verraten), dlg_maren_brief (hand-in of sq_fk_joss_brief), dlg_maren_abschied.
 * Order/conditions live in ../npcs.ts. Branch flags: decision_eis_tauen / _bewahren (Brannok).
 */
import { DB } from '../../../registry';
import type { DialogDef } from '../../../types';
import { S, dialog } from './helpers';

const { ilm: IL, brannok: BR, ysolde: YS, orrin: OR, selma: SE, reva: RV, fenn: FE, maren: MA, p1: P1, p2: P2, narrator: NA } = S;

const defs: DialogDef[] = [];

// ─────────────────────────────────────────────────────────────────────────────
// Ilm – briefing (seal_3_restored, not seal_4_restored) and reaction
// ─────────────────────────────────────────────────────────────────────────────

defs.push(
  dialog('dlg_ilm_auftrag_fk', [
    [IL, 'Die Frostkrone, meine Gebundenen. Hochfirn. Dort hält das vierte Siegel. Noch.'],
    [IL, 'Es ist still dort oben. Lasst euch davon nicht täuschen. Die Stille dort ist keine Ruhe. Sie ist ein Wille.'],
    [IL, 'Die Königin stammte von dort. Die Legende sagt, sie liegt in der Gruft ihrer Väter.'],
    [P1, 'Und was sagst du?'],
    [IL, 'Ich sage: Bleibt nah beieinander. Die Kälte nimmt sich zuerst, wer allein steht.'],
    [IL, 'Es gibt Spuren dort oben, die jünger aussehen, als sie sind. Folgt ihnen nicht zu weit.'],
    [IL, 'Zwei Funken aus dem Torfeuer. Haltet sie in der Faust, nicht in der Tasche. Dort oben braucht man sie früher.'],
    [IL, 'Geht. Noch hält es.'],
  ]),

  dialog('dlg_ilm_nach_fk', [
    [IL, 'Vier.'],
    [IL, 'Noch drei.'],
    [IL, 'Eure Hände sind noch kalt. Das gibt sich. Es gibt sich immer.'],
    [P2, 'Sie lag im Eis. Ein Kind.'],
    [IL, 'Sah sie –'],
    [IL, 'Sah sie gut aus?'],
    [IL, 'Nein. Verzeiht. Das war keine Frage. Ich habe nichts gefragt.'],
    [IL, 'Ruht euch aus. Das Tor ist offen, wenn ihr es braucht.'],
  ]),
);

// ─────────────────────────────────────────────────────────────────────────────
// Brannok – forged Joss' blade; forges a nail for his grave or his ice (Weiche eis)
// ─────────────────────────────────────────────────────────────────────────────

defs.push(
  dialog(
    'dlg_brannok_nach_fk',
    [
      [BR, 'Hm.'],
      [BR, 'Der Name, den ihr Ysolde gesagt habt. Joss.'],
      [BR, 'Breites Kreuz. Hat beim Bezahlen gelacht.'],
      [BR, 'Ich hab ihm die Klinge gemacht. Neun Jahre her.'],
      [P1, 'Du kanntest ihn.'],
      [BR, 'Kannte seine Klinge. Reicht.'],
      [NA, 'Brannok legt ein Stück Eisen in die Glut und sagt eine Weile nichts. Der Hammer fällt zwölfmal. Dann noch einmal.'],
    ],
    {
      choices: [
        { text: 'Ein Nagel, lang wie eine Hand.', requiresFlag: 'decision_eis_tauen', next: 'dlg_brannok_nach_fk_a' },
        { text: 'Ein Nagel mit breitem Kopf.', requiresFlag: 'decision_eis_bewahren', next: 'dlg_brannok_nach_fk_b' },
      ],
    },
  ),

  dialog('dlg_brannok_nach_fk_a', [
    [BR, 'Für ein Brett über seinem Grab. Er soll ja wo liegen.'],
    [BR, 'Gebt ihn der Frau mit den Ringen. Wenn ihr sie seht. Sie weiß, wo.'],
  ]),

  dialog('dlg_brannok_nach_fk_b', [
    [BR, 'Schlagt ihn neben ihm ins Eis. Damit einer sieht, dass da wer steht.'],
    [BR, 'Hm. Stahl lügt nicht. Eis schon.'],
  ]),
);

// ─────────────────────────────────────────────────────────────────────────────
// Ysolde – the fever (after fk_exp1), reaction, and D9 (Tauherz)
// ─────────────────────────────────────────────────────────────────────────────

defs.push(
  dialog(
    'dlg_ysolde_fieber',
    [
      [YS, 'Hand her. Beide.'],
      [YS, 'Kalt bis in die Fingerspitzen. Puls ruhig. Derselbe wie immer, bei beiden. Ihr seid in Ordnung. Notiert.'],
      [YS, 'Das? Nichts. Staub vom Kessel.'],
      [P1, 'Deine Hand zittert.'],
      [YS, 'Gut beobachtet.'],
      [YS, 'Graue Flecken am Handgelenk. Fieber abends, morgens nicht. Husten trocken, seit dem Herbst.'],
      [YS, 'Saumfieber. Das Graue Fieber, wenn man höflich ist. Ich bin es nicht.'],
      [YS, 'Man stirbt daran langsam und sehr ordentlich. Ich habe es bei anderen aufgeschrieben. Jetzt schreibe ich mit.'],
      [YS, 'Ihr wart oben in der Kälte. Kälte hält auf, sie heilt nicht. Aber dort oben gibt es Dinge, die seit siebenhundert Jahren nicht vergangen sind.'],
      [YS, 'Bringt mir etwas mit, das nicht vergeht. Fragt nicht, was. Ich weiß es selbst noch nicht.'],
      [YS, 'Und sagt es keinem. Befund vertraulich. Notiert.'],
    ],
    { setFlags: ['story_ysolde_fieber'] },
  ),

  dialog('dlg_ysolde_nach_fk', [
    [YS, 'Zurück. Temperatur? Zu niedrig. Wie jedes Mal. Gut.'],
    [YS, 'Ein Kind im Eis, habt ihr gesagt. Dreizehn.'],
    [YS, 'Ich habe nachgeschlagen. Graues Fieber, Auren, vor siebenhundert Jahren. Dieselben Flecken. Dieselbe Reihenfolge.'],
    [YS, 'Kälte konserviert. Mehr kann sie nicht.'],
    [YS, 'Sie hält fest, was war. Sie macht nichts davon besser. Das sollte man wissen, bevor man einen Leib ins Eis legt.'],
    [P2, 'Und du?'],
    [YS, 'Ich bin ein Befund. Befunde warten. Geht, ich habe zu tun.'],
  ]),

  dialog(
    'dlg_ysolde_tauherz',
    [
      [YS, 'Das da. Gebt her. Vorsichtig.'],
      [YS, 'Eis, das in der Hand warm wird und nicht schmilzt. Es schlägt. Zweiundvierzig Mal in der Minute. Ich habe gezählt.'],
      [YS, 'Ein Tropfen davon im Sud, und die Flecken an meinem Handgelenk werden blass. Getestet. Gestern Abend.'],
      [YS, 'Ein Tropfen in eurem Trank, und euer gemeinsamer Puls wird fester. Das Band hält dann besser. Auch getestet. Fragt nicht, wie.'],
      [YS, 'Es reicht für eines von beidem. Nicht für beides. Ich habe dreimal nachgerechnet.'],
      [YS, 'Ich entscheide das nicht. Befunde entscheiden nichts. Ihr habt es heruntergetragen. Es ist eures.'],
    ],
    {
      choices: [
        {
          text: 'Es ist deins.',
          setFlags: ['decision_tauherz_ysolde', 'story_tauherz_entschieden'],
          reward: { consumables: { potion_regen: 3 } },
          next: 'dlg_ysolde_tauherz_ysolde',
          consequence: 'Ein Leben in der Zuflucht hängt daran.',
        },
        {
          text: 'Wir brauchen es selbst.',
          setFlags: ['decision_tauherz_behalten', 'story_tauherz_entschieden'],
          reward: { coopPoints: 1, characterPoints: 1 },
          next: 'dlg_ysolde_tauherz_behalten',
          consequence: 'Das Band wird stärker. Das Fieber bleibt.',
        },
      ],
    },
  ),

  dialog('dlg_ysolde_tauherz_ysolde', [
    [YS, '…'],
    [YS, 'Ich hätte gewettet, ihr nehmt es selbst. Ich hätte verloren. Notiert.'],
    [YS, 'Ab heute zahlt ihr bei mir weniger. Das ist keine Dankbarkeit. Das ist Buchhaltung.'],
    [YS, '– Danke.', 'sad'],
  ]),

  dialog('dlg_ysolde_tauherz_behalten', [
    [YS, 'Vernünftig. Ich hätte dasselbe empfohlen.'],
    [YS, 'Morgen früh, beide, auf nüchternen Magen. Nicht vorher, nicht einzeln.'],
    [YS, 'Und seht mich nicht so an. Ich habe noch Jahre. Wahrscheinlich. Notiert.'],
  ]),
);

// ─────────────────────────────────────────────────────────────────────────────
// Orrin, Selma, Reva, Fenn – reactions
// ─────────────────────────────────────────────────────────────────────────────

defs.push(
  dialog('dlg_orrin_nach_fk', [
    [OR, 'Ah, ihr zwei. Kommt, kommt – nein, nicht da hin, die Kleine schläft.'],
    [OR, 'Frostkrone, hm? Habt ihr was mitgebracht? Eis hält sich nicht im Regal, ich weiß. Ich frag trotzdem.'],
    [P1, 'Eine Königin hat ihr Kind aufgehoben.'],
    [OR, 'Aufgehoben.'],
    [OR, 'Unter uns: Ich hebe auch Dinge auf. Ihr seht es ja. Kisten voll.'],
    [OR, 'Manches hebt man auf, weil man’s nicht wegwerfen kann. Das ist kein Sammeln.'],
    [OR, 'Das ist was anderes. Ich weiß nur nicht, wie es heißt.'],
    [OR, 'Na. Geht. Sagen wir … den Rest bezahl ich euch ein andermal.'],
  ]),

  dialog('dlg_selma_nach_fk', [
    [SE, 'Man hat mir das Gruftregister beschrieben. Bitte noch einmal. Genau.'],
    [P1, 'Letzter Eintrag. Liora. Dreizehn.'],
    [SE, 'Liora von Elar. Tochter Oswins des Vierten und der Ylvara von Hochfirn.'],
    [SE, 'Laut der Hofchronik, zweite Abschrift, fiel die Prinzessin am Tag der Schwarzen Sonne. Mit allen anderen.'],
    [SE, 'Das Register sagt: Lenzmond. Drei Monate vorher.'],
    [SE, 'Ein Register lügt nicht. Es hat keinen Grund. Chroniken haben Gründe.'],
    [SE, 'Man trägt es ein. Mit Datum. Auch wenn es einem – auch wenn es die Hand schwer macht.'],
    [SE, 'Dreizehn. Man hätte gern eine andere Zahl geschrieben.'],
  ]),

  dialog('dlg_reva_nach_fk', [
    [RV, 'Joss.'],
    [RV, 'Ihr habt ihn gesehen. Sagt nichts. Ich seh’s euch an.'],
    [RV, 'Mein Schüler. Hat zu viel gelacht. Hat die Riemen nie richtig angezogen. Ich hab’s ihm hundertmal gesagt.'],
    [RV, 'Hundertmal. Ich hab mitgezählt.'],
    [NA, 'Reva schlägt zu, einmal, ohne Ausholen. Die Übungspuppe knickt in der Mitte und fällt.'],
    [RV, 'Die war alt.'],
    [RV, 'Stellung, Paar. – Nein. Morgen. Heute nicht.'],
  ]),

  dialog('dlg_fenn_nach_fk', [
    [FE, 'Ihr seid zurück! Ich hab – ich hab die Seite schon vorbereitet. „Kapitel vier.“ Mit Zierlinie.'],
    [FE, 'Also. Die Frostkrone. „Und sie stiegen hinauf in den ewigen –“ Nein. Anders.'],
    [FE, 'Erzählt mir. Was war oben?'],
    [P2, 'Ein Kind im Eis.'],
    [FE, 'Ein …'],
    [FE, 'Ich schreibe das später. Ja? Die Tinte ist – die Tinte ist zu kalt.'],
    [NA, 'Fenn legt die Feder neben die leere Seite und lässt sie dort liegen.'],
  ]),
);

// ─────────────────────────────────────────────────────────────────────────────
// Maren – outside the gate until she has Joss' letter. The players may bring it before or after D4 (dlg_dec_eis):
// nothing here says whether he still stands in the ice.
// ─────────────────────────────────────────────────────────────────────────────

defs.push(
  dialog('dlg_maren_tor', [
    [MA, 'Hört zu. Ich geh da nicht rein. Bis zum Tor reicht.'],
    [MA, 'Neun Jahre. Es knarrt noch genauso.'],
    [P1, 'Ilm ist drinnen.'],
    [MA, 'Weiß ich. Darum steh ich draußen.'],
    [MA, 'Joss hat nachts geschrieben. Wenn er dachte, ich schlafe. Ich hab nie gefragt, was.'],
    [MA, 'Einen Brief hat er behalten. Der ist noch oben. Ich such nicht danach.'],
    [MA, 'Aber wenn ihr ihn habt – ich steh hier.'],
  ]),

  dialog('dlg_maren_tor_verraten', [
    [MA, 'Bleibt, wo ihr seid. Ich bin nicht euretwegen hier.', 'angry'],
    [MA, 'Ihr habt’s ihm gesagt. Reva hat mich gefunden und laufen lassen. Das war mehr, als ihr getan habt.'],
    [P2, 'Warum kommst du dann?'],
    [MA, 'Wegen ihm. Joss hat einen Brief behalten. Der ist noch oben, und ich such nicht danach.'],
    [MA, 'Wenn ihr ihn habt, legt ihn mir hin. Reden müssen wir dafür nicht.'],
  ]),

  dialog('dlg_maren_brief', [
    [NA, 'Maren nimmt den Brief mit zwei Fingern, als wäre er heiß. Sie liest ihn im Stehen. Dann liest sie ihn noch einmal.'],
    [MA, 'Im linken Handschuh. Da such ich nie.'],
    [MA, 'Er hat mitgezählt, der Kerl. Die ganze Zeit. Nicht die Vorräte.'],
    [P1, 'Sollen wir gehen?'],
    [MA, 'Gleich.'],
    [MA, 'Ich soll seine Hälfte irgendwo hinlegen, wo es schön ist. Ich kenn keinen Ort, wo es schön ist.', 'sad'],
    [P2, 'Dann such einen.'],
    [MA, 'Hm. Zu Fuß ist es weit. Das ist gut.'],
    [MA, 'Danke. Ich sag das nicht zweimal.'],
  ]),

  dialog('dlg_maren_abschied', [
    [MA, 'Ihr steht ja immer noch da.'],
    [MA, 'Geht rein, solange es warm ist. Wenn ihr wieder herausschaut, bin ich weg.'],
  ]),
);

DB.dialogs.addAll(defs);

export const FK_HUB_DIALOG_IDS: readonly string[] = defs.map((d) => d.id);
