/**
 * Cast of the campaign: the seven hub NPCs and the recurring wandering characters.
 *
 * Source of truth for personalities, arcs and dialog ownership: docs/STORY_BIBLE.md (§4 cast, §8 hub dialogs).
 * This file only declares WHO exists and WHICH dialog ids they offer in which order; the DialogDefs themselves
 * are written by the story packages (./<package>/). The owning package of every dialog id is noted per entry.
 *
 * `dialogs` semantics (NpcDef): the first entry whose conditions match is used; `once` entries are skipped after
 * they have been played. Chapter reactions (`dlg_<npc>_nach_<k>`) have mutually exclusive flag windows
 * (from `exp_<k>_exp3_done` until the next chapter's first expedition), so they are listed chronologically.
 * The desert's forgetting (§5 Kapitel V) ends when the seal is carried, i.e. with `exp_vw_exp3_done`.
 */
import { DB } from '../../registry';
import type { NpcDef } from '../../types';

type DialogRef = NpcDef['dialogs'][number];

/** Region short codes in play order. */
const CHAPTER_ORDER = ['fw', 'al', 'vr', 'fk', 'vw', 'ab', 'fi'];

/**
 * One-time reaction to a finished chapter: available as soon as the seal expedition of chapter `k` is done
 * (`exp_<k>_exp3_done` – the engine sets it; the seal quest's own completeFlags come later, at the hand-in, so the
 * `talk` objective of `mq_<k>_3` must not wait for `seal_<n>_restored`). The window closes when the players set out
 * into the next chapter (`exp_<next>_exp1_done`); the last reaction (`ab`) stays open, chapter VII has none.
 * `k` is the region short code of the chapter and the owning story package.
 */
function chapterReply(npcShort: string, k: string): DialogRef {
  const ref: DialogRef = { id: `dlg_${npcShort}_nach_${k}`, requiresFlag: `exp_${k}_exp3_done`, once: true };
  const next = CHAPTER_ORDER[CHAPTER_ORDER.indexOf(k) + 1];
  if (next && next !== 'fi') ref.notFlag = `exp_${next}_exp1_done`;
  return ref;
}

/**
 * Ilm's briefing for chapter `k`: after the previous seal is carried, until the players have set out into the
 * chapter (a briefing heard after the first expedition would come out of order).
 */
function briefing(k: string, prevSeal?: number): DialogRef {
  const ref: DialogRef = { id: `dlg_ilm_auftrag_${k}`, notFlag: `exp_${k}_exp1_done`, once: true };
  if (prevSeal) ref.requiresFlag = `seal_${prevSeal}_restored`;
  return ref;
}

/** Repeatable fallback loops (package: global), newest act first. */
function defaultLoops(npcShort: string): DialogRef[] {
  return [
    { id: `dlg_${npcShort}_default_3`, requiresFlag: 'seal_5_restored' },
    { id: `dlg_${npcShort}_default_2`, requiresFlag: 'seal_3_restored' },
    { id: `dlg_${npcShort}_default_1` },
  ];
}

// ─────────────────────────────────────────────────────────────────────────────
// Hub NPCs — Die Letzte Zuflucht
// ─────────────────────────────────────────────────────────────────────────────

const brannok: NpcDef = {
  id: 'npc_brannok',
  name: 'Brannok',
  title: 'Schmied der Zuflucht',
  desc: 'Wortkarg, verlässlich, seit dreißig Jahren am selben Amboss. Brannok glaubt nur, was man anfassen kann – und fasst alles an.',
  model: 'npc_brannok',
  color: '#ff8a3c',
  voiceProfile:
    'Mann, Mitte 50. Tiefer, kratziger Bass. Langsam, viel Luft zwischen den Sätzen, nie mehr als zwei Sätze am Stück. Leichte süddeutsch-alpenländische Färbung, nie derb. Beginnt oft mit einem gebrummten „Hm.“',
  building: 'smith',
  dialogs: [
    { id: 'dlg_brannok_ng', requiresFlag: 'ngplus_unlocked', once: true }, // global
    { id: 'dlg_brannok_intro', once: true }, // global
    chapterReply('brannok', 'fw'), // fluesterwald
    chapterReply('brannok', 'al'), // aschelande
    chapterReply('brannok', 'vr'), // versunkenes_reich
    chapterReply('brannok', 'fk'), // frostkrone
    chapterReply('brannok', 'vw'), // vergessene_wueste — confession: weapons of the earlier pairs
    chapterReply('brannok', 'ab'), // abgrund
    // abgrund — reforges Orrin's chain link into the closing ring; sets story_glied_geschmiedet
    { id: 'dlg_brannok_glied', requiresFlag: 'story_glied_erhalten', notFlag: 'story_glied_geschmiedet' },
    ...defaultLoops('brannok'), // global
  ],
  barks: [
    'Hm.',
    'Stahl lügt nicht.',
    'Zeigt her, ihr zwei.',
    'Das hält. Frag nicht, wie lang.',
    'Erst das Feuer. Dann reden.',
    'Hm. Ihr lebt. Die Klinge auch.',
  ],
};

