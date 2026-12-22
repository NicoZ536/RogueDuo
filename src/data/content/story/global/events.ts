/**
 * Region-free event rooms ev_any_* (docs/STORY_BIBLE.md §9.4, package `global`).
 * Every option has at least two weighted outcomes. No `curse` ids are used: no ExpeditionModifierDef is registered
 * yet, so "cursed" outcomes are expressed through hp cost and ambushes.
 */
import { DB } from '../../../registry';
import type { EventRoomDef } from '../../../types';

const events: EventRoomDef[] = [
  {
    id: 'ev_any_seelenwuerfel',
    name: 'Der Seelenwürfel',
    staging: 'dice_altar',
    text: 'Auf einem Altar aus schwarzem Stein liegt ein Würfel aus Knochen, auf jeder Seite Augen statt Punkte. Daneben eine Schale voller Scherben, die leise klirren, wenn ihr atmet. In den Stein gekratzt: „Wo zwei sich nicht einig sind, entscheidet das Band.“',
    options: [
      {
        text: 'Gemeinsam die Hand auf den Würfel legen und werfen.',
        outcomes: [
          { weight: 3, text: 'Sechs Augen sehen euch an. Die Schale kippt euch entgegen, als hätte sie darauf gewartet.', reward: { soulShards: 40 } },
          { weight: 3, text: 'Drei Augen. Die Schale gibt, was drei Augen wert sind, und keine Scherbe mehr.', reward: { soulShards: 15 } },
          { weight: 1, text: 'Ein einziges Auge, und es blinzelt. Etwas in euch wird kurz kalt, dann zahlt der Altar trotzdem.', hpCostPct: 0.15, reward: { soulShards: 5 } },
        ],
      },
      {
        text: 'Gold in die Schale legen und zweimal werfen.',
        requiresGold: 100,
        outcomes: [
          { weight: 1, text: 'Zweimal sechs. Der Würfel bleibt warm in der Hand, und auf dem Rückweg geht ihr leichter.', goldCost: 100, reward: { soulShards: 90 }, boon: 'rare' },
          { weight: 2, text: 'Der Würfel bleibt auf der Kante stehen. Das Band hat sich nicht entschieden. Die Schale behält das Gold und gibt ein wenig zurück.', goldCost: 100, reward: { soulShards: 25 } },
        ],
      },
      {
        text: 'Den Würfel liegen lassen.',
        outcomes: [
          { weight: 3, text: 'Ihr geht. Hinter euch rollt der Würfel von selbst über den Stein. Keiner von euch dreht sich um.' },
          { weight: 1, text: 'Ihr geht. Zwei Räume später klirrt es in einer Tasche: eine Handvoll Scherben, die keiner eingesteckt hat.', reward: { soulShards: 10 } },
        ],
      },
    ],
  },
  {
    id: 'ev_any_quendels_sonderangebot',
    name: 'Sonderangebot',
    staging: 'camp_merchant',
    text: 'Meister Quendel steht hinter einem Tisch mit einem Tuch darüber. Er hebt es nur so weit an, dass man die Preise sieht, nicht die Ware. „Für ausgewählte Kundschaft, auf Treu und Waage. Ich verkaufe heute, was ich sonst nicht verkaufe.“',
    options: [
      {
        text: 'Das teure Stück kaufen.',
        requiresGold: 600,
        outcomes: [
          { weight: 3, text: '„Ein Stück, wie es bei Hofe getragen wurde. Macht zusammen sechshundert, und keine Münze leichter.“', goldCost: 600, reward: { items: [{ rarity: 'epic' }] } },
          { weight: 1, text: 'Er wiegt das Stück zweimal und legt etwas dazu. „Für die Treue. Das Buch verträgt es heute.“', goldCost: 600, reward: { items: [{ rarity: 'legendary' }] } },
        ],
      },
      {
        text: 'Nach dem Herz aus Eis fragen.',
        requiresFlag: 'decision_eis_bewahren',
        requiresGold: 1500,
        outcomes: [
          {
            weight: 1,
            text: 'Quendel holt ein Herz aus klarem Eis unter dem Tuch hervor. Es taut in seiner Hand und wird nicht kleiner. „Aus Hochfirn. Teuer, werte Kundschaft. Kälte ist das Einzige, was nie im Preis fällt.“',
            goldCost: 1500,
            setFlags: ['story_tauherz'],
          },
          {
            weight: 1,
            text: 'Er schlägt sein Buch auf, bevor er das Tauherz herausgibt. „Ich notiere, wer es hat. Manches muss man wiederfinden können.“ Das Eis tropft auf seine Waage und hinterlässt keinen Fleck.',
            goldCost: 1500,
            setFlags: ['story_tauherz'],
          },
        ],
      },
      {
        text: 'Nur schauen.',
        outcomes: [
          { weight: 2, text: 'Quendel deckt das Tuch wieder zu. „Schauen kostet nichts. Das ist das Einzige hier, was nichts kostet.“' },
          { weight: 1, text: '„Ihr seid höflich. Das ist selten.“ Er schiebt euch ein Fläschchen über den Tisch und trägt es in sein Buch ein, unter „Verluste“.', reward: { consumables: { potion_regen: 1 } } },
        ],
      },
    ],
  },
  {
    id: 'ev_any_rastfeuer_fremder',
    name: 'Ein Fremder am Feuer',
    staging: 'campfire_stranger',
    text: 'An einem Rastfeuer sitzt ein Hohler und hält die Hände in die Flammen, wie man sie nach einem langen Weg zum Feuer hält. Er rückt nicht zur Seite, aber auf seiner Seite ist Platz. Das Feuer wärmt ihn nicht. Euch kaum.',
    options: [
      {
        text: 'Sich dazusetzen.',
        outcomes: [
          { weight: 3, text: 'Ihr sitzt eine Weile zu dritt. Das Feuer wärmt wenig. Es reicht.', boon: 'uncommon' },
          { weight: 1, text: 'Nach einer Weile legt der Hohle ein Scheit nach, sorgfältig, an genau die richtige Stelle. Für einen Augenblick wird es warm.', boon: 'rare' },
        ],
      },
      {
        text: 'Ihm etwas von euren Vorräten hinlegen.',
        outcomes: [
          { weight: 2, text: 'Er nimmt es nicht. Er sieht es lange an. Dann nickt er, kaum sichtbar, als hätte ihm jemand einen Gruß ausgerichtet.', reward: { xp: 250 }, boon: 'uncommon' },
          { weight: 1, text: 'Er schiebt euch dafür etwas über den Boden zu: einen schlichten Ring, warm von seiner Hand. Er hat ihn siebenhundert Jahre nicht ausgezogen.', reward: { items: [{ rarity: 'rare', kind: 'ring' }] } },
        ],
      },
      {
        text: 'Weitergehen.',
        outcomes: [
          { weight: 2, text: 'Ihr geht. Hinter euch knackt das Feuer, ohne dass es heller wird.' },
          { weight: 1, text: 'Als ihr euch umdreht, ist das Feuer aus, und er sitzt noch da und wärmt die Hände. Aus der Asche, ganz leise: „Lasst uns nicht hier.“' },
        ],
      },
    ],
  },
  {
    id: 'ev_any_verfluchte_truhe',
    name: 'Die verfluchte Truhe',
    staging: 'chest_cursed',
    text: 'Eine Truhe aus schwarzem Holz, mit Ketten umwickelt, an denen kein Schloss hängt. Die Ketten sind nur umgelegt, als hätte jemand sie festhalten wollen und es dann vergessen. Von innen klopft es, gleichmäßig, wie ein Herz.',
    options: [
      {
        text: 'Die Ketten lösen und den Deckel aufwerfen.',
        outcomes: [
          { weight: 2, text: 'Darin liegt Beute, sorgfältig gefaltet. Das Klopfen hört auf, sobald ihr etwas herausnehmt, und für einen Augenblick setzt auch euer Herz aus.', hpCostPct: 0.2, reward: { items: [{ rarity: 'epic' }] } },
          { weight: 2, text: 'Die Truhe atmet aus. Was darin gewartet hat, will nicht mehr warten.', ambush: 1.5, reward: { items: [{ rarity: 'rare' }], gold: 150 } },
          { weight: 1, text: 'Unter einem Tuch liegt ein Stück, das zu gut ist für eine Truhe am Weg. Es ist kalt. Es bleibt kalt.', hpCostPct: 0.35, reward: { items: [{ rarity: 'legendary' }] } },
        ],
      },
      {
        text: 'Zu zweit die Ketten halten und nur einen Spalt öffnen.',
        outcomes: [
          { weight: 3, text: 'Ihr haltet, einer links, einer rechts, und greift durch den Spalt. Das Klopfen wird langsamer, als wäre es beruhigt.', reward: { gold: 220, items: [{ rarity: 'rare' }] } },
          { weight: 1, text: 'Der Spalt reicht. Etwas drückt von innen dagegen, und die Ketten singen, als ihr loslasst.', ambush: 1, reward: { gold: 120 } },
        ],
      },
      {
        text: 'Liegen lassen.',
        outcomes: [
          { weight: 3, text: 'Das Klopfen folgt euch noch zwei Räume weit. Dann ist es nur noch euer eigener Puls.' },
          { weight: 1, text: 'Ihr legt die Ketten wieder ordentlich um, bevor ihr geht. Irgendwo in euch wird etwas leichter.', boon: 'uncommon' },
        ],
      },
    ],
  },
  {
    id: 'ev_any_schrein_der_sieben',
    name: 'Schrein der Sieben',
    staging: 'shrine_seven',
    text: 'Ein Wegschrein der Saumwacht: sieben Nischen in einer Steinwand, in jeder ein Kerzenstumpf. Sechs sind bis auf den Docht heruntergebrannt. Die siebte Kerze ist neu und nie angezündet worden. Darunter steht: „Für die Sieben, die uns retteten.“',
    options: [
      {
        text: 'Beten, wie es die Legende lehrt.',
        outcomes: [
          { weight: 3, text: 'Die Worte sind alt und gehen leicht von der Zunge. Für einen Augenblick fühlt sich der Weg kürzer an.', boon: 'uncommon' },
          { weight: 1, text: 'Ihr sprecht die Worte, und sie klingen hohl, als spräche man in einen leeren Krug. Trotzdem steht ihr danach gerader.', reward: { xp: 150 } },
        ],
      },
      {
        text: 'Die siebte Kerze anzünden.',
        outcomes: [
          { weight: 2, text: 'Die Flamme brennt kalt und golden, wie das Torfeuer. Sie flackert im Takt eures Atems.', boon: 'rare' },
          { weight: 1, text: 'Die Kerze will nicht brennen. Als sie es doch tut, zieht etwas an euch, ganz kurz, wie an einer Kette.', hpCostPct: 0.1, reward: { soulShards: 25 } },
        ],
      },
      {
        text: '„Wir tragen euch.“',
        requiresFlag: 'story_e2a',
        outcomes: [
          { weight: 1, text: 'Ihr sagt es nicht wie ein Gebet. Ihr sagt es wie eine Antwort. Die sechs Stümpfe flackern auf, einen Atemzug lang, alle zugleich.', boon: 'epic' },
          { weight: 1, text: 'Niemand antwortet. Aber der Stein unter euren Händen wird warm, und die Last auf euren Schultern rückt sich zurecht, als hätte jemand mit angefasst.', boon: 'rare', reward: { soulShards: 40 } },
        ],
      },
    ],
  },
];

DB.events.addAll(events);
