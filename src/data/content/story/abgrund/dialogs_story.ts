/**
 * Chapter VI – in-expedition dialogs: story beats (incl. decision D10 and the E2b reveal), seal wardens,
 * boss pre-fight (with NG+ switch) and decision D6.
 * Spec: docs/STORY_BIBLE.md §3.6, §5 (Kapitel VI), §6 (D6, D10), §1.6 (S15, S16).
 *
 * Speaker notes:
 *  - In dlg_sb_ab_1 the chorus speaks with the voices of the fallen bearers; those lines use the bosses' ids so the
 *    original voice actors can be layered under the chorus texture.
 *  - Sereth (boss_stimme_der_leere) only quotes: the dead ("wir"), Oswin, young Ilm, Liora, verses. Her single own
 *    sentence is line 2 of dlg_sb_ab_6 (S15). The NG+ variant is the documented exception (§7.4).
 */
import { DB } from '../../../registry';
import type { DialogDef } from '../../../types';
import { dlg, l } from './helpers';

const LIORA = 'npc_liora';
const CHOR = 'npc_chor';
const MAREN = 'npc_maren';
const SERETH = 'boss_stimme_der_leere';
const N = 'narrator';

const list: DialogDef[] = [
  // ── sb_ab_1 – Stimmen, die man kennt (D10) ────────────────────────────────
  dlg(
    'dlg_sb_ab_1',
    [
      l(LIORA, 'Bleibt auf der Brücke. Was gleich spricht, kennt ihr.'),
      l('boss_waldhueter', 'Zweiherz. Das alte Holz ist nicht mehr im Wald. Es liegt hier unten, bei den anderen.'),
      l('boss_malgrath', 'Neuntausendvierhundertzwölf. Hier unten wird weitergezählt, Rekruten. Ohne mich.'),
      l('boss_letzter_koenig', 'Wir warten. Hier unten wartet jeder. Sagt – ist sie mit euch gekommen?'),
      l('boss_ylvara', 'Leiser, ihr Tauenden. Hier schläft niemand. Hier hören alle zu.'),
      l('boss_sandverschlinger', 'Ich wollte es vergessen. Hier unten … verliert man nichts. Man wird nur … mehr.'),
      l(CHOR, 'Hört ihr uns?'),
    ],
    {
      choices: [
        {
          text: 'Wir hören euch.',
          setFlags: ['decision_chor_antworten', 'story_chor_vertraut'],
          reward: { soulShards: 40 },
          next: 'dlg_sb_ab_1_a',
          consequence: 'Sie werden sich daran erinnern, dass ihr geantwortet habt.',
        },
        {
          text: '(Schweigen.)',
          setFlags: ['decision_chor_schweigen'],
          next: 'dlg_sb_ab_1_b',
          consequence: 'Sie fragen kein zweites Mal.',
        },
      ],
    },
  ),
  dlg('dlg_sb_ab_1_a', [
    l(CHOR, 'Ihr hört. Ihr hört uns. Ihr.'),
    l(LIORA, 'Jetzt drängen sie sich um euch. Das tut nicht weh. Es ist nur eng.'),
    l('p2', 'Es sind so viele.'),
    l(LIORA, 'Alle, die an dem Tag hier standen. Und alle, die danach kamen und nicht weiterkonnten.'),
  ]),
  dlg('dlg_sb_ab_1_b', [
    l(LIORA, 'Das dürft ihr. Schweigen ist auch eine Antwort.'),
    l(CHOR, '… dann hört wenigstens zu …', 'whisper'),
    l(LIORA, 'Weiter. Die Brücke hält. Sie hält immer etwas länger, als sie sollte.'),
  ]),

  // ── sb_ab_2 – Das erste Paar (Weiche maren) ───────────────────────────────
  dlg(
    'dlg_sb_ab_2',
    [
      l(N, 'Ein Erinnerungsecho. Ein Ritualkreis, der Kalk noch frisch. Zwei liegen darin, Hand in Hand, und atmen nicht im selben Takt.'),
      l('npc_ilm', 'Ruhig. Ihr seid in der Zuflucht. Atmet – ja, so. Gemeinsam.'),
      l('npc_ilm', 'Daran gewöhnt ihr euch. Noch seid ihr schwach. Noch.'),
      l('npc_ilm', 'Ihr seid die Ersten, die es wagen.'),
      l('p1', 'Das hat er zu uns gesagt.'),
      l(LIORA, 'Wort für Wort. Er hat sie beim ersten Mal gut gewählt. Danach hat er sie nicht mehr geändert.'),
      l(LIORA, 'Hedda und Corvin. Im Jahr sechshundertvierundvierzig. Für die beiden war es sogar wahr.'),
    ],
    {
      choices: [
        { text: 'Am Rand der Ruine steht jemand.', requiresFlag: 'decision_maren_verschweigen', next: 'dlg_sb_ab_2_a' },
        { text: 'Am Rand der Ruine steht jemand. Diesmal bleibt sie.', requiresFlag: 'decision_maren_verraten', next: 'dlg_sb_ab_2_b' },
      ],
    },
  ),
  dlg('dlg_sb_ab_2_a', [
    l(MAREN, 'Hört zu. Ich wollte sehen, wie es aussieht. Ein Band, das niemand löst.'),
    l(MAREN, 'Er hat es uns auch gesagt: die Ersten. Joss hat gelacht. „Dann sind wir eben die Ersten, die zurückkommen.“'),
    l(LIORA, 'Du hättest nicht herunterkommen müssen.'),
    l(MAREN, 'Doch. Ich wollte wissen, ob am Ende noch zwei übrig sind. – Sind es nicht.'),
  ]),
  dlg('dlg_sb_ab_2_b', [
    l(MAREN, 'Ihr habt es ihm gesagt. Ich weiß. Reva war da.'),
    l(MAREN, 'Hört trotzdem zu. Das da sind die Ersten. Er hat ihnen dasselbe erzählt wie uns und euch.'),
    l('p2', 'Wir wussten es nicht.'),
    l(MAREN, 'Nein. Keiner wusste es. Darauf baut er.'),
    l(MAREN, 'Wir sehen uns weiter unten. Oder nicht.'),
  ]),

  // ── sb_ab_3 – Die siebte Kette ────────────────────────────────────────────
  dlg('dlg_sb_ab_3', [
    l(LIORA, 'Sechs Ketten, straff. Zählt die Ankerringe, wenn ihr wollt. Es sind sechs.'),
    l('p1', 'Und die siebte?'),
    l(LIORA, 'Hängt. Seht, wohin das obere Ende führt.'),
    l(N, 'Die gerissene Kette sinkt nicht in die Tiefe. Sie läuft hinauf, über den Rand, in die Richtung, aus der ihr gekommen seid.'),
    l(LIORA, 'Am Bruch fehlt ein Glied. Es ist nicht hinuntergefallen. Jemand hat es aufgehoben.'),
    l('p2', 'Wer?'),
    l(LIORA, 'Fragt nicht mich. Fragt, wer in der Zuflucht Dinge aufhebt, die er nicht wegwerfen kann.'),
  ]),

  // ── sb_ab_4 – Der Spiegel (S16) ───────────────────────────────────────────
  dlg('dlg_sb_ab_4', [
    l(N, 'Im Kristall: ein Hang voller Geröll, Staub in der Luft, dahinter der Saum wie eine schwarze Welle. Zwei liegen im Schutt. Sie halten einander an der Hand.'),
    l('p1', 'Wer sind die zwei?'),
    l('p2', 'Sie halten sich fest.'),
    l(LIORA, 'Später. Wenn ihr es sehen wollt. Nicht so.'),
    l(LIORA, 'Der Abgrund lügt nicht. Er zeigt nur falsch herum.'),
    l(LIORA, 'Geht weiter. Ich bleibe so lange davor stehen.'),
  ]),

  // ── Seal wardens ──────────────────────────────────────────────────────────
  dlg('dlg_mb_risswandler', [
    l('ab_mb_risswandler', 'Wir sind –'),
    l('ab_mb_risswandler', '– nicht zwei. Wir waren –'),
    l('ab_mb_risswandler', '– die Ersten. Er hat gesagt, wir sind –'),
    l('ab_mb_risswandler', '– die Ersten, die es wagen. Und wir haben nicht losgelassen.'),
    l('ab_mb_risswandler', 'Lasst los. Lasst – nicht los.', 'afraid'),
  ]),
  // The twin has no words of its own: it repeats the players' last lines (dlg_sb_ab_4), swapped.
  dlg('dlg_mb_spiegelzwilling', [
    l('ab_mb_spiegelzwilling', 'Sie halten sich fest.', 'whisper'),
    l('ab_mb_spiegelzwilling', 'Wer sind die zwei?', 'whisper'),
  ]),

  // ── sb_ab_5 – Die Kanzel (E2b) ────────────────────────────────────────────
  dlg(
    'dlg_sb_ab_5',
    [
      l(LIORA, 'Sie hat euch gesehen. Jetzt singt sie nicht mehr für die Ketten. Jetzt singt sie für euch.'),
      l(SERETH, 'Hört, was wir sahen. Wir standen im Sonnenhof. Mitten am Nachmittag wurde die Sonne schwarz.'),
      l(SERETH, 'Sieben hielten sieben Ketten. Sechs an ihren Ankern im Land. Der siebte im Hof, genau über dem Tor.'),
      l(SERETH, '„Wir befehlen es. Zieht an.“', 'solemn'),
      l(SERETH, 'Das Tor wehrte sich nicht, es hörte nur auf zu nehmen. Einen Atemzug lang ging niemand. Nirgends.'),
      l(SERETH, '„Ich halte. Ich halte, Hoheit.“'),
      l(SERETH, 'Der siebte war vierundzwanzig. Er hatte dem Kind das Lesen beigebracht, das man zurückholen wollte.'),
      l(SERETH, '„Lass mich gehen.“', 'whisper'),
      l('p1', 'Und er?'),
      l(SERETH, 'Er ließ los. Der Kreis riss, und das Tor riss mit. Wir alle blieben stehen, mitten im Gehen.'),
      l(SERETH, 'Sechs hielten weiter. Fünf davon tragt jetzt ihr. Die sechste singt.'),
      l(SERETH, 'An der siebten Stelle griff ein Kind nach dem losen Ende. Es hält seitdem. Es ist müde.'),
      l(SERETH, 'Der siebte lief bis an den Saum. Er schrieb ein Lied von sieben Heiligen und setzte sich hinein. Ilmar, der Standhafte.'),
      l(SERETH, 'Er altert nicht. Das Ende seiner Kette brennt in seinem Tor. Er hält es, ohne zu tragen.'),
      l('p2', 'Ilm.'),
      l(SERETH, 'Dann suchte er Hände, die das Kind ablösen. Zwei, die einander so festhalten, dass keiner gehen kann.'),
      l(SERETH, 'Vierzehnmal. Jedem Paar sagte er: Ihr seid die Ersten.'),
      l(SERETH, 'Wir haben jedes Mal zugehört.'),
    ],
    {
      choices: [
        { text: 'Die Stimmen wenden sich euch zu.', requiresFlag: 'decision_chor_antworten', next: 'dlg_sb_ab_5_a' },
        { text: 'Sie hebt die Hand zum nächsten Vers.', requiresFlag: 'decision_chor_schweigen', next: 'dlg_sb_ab_5_b' },
      ],
    },
  ),
  dlg('dlg_sb_ab_5_a', [
    l(CHOR, 'Ihr, die antworten. Jetzt wisst ihr, was wir wissen. Was tut ihr damit?'),
    l(LIORA, 'Ihr müsst es nicht hier beantworten. Ihr dürft es ihm sagen.'),
  ]),
  dlg('dlg_sb_ab_5_b', [
    l(SERETH, 'Halte, Wort. Und du, Herz, halte am längsten.'),
    l(LIORA, 'Sie fängt wieder an. Sie kann nicht anders. Noch nicht.'),
  ]),

  // ── Boss: pre-fight verse (+ NG+ switch) ──────────────────────────────────
  dlg(
    'dlg_boss_stimme_der_leere_pre',
    [
      l(SERETH, 'Wer hält die Wurzel? – Wir halten.', 'solemn'),
      l(SERETH, 'Wer hält das Wort? – Wir halten.', 'solemn'),
      l(SERETH, 'Wer löst uns ab? – …'),
    ],
    { choices: [{ text: 'Wir kennen dich.', requiresFlag: 'ngplus_unlocked', next: 'dlg_boss_stimme_der_leere_pre_ng' }] },
  ),
  dlg('dlg_boss_stimme_der_leere_pre_ng', [
    l(SERETH, 'Ihr seid wieder da. Ich höre es an eurem Atem. Er geht noch im selben Takt.'),
    l(SERETH, 'Diesmal singe ich nicht für die Ketten. Ich singe, damit ihr den Weg kennt.'),
    l(SERETH, 'Hört gut zu. Beim letzten Vers dürft ihr mich unterbrechen.'),
  ]),

  // ── D6 – dlg_dec_lied (in cs_boss_stimme_der_leere_death) ─────────────────
  dlg(
    'dlg_dec_lied',
    [
      l(N, 'Die Pfeifen verstummen, eine nach der anderen. Sereth sinkt auf die Kanzel. Aus dem Riss, wo ihr Mund wäre, kommt nur noch ein Vers.'),
      l(SERETH, 'Und du, Herz, halte …', 'whisper'),
      l(LIORA, 'Sie singt die Zeile nicht zu Ende. Sie hält sie euch hin.'),
      l(LIORA, 'Sie fragt, ob ihr weitersingt. Antwortet ihr, nicht mir.'),
    ],
    {
      choices: [
        {
          text: 'Schweig. Es ist genug.',
          setFlags: ['decision_lied_schweigen', 'key_vers'],
          reward: { cosmetics: ['cos_title_die_zuhoeren'] },
          next: 'dlg_dec_lied_schweigen',
          consequence: 'Das Lied endet. Was es gehalten hat, haltet ihr – ohne Worte.',
        },
        {
          text: 'Wir singen weiter.',
          setFlags: ['decision_lied_weitersingen'],
          reward: { coopPoints: 2 },
          next: 'dlg_dec_lied_weitersingen',
          consequence: 'Das Bindelied geht auf euer Band über. Es hält euch fester – und alle anderen auch.',
        },
      ],
    },
  ),
  dlg('dlg_dec_lied_schweigen', [
    l(N, 'Der Vers bricht ab. Dann ist da nichts mehr. Kein Ton, kein Nachhall.'),
    l(LIORA, 'Hört ihr das? So klingt es, wenn sie nicht mehr halten muss.'),
    l(CHOR, 'Es ist still. Hört ihr uns trotzdem?'),
  ]),
  dlg('dlg_dec_lied_weitersingen', [
    l('p1', '… halte am längsten.'),
    l(N, 'Der Vers geht in euch über, leise, wie ein zweiter Puls. Der Riss in Sereths Gesicht schließt sich.'),
    l(LIORA, 'Jetzt singt ihr es. Es hält euch fester zusammen. Und alle anderen auch.'),
    l(CHOR, 'Ihr auch? Ihr auch.', 'sad'),
  ]),

  // ── sb_ab_6 – Ihr eigener Satz (S15, Weiche lied) ─────────────────────────
  dlg(
    'dlg_sb_ab_6',
    [
      l(N, 'Sereth liegt am Rand der Kanzel. Zum ersten Mal kommt aus dem Riss kein Chor. Nur Atem.'),
      l(SERETH, 'Er heißt nicht Verschlinger.', 'whisper'),
    ],
    {
      choices: [
        { text: 'Sie holt noch einmal Luft.', requiresFlag: 'decision_lied_schweigen', next: 'dlg_sb_ab_6_a', reward: { lore: ['lore_ab_11', 'lore_ab_08'] } },
        { text: 'Das Lied summt in eurem Band.', requiresFlag: 'decision_lied_weitersingen', next: 'dlg_sb_ab_6_b', reward: { lore: ['lore_ab_11', 'lore_ab_08'] } },
      ],
    },
  ),
  dlg('dlg_sb_ab_6_a', [
    l(SERETH, 'Tor im Grund, wir bringen dir die Unseren.', 'whisper'),
    l(LIORA, 'Das ist nicht ihr Lied. Das ist das ältere. Damit hat man das Tor geöffnet, bevor man es zugebunden hat.'),
    l(LIORA, 'Merkt es euch. Sie hat es siebenhundert Jahre für euch aufgehoben.'),
    l(LIORA, 'Jetzt wisst ihr, wer mich hält. Fragt ihn selbst, warum.'),
  ]),
  dlg('dlg_sb_ab_6_b', [
    l(N, 'Sereth schließt die Augen. Das Bindelied summt in euch weiter, gleichmäßig, wie ein zweiter Herzschlag.'),
    l(LIORA, 'Sie hätte euch noch ein anderes Lied gezeigt. Jetzt ist kein Platz mehr dafür.'),
    l(LIORA, 'Jetzt wisst ihr, wer mich hält. Fragt ihn selbst, warum.'),
  ]),
];

DB.dialogs.addAll(list);
