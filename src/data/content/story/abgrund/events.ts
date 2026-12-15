/**
 * Chapter VI – event rooms ev_ab_* (docs/STORY_BIBLE.md §9.4) plus one NG+ event (§7.4: the chorus speaks openly and
 * kindly; Liora's lantern stands in her place).
 *
 * No `curse` outcomes: no ExpeditionModifierDef ids are registered yet, so lasting penalties are timed buffs
 * (EffectOp 'buff' with negative stats) instead.
 * ev_ab_bote_der_toten sets the new flag `story_ab_bote_satz` (the carried sentence is meant to be redeemed in
 * chapter VII, package 'finsternis', at the baker of Auren).
 */
import { DB } from '../../../registry';
import type { EffectOp, EventRoomDef } from '../../../types';

const R = 'abgrund' as const;

const echoNoise: EffectOp = {
  op: 'buff',
  id: 'ev_ab_echo_laerm',
  name: 'Fremdes Echo',
  stats: [{ stat: 'cdr', op: 'add', value: -0.1 }],
  duration: 150,
  target: 'allies',
  icon: 'bell:void',
};

const heavySentence: EffectOp = {
  op: 'buff',
  id: 'ev_ab_bote_last',
  name: 'Ein Satz zum Tragen',
  stats: [{ stat: 'moveSpeed', op: 'inc', value: -0.05 }],
  duration: 180,
  target: 'allies',
  icon: 'scroll:soul',
};

