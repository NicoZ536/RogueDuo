/**
 * Chapter IV – Frostkrone: warden / boss files, NG+ fragments and the guiding vignette (STORY_BIBLE §10, §7.3, §7.4).
 * Files are granted as quest rewards (mq_fk_1 → frostwyrm, mq_fk_2 → eisgardist, mq_fk_3 → ylvara).
 */
import { DB } from '../../../registry';
import type { LoreDef } from '../../../types';

const R = 'frostkrone' as const;

const defs: LoreDef[] = [
  {
    id: 'lore_akte_frostwyrm',
    title: 'Akte: Der Frostwyrm',
    category: 'bossakte',
    region: R,
    order: 20,
    text: `Art: Altwesen der Nordgipfel. Älter als Hochfirn, vermutlich älter als die Berge, auf denen Hochfirn steht.

Gestalt: ein Schlangenleib aus Eisschollen, zwanzig Schritt und mehr. Keine Flügel. Ein Geweih aus Zapfen. Im Rachen ein blaues Licht, das beim Atmen heller wird.

Verhalten: greift jeden an, der sich dem Tor von Hochfirn nähert. Verfolgt niemanden über den Rand des Plateaus hinaus. Meidet Feuer, aber nicht aus Furcht – es blendet ihn. Brennen zwei Schalen zugleich, stürzt er.

Beobachtung: Am Ende des Kampfes hielt er inne und wandte den Kopf zu den Händen der Gebundenen, zu den eisernen Ringen. Er witterte lange. Dann wich er zurück, ging bis vor das Tor und legte sich quer davor. Er stand nicht mehr auf.

Überlieferung: In Hochfirn heißt es, er habe die Tochter des Bergfürsten als Kind aus dem Gletschersee gezogen und sei ihr seither gefolgt, bis an die Grenze des Schnees.

Einschätzung: Er hat nicht das Siegel bewacht. Er hat sie bewacht. Ein Siegel hätte er verlassen.`,
  },
  {
    id: 'lore_akte_eisgardist',
    title: 'Akte: Hauptmann Tjark',
    category: 'bossakte',
    region: R,
    order: 21,
    text: `Rang: Hauptmann der Leibwache Ihrer Majestät, Hochfirner Garde. Diente Ylvara seit ihrer Kindheit, ging mit ihr nach Auren und mit ihr zurück.

Gestalt: ein Hüne in dunklem Stahl, das Visier von innen zugefroren. Eine Hellebarde aus Eis. Auf dem Schild das Wappen von Hochfirn: ein weißer Berg unter einem geschlossenen Auge.

Verhalten: hält Wache in der Galerie der Gefrorenen. Weckt Gefrorene als Wachen. Schließt Eindringlinge in Eis ein – nicht, um sie zu töten, sondern um sie festzuhalten. Ein Partner kann den anderen herausschlagen.

Wachbuch: seit dem Tag der Schwarzen Sonne dieselbe Eintragung ohne Datum: „Wache. Keine Vorkommnisse.“ Eine einzige Ausnahme, neun Jahre alt: zwei Fremde mit eisernen Ringen. Den Verwundeten hielt er fest, bis das Eis kam. Die andere ließ er laufen. „Nicht befohlen. Gemeldet: nein.“

Letzte Worte: „Einer blutete. Ich habe ihn festgehalten. Sie sagte, das Eis hilft.“

Einschätzung: Er hat in siebenhundert Jahren genau einmal getan, was ihm niemand befohlen hatte. Er hat es für einen Fehler gehalten.`,
  },
  {
    id: 'lore_boss_ylvara',
    title: 'Akte: Ylvara, die Eiskönigin',
    category: 'bossakte',
    region: R,
    order: 22,
    text: `Herkunft: Tochter Haldors, Bergfürst von Hochfirn. Heiratete 1265 E. Z. Oswin den Vierten. Eismagierin aus der Schule der Bergfrauen, die das Eis bitten, statt es zu zwingen.

Tochter: Liora, geboren 1271 E. Z., verstorben im Ostermond 1284 am Grauen Fieber – drei Monate vor dem Tag der Schwarzen Sonne.

Anteil an der Zügelung: Sie stimmte zu, unter einer Bedingung: Misslingt es, lässt man das Kind gehen. Der König hat die Bedingung nicht ausgesprochen. Gehalten hat er sie auch nicht.

Seit der Finsternis: hält die Stille Halle. Ihr Eis wächst über den Pass, über die Feste, über den Trauerzug und über jeden, der kommt – Hohle, Tiere, Wanderer, einen verwundeten Saumgänger. Sie friert nicht aus Grausamkeit ein. Sie friert ein, damit nichts mehr verloren geht.

Stimme: leise, genau, höflich bis zur Kälte. Summt zwei Strophen eines Wiegenlieds aus Hochfirn.

Im Kampf: Eislanzen, Splitterfächer, Eiswände, die das Paar trennen. Ihr Lied löscht die Feuerschalen; nur zwei zugleich entzündete brechen es. Am Ende stellt sie sich vor den Sarg und verliert ihre Genauigkeit.

Einschätzung: Sie hat recht damit, dass Kälte bewahrt. Sie irrt darin, was. Hier oben bricht nichts aus Schwäche. Hier bricht es, weil es zu starr geworden ist.`,
  },

  // ── NG+ fragments: memories from the side of the dead (STORY_BIBLE §7.4) ──
  {
    id: 'lore_ng_fk_01',
    title: 'Joss zählt',
    category: 'erinnerung',
    region: R,
    ngPlus: true,
    unlockFlag: 'ngplus_unlocked',
    order: 30,
    text: `Eins.

Ich zähle hier weiter, wo ich aufgehört habe. Es ist nicht schwer. Es gibt hier nur eins.

Wir sind sehr viele hier, und alle sagen „wir“. Ich auch, meistens. Aber wenn ich zähle, sage ich „ich“, und dann weiß ich wieder, wer zählt.

Eins ist Maren. Ihr Gesicht weiß ich nicht mehr. Nur, wie sie den Kessel hinstellt. Henkel zu mir.

Manchmal geht jemand an uns vorbei, der warm ist. Zwei, eng beieinander, mit Eisen an der Hand. Dann zähle ich lauter, damit sie es hören. Eins. Eins. Hört ihr?

Ihr habt es gehört. Ihr seid stehen geblieben, einmal, oben in der Galerie, und habt nicht gewusst, warum.

Wenn ihr sie seht: Sagt ihr nicht, dass ich noch zähle. Sie würde wieder anfangen.`,
  },
  {
    id: 'lore_ng_fk_02',
    title: 'Der Wyrm erinnert sich',
    category: 'erinnerung',
    region: R,
    ngPlus: true,
    unlockFlag: 'ngplus_unlocked',
    order: 31,
    text: `Der Wyrm erinnert sich langsam, weil er alles langsam tut.

Ein Mädchen fällt in den See. Warm. Laut. Er hebt es heraus.
Eine Frau geht nach Süden. Er folgt bis an den Schnee.
Eine Bahre kommt nach Norden. Er geht voraus.
Zwei kommen den Pass herauf, mit Eisen an den Händen, und riechen wie die Bahre. Nicht nach Tod. Nach Tür. Damals verstand er das nicht. Jetzt versteht er es.

Er hat sich vor das Tor gelegt, weil sie drinnen war. Sie war drinnen, weil das Kind drinnen war. Aber das Kind war nie drinnen. Das Kind war die ganze Zeit draußen im Schnee, mit einem kleinen Licht, und hat ihn jeden Tag gegrüßt. Er hat es für Schneelicht gehalten.

Er ist ein Altwesen. Er lügt nicht. Er hat sich nur siebenhundert Jahre lang geirrt, und das, sagt er, ist kürzer, als es klingt.`,
  },

  // ── Guiding vignette (STORY_BIBLE §7.3): unlocked by the guiding option of D4 ──
  {
    id: 'lore_epilog_eis',
    title: 'Tauwetter',
    category: 'erinnerung',
    region: R,
    unlockFlag: 'decision_eis_tauen',
    order: 40,
    text: `Die Stille Halle steht offen. Wasser läuft über die Stufen hinunter in den Hof, wo die Garde stand, und weiter auf den Pass, wo der Zug stand, und niemand hält es auf.

Auf dem Sockel, wo der Sarg war, liegt ein Kamm aus Horn. Sonst nichts.

Draußen fällt Schnee. Er bleibt nicht mehr in der Luft stehen, wenn niemand hinsieht. Er fällt einfach, wie Schnee fällt, legt sich hin und wird im Frühjahr Wasser.

Vor dem Tor von Hochfirn liegen die Knochen eines großen Tiers, quer, wie vor einer Tür. Die Tür ist offen. Er hat es nicht mehr gesehen. Er hätte es gemocht.

Jemand hat am Tor eine Lampe aufgehängt. Sie ist aus.`,
  },
];

DB.lore.addAll(defs);

export const FK_LORE_FILE_IDS: readonly string[] = defs.map((d) => d.id);