const ysolde: NpcDef = {
  id: 'npc_ysolde',
  name: 'Ysolde',
  title: 'Alchemistin',
  desc: 'Scharf, neugierig, trocken. Ysolde behandelt alles als Befund – Wunden, Wunder und sich selbst.',
  model: 'npc_ysolde',
  color: '#7fd08a',
  voiceProfile:
    'Frau, Ende 30. Heller, klarer Mezzosopran. Schnell, sehr präzise artikuliert, leicht norddeutsch. Schließt Beobachtungen mit einem knappen „Notiert.“ oder „Interessant.“ Ab Kapitel 3 gelegentlich ein unterdrücktes Husten.',
  building: 'alchemist',
  dialogs: [
    { id: 'dlg_ysolde_ng', requiresFlag: 'ngplus_unlocked', once: true }, // global
    { id: 'dlg_ysolde_intro', once: true }, // global
    chapterReply('ysolde', 'fw'), // fluesterwald
    chapterReply('ysolde', 'al'), // aschelande
    chapterReply('ysolde', 'vr'), // versunkenes_reich
    // frostkrone — the Grey Fever comes out; starts sq_ysolde_fieber; sets story_ysolde_fieber
    { id: 'dlg_ysolde_fieber', requiresFlag: 'exp_fk_exp1_done', once: true },
    chapterReply('ysolde', 'fk'), // frostkrone
    // frostkrone — decision D9 (decision_tauherz_*); sets story_tauherz_entschieden
    { id: 'dlg_ysolde_tauherz', requiresFlag: 'story_tauherz', notFlag: 'story_tauherz_entschieden' },
    chapterReply('ysolde', 'vw'), // vergessene_wueste — confession: threshold water
    chapterReply('ysolde', 'ab'), // abgrund
    ...defaultLoops('ysolde'), // global
  ],
  barks: [
    'Hand her. Beide.',
    'Interessant.',
    'Notiert.',
    'Tut das weh? Nein? Schade. Das wäre einfacher gewesen.',
    'Nichts anfassen, was dampft.',
    'Ihr atmet im selben Takt. Fällt euch das auf?',
  ],
};

const orrin: NpcDef = {
  id: 'npc_orrin',
  name: 'Orrin',
  title: 'Artefaktmeister',
  desc: 'Ein schrulliger Sammler, der mit seinen Stücken spricht und jedes in Wintern bewertet. Großzügig im Kleinen, geizig im Großen.',
  model: 'npc_orrin',
  color: '#d9b36a',
  voiceProfile:
    'Mann, Ende 60. Hoher, knarziger Tenor. Sprunghaftes Tempo, leises Kichern zwischen den Sätzen, rheinisch angehauchter, weicher Singsang. Senkt die Stimme bei „unter uns“.',
  building: 'artifact',
  dialogs: [
    { id: 'dlg_orrin_ng', requiresFlag: 'ngplus_unlocked', once: true }, // global
    { id: 'dlg_orrin_intro', once: true }, // global
    chapterReply('orrin', 'fw'), // fluesterwald
    chapterReply('orrin', 'al'), // aschelande
    chapterReply('orrin', 'vr'), // versunkenes_reich
    chapterReply('orrin', 'fk'), // frostkrone
    chapterReply('orrin', 'vw'), // vergessene_wueste — confession: relic smuggler
    // abgrund — shows the link of the seventh chain; starts sq_orrin_glied
    { id: 'dlg_orrin_kettenglied', requiresFlag: 'exp_ab_exp2_done', once: true },
    chapterReply('orrin', 'ab'), // abgrund
    ...defaultLoops('orrin'), // global
  ],
  barks: [
    'Vorsicht mit der Kleinen da, die beißt.',
    'Sagen wir … drei gute Winter.',
    'Unter uns: Das ist mehr wert, als ihr wisst.',
    'Nicht pusten. Sie mag das nicht.',
    'Alles hat einen Preis. Manches hat zwei.',
  ],
};

