/**
 * Chapter IV – Frostkrone: event rooms ev_fk_* (STORY_BIBLE §9.4) plus one NG+-only event (§7.4: the lantern
 * instead of the child, the chorus speaks openly and kindly).
 * No outcome uses `curse`: no ExpeditionModifierDef ids are registered yet; lasting downsides are timed buffs.
 */
import { DB } from '../../../registry';
import type { EffectOp, EventRoomDef, StatId } from '../../../types';

const R = 'frostkrone' as const;

/** Timed run buff on both players. */
function buff(id: string, name: string, icon: string, duration: number, stats: { stat: StatId; value: number }[]): EffectOp {
  return {
    op: 'buff',
    id,
    name,
    icon,
    duration,
    target: 'allies',
    stats: stats.map((s) => ({ stat: s.stat, op: 'add' as const, value: s.value })),
  };
}

const healAllies = (pct: number): EffectOp => ({ op: 'heal', pctMaxHp: pct, target: 'allies', vfx: 'fx_heal_warm' });

const defs: EventRoomDef[] = [
  {
    id: 'ev_fk_erfrorener_bote',
    name: 'Der erfrorene Bote',
    region: R,
    staging: 'frozen_messenger',
    once: true,
    text: 'Ein Bote kniet im Schnee, die Tasche vor der Brust. Das Siegel auf seinem Brief ist das von Hochfirn, unversehrt. Sein Atem steht als Reif vor dem Mund, seit sehr langer Zeit.',
    options: [
      {
        text: 'Ihn am Feuer auftauen.',
        outcomes: [
          {
            weight: 5,
            text: 'Das Eis gibt nach. Er streckt den Brief aus, sagt „Für die Königin – eilig“ und sinkt in sich zusammen. Der Brief enthält eine einzige Zeile: „Wir kommen nicht durch.“',
            reward: { xp: 900, soulShards: 10 },
          },
          {
            weight: 3,
            text: 'Das Eis springt zuerst an den Händen, dann überall. Splitter treffen euch, und der Brief zerfällt mit ihm.',
            hpCostPct: 0.15,
            reward: { materials: { mat_fk_ewigeis: 2 } },
          },
        ],
      },
      {
        text: 'Den Brief aus seinen Händen lösen.',
        outcomes: [
          {
            weight: 4,
            text: 'Die Finger geben nach, einer nach dem anderen. Unter dem Brief steckt ein Beutel Münzen – Botenlohn, nie ausgezahlt.',
            reward: { gold: 260 },
          },
          {
            weight: 3,
            text: 'Als ihr den Brief nehmt, dreht er den Kopf. Langsam. Im Schnee ringsum drehen andere ihn mit.',
            ambush: 1.2,
            reward: { gold: 120 },
          },
        ],
      },
      {
        text: 'Ihn lassen, wie er ist.',
        outcomes: [
          { weight: 3, text: 'Ihr geht vorbei. Hinter euch bleibt der Schnee wieder in der Luft stehen.' },
          {
            weight: 1,
            text: 'Einer von euch dreht sich noch einmal um. Der Bote hält den Brief ein Stück weiter vorgestreckt als vorher.',
            boon: 'uncommon',
          },
        ],
      },
    ],
  },

  {
    id: 'ev_fk_feuerschale',
    name: 'Die Feuerschale',
    region: R,
    staging: 'brazier_rest',
    text: 'Eine Feuerschale mit einem Rest Glut. Daneben sitzt ein Gefrorener, die Hände nach ihr ausgestreckt, eine Handbreit zu weit weg. Das Feuer wärmt wenig. Es reicht – für einen.',
    options: [
      {
        text: 'Die Schale zu ihm hinüberschieben.',
        outcomes: [
          {
            weight: 3,
            text: 'Die Glut sinkt zusammen. Der Gefrorene bewegt sich nicht, aber der Reif auf seinen Händen wird zu Wasser. Euch ist kälter als vorher. Es fühlt sich richtig an.',
            boon: 'rare',
            hpCostPct: 0.1,
          },
          {
            weight: 2,
            text: 'Er taut nicht. Er wird nur nass, und dann friert er neu, dichter als zuvor. Ihr habt es versucht. Das zählt hier oben wenig, aber nicht nichts.',
            reward: { soulShards: 12 },
          },
        ],
      },
      {
        text: 'Euch selbst daran wärmen.',
        outcomes: [
          {
            weight: 4,
            text: 'Das Feuer wärmt wenig. Es reicht.',
            effects: [healAllies(0.35), { op: 'cleanse', target: 'allies', count: 2 }],
          },
          {
            weight: 2,
            text: 'Ihr sitzt zu lange. Die Glut erlischt unter euren Händen, und als ihr aufseht, hat der Gefrorene den Kopf zu euch gedreht.',
            effects: [healAllies(0.15)],
            ambush: 1,
          },
        ],
      },
    ],
  },

  {
    id: 'ev_fk_eisspiegel',
    name: 'Der Eisspiegel',
    region: R,
    staging: 'ice_mirror',
    text: 'Eine Eiswand, glatt wie poliertes Silber. Wer hineinsieht, sieht nicht sich selbst. Jeder von euch sieht nur den anderen – von hinten, ein paar Schritte voraus.',
    options: [
      {
        text: 'Hineinsehen, bis das Bild sich umdreht.',
        outcomes: [
          {
            weight: 3,
            text: 'Das Bild dreht sich um und nickt. Mehr nicht. Ihr steht danach näher beieinander als vorher, ohne es zu merken.',
            effects: [
              { op: 'soulEnergy', amount: 30 },
              buff('ev_fk_eisspiegel_nah', 'Spiegelnähe', 'mirror:soul', 600, [{ stat: 'soulGain', value: 0.2 }]),
            ],
          },
          {
            weight: 2,
            text: 'Das Bild dreht sich nicht um. Es geht weiter, in das Eis hinein, und etwas von euch geht ein Stück mit.',
            hpCostPct: 0.1,
            effects: [buff('ev_fk_eisspiegel_fern', 'Etwas fehlt', 'mirror:frost', 300, [{ stat: 'moveSpeed', value: -0.1 }])],
          },
        ],
      },
      {
        text: 'Den Spiegel zerschlagen.',
        outcomes: [
          {
            weight: 3,
            text: 'Das Eis bricht in große, saubere Stücke. In einem steckt etwas, das jemand vor langer Zeit verloren hat.',
            reward: { items: [{ rarity: 'rare' }], materials: { mat_fk_ewigeis: 2 } },
          },
          {
            weight: 2,
            text: 'Das Eis bricht. In jeder Scherbe steht der andere, viele Male, und alle drehen sich gleichzeitig um.',
            ambush: 1.3,
          },
        ],
      },
      {
        text: 'Weitergehen.',
        outcomes: [
          { weight: 2, text: 'Ihr seht nicht hin. Das Eis sieht euch trotzdem nach.' },
          { weight: 1, text: 'Im Augenwinkel bleibt der andere noch eine Weile im Eis stehen und wartet.', reward: { xp: 400 } },
        ],
      },
    ],
  },

  {
    id: 'ev_fk_wiegenlied',
    name: 'Das Wiegenlied',
    region: R,
    staging: 'frozen_chapel',
    text: 'Eine Kapelle unter Eis. Durch die Wände kommt ein Summen, zwei Strophen, immer dieselben. Die Bänke sind leer bis auf eine kleine Decke, die jemand sorgfältig zusammengelegt hat.',
    options: [
      {
        text: 'Mitsummen.',
        outcomes: [
          {
            weight: 4,
            text: 'Die Melodie geht leicht. Ihr werdet ruhig, und die Wunden schließen sich. Erst draußen merkt ihr, wie langsam ihr geworden seid.',
            effects: [
              healAllies(0.5),
              buff('ev_fk_wiegenlied_ruhe', 'Wiegenruhe', 'snowflake:frost', 240, [
                { stat: 'moveSpeed', value: -0.12 },
                { stat: 'attackSpeed', value: -0.1 },
              ]),
            ],
          },
          {
            weight: 2,
            text: 'Ihr summt die zweite Strophe bis zum Ende, und hinter dem Eis bricht das Summen ab. Eine Weile ist es ganz still. Dann fängt es von vorn an.',
            effects: [healAllies(0.3)],
            boon: 'rare',
          },
        ],
      },
      {
        text: 'Sich die Ohren zuhalten und durchgehen.',
        outcomes: [
          {
            weight: 3,
            text: 'Ihr hört es trotzdem, durch die Hände, durch die Knochen. Aber ihr bleibt wach.',
            effects: [buff('ev_fk_wiegenlied_wach', 'Wach', 'eye:frost', 300, [{ stat: 'power', value: 0.1 }])],
          },
          {
            weight: 2,
            text: 'Ihr geht schnell. Die Decke rutscht von der Bank, als ihr vorbeigeht, und irgendwo hinter dem Eis hält jemand den Atem an.',
            ambush: 1,
          },
        ],
      },
      {
        text: 'Die Decke aufheben.',
        outcomes: [
          {
            weight: 2,
            text: 'Sie ist klein und blau und riecht nach Rauch und nach nichts sonst. Ihr faltet sie neu und legt sie zurück. Es ist richtig so.',
            reward: { soulShards: 10, xp: 500 },
          },
          {
            weight: 1,
            text: 'Kaum liegt sie in eurer Hand, wird das Summen lauter. Näher. Ihr legt sie zurück, zu spät.',
            hpCostPct: 0.2,
            effects: [{ op: 'status', status: 'chill', stacks: 3, target: 'allies' }],
          },
        ],
      },
    ],
  },

  {
    id: 'ev_fk_gefrorener_zug',
    name: 'Drei Laternen',
    region: R,
    staging: 'frozen_procession',
    once: true,
    text: 'Der Trauerzug steht auf dem Höhenweg, wie er stand, als die Sonne schwarz wurde. Drei Laternenträger gehen voraus. Ihre Laternen sind aus, die Dochte trocken, als hätte jemand sie jeden Tag geputzt.',
    options: [
      {
        text: 'Die drei Laternen entzünden.',
        outcomes: [
          {
            weight: 4,
            text: 'Eine nach der anderen nehmen die Dochte Feuer. Das Licht ist klein und gelb, und einen Augenblick lang sieht es aus, als ginge der Zug weiter.',
            reward: { soulShards: 15, xp: 800 },
            effects: [healAllies(0.2)],
          },
          {
            weight: 1,
            text: 'Die dritte will nicht brennen. Ihr versucht es, bis eure Finger steif sind. Dann brennt sie doch.',
            hpCostPct: 0.1,
            reward: { soulShards: 20, xp: 800 },
          },
        ],
      },
      {
        text: 'Den Zug nicht stören.',
        outcomes: [
          { weight: 3, text: 'Ihr geht leise vorbei. Niemand im Zug bemerkt euch. Niemand im Zug bemerkt irgendetwas.' },
          { weight: 1, text: 'Als ihr am letzten Träger vorbei seid, rieselt Reif von seiner Schulter, als hätte er sie gesenkt.', boon: 'common' },
        ],
      },
    ],
  },

  // NG+ only: the lantern stands in the snow, the child no longer appears; the chorus speaks openly.
  {
    id: 'ev_fk_laterne_im_schnee',
    name: 'Ein Licht im Schnee',
    region: R,
    staging: 'lantern_snow',
    once: true,
    requiresFlag: 'ngplus_unlocked',
    text: 'Im Schnee steht eine kleine Laterne aus Sonnenglas und brennt. Keine Spur führt hin, keine weg. Aus dem Schnee ringsum kommt ein Flüstern, ganz nah und nicht unfreundlich.',
    options: [
      {
        text: 'Zuhören.',
        outcomes: [
          {
            weight: 3,
            text: 'Der Chor, leise: „Ihr wart schon einmal hier. Wir haben euch gehört. Setzt euch. Hier oben friert keiner mehr.“',
            boon: 'epic',
          },
          {
            weight: 1,
            text: 'Der Chor, leise: „Sie hat sie hier abgestellt, damit ihr den Weg findet. Wir passen darauf auf.“',
            reward: { soulShards: 30 },
            effects: [healAllies(0.4)],
          },
        ],
      },
      {
        text: 'Die Laterne mitnehmen.',
        outcomes: [
          {
            weight: 2,
            text: 'Sie lässt sich nicht heben. Sie ist nicht schwer. Sie gehört nur nicht euch.',
            effects: [healAllies(0.25)],
          },
          { weight: 1, text: 'Als ihr nach ihr greift, wird das Licht kleiner, bis ihr die Hand zurückzieht. Dann brennt es weiter wie zuvor.' },
        ],
      },
    ],
  },
];

DB.events.addAll(defs);

export const FK_EVENT_IDS: readonly string[] = defs.map((d) => d.id);
