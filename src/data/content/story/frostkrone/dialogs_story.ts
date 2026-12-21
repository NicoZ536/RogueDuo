/**
 * Chapter IV – Frostkrone: story-beat dialogs (dlg_sb_fk_*), warden exchange, Ylvara's pre-fight dialog and the
 * bond decision D4 (dlg_dec_eis).
 *
 * Branches (STORY_BIBLE §0.4): a dialog ends with choices that each carry `requiresFlag` and lead via `next` into a
 * continuation (`_a`, `_b`, …). Flags read here: decision_maren_verschweigen / _verraten (set in aschelande,
 * dlg_sb_al_3 – one of them is always set), decision_eis_tauen / _bewahren (set by dlg_dec_eis, which plays in
 * cs_boss_ylvara_death before sb_fk_6), ngplus_unlocked.
 * Speaker switch: npc_laternenkind up to sb_fk_5, npc_liora from sb_fk_6 on.
 */
import { DB } from '../../../registry';
import type { DialogDef } from '../../../types';
import { S, dialog } from './helpers';

const { laternenkind: LK, liora: LI, maren: MA, joss: JO, chor: CH, ylvara: YL, koenig: KO, tjark: TJ, p1: P1, p2: P2, narrator: NA } = S;

const defs: DialogDef[] = [];

// ─────────────────────────────────────────────────────────────────────────────
// sb_fk_1 – Marens Spur (camp_snow) · Weiche maren
// ─────────────────────────────────────────────────────────────────────────────

defs.push(
  dialog(
    'dlg_sb_fk_1',
    [
      [NA, 'Ein Lager im Windschatten eines Felsens. Zwei Schlafrollen, eine Feuerstelle, ein Kessel, an dem der Reif in Ringen gewachsen ist.'],
      [LK, 'Hier haben zwei gewohnt. Nicht lange. Lange genug, dass der Stein unter dem Feuer schwarz ist.'],
      [P1, 'Zwei Schlafrollen.'],
      [LK, 'Eine ist neu gerollt. Die andere nicht. Seit Jahren nicht.'],
    ],
    {
      choices: [
        { text: 'Am Feuer sitzt jemand.', requiresFlag: 'decision_maren_verschweigen', next: 'dlg_sb_fk_1_a' },
        { text: 'Niemand ist hier.', requiresFlag: 'decision_maren_verraten', next: 'dlg_sb_fk_1_b' },
      ],
    },
  ),

  dialog('dlg_sb_fk_1_a', [
    [MA, 'Hört zu. Setzt euch nicht auf seine Seite. Die links. Die gehört ihm.'],
    [MA, 'Ihr habt nichts gesagt. Am Tor. Ich weiß es, sonst stünde hier jemand anderes.'],
    [MA, 'Neun Jahre. Hier haben wir zuletzt zu zweit gegessen. Zwieback und Talg. Er hat gesagt, es schmeckt nach Hochzeit.'],
    [P2, 'Was ist dann passiert?'],
    [MA, 'Nach jedem Wächter wurde es schwerer. Ilm nannte es Müdigkeit.'],
    [MA, 'Joss hat gelacht. Er sagte: Dann tragen wir eben Müdigkeit. Zu zweit wiegt sie die Hälfte.'],
    [MA, 'Sie wiegt nicht die Hälfte. Ich hab’s nachgerechnet. Jeden Abend.', 'sad'],
    [MA, 'Oben in der Feste haben sie ihn genommen. Ich bin gerannt. Das ist alles, was ich gut kann.'],
    [P1, 'Lebt er?'],
    [MA, 'Er ist kalt. Ich merke es bis hier. Kalt ist nicht – … Geht vor. Ich komme nach. Vielleicht.'],
  ]),

  dialog('dlg_sb_fk_1_b', [
    [P1, 'Ein Lagerbuch. Die Tinte ist frisch.'],
    [LK, 'Die Spur auch. Sie geht von euch weg. Schnell, mit langen Schritten.'],
    [LK, 'Sie hat gewusst, dass ihr kommt. Jemand hat es ihr gesagt. Jemand, der sie gesucht hat.'],
    [P2, 'Wir haben es weitergesagt.'],
    [LK, 'Ja.'],
    [LK, 'Lest trotzdem. Sie hat es liegen lassen. Das ist auch eine Antwort.'],
  ]),
);