const selma: NpcDef = {
  id: 'npc_selma',
  name: 'Selma',
  title: 'Archivarin',
  desc: 'Genau, streng, zärtlich zu Büchern. Selma hält Ordnung für eine Form von Anstand und die Chronik für das Gedächtnis der Zuflucht.',
  model: 'npc_selma',
  color: '#b9a7e0',
  voiceProfile:
    'Frau, um 60. Warmer, tiefer Alt. Ruhig, sehr deutliche Endsilben, bühnennahes Hochdeutsch ohne Verschleifungen. Zitiert mit Quelle. Sagt „man“, wenn sie „ich“ meint.',
  building: 'library',
  dialogs: [
    { id: 'dlg_selma_ng', requiresFlag: 'ngplus_unlocked', once: true }, // global
    { id: 'dlg_selma_intro', once: true }, // global
    chapterReply('selma', 'fw'), // fluesterwald
    chapterReply('selma', 'al'), // aschelande
    chapterReply('selma', 'vr'), // versunkenes_reich
    chapterReply('selma', 'fk'), // frostkrone
    // vergessene_wueste — her desert pages are blank; she forgot the players were gone
    { id: 'dlg_selma_vw_vergessen', requiresFlag: 'exp_vw_exp1_done', notFlag: 'exp_vw_exp3_done', once: true },
    chapterReply('selma', 'vw'), // vergessene_wueste — confession: one handwriting for 31 gatekeepers
    chapterReply('selma', 'ab'), // abgrund
    // abgrund — reads the truth to the refuge; starts sq_dritter_weg
    { id: 'dlg_selma_verlesung', requiresFlag: 'story_ilm_gestanden', once: true },
    ...defaultLoops('selma'), // global
  ],
  barks: [
    'Nicht „ungefähr“. Genau.',
    'Laut der dritten Abschrift …',
    'Bitte nichts ins Regal zurückstellen. Das mache ich.',
    'Man gewöhnt sich Genauigkeit nicht ab.',
    'Leise. Die Tinte ist noch nicht trocken.',
  ],
};

const reva: NpcDef = {
  id: 'npc_reva',
  name: 'Reva',
  title: 'Meisterin der Trainingshalle',
  desc: 'Früher Saumgängerin, heute die härteste Lehrerin der Zuflucht. Reva zeigt Zuneigung, indem sie niemanden schont.',
  model: 'npc_reva',
  color: '#c9584f',
  voiceProfile:
    'Frau, Anfang 40. Rauer, dunkler Alt. Kurzes, hartes Tempo, Befehlsform, zählt Wiederholungen. Leicht ostdeutsch-trockene Färbung. Lacht nie laut.',
  building: 'training',
  dialogs: [
    { id: 'dlg_reva_ng', requiresFlag: 'ngplus_unlocked', once: true }, // global
    { id: 'dlg_reva_intro', once: true }, // global
    chapterReply('reva', 'fw'), // fluesterwald
    // aschelande — only if the players told Ilm about Maren: she found her and let her go
    { id: 'dlg_reva_maren', requiresFlag: 'decision_maren_verraten', once: true },
    chapterReply('reva', 'al'), // aschelande
    chapterReply('reva', 'vr'), // versunkenes_reich
    chapterReply('reva', 'fk'), // frostkrone
    chapterReply('reva', 'vw'), // vergessene_wueste — confession: she carried the players in
    chapterReply('reva', 'ab'), // abgrund
    ...defaultLoops('reva'), // global
  ],
  barks: [
    'Nochmal.',
    'Näher zusammen, Paar.',
    'Stellung.',
    'Ihr kämpft wie zwei Leute. Abgewöhnen.',
    'Ihr lebt. Gut. Nochmal.',
    'Drei. Vier. Nicht nachlassen.',
  ],
};

