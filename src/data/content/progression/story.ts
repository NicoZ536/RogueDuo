/**
 * Story achievements and cosmetics without a region code (docs/STORY_BIBLE.md §11, package `global`).
 * Region-coded ids (ach_<k>_*, cos_<k>_* and the chapter titles listed per region in §11.2) belong to the region
 * story packages. Trophies (`trophy: true`) are exhibits in the trophy hall; their exhibit is named in `desc`.
 * Cosmetics are granted through `reward.cosmetics` of the achievements / quests named in `unlockDesc`.
 */
import { DB } from '../../registry';
import type { AchievementDef, CosmeticDef, QuestObjective } from '../../types';

const ach = (
  id: string,
  name: string,
  desc: string,
  icon: string,
  objective: QuestObjective,
  extra?: Partial<Pick<AchievementDef, 'reward' | 'hidden' | 'trophy'>>,
): AchievementDef => ({ id, name, desc, icon, objective, ...extra });

// ─────────────────────────────────────────────────────────────────────────────
// Achievements
// ─────────────────────────────────────────────────────────────────────────────

const achievements: AchievementDef[] = [
  // Story (bible §11.1, global)
  ach('ach_erwacht', 'Ein Atem für zwei', 'Im Ritualkreis der Letzten Zuflucht erwacht und mit dem Torwächter gesprochen.', 'duo:soul',
    { t: 'talk', npc: 'npc_ilm', text: 'Sprich mit Ilm am Tor' }, { reward: { cosmetics: ['cos_title_gebunden'] } }),
  ach('ach_dritter_weg', 'Der dritte Weg', 'Alles beisammen, was es braucht, um eine Tür zu öffnen, statt sie zu ketten. Ausstellungsstück: der Schlussring.', 'ring:holy',
    { t: 'flag', flag: 'durchlass_bereit', text: 'Schließt „Der dritte Weg“ ab' }, { trophy: true }),
  ach('ach_ending_siegel', 'Das achte Siegel', 'Ihr habt die siebte Last genommen. Die Welt bleibt heil. Ihr bleibt sitzen.', 'seal:gold',
    { t: 'flag', flag: 'ending_siegel', text: 'Erreicht das Ende „Das achte Siegel“' }, { reward: { cosmetics: ['cos_title_achtes_siegel'] } }),
  ach('ach_ending_morgengrauen', 'Morgengrauen', 'Ihr habt die Schwelle geöffnet, wie man eine Tür öffnet. Zum ersten Mal wandern Schatten.', 'sun:holy',
    { t: 'flag', flag: 'ending_morgengrauen', text: 'Erreicht das Ende „Morgengrauen“' }, { reward: { cosmetics: ['cos_title_schwellenhueter', 'cos_glow_morgen'] } }),
  ach('ach_ending_durchlass', 'Der Preis', 'Ihr habt die Schwelle aufgerissen. Es ist Morgen. Es fehlen viele.', 'heart_broken:blood',
    { t: 'flag', flag: 'ending_durchlass', text: 'Erreicht das Ende „Der Preis“' }, { reward: { cosmetics: ['cos_title_die_blieben'] } }),
  ach('ach_ending_eins', 'Ein einziger Atem', 'Ihr seid zu ihnen gekommen. Niemand stirbt mehr. Niemand sagt mehr „ich“.', 'eclipse:void',
    { t: 'flag', flag: 'ending_eins', text: 'Erreicht das Ende „Ein einziger Atem“' }, { reward: { cosmetics: ['cos_title_wir', 'cos_tint_hohl'] } }),
  ach('ach_chronik', 'Lückenlos', 'Hundert Aufzeichnungen in Selmas Regalen. Die Chronik ist wieder ein Bericht.', 'tome:gold',
    { t: 'lore', count: 100 }, { reward: { cosmetics: ['cos_title_lueckenlos'] } }),
  ach('ach_ng_gedaechtnis', 'Das Gedächtnis der Schwelle', 'Alle Erinnerungen der Ewigen Finsternis gefunden. Ausstellungsstück: die brennende Laterne.', 'lantern:gold',
    { t: 'flag', flag: 'story_ng_gedaechtnis', text: 'Schließt „Das Gedächtnis der Schwelle“ ab' }, { trophy: true }),
  ach('ach_resonanz', 'Derselbe Atem', 'Hundert Seelenakte zugleich ausgelöst.', 'link:soul',
    { t: 'soulAct', count: 100 }, { reward: { cosmetics: ['cos_trail_seelenband'] } }),
  ach('ach_zurueckgeholt', 'Zurückgeholt', 'Fünfzigmal hat einer den anderen von der Schwelle gezogen.', 'revive:soul',
    { t: 'revive', count: 50 }, { reward: { cosmetics: ['cos_aura_zurueckgeholt'] } }),
  ach('ach_niemand_faellt', 'Niemand fällt', 'Das Siegel des Herzens erreicht, ohne dass einer von euch kampfunfähig wurde.', 'heart:soul',
    { t: 'expedition', expedition: 'fi_exp3', noDowns: true }, { reward: { cosmetics: ['cos_title_ungefallen'] } }),

  // The seven carriers: their trophies are the seal achievements ach_<k>_siegel of the region packages (bible §11.1);
  // the former boss-kill duplicates ach_boss_* were removed by the story edit (same moment, two exhibits).

  // The fourteen seal wardens (trophy per warden)
  ach('ach_waechter_dornenkoenigin', 'Die Tochter des Hüters', 'Die Dornenkönigin bezwungen. Ausstellungsstück: ein Dornenzweig, der nie welkt.', 'thorn:nature',
    { t: 'kill', enemy: 'fw_mb_dornenkoenigin', count: 1 }, { trophy: true }),
  ach('ach_waechter_hohler_ritter', 'Wachablösung', 'Den Hohlen Ritter bezwungen. Ausstellungsstück: sein Wappenschild, voll Laub.', 'shield:nature',
    { t: 'kill', enemy: 'fw_mb_hohler_ritter', count: 1 }, { trophy: true }),
  ach('ach_waechter_schlackenbestie', 'Abfall des Plans', 'Die Schlackenbestie bezwungen. Ausstellungsstück: ein Kettenglied aus ihrem Leib.', 'chain:fire',
    { t: 'kill', enemy: 'al_mb_schlackenbestie', count: 1 }, { trophy: true }),
  ach('ach_waechter_aschepriester', 'Das letzte Gebet', 'Aschepriester Vorn bezwungen. Ausstellungsstück: sein Weihrauchfass, kalt.', 'chalice:fire',
    { t: 'kill', enemy: 'al_mb_aschepriester', count: 1 }, { trophy: true }),
  ach('ach_waechter_gezeitenwaechter', 'Abbestellt', 'Den Gezeitenwächter bezwungen. Ausstellungsstück: sein Schleusenschlüssel.', 'key:frost',
    { t: 'kill', enemy: 'vr_mb_gezeitenwaechter', count: 1 }, { trophy: true }),
  ach('ach_waechter_ertrunkene_hofdame', 'Die Amme', 'Dame Irmeline bezwungen. Ausstellungsstück: ein Kinderband, nass, das nicht trocknet.', 'cloth:frost',
    { t: 'kill', enemy: 'vr_mb_ertrunkene_hofdame', count: 1 }, { trophy: true }),
  ach('ach_waechter_frostwyrm', 'Der Gefährte', 'Den Frostwyrm bezwungen. Ausstellungsstück: eine Schuppe, groß wie ein Schild.', 'scale:frost',
    { t: 'kill', enemy: 'fk_mb_frostwyrm', count: 1 }, { trophy: true }),
  ach('ach_waechter_eisgardist', 'Ruhe', 'Hauptmann Tjark bezwungen. Ausstellungsstück: sein Speer, gerade gebrochen.', 'spear:frost',
    { t: 'kill', enemy: 'fk_mb_eisgardist', count: 1 }, { trophy: true }),
  ach('ach_waechter_grabwaechter', 'Genommen', 'Den Grabwächter bezwungen. Ausstellungsstück: sein Zahnrad, in das ein Name graviert war.', 'gear:gold',
    { t: 'kill', enemy: 'vw_mb_grabwaechter', count: 1 }, { trophy: true }),
  ach('ach_waechter_skarabaeenmutter', 'Mehr gelesen als jeder Mensch', 'Die Skarabäenmutter bezwungen. Ausstellungsstück: ein Buchrücken aus ihrem Panzer.', 'book:gold',
    { t: 'kill', enemy: 'vw_mb_skarabaeenmutter', count: 1 }, { trophy: true }),
  ach('ach_waechter_risswandler', 'Gelöst', 'Den Risswandler bezwungen. Ausstellungsstück: zwei Ringe, ineinander geschmolzen.', 'rift:void',
    { t: 'kill', enemy: 'ab_mb_risswandler', count: 1 }, { trophy: true }),
  ach('ach_waechter_spiegelzwilling', 'Kein Spiegelbild', 'Den Spiegelzwilling bezwungen. Ausstellungsstück: eine Scherbe, die euch zeigt, wie ihr seid.', 'mirror:void',
    { t: 'kill', enemy: 'ab_mb_spiegelzwilling', count: 1 }, { trophy: true }),
  ach('ach_waechter_seelenrichter', 'Ohne Urteil', 'Hochrichter Aldous Kren bezwungen. Ausstellungsstück: sein Federkiel, trocken.', 'scroll:blood',
    { t: 'kill', enemy: 'fi_mb_seelenrichter', count: 1 }, { trophy: true }),
  ach('ach_waechter_knochenkoloss', 'Die Stadt setzt sich', 'Den Knochenkoloss bezwungen. Ausstellungsstück: ein Bäckerschurz, mehlig.', 'bone:blood',
    { t: 'kill', enemy: 'fi_mb_knochenkoloss', count: 1 }, { trophy: true }),
  ach('ach_vierzehn_schloesser', 'Vierzehn Schlösser', 'Vierzehn Siegelwächter bezwungen. Kein Schloss hält zwei, die einander halten.', 'lock:gold',
    { t: 'kill', category: 'miniboss', count: 14 }, { reward: { cosmetics: ['cos_title_schluesselbrecher'] } }),

  // Hub
  ach('ach_sonnenesse', 'Sonnenesse', 'Die Schmiede auf die höchste Stufe ausgebaut.', 'anvil:gold',
    { t: 'hub', building: 'smith', level: 5 }, { reward: { cosmetics: ['cos_glow_esse'] } }),
  ach('ach_verbotener_fluegel', 'Der verbotene Flügel', 'Die Bibliothek auf die höchste Stufe ausgebaut.', 'library:arcane',
    { t: 'hub', building: 'library', level: 5 }),
  ach('ach_tor_der_finsternis', 'Tor der Finsternis', 'Das Expeditionsportal auf die höchste Stufe ausgebaut.', 'portal:void',
    { t: 'hub', building: 'portal', level: 5 }, { reward: { cosmetics: ['cos_banner_zuflucht'] } }),

  // Craft, loot, combat
  ach('ach_handwerk', 'Eigene Klingen', 'Fünfzig Gegenstände selbst hergestellt.', 'hammer:fire',
    { t: 'craft', count: 50 }),
  ach('ach_ineinander', 'Ineinander', 'Zweihundertfünfzig Koop-Synergien ausgelöst.', 'handshake:soul',
    { t: 'synergy', count: 250 }),
  ach('ach_sonnenfunke', 'Ein Funke der alten Sonne', 'Einen legendären Gegenstand gefunden.', 'sun:legendary',
    { t: 'loot', rarity: 'legendary', count: 1 }, { reward: { cosmetics: ['cos_glow_sonnenfunke'] } }),
  ach('ach_finsterniskern', 'Kern der Finsternis', 'Einen mythischen Gegenstand gefunden.', 'eclipse:mythic',
    { t: 'loot', rarity: 'mythic', count: 1 }, { reward: { cosmetics: ['cos_glow_finsterniskern'] } }),
  ach('ach_elitejaeger', 'Namen verdient', 'Zweihundertfünfzig Elitegegner bezwungen.', 'skull:gold',
    { t: 'kill', elite: true, count: 250 }),
  ach('ach_wandklopfer', 'Die Wände abklopfen', 'Zehn Geheimräume gefunden.', 'door:gold',
    { t: 'room', roomType: 'secret', count: 10 }, { reward: { cosmetics: ['cos_title_wandklopfer'] } }),
  ach('ach_seelenraetsel', 'Zwei Hände, ein Schloss', 'Fünfundzwanzig Seelenrätsel gelöst.', 'rune4:soul',
    { t: 'room', roomType: 'puzzle', count: 25 }),

  // Difficulty and expeditions
  ach('ach_albtraum', 'Albtraumgänger', 'Eine Expedition auf „Albtraum“ oder höher abgeschlossen.', 'eye:shadow',
    { t: 'expedition', minDifficulty: 2 }, { reward: { cosmetics: ['cos_title_albtraumgaenger'] } }),
  ach('ach_verdammnis', 'Weiter als Reva', 'Eine Expedition auf „Verdammnis“ oder höher abgeschlossen.', 'skull:blood',
    { t: 'expedition', minDifficulty: 3 }, { reward: { cosmetics: ['cos_tint_verdammnis'] } }),
  ach('ach_ewige_finsternis', 'Das Gedächtnis betreten', 'Eine Expedition in der Ewigen Finsternis abgeschlossen.', 'eclipse:void',
    { t: 'expedition', minDifficulty: 4 }, { reward: { cosmetics: ['cos_banner_ewige_finsternis'] } }),
  ach('ach_last_gewaehlt', 'Die Last gewählt', 'Eine Expedition mit mindestens vier Modifikatoren abgeschlossen.', 'chain:blood',
    { t: 'expedition', minModifiers: 4 }),
  ach('ach_kein_atemzug', 'Kein Atemzug zu viel', 'Eine Expedition in unter fünfzehn Minuten abgeschlossen.', 'hourglass:soul',
    { t: 'expedition', underMinutes: 15 }),

  // Hidden
  ach('ach_seelenwuerfel', 'Das Band entscheidet', 'Am Altar des Seelenwürfels gewürfelt.', 'dice:bone',
    { t: 'event', event: 'ev_any_seelenwuerfel' }, { hidden: true, reward: { cosmetics: ['cos_trail_funkenflug'] } }),
  ach('ach_fremder_am_feuer', 'Es reicht', 'Ein Feuer mit einem Hohlen geteilt. Es hat euch kaum gewärmt.', 'campfire:bone',
    { t: 'event', event: 'ev_any_rastfeuer_fremder' }, { hidden: true, reward: { cosmetics: ['cos_aura_kaltes_feuer'] } }),
  ach('ach_verfluchte_truhe', 'Das Klopfen', 'Vor einer Truhe gestanden, in der etwas wie ein Herz schlug.', 'chest:blood',
    { t: 'event', event: 'ev_any_verfluchte_truhe' }, { hidden: true }),
  ach('ach_schrein', 'Sieben Kerzen', 'Vor einem Schrein der Sieben gestanden und eine Wahl getroffen.', 'halo:holy',
    { t: 'event', event: 'ev_any_schrein_der_sieben' }, { hidden: true }),
  ach('ach_quendel', 'Auf Treu und Waage', 'Meister Quendels Sonderangebot gesehen.', 'coins:gold',
    { t: 'event', event: 'ev_any_quendels_sonderangebot' }, { hidden: true }),
];