// ─────────────────────────────────────────────────────────────────────────────
// sb_fk_2 – Der Gefrorene Zug (frozen_procession)
// ─────────────────────────────────────────────────────────────────────────────

defs.push(
  dialog('dlg_sb_fk_2', [
    [LK, 'Zwölf. Dreizehn. Vierzehn.'],
    [LK, 'Vierzehn und die vier an der Bahre. Es sind alle da.'],
    [LK, 'Der mit dem Horn ist Wendel. Er hat oben zu laut gespielt, und keiner hat es ihm gesagt.'],
    [LK, 'Die Frau mit den zwei Mänteln heißt Ebba. Der blaue ist zu klein für sie. Er ist nicht ihrer.'],
    [P1, 'Du kennst sie alle.'],
    [LK, 'Sie waren auf dem Rückweg. Sie hatten es schon hinter sich.'],
    [P2, 'Was hatten sie hinter sich?'],
    [LK, 'Das Tragen.'],
    [CH, 'Wir waren fast zu Hause. Bringt uns heim.'],
    [LK, 'Geht leise vorbei. Sie sind müde. Sie wissen es nur nicht.'],
  ]),
);

// ─────────────────────────────────────────────────────────────────────────────
// sb_fk_3 – Wiegenlied (frozen_chapel) · memory echo: Ylvara's condition
// ─────────────────────────────────────────────────────────────────────────────

defs.push(
  dialog('dlg_sb_fk_3', [
    [LK, 'Hört ihr? Immer dieselben zwei Strophen. Sie hat nie eine dritte gebraucht.'],
    [NA, 'Das Eis an der Altarwand wird trüb. Dahinter ein Raum mit warmem Licht, eine Bahre, zwei Menschen, die nicht nebeneinanderstehen.'],
    [YL, 'Du hast mich nach meiner Bedingung gefragt, Oswin. Hier ist sie.'],
    [YL, 'Wenn es misslingt, lässt du sie gehen.'],
    [KO, 'Es misslingt nicht.'],
    [YL, 'Sag den Satz. Ich will ihn hören.'],
    [KO, 'Wenn es misslingt, lassen Wir sie gehen.'],
    [YL, 'Nicht Wir. Du.'],
    [KO, '… Es misslingt nicht.', 'whisper'],
    [P2, 'Er hat es nicht gesagt.'],
    [LK, 'Nein.'],
  ]),
);

// ─────────────────────────────────────────────────────────────────────────────
// sb_fk_4 – Joss (ice_gallery) · memory echo · Weiche maren
// ─────────────────────────────────────────────────────────────────────────────