const ilm: NpcDef = {
  id: 'npc_ilm',
  name: 'Ilm',
  title: 'Torwächter',
  desc: 'Der Hüter des Expeditionsportals. Sanft, geduldig, immer am Tor. In der Zuflucht heißt es: Jeder Torwächter heißt Ilm.',
  model: 'npc_ilm',
  color: '#e8dfc8',
  voiceProfile:
    'Mann, wirkt Mitte 40. Weicher, heller Bariton. Langsam, fast priesterlich, tröstlich, völlig dialektfrei. Betont das Wort „noch“. Im Geständnis (dlg_ilm_gestaendnis) dieselbe Stimme ohne Atemstütze: flach, schnell, wie ein verlesenes Urteil.',
  building: 'portal',
  dialogs: [
    { id: 'dlg_ilm_ng', requiresFlag: 'ngplus_unlocked', once: true }, // global
    { id: 'dlg_ilm_intro', once: true }, // global
    briefing('fw'), // fluesterwald — briefing
    chapterReply('ilm', 'fw'), // fluesterwald
    briefing('al', 1), // aschelande
    chapterReply('ilm', 'al'), // aschelande — branches on decision_maren_*
    briefing('vr', 2), // versunkenes_reich
    chapterReply('ilm', 'vr'), // versunkenes_reich
    briefing('fk', 3), // frostkrone
    chapterReply('ilm', 'fk'), // frostkrone
    briefing('vw', 4), // vergessene_wueste
    chapterReply('ilm', 'vw'), // vergessene_wueste — refuses to explain
    briefing('ab', 5), // abgrund
    // abgrund — the confession; ends with decision D11; sets story_ilm_gestanden (required by fi_exp1)
    { id: 'dlg_ilm_gestaendnis', requiresFlag: 'exp_ab_exp3_done', notFlag: 'story_ilm_gestanden' },
    { id: 'dlg_ilm_auftrag_fi', requiresFlag: 'story_ilm_gestanden', once: true }, // finsternis
    { id: 'dlg_ilm_default_vergeben', requiresFlag: 'decision_ilm_vergeben' }, // abgrund
    { id: 'dlg_ilm_default_verstossen', requiresFlag: 'decision_ilm_verstossen' }, // abgrund
    ...defaultLoops('ilm'), // global
  ],
  barks: [
    'Noch hält es.',
    'Atmet. Gemeinsam.',
    'Das Tor ist offen, meine Gebundenen.',
    'Ich bin hier. Ich bin immer hier.',
    'Geht nicht einzeln. Nie einzeln.',
  ],
};

const fenn: NpcDef = {
  id: 'npc_fenn',
  name: 'Fenn',
  title: 'Chronist',
  desc: 'Der jüngste Chronist, den die Zuflucht je hatte. Fenn schreibt alles mit, streicht die Hälfte und hütet die Trophäenhalle.',
  model: 'npc_fenn',
  color: '#8fc7e8',
  voiceProfile:
    'Mann, Anfang 20. Heller Tenor. Schnell, stolpert über eigene Sätze und setzt neu an („Also – nein. Anders.“). Hochdeutsch mit leicht fränkischem R. Wird über die Kampagne langsamer und tiefer; im Epilog ruhig.',
  building: 'trophy',
  dialogs: [
    { id: 'dlg_fenn_ng', requiresFlag: 'ngplus_unlocked', once: true }, // global
    { id: 'dlg_fenn_intro', once: true }, // global
    chapterReply('fenn', 'fw'), // fluesterwald
    chapterReply('fenn', 'al'), // aschelande
    chapterReply('fenn', 'vr'), // versunkenes_reich
    chapterReply('fenn', 'fk'), // frostkrone
    // vergessene_wueste — his desert page is blank; he blames the ink
    { id: 'dlg_fenn_vw_leere_seite', requiresFlag: 'exp_vw_exp1_done', notFlag: 'exp_vw_exp3_done', once: true },
    chapterReply('fenn', 'vw'), // vergessene_wueste — shows the second chronicle; starts sq_vw_namen_der_dreizehn
    chapterReply('fenn', 'ab'), // abgrund
    ...defaultLoops('fenn'), // global
  ],
  barks: [
    'Also – nein. Anders.',
    'Wie schreibt man das? Mit einem L?',
    '„Und sie gingen.“ Das stimmt wenigstens.',
    'Nicht anfassen, das ist noch nicht eingetragen!',
    'Darf ich das so aufschreiben?',
  ],
};

// ─────────────────────────────────────────────────────────────────────────────
// Recurring characters outside the hub
// ─────────────────────────────────────────────────────────────────────────────

/** The ghostly guide before her name is known (chapters 1–4, up to and including sb_fk_5). */
const laternenkind: NpcDef = {
  id: 'npc_laternenkind',
  name: 'Das Laternenkind',
  title: 'Ein Licht zwischen den Stämmen',
  desc: 'Ein Mädchen mit einer kleinen Laterne, barfuß, in einem zu großen Reisemantel. Es geht voraus und wartet.',
  model: 'npc_laternenkind',
  color: '#f2d58a',
  voiceProfile:
    'Mädchen, 12–14. Klar, leise, sehr ruhig, ernst ohne Kindchenton. Kaum hörbarer zweiter Einsatz wie ein Echo, das zu früh kommt. Hochdeutsch. Sagt „du und du“, nie „tot“ oder „sterben“ – sie sagt „gehen“.',
  dialogs: [{ id: 'dlg_laternenkind_default' }], // global — fallback outside story beats
  barks: ['Du und du.', 'Hier entlang.', 'Leiser. Sie hören zu.', 'Ich warte vorn.'],
};

