/**
 * Chapter V story-beat dialogs (dlg_sb_vw_1 … _6 + branch continuations).
 *
 * Revelation timing (bible §14.3): before dlg_sb_vw_5 nobody says that the bearers still live or that the burden
 * passes on. Nobody names Ilm as a bearer in this chapter. Liora never says Ilm's name ("den am Tor").
 */
import { DB } from '../../../registry';
import { dialog } from './helpers';

const LIORA = 'npc_liora';

DB.dialogs.addAll([
  // sb_vw_1 – Wegweiser ohne Schrift (signpost_ruin)
  dialog('dlg_sb_vw_1', [
    [LIORA, 'Seht. Alles glatt. Die Wegweiser, die Grabsteine, die Münzen im Sand.'],
    [LIORA, 'Was hier jemand gewusst hat, hat der Sand abgeschliffen. Langsam. Wie Wasser einen Stein.'],
    ['p1', 'Hier sind Kerben.'],
    [LIORA, 'Zwei. Frisch.'],
    [LIORA, 'Jemand hat gezählt. Eins, zwei. Damit er nicht vergisst, dass er zu zweit war.'],
    ['p2', 'Und eine dritte?'],
    [LIORA, 'Gibt es nicht. Vielleicht hat er sie nicht mehr gebraucht. Vielleicht hat er nicht mehr gewusst, wofür.'],
    ['npc_chor', 'Zählt weiter. Wir haben aufgehört.', 'whisper'],
    [LIORA, 'Ritzt eure eigenen, wenn ihr wollt. Ich sehe so lange weg.'],
  ]),

  // sb_vw_2 – Quendels Kontobuch (camp_merchant)
  dialog(
    'dlg_sb_vw_2',
    [
      ['npc_quendel', 'Werte Kundschaft. Ihr sucht Schrift? In diesem Land gibt es nur noch meine.'],
      ['npc_quendel', 'Schulden vergisst der Sand nicht. Er hat es versucht, glaubt mir. Das Buch ist schwerer als er.'],
      ['p1', 'Zeig es uns.'],
      ['npc_quendel', 'Seite vierzehn, wenn’s beliebt. Ein treuer Kunde. Bundringe, Eisen, schlicht, immer ein Paar.'],
      ['npc_quendel', 'Das erste im Jahr sechshundertvierundvierzig. Das nächste vier Jahre darauf. Und so fort.'],
      ['npc_quendel', 'Vierzehn Paar über sechzig Jahre. Käufer: Herr I. Zahlt bar. Fragt nie nach dem Preis.'],
      [LIORA, 'Lest die letzte Zeile.'],
      ['npc_quendel', 'Das vierzehnte Paar. Abgeholt im Jahr siebenhundertdrei, im Frühjahr. Kurz vor dem Saumbruch.'],
      ['npc_quendel', 'Auf Treu und Waage: Die Ringe an euren Fingern sind von mir. Ich erkenne meine Ware.'],
      [LIORA, 'Fragt nicht ihn. Fragt den am Tor.'],
    ],
    { setFlags: ['story_kontobuch'] },
  ),

  // sb_vw_3 – Der Lehrsaal (lecture_hall_buried); memory echo, Merek still has all his words here.
  dialog('dlg_sb_vw_3', [
    ['boss_sandverschlinger', 'Das Tor im Grund nimmt. Es fragt nicht, wen. Es fragt nicht, wann. Das ist sein einziger Fehler.'],
    ['boss_sandverschlinger', 'Man legt ihm Ketten an. Sieben. Nicht, um es zu schließen. Um es zu lenken.'],
    ['npc_ilm', 'Meister. Was wird aus denen, die es dann nicht nimmt?'],
    ['boss_sandverschlinger', 'Sie bleiben. Ist das nicht der Sinn der Übung, Ilm?'],
    ['npc_ilm', 'Und wenn einer nicht bleiben will?'],
    ['boss_sandverschlinger', 'Dann fragt man ihn nicht. – Setz dich. Du stehst schon wieder.'],
    [LIORA, 'Gleich dreht er sich um. Seht hin.'],
    ['p1', 'Das ist er. Vom Tor.'],
    [LIORA, 'Ja. Er.'],
  ]),

  // sb_vw_4 – Die Dreizehn (vault_glass)
  dialog(
    'dlg_sb_vw_4',
    [
      [LIORA, 'Was draußen vergessen wird, weht hierher. Es setzt sich im Glas ab. Wie Salz in einer Schale.'],
      ['p2', 'Das sind Namen.'],
      [LIORA, 'Paare. Mit Jahreszahl. Lest sie laut, wenn ihr wollt. Hier hört sie sonst keiner mehr.'],
      [LIORA, 'Tilda und Bero. Ihr kennt ihr Tagebuch. – Ganz unten: Maren und Joss.'],
      ['npc_chor', 'Lest uns auch vor. Wir stehen auf keiner Tafel.', 'whisper'],
      [LIORA, 'Und daneben, im Glas. Das Gesicht aus dem Wald. Das, das jemand vom Wandbild gekratzt hat.'],
      [LIORA, 'Der Sand hebt alles auf, was einer loswerden will. Gerade das.'],
      ['p1', 'Das Gesicht kennen wir.'],
      [LIORA, 'Sagt es nicht hier. Ich darf nicht. Das Tor hört zu.'],
    ],
    { setFlags: ['story_register_der_dreizehn'] },
  ),

  // sb_vw_5 – Der Vertrag der Sieben (ritual_archive) – E2a
  dialog(
    'dlg_sb_vw_5',
    [
      [LIORA, 'Hier. In seiner Hand. Er hat alles zu Sand gemahlen, nur das hier nicht. Er konnte es nicht.'],
      [LIORA, 'Ich lese es euch vor. Ihr sollt es von mir hören. Nicht von ihm.'],
      [LIORA, '„Sieben ziehen an. Jeder Träger hält seine Kette, bis das Werk vollbracht ist. Keiner lässt los, ehe die Krone es erlaubt.“', 'solemn'],
      [LIORA, '„Fällt ein Träger, geht seine Last auf den über, der ihn fällt – sofern zwei Seelen sie teilen. Eine einzelne zerreißt daran.“', 'solemn'],
      ['p2', 'Die Siegel …'],
      [LIORA, 'Sind keine Steine. Sie sind es. Der Hüter. Der Marschall. Mein Vater. Meine Mutter.'],
      [LIORA, 'Ihr habt nichts geheilt. Ihr habt aufgehoben, was sie nicht mehr halten konnten.'],
      ['p1', 'Wir tragen vier.'],
      [LIORA, 'Gleich fünf.'],
      [LIORA, 'Er wartet da drin. Er weiß es auch. Er hat es ja aufgeschrieben.'],
    ],
    {
      setFlags: ['story_e2a'],
      choices: [{ text: 'Wir gehen weiter.', reward: { cosmetics: ['cos_title_vierzehnte'] } }],
    },
  ),

  // sb_vw_6 – Du wusstest es (ritual_archive_after); branch on D5
  dialog(
    'dlg_sb_vw_6',
    [
      ['p1', 'Du wusstest es.'],
      [LIORA, 'Ja.'],
      [LIORA, 'Hätte ich es gesagt, wärt ihr umgekehrt. Dann hätte er am Tor das nächste Paar gebunden.'],
      [LIORA, 'Und das nächste. Ich habe sie alle kommen sehen. Keines kam weit genug, um zu fragen.'],
      [LIORA, 'Du und du seid das erste.'],
      ['p2', 'Und jetzt?'],
      [LIORA, 'Jetzt fragt ihr. Ich antworte, so weit ich darf.', 'sad'],
    ],
    {
      choices: [
        { text: 'Er hatte einen Namen.', requiresFlag: 'decision_name_nennen', next: 'dlg_sb_vw_6_a', reward: { lore: ['lore_vw_08'] } },
        { text: 'Er hat keinen mehr.', requiresFlag: 'decision_name_verwehen', next: 'dlg_sb_vw_6_b', reward: { lore: ['lore_vw_08'] } },
      ],
    },
  ),
  dialog('dlg_sb_vw_6_a', [
    [LIORA, 'Merek. Er hat mir das Lesen beigebracht. Mit Kreide, hier auf dem Boden, als ich klein war.'],
    [LIORA, 'Er hat sich geschämt bis zuletzt. Jetzt ist er mit sich fertig. Das schaffen nicht viele.'],
  ]),
  dialog('dlg_sb_vw_6_b', [
    [LIORA, 'Dann ist er leicht gegangen. Leichter, als er durfte.'],
    [LIORA, 'Einer muss sich an ihn erinnern. Ich tue es. Ich vergesse nicht gut.'],
  ]),
]);