// ─────────────────────────────────────────────────────────────────────────────
// Cosmetics
// ─────────────────────────────────────────────────────────────────────────────

const cos = (id: string, kind: CosmeticDef['kind'], name: string, value: string, desc: string, unlockDesc: string): CosmeticDef => ({
  id,
  kind,
  name,
  value,
  desc,
  unlockDesc,
});

const cosmetics: CosmeticDef[] = [
  // Bible §11.2 (global)
  cos('cos_banner_saumwacht', 'banner', 'Banner der Saumwacht', 'banner_saumwacht',
    'Schwarzes Tuch, darauf ein goldener Ring mit einer Lücke. Wer es trägt, gehört zur Zuflucht.',
    'Quest „Die Letzte Zuflucht“ abschließen.'),
  cos('cos_glow_torfeuer', 'weapon_glow', 'Torfeuer', '#e0b860',
    'Kaltes, goldenes Licht, das im Takt eines Herzens glimmt.',
    'Quest „Der dritte Weg“ abschließen.'),
  cos('cos_title_achtes_siegel', 'title', 'Das achte Siegel', 'Das achte Siegel',
    'Für zwei, die sitzen geblieben sind.',
    'Erfolg „Das achte Siegel“: das gleichnamige Ende erreichen.'),
  cos('cos_title_schwellenhueter', 'title', 'Schwellenhüter', 'Schwellenhüter',
    'Für zwei, die in der Tür standen, bis alle hindurch waren.',
    'Erfolg „Morgengrauen“: das gleichnamige Ende erreichen.'),
  cos('cos_glow_morgen', 'weapon_glow', 'Erstes Licht', '#ffe6b0',
    'Die Klinge fängt ein Licht, das es siebenhundert Jahre lang nicht gab, und wirft einen wandernden Schatten.',
    'Erfolg „Morgengrauen“: das gleichnamige Ende erreichen.'),
  cos('cos_title_die_blieben', 'title', 'Die blieben', 'Die blieben',
    'Für zwei, die über der Kante nicht losließen.',
    'Erfolg „Der Preis“: das gleichnamige Ende erreichen.'),
  cos('cos_title_wir', 'title', 'Wir', 'Wir',
    'Kein Name. Keiner wird mehr gebraucht.',
    'Erfolg „Ein einziger Atem“: das gleichnamige Ende erreichen.'),
  cos('cos_tint_hohl', 'tint', 'Hohl', '#4a4658',
    'Die Farbe derer, die an der Schwelle stehen geblieben sind. Sie wirkt friedlicher, als sie sollte.',
    'Erfolg „Ein einziger Atem“: das gleichnamige Ende erreichen.'),
  cos('cos_aura_ewige_finsternis', 'aura', 'Ewige Finsternis', '#b08a4a',
    'Ein Kranz aus fahlgoldener Korona um eine Dunkelheit, die sich erinnert.',
    'Quest „Das Gedächtnis der Schwelle“ abschließen.'),

  // Additional (tied to global achievements and quests)
  cos('cos_title_gebunden', 'title', 'Gebunden', 'Gebunden',
    'Ein Wort, das man in der Zuflucht leise sagt.',
    'Erfolg „Ein Atem für zwei“: nach dem Erwachen mit Ilm sprechen.'),
  cos('cos_trail_seelenband', 'trail', 'Seelenband', '#6fe3e1',
    'Ein cyanfarbener Faden, der zwischen euren Schritten liegen bleibt und erst verblasst, wenn der andere darübergegangen ist.',
    'Erfolg „Derselbe Atem“: 100 Seelenakte auslösen.'),
  cos('cos_aura_zurueckgeholt', 'aura', 'Zurückgeholt', '#7fd6d2',
    'Ein schwacher zweiter Umriss, der einen halben Atemzug hinter euch herläuft.',
    'Erfolg „Zurückgeholt“: den Partner 50-mal wiederbeleben.'),
  cos('cos_title_ungefallen', 'title', 'Die nicht fielen', 'Die nicht fielen',
    'Ilm sagt es nicht laut. Er sieht euch nur an.',
    'Erfolg „Niemand fällt“: das Siegel des Herzens ohne Kampfunfähigkeit abschließen.'),
  cos('cos_title_lueckenlos', 'title', 'Lückenlos', 'Lückenlos',
    'Selma hat den Titel nicht vergeben. Sie hat ihn eingetragen.',
    'Erfolg „Lückenlos“: 100 Aufzeichnungen finden.'),
  cos('cos_title_schluesselbrecher', 'title', 'Vierzehn Schlösser', 'Vierzehn Schlösser',
    'Für zwei, vor denen kein Schloss lange hielt.',
    'Erfolg „Vierzehn Schlösser“: 14 Siegelwächter bezwingen.'),
  cos('cos_glow_esse', 'weapon_glow', 'Sonnenesse', '#ff8a3c',
    'Ein Glutschimmer in der Schneide, der beim Zuschlagen kurz weiß wird, wie Stahl unter dem Hammer.',
    'Erfolg „Sonnenesse“: die Schmiede auf Stufe 5 ausbauen.'),
  cos('cos_banner_zuflucht', 'banner', 'Banner der Letzten Zuflucht', 'banner_zuflucht',
    'Halb schwarz, halb hell, getrennt von einer goldenen Naht: die Feste auf dem Saum.',
    'Erfolg „Tor der Finsternis“: das Expeditionsportal auf Stufe 5 ausbauen.'),
  cos('cos_tint_zufluchtsbronze', 'tint', 'Zufluchtsbronze', '#8a6a3a',
    'Die Farbe der Beschläge, die Brannok für die neuen Mauern geschmiedet hat.',
    'Quest „Mauern, die bleiben“: alle Gebäude auf Stufe 3 ausbauen.'),
  cos('cos_trail_ineinander', 'trail', 'Ineinander', '#b48cff',
    'Zwei Spuren, die sich kreuzen und wieder trennen, ohne einander zu verlieren.',
    'Quest „Zwei Hälften“: 50 Koop-Synergien auslösen.'),
  cos('cos_glow_sonnenfunke', 'weapon_glow', 'Sonnenfunke', '#ffd24a',
    'Ein einzelner heller Punkt wandert die Klinge entlang, langsam, als suche er etwas.',
    'Erfolg „Ein Funke der alten Sonne“: einen legendären Gegenstand finden.'),
  cos('cos_glow_finsterniskern', 'weapon_glow', 'Kern der Finsternis', '#a8843f',
    'Die Waffe schluckt das Licht um sich herum. Nur ihr Rand leuchtet, fahlgolden.',
    'Erfolg „Kern der Finsternis“: einen mythischen Gegenstand finden.'),
  cos('cos_title_albtraumgaenger', 'title', 'Albtraumgänger', 'Albtraumgänger',
    'Reva hat es auf einen Zettel geschrieben und an die Hallentür geheftet.',
    'Erfolg „Albtraumgänger“: eine Expedition auf Albtraum abschließen.'),
  cos('cos_tint_verdammnis', 'tint', 'Verdammnis', '#5a1a22',
    'Ein Rot, das zu lange im Dunkeln gelegen hat.',
    'Erfolg „Weiter als Reva“: eine Expedition auf Verdammnis abschließen.'),
  cos('cos_banner_ewige_finsternis', 'banner', 'Banner der Ewigen Finsternis', 'banner_ewige_finsternis',
    'Eine schwarze Sonne auf schwarzem Grund. Man sieht sie nur, weil die Korona sie verrät.',
    'Erfolg „Das Gedächtnis betreten“: eine Expedition in der Ewigen Finsternis abschließen.'),
  cos('cos_title_wandklopfer', 'title', 'Wandklopfer', 'Wandklopfer',
    'Nach Selmas Wort für alle, die hinter Behauptungen nachsehen.',
    'Erfolg „Die Wände abklopfen“: zehn Geheimräume finden.'),
  cos('cos_trail_funkenflug', 'trail', 'Funkenflug', '#ffa04a',
    'Kleine Funken aus dem Torfeuer, die hinter euch zu Boden fallen und nicht erlöschen, bevor ihr außer Sicht seid.',
    'Versteckter Erfolg „Das Band entscheidet“.'),
  cos('cos_aura_kaltes_feuer', 'aura', 'Kaltes Feuer', '#8fb4c8',
    'Ein Schein wie von einem Rastfeuer, das wenig wärmt. Es reicht.',
    'Versteckter Erfolg „Es reicht“.'),

  // Permanent unlock tree „Vermächtnis der Zuflucht“ (flags cosmetic_*, resolved by src/meta/flags.ts)
  cos('cos_title_scherbensammler', 'title', 'Scherbensammler', 'Scherbensammler',
    'Für alle, die sich bücken, wo andere weitergehen.',
    'Vermächtnis „Seelenanker“ freischalten.'),
  cos('cos_aura_seelenflamme', 'aura', 'Seelenflamme', '#4fc3ff',
    'Eine blaue Flamme, die nicht brennt. Sie erinnert sich nur daran.',
    'Vermächtnis „Zier: Seelenflamme“ freischalten.'),
  cos('cos_trail_sternenspur', 'trail', 'Sternenspur', '#c9b8ff',
    'Blasse Lichtpunkte bleiben zurück, wo du gegangen bist, geordnet wie Sterne, die es nicht mehr gibt.',
    'Vermächtnis „Zier: Sternenspur“ freischalten.'),
  cos('cos_banner_ewiger_pakt', 'banner', 'Banner des Ewigen Pakts', 'banner_ewiger_pakt',
    'Zwei goldene Ringe, ineinandergelegt auf dunklem Violett. Keiner lässt sich herauslösen, ohne den anderen zu brechen.',
    'Vermächtnis „Ewiger Pakt“ freischalten.'),
];

DB.achievements.addAll(achievements);
DB.cosmetics.addAll(cosmetics);
