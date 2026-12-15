/**
 * Chapter III – event rooms ev_vr_* (STORY_BIBLE §9.4) plus one NG+-only event (Lioras Laterne als Requisit,
 * the Chor speaks openly and kindly – §7.4).
 *
 * No `curse` outcomes: no ExpeditionModifierDef ids exist yet that could be referenced safely. The court's „nass“
 * curse of ev_vr_bankett is therefore a long timed debuff via EffectOp 'buff' (slower, weaker against lightning).
 */
import { DB } from '../../../registry';
import type { EffectOp, EventRoomDef } from '../../../types';

const R = 'versunkenes_reich' as const;

/** „Nass“: soaked court clothes – slower and vulnerable to lightning (fits the region's electrified water). */
const NASS: EffectOp = {
  op: 'buff',
  id: 'ev_vr_nass',
  name: 'Nass',
  stats: [
    { stat: 'moveSpeed', op: 'inc', value: -0.1 },
    { stat: 'res_lightning', op: 'add', value: -0.2 },
  ],
  duration: 300,
  target: 'allies',
  icon: 'drop:frost',
};

const STROEMUNG: EffectOp = {
  op: 'buff',
  id: 'ev_vr_stroemung',
  name: 'Mit der Strömung',
  stats: [{ stat: 'moveSpeed', op: 'inc', value: 0.15 }],
  duration: 180,
  target: 'allies',
  icon: 'wave:frost',
};

