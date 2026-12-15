/**
 * Chapter V combat dialogs: the crypt warden's question, the Sandverschlinger before the fight (with NG+ branch)
 * and decision D5 (dlg_dec_name) with one continuation per option.
 *
 * Merek's grammar (bible §3.5): loses words mid-sentence and asks for them, no names, scholar's tone in ruins,
 * sudden fast academic passages. In the NG+ branch he remembers everything and hates it.
 */
import { DB } from '../../../registry';
import { VW_LORE_IDS, dialog } from './helpers';

const MEREK = 'boss_sandverschlinger';
const GRAB = 'vw_mb_grabwaechter';

DB.dialogs.addAll([
  // vw_exp1 finale – whatever the players answer, the warden takes it.
  dialog('dlg_mb_grabwaechter', [[GRAB, 'Name.']], {
    choices: [
      { text: 'Wir nennen ihn nicht.', next: 'dlg_mb_grabwaechter_genommen' },
      { text: 'Wir sind zwei.', next: 'dlg_mb_grabwaechter_genommen' },
      { text: '(Schweigen.)', next: 'dlg_mb_grabwaechter_genommen' },
    ],
  }),
  dialog('dlg_mb_grabwaechter_genommen', [[GRAB, 'Genommen.']]),

  // vw_exp3 – before the fight (played inside cs_boss_sandverschlinger_intro)
  dialog(
    'dlg_boss_sandverschlinger_pre',
    [
      [MEREK, 'Ihr tragt etwas. Ich wusste das Wort dafür. Es ist … schwer. Und es gehört einem nicht.'],
      [MEREK, 'Sagt es nicht. Ich habe es mit Mühe verloren.'],
      ['p1', 'Wir haben deinen Vertrag gelesen.'],
      [MEREK, 'Vertrag. Ein … Blatt, auf dem zwei einander etwas … Ich habe viele davon gemahlen.'],
      [MEREK, 'Diesen nicht. Die Hand, die ihn hält, ist meine. Ich hätte die Hand mitmahlen sollen.'],
      [MEREK, 'Die Last geht auf den über, der den Träger fällt, sofern zwei sie teilen, die einzelne Seele zerreißt, das ist belegt, das ist in drei Versuchen –'],
      [MEREK, '… Wer hat das gesagt? Nicht ich. Ich weiß nichts mehr. Das ist die einzige Arbeit, die mir noch gelingt.'],
      [MEREK, 'Kommt näher. Ich mahle auch euch. Es tut nicht weh. Man weiß hinterher nur nicht mehr, dass es wehtat.'],
    ],
    { choices: [{ text: 'Wir kennen dich.', requiresFlag: 'ngplus_unlocked', next: 'dlg_boss_sandverschlinger_pre_ng' }] },
  ),
  dialog('dlg_boss_sandverschlinger_pre_ng', [
    [MEREK, 'Ja. Ihr. – Ich weiß es. Ich weiß alles wieder. Jedes Wort, jede Seite, jeden Namen.', 'angry'],
    [MEREK, 'Die Schwelle vergisst niemanden, der sie getragen hat. Sie hat es mir zurückgegeben. Alles. Ungefragt.'],
    [MEREK, 'Wisst ihr, wie schwer ein Name ist, den man nicht mehr loswird? Ich mahle seit dem ersten Satz. Es wird kein Sand mehr.'],
    [MEREK, 'Merek Tholen. Erzarchivar von Sahrem. Schuldig. – Fangt an. Bitte.', 'solemn'],
  ]),

  // D5 – played inside cs_boss_sandverschlinger_death
  dialog(
    'dlg_dec_name',
    [
      [MEREK, 'Da ist noch … etwas. Ein Rest. Ganz unten, wo der Sand nicht hinkommt.'],
      [MEREK, 'Ein Wort. Zwei Silben? Vier. Ich höre sie, wenn der Boden sich dreht.'],
      [MEREK, 'Nehmt mir den Rest. Sagt ihn nicht. Lasst ihn … verwehen.'],
      ['npc_liora', 'Er bittet euch darum. Ich sage nichts dazu. Ich habe ihn gekannt.'],
    ],
    {
      choices: [
        {
          text: '„Du heißt Merek Tholen.“',
          setFlags: ['decision_name_nennen', 'key_vers'],
          reward: { lore: [...VW_LORE_IDS] },
          consequence: 'Er wird sich erinnern – an alles. Was er vergessen wollte, gehört dann wieder allen.',
          next: 'dlg_dec_name_nennen',
        },
        {
          text: '„Vergiss.“',
          setFlags: ['decision_name_verwehen'],
          reward: { items: [{ rarity: 'epic', kind: 'artifact', artifact: 'art_sanduhr_des_vergessenen' }] },
          consequence: 'Er darf vergessen. Was nur er noch wusste, verweht mit ihm.',
          next: 'dlg_dec_name_verwehen',
        },
      ],
    },
  ),
  dialog('dlg_dec_name_nennen', [
    [MEREK, 'Merek. – Tholen.'],
    [MEREK, 'Sahrem. Das Archiv. Der Sonnenhof. Ein Kind mit Kreide an den Fingern. Ein Junge in der dritten Reihe.'],
    [MEREK, 'Jetzt weiß ich wieder, wofür ich mich schäme. Das ist besser.', 'sad'],
    [MEREK, 'Unter dem Pult liegt ein Blatt, das ich nie gemahlen habe. Ein Lied, das man nicht für die Toten singt. Mit ihnen. Nehmt es mit.'],
    ['npc_liora', 'Ich weiß noch, wie man „Tholen“ schreibt. Du hast es mir gezeigt.'],
    [MEREK, 'Gut. – Gut.'],
  ]),
  dialog('dlg_dec_name_verwehen', [
    [MEREK, 'Danke. Ich … wofür danke ich?'],
    [MEREK, 'Da ist nichts mehr. Wie still das ist.'],
    ['npc_liora', 'Er hat mir das Schreiben beigebracht. Jetzt weiß das nur noch ich.', 'sad'],
  ]),
]);