/** The same character from sb_fk_6 onwards (speaker switch; shares the model). */
const liora: NpcDef = {
  id: 'npc_liora',
  name: 'Liora',
  title: 'Prinzessin von Elarion',
  desc: 'Das Kind mit der Laterne hat einen Namen. Es hat ihn lange niemandem gesagt.',
  model: 'npc_laternenkind',
  color: '#f2d58a',
  voiceProfile:
    'Wie npc_laternenkind (dieselbe Sprecherin): Mädchen, 12–14, klar, leise, ruhig. Ab Kapitel 5 etwas müder, längere Pausen; im Finale sehr nah am Mikrofon, fast ohne Echo.',
  dialogs: [{ id: 'dlg_liora_default' }], // global — fallback outside story beats
  barks: ['Du und du. Noch da. Gut.', 'Es ist nicht mehr weit.', 'Fragt. Ich antworte, so weit ich darf.', 'Ich bin müde. Geht weiter.'],
};

const maren: NpcDef = {
  id: 'npc_maren',
  name: 'Maren',
  title: 'Die Halbe',
  desc: 'Eine Saumgängerin, die allein in der Finsternis lebt und zwei Eisenringe an einer Schnur trägt. Sie meidet die Zuflucht – weiter als bis zum Tor käme sie nie.',
  model: 'npc_maren',
  color: '#8aa3b8',
  voiceProfile:
    'Frau, Mitte 30. Heiser, tief. Schnell und flach, als spare sie Atem; bricht Sätze ab. Leichte norddeutsche Kante. Kein Selbstmitleid, keine Wärme – bis Kapitel 4.',
  // at the gate of the refuge from story_joss_gefunden until she has the letter (world/hub_layout HUB_VISITORS)
  dialogs: [
    { id: 'dlg_maren_abschied', requiresFlag: 'story_maren_brief' },
    { id: 'dlg_maren_tor_verraten', requiresFlag: 'decision_maren_verraten', once: true },
    { id: 'dlg_maren_tor', requiresFlag: 'story_joss_gefunden', notFlag: 'decision_maren_verraten', once: true },
    { id: 'dlg_maren_default', requiresFlag: 'story_maren_getroffen' }, // global — the repeatable loop
  ],
  barks: ['Hört zu.', 'Nicht stehen bleiben.', 'Zählt eure Funken. Dann zählt nochmal.', 'Er ist kalt. Ich merke es bis hier.'],
};

/** Maren's bound partner. Appears only in memories and in the ice; never talked to directly. */
const joss: NpcDef = {
  id: 'npc_joss',
  name: 'Joss',
  title: 'Der andere Ring',
  desc: 'Marens Gefährte. Wer ihn kannte, erzählt zuerst, dass er gern gezählt hat – Vorräte, Schritte, Sterne.',
  model: 'npc_joss',
  color: '#a8d8ff',
  voiceProfile:
    'Mann, um 30. Warmer Tenor, hörbares Lächeln, mittleres Tempo. Die einzige unbeschwerte Stimme des Spiels; freundlich neckend, nie witzelnd. Nur in Erinnerungen (leichter Hall).',
  dialogs: [],
};

const quendel: NpcDef = {
  id: 'npc_quendel',
  name: 'Meister Quendel',
  title: 'Krämer der Krone',
  desc: 'Ein Händler, der überall dort steht, wo gehandelt wird. Höflich, altmodisch, mit einem Kontobuch, das er nie aus der Hand legt.',
  model: 'npc_quendel',
  color: '#b08a52',
  voiceProfile:
    'Mann, um 60. Nasal, trocken, gemessen. Wienerisch-höfliche Färbung ohne Schmäh. Altmodisches Kaufmannsdeutsch („werte Kundschaft“, „auf Treu und Waage“). Leicht hohl im Nachklang.',
  dialogs: [
    { id: 'dlg_quendel_ng', requiresFlag: 'ngplus_unlocked', once: true }, // global
    { id: 'dlg_quendel_erstkontakt', once: true }, // global
    { id: 'dlg_quendel_nach_e2', requiresFlag: 'seal_5_restored' }, // global — he knows whom he sold the rings to
    { id: 'dlg_quendel_nach_e1', requiresFlag: 'seal_3_restored' }, // global
    { id: 'dlg_quendel_default' }, // global
  ],
  barks: [
    'Auf Treu und Waage, werte Kundschaft.',
    'Macht zusammen … lasst mich wiegen.',
    'Schulden vergisst man nicht. Glaubt mir.',
    'Eure Münzen sind echt. Nur leicht.',
    'Ich nehme, was man mir bringt. Ich bin nicht wählerisch.',
  ],
};