const list: EventRoomDef[] = [
  {
    id: 'ev_ab_echo',
    name: 'Die eigene Stimme',
    region: R,
    staging: 'echo_bridge',
    text: 'Mitten auf der Kettenbrücke spricht jemand mit eurer Stimme. Sie beginnt einen Satz, und einer von euch spricht ihn zu Ende, ohne es zu wollen. Dann schweigt sie und wartet.',
    options: [
      {
        text: 'Antworten.',
        outcomes: [
          {
            weight: 3,
            text: 'Ihr antwortet gleichzeitig, mit denselben Worten. Die Stimme verstummt. Eine Weile lang wisst ihr, was der andere tun wird, bevor er es tut.',
            boon: 'rare',
            effects: [{ op: 'soulEnergy', amount: 25 }],
          },
          {
            weight: 1,
            text: 'Die Stimme antwortet zurück – mit dem, was ihr gleich sagen werdet. Und mit dem danach. Es hört erst auf, als ihr weitergeht, und auch dann nicht ganz.',
            effects: [echoNoise],
          },
          {
            weight: 1,
            text: 'Unter eurer Stimme liegt eine zweite, aus vielen: „Ihr antwortet. Gut. Dann wir auch.“ Etwas Warmes rollt euch vor die Füße.',
            reward: { soulShards: 25 },
          },
        ],
      },
      {
        text: 'Schweigen.',
        outcomes: [
          {
            weight: 2,
            text: 'Ihr schweigt. Die Stimme sagt noch einen Satz, leiser, dann geht sie über die Brücke davon wie jemand, der umsonst gewartet hat.',
            reward: { xp: 1500 },
          },
          {
            weight: 1,
            text: 'Ihr schweigt. Hinter euch, wo eben niemand stand, steht jetzt jemand mit eurer Gestalt – und hebt die Waffe so, wie ihr es tut.',
            ambush: 1,
          },
        ],
      },
    ],
  },

  {
    id: 'ev_ab_schwebender_altar',
    name: 'Der schwebende Altar',
    region: R,
    staging: 'floating_altar',
    text: 'Ein Altarstein treibt eine Handbreit über dem Nichts. Auf ihm zwei Mulden nebeneinander, glattgerieben von Händen, die nicht mehr kommen. Wer beide Hände hineinlegt, spürt, wie ihm der Stein den Atem aus dem Band zieht.',
    options: [
      {
        text: 'Seelenenergie opfern.',
        outcomes: [
          {
            weight: 3,
            text: 'Das Band wird dünn, dann warm. Der Altar sinkt um einen Fingerbreit, als hätte er etwas bekommen, das er lange vermisst hat.',
            effects: [{ op: 'soulEnergy', amount: -50 }],
            boon: 'rare',
          },
          {
            weight: 1,
            text: 'Der Altar nimmt mehr, als ihr geben wolltet. Dann gibt er zurück – fremd und stark.',
            effects: [{ op: 'soulEnergy', amount: -100 }],
            hpCostPct: 0.1,
            boon: 'epic',
          },
        ],
      },
      {
        text: 'Blut statt Atem.',
        outcomes: [
          {
            weight: 2,
            text: 'Der Stein trinkt nicht. Er nimmt nur, was nicht festgehalten wird. Es tut weniger weh, als es sollte.',
            hpCostPct: 0.25,
            boon: 'rare',
          },
          {
            weight: 1,
            text: 'Der Altar kippt kaum merklich. Was er gibt, ist wenig. Was er genommen hat, nicht.',
            hpCostPct: 0.25,
            boon: 'uncommon',
          },
        ],
      },
      {
        text: 'Weitergehen.',
        outcomes: [
          { weight: 2, text: 'Ihr lasst die Mulden leer. Hinter euch treibt der Altar weiter, langsam, als suche er zwei andere.' },
          {
            weight: 1,
            text: 'Unter dem Altar hängt ein Splitter schwarzen Kristalls. Ihr brecht ihn im Vorbeigehen ab. Der Stein merkt es nicht.',
            reward: { materials: { mat_ab_leerensplitter: 1 } },
          },
        ],
      },
    ],
  },

  {
    id: 'ev_ab_falscher_ausgang',
    name: 'Zwei Türen',
    region: R,
    staging: 'twin_doors',
    text: 'Zwei Türen in einer Wand, die an nichts anschließt. Einer von euch sieht hinter der linken Licht, der andere hinter der rechten. Beide seid ihr sicher. Einigt euch.',
    options: [
      {
        text: 'Die linke Tür.',
        outcomes: [
          {
            weight: 1,
            text: 'Dahinter eine Vorratskammer, unberührt seit siebenhundert Jahren. Das Brot ist zu Stein geworden, das Eisen nicht.',
            reward: { items: [{ rarity: 'rare' }] },
          },
          {
            weight: 1,
            text: 'Dahinter ein Spiegel. Darin kommt euch jemand entgegen, der euch sehr ähnlich sieht, und er bleibt nicht im Glas.',
            ambush: 1.2,
          },
        ],
      },
      {
        text: 'Die rechte Tür.',
        outcomes: [
          {
            weight: 1,
            text: 'Dahinter ein Gang, der in die richtige Richtung führt. Am Ende eine Nische mit einer Kerze, die jemand für euch angezündet hat.',
            boon: 'rare',
          },
          {
            weight: 1,
            text: 'Dahinter ist kein Boden. Ihr fallt nur ein kleines Stück, bis auf den nächsten Trümmer. Das reicht.',
            hpCostPct: 0.15,
          },
        ],
      },
      {
        text: 'Keine von beiden – die Wand dazwischen.',
        outcomes: [
          {
            weight: 2,
            text: 'Ihr legt beide die Hand an die Wand zwischen den Türen. Sie gibt nach. Der Abgrund zeigt nur falsch herum: Die Tür war in der Mitte.',
            reward: { gold: 250, items: [{ rarity: 'rare' }] },
          },
          {
            weight: 1,
            text: 'Die Wand gibt nach, und dahinter wartet alles, was hinter beiden Türen gewartet hätte.',
            hpCostPct: 0.1,
            ambush: 0.8,
          },
        ],
      },
    ],
  },

  {
    id: 'ev_ab_kettenglied',
    name: 'Ein loses Glied',
    region: R,
    staging: 'chain_pit',
    text: 'Ein Kettenglied, groß wie ein Mann, hängt lose an einer Ankeröse. Es ist warm. Wer es berührt, spürt einen leichten Zug – nach unten.',
    options: [
      {
        text: 'Ziehen.',
        outcomes: [
          {
            weight: 2,
            text: 'Ihr zieht. Etwas zieht zurück, sanft, wie eine Hand, die prüft, ob jemand da ist. Dann lässt es los. In der Öse bleibt ein Fetzen Rissgewebe hängen.',
            reward: { materials: { mat_ab_rissgewebe: 2 } },
          },
          {
            weight: 1,
            text: 'Ihr zieht, und von unten zieht es stärker. Die Kette ruckt, und mit dem Ruck klettert etwas herauf.',
            hpCostPct: 0.15,
            ambush: 1,
          },
        ],
      },
      {
        text: 'Gemeinsam ziehen.',
        outcomes: [
          {
            weight: 3,
            text: 'Ihr zieht zu zweit. Von unten antwortet ein Zug im Takt eures Atems. Als ihr loslasst, ist das Band leichter als vorher.',
            reward: { materials: { mat_ab_rissgewebe: 2, mat_ab_leerensplitter: 1 } },
            effects: [{ op: 'soulEnergy', amount: 40 }],
          },
          {
            weight: 1,
            text: 'Unten lässt etwas zuerst los. Ihr stolpert rückwärts, und für einen Augenblick klingt aus der Tiefe etwas wie ein Lachen.',
            boon: 'uncommon',
          },
        ],
      },
      {
        text: 'Hängen lassen.',
        outcomes: [
          { weight: 1, text: 'Ihr lasst es hängen. Es pendelt noch lange nach, obwohl kein Wind geht.', reward: { xp: 800 } },
          { weight: 1, text: 'Von unten, aus vielen Kehlen: „Ihr auch nicht. Niemand zieht.“ Es klingt nicht böse. Nur müde.' },
        ],
      },
    ],
  },

  {
    id: 'ev_ab_bote_der_toten',
    name: 'Eine Bitte',
    region: R,
    staging: 'whisper_niche',
    once: true,
    text: 'In einer Nische, schmal wie ein Beichtstuhl, flüstert jemand. Es ist eine einzelne Stimme, nicht der Chor. Sie bittet euch, einen Satz mitzunehmen – dorthin, wo ihr als Nächstes hingeht.',
    options: [
      {
        text: 'Den Satz mitnehmen.',
        outcomes: [
          {
            weight: 3,
            text: '„Sagt dem Bäcker in der Sonnengasse, ich konnte das Blech nicht mehr holen. Er soll nicht auf mich warten.“ Der Satz ist leicht. Ihr tragt ihn trotzdem.',
            reward: { xp: 2000 },
            setFlags: ['story_ab_bote_satz'],
          },
          {
            weight: 1,
            text: '„Sagt dem Bäcker in der Sonnengasse, ich konnte das Blech nicht mehr holen. Er soll nicht auf mich warten.“ Der Satz wiegt mehr, als Worte wiegen sollten.',
            reward: { xp: 2000, soulShards: 30 },
            effects: [heavySentence],
            setFlags: ['story_ab_bote_satz'],
          },
        ],
      },
      {
        text: 'Ablehnen.',
        outcomes: [
          { weight: 2, text: '„Verstehe. Ihr tragt schon genug.“ Die Stimme zieht sich zurück. Sie klingt nicht gekränkt.' },
          {
            weight: 1,
            text: '„Dann nehmt wenigstens das.“ Aus der Nische rollt eine Scherbe, warm wie eine Hand.',
            reward: { soulShards: 20 },
          },
        ],
      },
    ],
  },

  // ── NG+ (Ewige Finsternis) ────────────────────────────────────────────────
  {
    id: 'ev_ab_laterne_am_rand',
    name: 'Eine Laterne am Rand',
    region: R,
    staging: 'lantern_edge',
    requiresFlag: 'ngplus_unlocked',
    text: 'An einer Abbruchkante steht eine kleine Laterne aus Sonnenglas. Niemand hält sie. Sie brennt ohne Öl. Von unten kommen Stimmen herauf, viele, und sie klingen freundlich.',
    options: [
      {
        text: 'Sich zur Laterne setzen.',
        outcomes: [
          {
            weight: 2,
            text: 'Ihr setzt euch links und rechts der Laterne an die Kante. Sie wärmt wenig. Es reicht.',
            effects: [{ op: 'heal', pctMaxHp: 0.35, target: 'allies' }],
          },
          {
            weight: 1,
            text: 'Von unten: „Ihr seid es. Ihr erzählt es noch einmal. Wir hören zu.“ Dann wird es im Band hell.',
            boon: 'epic',
          },
        ],
      },
      {
        text: 'Hinunterrufen.',
        outcomes: [
          {
            weight: 1,
            text: 'Hunderte antworten durcheinander, wie auf einem Markt. Niemand droht. Einer fragt, ob ihr gut geschlafen habt.',
            reward: { soulShards: 50 },
          },
          {
            weight: 1,
            text: 'Die Antwort kommt aus allen Kehlen zugleich: „Wir hören euch.“ Es klingt wie ein Dank.',
            effects: [{ op: 'soulEnergy', amount: 60 }],
          },
        ],
      },
    ],
  },
];

DB.events.addAll(list);