defs.push(
  dialog(
    'dlg_sb_fk_4',
    [
      [NA, 'Zwischen Hofleuten und Wachen, die seit siebenhundert Jahren hier stehen, einer, der nicht hierher gehört: ein Saumgänger, mitten im Schritt, die Hand nach vorn gestreckt.'],
      [P1, 'Sein Ring glimmt.'],
      [LK, 'Er greift nach jemandem, der schon weg war. Das ist gut so. Er wollte, dass sie weg ist.'],
      [JO, 'Du zählst wieder die Vorräte, Maren. Zähl lieber mich. Ich bin noch da. Eins.'],
      [JO, 'Hörst du? Eins. Und du bist zwei. Mehr brauchen wir nicht.'],
      [JO, 'Lauf! Nicht umdrehen. Ich komm nach – ich hab dich schon mal eingeholt.'],
      [LK, 'Das war das Letzte, was er gesagt hat. Danach hat das Eis zugehört.'],
    ],
    {
      setFlags: ['story_joss_gefunden'],
      choices: [
        { text: 'Jemand kniet vor dem Eis.', requiresFlag: 'decision_maren_verschweigen', next: 'dlg_sb_fk_4_a' },
        { text: 'Vor dem Eis liegt ein Ring.', requiresFlag: 'decision_maren_verraten', next: 'dlg_sb_fk_4_b' },
      ],
    },
  ),

  dialog('dlg_sb_fk_4_a', [
    [MA, 'Hört zu. Ich bitte um nichts.'],
    [MA, 'Ich wollte nur, dass einmal jemand dabei ist, der ihn nicht kennt. Dann gehört er nicht nur mir.'],
    [MA, 'Neun Jahre. Er sieht keinen Tag älter aus. Ich schon.'],
    [MA, 'Seine Hand. Seht ihr? Einen Fingerbreit. Ich hab’s nie geschafft, mich da hineinzustellen.'],
    [P2, 'Wir kommen zurück.'],
    [MA, 'Sagt das nicht. Das hat er auch gesagt.', 'sad'],
    [MA, 'Geht. Ich bleibe noch ein bisschen. Ich bin gut im Bleiben geworden.'],
  ]),

  dialog('dlg_sb_fk_4_b', [
    [LK, 'Ihr Ring. Sie war hier, kurz vor euch. Der Reif darauf ist noch dünn.'],
    [LK, 'Sie hat ihn hingelegt, nicht hingeworfen. Das ist ein Unterschied.'],
    [P1, 'Sie kommt nicht wieder.'],
    [LK, 'Doch. Aber nicht, solange ihr hier seid.'],
  ]),
);

// ─────────────────────────────────────────────────────────────────────────────
// sb_fk_5 – Die Stille Halle (crypt_ice) · the face in the ice; no word from the lantern child (she waits outside)
// ─────────────────────────────────────────────────────────────────────────────

defs.push(
  dialog('dlg_sb_fk_5', [
    [NA, 'Unter dem Eis ein Mädchen, dreizehn vielleicht. Barfuß, im Nachthemd einer Kranken. Das Haar ordentlich, als hätte es jemand eben gekämmt.'],
    [NA, 'Die Hände liegen gefaltet um nichts. Um eine Form, in die eine kleine Laterne gepasst hätte.'],
    [P1, 'Das ist ihr Gesicht.'],
    [P2, 'Sie wartet draußen.'],
    [NA, 'Hinter dem Sarg hebt sich etwas aus dem Eis. Das Summen bricht ab.'],
  ]),
);

// ─────────────────────────────────────────────────────────────────────────────
// sb_fk_6 – Ihr Name (crypt_ice_after) · speaker from here: npc_liora · Weiche eis, inside tauen: Weiche maren
// ─────────────────────────────────────────────────────────────────────────────

/** Both branch choices grant the lantern-light aura (STORY_BIBLE §11.2: unlocked with story_liora_erkannt) and lore_fk_12. */
const lanternAura = { cosmetics: ['cos_aura_laternenlicht'], lore: ['lore_fk_12'] };