/** The voice of Nharos intruding into dialogs. No body; rendered as a whisper effect only. */
const chor: NpcDef = {
  id: 'npc_chor',
  name: 'Der Chor',
  title: 'Stimmen im Flüstern',
  desc: 'Viele Stimmen, die wie eine sprechen. Man hört sie im Laub, in der Asche, im Wasser. Sie sagen „wir“.',
  model: 'npc_chor',
  color: '#7a4fd0',
  voiceProfile:
    'Chor aus 20–40 Stimmen aller Alter, unisono gesprochen, nicht gesungen, leicht asynchron. Kein Dämonenbass, keine Verzerrung. In Kapitel 1–5 fern und gefiltert (durch Laub, Asche, Wasser, Eis, Sand), ab Kapitel 6 klar und nah.',
  dialogs: [],
  barks: ['… auf …', 'Macht auf.', 'Wir sind so viele.', 'Ihr kommt auch noch.', 'Lasst uns nicht hier.'],
};

const emmerich: NpcDef = {
  id: 'npc_emmerich',
  name: 'Emmerich',
  title: 'Herold der Krone',
  desc: 'Ein Hohler in Wappenrock und mit Heroldsstab, der Erlasse verkündet, die seit siebenhundert Jahren niemand mehr hört.',
  model: 'npc_emmerich',
  color: '#9fd6e6',
  voiceProfile:
    'Mann, um 40. Tragender, heller Bariton, feierlich skandierend, spricht ausschließlich in Verkündungsformeln. Nach Kapitel 3 dieselbe Stimme, leise und ohne Skandieren.',
  dialogs: [
    { id: 'dlg_emmerich_zuflucht', requiresFlag: 'decision_herold_dienst' }, // versunkenes_reich — hub crier
    { id: 'dlg_emmerich_default' }, // global
  ],
  barks: [
    'Höret!',
    'Im Namen Oswins des Vierten!',
    'Es ergeht folgender Erlass!',
    'Gegeben zu Tiefenhall, am heutigen Tage!',
    'Die Audienz ist eröffnet!',
  ],
};

/** Grows in the gate yard from Urdan's last seed; present only if decision_wald_welken is set. */
const schoessling: NpcDef = {
  id: 'npc_schoessling',
  name: 'Der Schössling',
  title: 'Urdans letzter Same',
  desc: 'Ein junger Trieb im Torhof der Zuflucht. Er wächst schneller, als Holz wachsen sollte, und manchmal sagt er ein Wort.',
  model: 'npc_schoessling',
  color: '#5fbf6a',
  voiceProfile:
    'Kindlich-hölzernes Flüstern, sehr langsam. Drei Wachstumsstufen: Keim (einzelne Wörter, hoch), Spross (kurze Sätze), Baum (ruhig, tiefer, erste Anklänge an Urdans Knarren).',
  dialogs: [
    { id: 'dlg_schoessling_ng', requiresFlag: 'ngplus_unlocked', once: true }, // fluesterwald
    // fluesterwald — gives the land's consent to the Geleit
    { id: 'dlg_schoessling_zeugnis', requiresFlag: 'story_ilm_gestanden', once: true },
    { id: 'dlg_schoessling_baum', requiresFlag: 'seal_5_restored' }, // fluesterwald
    { id: 'dlg_schoessling_spross', requiresFlag: 'seal_3_restored' }, // fluesterwald
    { id: 'dlg_schoessling_keim' }, // fluesterwald
  ],
  barks: ['Erde.', 'Wasser.', 'Zweiherz.', 'Warm hier.', 'Der Wald … schläft.'],
};

DB.npcs.addAll([
  brannok,
  ysolde,
  orrin,
  selma,
  reva,
  ilm,
  fenn,
  laternenkind,
  liora,
  maren,
  joss,
  quendel,
  chor,
  emmerich,
  schoessling,
]);