const E: EventRoomDef[] = [
  {
    id: 'ev_vr_audienz',
    name: 'Audienz',
    region: R,
    staging: 'herald_post',
    text: 'Auf einer Brücke über dem Wasser steht Emmerich und hebt den Heroldsstab. „Höret! Die Bittsteller treten vor!“ Hinter ihm, auf den Stufen, warten Gestalten mit gesenkten Köpfen. Er sieht euch an und wartet.',
    options: [
      {
        text: 'Niederknien.',
        outcomes: [
          { weight: 3, text: 'Der Herold neigt den Stab. „Die Krone nimmt eure Demut zur Kenntnis.“ Ein blasser Schimmer steigt aus dem Wasser und legt sich um euch.', boon: 'rare' },
          { weight: 2, text: '„Der Hof dankt.“ Auf der untersten Stufe liegt eine Gabe, die hier vor siebenhundert Jahren abgelegt wurde und nie abgeholt.', reward: { gold: 120, materials: { mat_vr_tiefenperle: 2 } } },
        ],
      },
      {
        text: 'Stehen bleiben.',
        outcomes: [
          { weight: 3, text: '„Die Bittsteller verweigern den Kniefall!“ Die Gestalten auf den Stufen heben die Köpfe, alle zugleich.', ambush: 1, reward: { xp: 300 } },
          { weight: 2, text: 'Der Herold wartet lange. Dann senkt er den Stab. „Vermerkt.“ Sonst geschieht nichts.', reward: { xp: 150 } },
        ],
      },
      {
        text: 'Einen falschen Namen nennen.',
        outcomes: [
          { weight: 3, text: '„Höret! Vorgelassen werden –“ Er stockt. „– zwei, die schon gegangen sind.“ Der Herold verkündet, was vor ihm steht, nicht, was man ihm sagt. Am Fuß der Brücke liegt eine Gabe bereit.', reward: { soulShards: 12 } },
          { weight: 2, text: '„Dieser Name ist dem Hof unbekannt!“ Auf den Stufen treten die Gardisten vor.', ambush: 1.2, reward: { gold: 80 } },
        ],
      },
    ],
  },
  {
    id: 'ev_vr_wunschbrunnen',
    name: 'Der Brunnen unter dem See',
    region: R,
    staging: 'well_sunken',
    text: 'Ein gemauerter Brunnen mitten auf einem überfluteten Platz. Sein Wasser steht tiefer als das des Sees, als hätte der See Abstand gehalten. Auf dem Grund glänzen Münzen, und sie liegen nicht still.',
    options: [
      {
        text: 'Eine Münze hineinwerfen. (50 Gold)',
        requiresGold: 50,
        outcomes: [
          { weight: 4, text: 'Die Münze sinkt langsamer, als sie sollte. Viel langsamer. Als sie unten ankommt, steigt euch ein warmer Atem entgegen.', goldCost: 50, boon: 'uncommon' },
          { weight: 3, text: 'Die Münze sinkt und sinkt und kommt nie an. Das Band zwischen euch fühlt sich für einen Augenblick leichter an.', goldCost: 50, effects: [{ op: 'soulEnergy', amount: 40 }] },
          { weight: 1, text: 'Aus der Tiefe steigt eine Münze zurück. Es ist nicht eure. Sie ist schwerer und trägt das Gesicht eines jungen Königs.', goldCost: 50, reward: { gold: 250 } },
        ],
      },
      {
        text: 'Hinabgreifen.',
        outcomes: [
          { weight: 3, text: 'Das Wasser ist so kalt, dass es brennt. Ihr bekommt eine Handvoll Perlen zu fassen.', hpCostPct: 0.15, reward: { materials: { mat_vr_tiefenperle: 4 } } },
          { weight: 2, text: 'Etwas unten greift zurück, nicht fest, nur um zu fühlen. Von sehr weit unten: „Noch warm. Kommt wieder.“', hpCostPct: 0.25, reward: { soulShards: 20 } },
        ],
      },
      {
        text: 'Weitergehen.',
        outcomes: [
          { weight: 2, text: 'Ihr lasst den Brunnen hinter euch. Auf dem Grund drehen sich die Münzen nach euch um.' },
          { weight: 1, text: 'Als ihr geht, rollt eine Münze über das Pflaster und bleibt vor euren Füßen liegen.', reward: { gold: 40 } },
        ],
      },
    ],
  },
  {
    id: 'ev_vr_spieluhr',
    name: 'Die Spieluhr',
    region: R,
    staging: 'nursery_ruin',
    text: 'Ein Kinderzimmer, halb unter Wasser. Auf einem Wandbord, knapp über dem Spiegel, steht eine Spieluhr aus Grünspan-Bronze: ein kleines Boot mit zwei Ruderern. Der Schlüssel steckt noch.',
    options: [
      {
        text: 'Aufziehen.',
        outcomes: [
          { weight: 3, text: 'Die Walze dreht sich, stockend, dann sicherer. Ein Ruderlied, leise wie unter einer Decke gesungen. Ihr kennt es nicht und summt trotzdem mit.', reward: { xp: 200, lore: ['lore_vr_13'] } },
          { weight: 2, text: 'Das Lied spielt kaum drei Takte, da schleifen draußen Schleppen über nassen Stein. Die Hofdamen kommen nachsehen, wer das Kind weckt.', ambush: 1.3, reward: { lore: ['lore_vr_13'] } },
        ],
      },
      {
        text: 'Die Spieluhr mitnehmen.',
        outcomes: [
          { weight: 2, text: 'Sie ist schwerer, als sie aussieht. Im Sockel ein Fach, darin etwas Eingewickeltes.', reward: { items: [{ rarity: 'rare' }] } },
          { weight: 2, text: 'Kaum hebt ihr sie an, beginnt sie von selbst zu spielen, falsch und viel zu schnell. Das Wasser im Zimmer kräuselt sich.', ambush: 1, reward: { gold: 60 } },
        ],
      },
      {
        text: 'Nichts anfassen.',
        outcomes: [
          { weight: 3, text: 'Ihr lasst das Zimmer, wie es ist. An der Tür ist es sehr still – die Art Stille, für die man dankbar ist.', effects: [{ op: 'heal', pctMaxHp: 0.2, target: 'allies' }] },
          { weight: 1, text: 'Unter der Tür liegt ein Stück Kohle, abgegriffen und klein. Es ist trocken.', reward: { soulShards: 10 } },
        ],
      },
    ],
  },
  {
    id: 'ev_vr_schleusenrad',
    name: 'Das Schleusenrad',
    region: R,
    staging: 'sluice_wheel',
    text: 'Ein Schleusenrad, mannshoch, die Speichen voller Muscheln. Nach links gedreht, läuft das Becken ab. Nach rechts öffnet es den Kanal dahinter – den kürzeren Weg, aber nicht den trockenen. Zu zweit dreht es sich leichter.',
    options: [
      {
        text: 'Nach links drehen: das Becken trockenlegen.',
        outcomes: [
          { weight: 3, text: 'Das Wasser läuft gurgelnd ab. Auf dem Grund steht eine Truhe, die seit siebenhundert Jahren niemand erreicht hat.', reward: { gold: 100, items: [{ rarity: 'rare' }] } },
          { weight: 2, text: 'Mit dem Wasser fällt ein Schwarm Schlickkriecher von den Wänden, der sich am Wehr festgesaugt hatte.', ambush: 1, reward: { items: [{ rarity: 'uncommon' }] } },
        ],
      },
      {
        text: 'Nach rechts drehen: den Kanal öffnen.',
        outcomes: [
          { weight: 3, text: 'Die Strömung packt euch und trägt euch ein gutes Stück voran. Schneller, als euch lieb ist.', effects: [STROEMUNG] },
          { weight: 3, text: 'Mit dem Wasser kommt, was im Kanal gewartet hat.', ambush: 1.4, reward: { xp: 400, materials: { mat_vr_korallenstahl: 2 } } },
        ],
      },
    ],
  },
  {
    id: 'ev_vr_bankett',
    name: 'Das ertrunkene Bankett',
    region: R,
    staging: 'banquet_sunken',
    text: 'Eine lange Tafel unter Wasser, gedeckt für hundert. Die Gäste sitzen noch, Hohle in Festkleidern, die Becher erhoben, als warteten sie auf einen Trinkspruch. Am Ende der Tafel sind zwei Stühle frei. Jemand hat sie für euch zurechtgerückt.',
    options: [
      {
        text: 'Sich setzen.',
        outcomes: [
          { weight: 3, text: 'Die Gäste senken die Becher, alle zugleich, und neigen die Köpfe. Ihr seid Gäste des Hofs. Das Wasser geht euch nicht mehr aus den Kleidern.', boon: 'rare', effects: [NASS] },
          { weight: 1, text: 'Die Gäste trinken, und ihr trinkt aus Höflichkeit mit. In den Bechern ist Seewasser. Es schmeckt nach nichts und bleibt lange in der Brust.', boon: 'epic', hpCostPct: 0.1, effects: [NASS] },
        ],
      },
      {
        text: 'Ablehnen und weitergehen.',
        outcomes: [
          { weight: 2, text: 'Ihr verneigt euch und geht. Hinter euch hebt die Tafel die Becher wieder und wartet weiter.', reward: { xp: 150 } },
          { weight: 2, text: '„Der Hof ist beleidigt!“, ruft eine Stimme vom Kopf der Tafel. Hundert Stühle schaben über den Stein.', ambush: 1.3, reward: { gold: 150 } },
        ],
      },
      {
        text: 'Einen Trinkspruch ausbringen.',
        outcomes: [
          { weight: 2, text: '„Auf den König.“ Die Gäste antworten mit einem Murmeln wie Brandung und sinken in ihre Stühle zurück. Einer schiebt euch seinen Ring über den Tisch.', reward: { items: [{ rarity: 'rare', kind: 'ring' }] } },
          { weight: 1, text: '„Auf die, die gehen durften.“ Für einen Augenblick sehen alle Gäste euch an. Dann stellt einer nach dem anderen den Becher ab und rührt sich nicht mehr.', reward: { soulShards: 25 } },
        ],
      },
    ],
  },

  // ── NG+ only: Lioras Laterne als Requisit; the Chor speaks openly and kindly ─────────────────────────
  {
    id: 'ev_vr_laterne_am_steg',
    name: 'Eine Laterne am Steg',
    region: R,
    staging: 'lantern_quay',
    requiresFlag: 'ngplus_unlocked',
    text: 'Am Ende eines Bootsstegs steht eine kleine Laterne aus Sonnenglas. Niemand trägt sie. Ihr Licht fällt auf das Wasser, und im Wasser bewegen sich Gesichter, ruhig, wie Menschen in einer Schlange, die es nicht eilig haben.',
    options: [
      {
        text: 'Die Laterne über das Wasser halten.',
        outcomes: [
          { weight: 3, text: 'Die Gesichter heben sich dem Licht entgegen. „Danke. Mit Licht ist das Warten kürzer.“', boon: 'epic' },
          { weight: 2, text: 'Das Licht reicht bis auf den Grund. Dort liegt, was jemand vor langer Zeit verloren hat und nicht mehr braucht.', reward: { items: [{ rarity: 'epic' }] } },
        ],
      },
      {
        text: 'Die Laterne stehen lassen.',
        outcomes: [
          { weight: 2, text: 'Ihr lasst sie, wo sie ist. Sie brennt weiter, ohne dass jemand sie anzündet. Ihr Licht wärmt kaum. Es reicht.', effects: [{ op: 'heal', pctMaxHp: 0.3, target: 'allies' }] },
          { weight: 1, text: 'Als ihr geht, neigt sich das Licht ein wenig nach euch, wie ein Kind, das winkt.', reward: { soulShards: 30 } },
        ],
      },
    ],
  },
];

DB.events.addAll(E);

export const VR_EVENTS = E;