defs.push(
  dialog(
    'dlg_sb_fk_6',
    [
      [LI, 'Jetzt darf ich herein. Es singt niemand mehr.'],
      [LI, 'Das ist mein Gesicht. Ich hab es lange nicht gesehen. Es ist kleiner, als ich dachte.'],
      [P2, 'Wer bist du?'],
      [LI, 'Liora. Das war mein Name. Ich glaube, er ist es noch.'],
      [LI, 'Ich war krank. Dann bin ich gegangen. Dann hat mich jemand festgehalten.'],
      [LI, 'Ich weiß bis heute nicht, wer zuerst losgelassen hat.'],
      [LI, 'Sie war meine Mutter. Sie hat gesungen, damit ich nicht friere. Ich habe nie gefroren. Ich war ja nicht hier.'],
    ],
    {
      setFlags: ['story_liora_erkannt'],
      choices: [
        { text: 'Das Eis tropft.', requiresFlag: 'decision_eis_tauen', next: 'dlg_sb_fk_6_a', reward: lanternAura },
        { text: 'Das Eis bleibt klar.', requiresFlag: 'decision_eis_bewahren', next: 'dlg_sb_fk_6_b', reward: lanternAura },
      ],
    },
  ),

  dialog(
    'dlg_sb_fk_6_a',
    [
      [LI, 'Es wird warm. Hört ihr es tropfen? Das ist sehr lange nicht passiert.'],
      [LI, 'Mein Gesicht geht jetzt. Seht nicht hin. Es ist nicht mehr wichtig.'],
      [LI, 'Ihr habt „tauen“ gesagt. Zu zweit. Sie hat es gehört. Ich glaube, sie war froh, dass es nicht einer allein war.'],
      [LI, 'Unten in der Galerie taut auch einer.'],
    ],
    {
      choices: [
        { text: 'Und die mit den zwei Ringen?', requiresFlag: 'decision_maren_verschweigen', next: 'dlg_sb_fk_6_c' },
        { text: 'Ist er allein?', requiresFlag: 'decision_maren_verraten', next: 'dlg_sb_fk_6_d' },
      ],
    },
  ),

  dialog('dlg_sb_fk_6_b', [
    [LI, 'Es bleibt, wie es ist. Mein Gesicht. Sie. Alle im Eis.'],
    [LI, 'Das ist nicht schlimm. Es ist nur sehr lang.'],
    [LI, 'Die Frau mit den zwei Ringen wird sich zu ihm setzen. Sie wird lange sitzen.'],
    [LI, 'Kommt. Hier ist es zu still für euch. Ihr atmet zu laut, und das ist gut so.'],
  ]),

  dialog('dlg_sb_fk_6_c', [
    [LI, 'Sie ist bei ihm. Sie hält ihn, bis er geht. Diesmal darf sie.'],
    [LI, 'Er hat gezählt. Bis eins. Dann nicht mehr.'],
    [LI, 'Kommt. Lasst die beiden allein.'],
  ]),

  dialog('dlg_sb_fk_6_d', [
    [LI, 'Er geht allein. Vor ihm liegt ihr Ring.'],
    [LI, 'Ich glaube, das reicht ihm. Er hat nie viel gebraucht. Eins, hat er immer gesagt. Eins reicht.'],
    [LI, 'Kommt. Ich zeige euch den Weg hinaus. Den kenne ich gut.'],
  ]),
);

// ─────────────────────────────────────────────────────────────────────────────
// Seal warden – Hauptmann Tjark (fk_mb_eisgardist). The Frostwyrm has no dialog.
// ─────────────────────────────────────────────────────────────────────────────

defs.push(
  dialog('dlg_mb_eisgardist', [
    [TJ, 'Halt. Das Haus empfängt nicht.'],
    [TJ, 'Ihr seid laut. Ihr atmet. Ihr tragt Wärme an den Händen.'],
    [P2, 'Wir müssen zur Königin.'],
    [TJ, 'Das sagte der Letzte auch. Er trug einen Ring wie ihr.'],
    [TJ, 'Die Königin wünscht Ruhe. Ich wünsche nichts mehr.'],
  ]),
);

// ─────────────────────────────────────────────────────────────────────────────
// Boss – Ylvara (boss_ylvara)
// ─────────────────────────────────────────────────────────────────────────────

defs.push(
  dialog(
    'dlg_boss_ylvara_pre',
    [
      [YL, 'Leiser, bitte. Sie schläft.'],
      [YL, 'Ihr bringt Wärme mit, ihr Tauenden. Das ist hier das Gefährlichste, was man mitbringen kann.'],
      [P1, 'Wer ist sie?'],
      [YL, 'Meine Tochter. Dreizehn Jahre und ein Frühling. Länger nicht.'],
      [YL, 'Sie ist im Frühjahr gegangen. Im Sommer hat ihr Vater die Ketten ziehen lassen. Für sie, sagte er.'],
      [YL, 'Ich hatte eine einzige Bedingung. Er hat sie nicht gehalten. Also halte ich.'],
      [YL, 'Hier vergeht nichts. Kein Atem, keine Stunde. Was gefroren ist, geht nicht verloren.'],
      [YL, 'Ihr seid gekommen, um etwas zu ändern. Ich sehe es an euren Händen.'],
      [YL, 'Schlaf, mein Licht, der Firn hält Wacht …', 'whisper'],
    ],
    {
      choices: [{ text: 'Wir kennen dich.', requiresFlag: 'ngplus_unlocked', next: 'dlg_boss_ylvara_pre_ng' }],
    },
  ),

  dialog('dlg_boss_ylvara_pre_ng', [
    [YL, 'Ihr schon.'],
    [YL, 'Leise diesmal.'],
    [YL, 'Ich habe geträumt, ihr hättet „tauen“ gesagt. Oder „bleiben“. Ich weiß nicht mehr, welches. Beides tat weh.'],
    [YL, 'Fangt an. Aber leise. Sie hat es nicht gern, wenn man streitet.'],
  ]),

  // D4 – bond decision (⚑): letterbox and both players stepping forward are staged in cs_boss_ylvara_death.
  dialog(
    'dlg_dec_eis',
    [
      [YL, 'Wartet.'],
      [YL, 'Ihr seid zu zweit. Dann fragt nicht einer von euch. Dann antworten beide.'],
      [YL, 'Wenn ich loslasse, taut die Halle. Sie taut mit. Alle hier oben tauen mit – die Garde, der Zug, der Mann in der Galerie.'],
      [YL, 'Und wenn ihr es nicht wollt, bleibt es still. Für immer still. Das ist kein schlechtes Wort, „immer“. Hier oben nicht.'],
      [YL, 'Lasst sie liegen. Bitte.'],
    ],
    {
      choices: [
        {
          text: 'Das Eis darf tauen.',
          setFlags: ['decision_eis_tauen', 'key_zeugin', 'story_tauherz'],
          next: 'dlg_dec_eis_tauen',
          consequence: 'Was das Eis hält, wird vergehen – alles, was es hält.',
        },
        {
          text: 'Die Stille bleibt.',
          setFlags: ['decision_eis_bewahren'],
          reward: {
            items: [{ rarity: 'rare', kind: 'artifact', artifact: 'art_ewiger_frostsplitter' }],
            characterPoints: 1,
            cosmetics: ['cos_trail_frostatem'],
          },
          next: 'dlg_dec_eis_bewahren',
          consequence: 'Nichts geht verloren. Nichts geht weiter.',
        },
      ],
    },
  ),

  dialog('dlg_dec_eis_tauen', [
    [YL, 'Zu zweit. Gut. Dann war es keiner allein.'],
    [YL, 'Und gehst du einst, so geh in Ruh …', 'whisper'],
    [YL, 'Ich lösch die – Lampe aus.', 'sad'],
    [YL, 'In meiner Hand liegt etwas, das nicht friert. Ich habe es nicht mehr losgelassen, seit sie ging. Nehmt es. Es taut als Letztes.'],
    [P1, 'Es schlägt.'],
  ]),

  dialog('dlg_dec_eis_bewahren', [
    [YL, 'Danke.'],
    [YL, 'Dann bleibt es so. Sie. Ich. Der Atem dazwischen, den keiner mehr tut.'],
    [YL, 'Nehmt einen Splitter von meiner Krone. Er vergeht nicht. Ihr werdet noch lernen, was das wert ist.'],
    [YL, 'Schlaf, mein Licht …', 'whisper'],
  ]),
);

DB.dialogs.addAll(defs);

export const FK_STORY_DIALOG_IDS: readonly string[] = defs.map((d) => d.id);
