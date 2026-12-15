/**
 * Flüsterwald event rooms (STORY_BIBLE §9.4): ev_fw_fluesternder_baum, ev_fw_laternenlicht, ev_fw_altes_lager,
 * ev_fw_wurzelbrunnen, ev_fw_hohler_jaeger, plus the NG+ room ev_fw_stehende_laterne (§7.4: in NG+ event rooms
 * the lantern stands alone and the Chor speaks openly and kindly).
 *
 * After decision_wald_welken some rooms offer a gentler extra option (the forest turns autumnal); with
 * decision_wald_bewahren they stay as they are (§6, D1 "später").
 * No `curse` outcome is used: no ExpeditionModifierDef ids exist yet. Curse-like results are timed debuffs.
 */
import { DB } from '../../../registry';
import type { EffectOp, EventRoomDef } from '../../../types';

const R = 'fluesterwald' as const;

/** Timed run buff on both players (negative values = curse-like debuff). */
function buff(id: string, name: string, stats: Extract<EffectOp, { op: 'buff' }>['stats'], duration: number, icon: string): EffectOp {
  return { op: 'buff', id, name, stats, duration, target: 'allies', icon };
}
function heal(pct: number): EffectOp {
  return { op: 'heal', pctMaxHp: pct, target: 'allies' };
}

const events: EventRoomDef[] = [
  {
    id: 'ev_fw_fluesternder_baum',
    name: 'Der flüsternde Baum',
    region: R,
    staging: 'whisper_tree',
    text: 'Ein Baum, hohl wie eine Glocke. Aus dem Spalt in seiner Rinde kommt ein Flüstern, das nicht vom Wind ist. Es wird lauter, wenn ihr näher tretet, und leiser, wenn ihr einander anseht.',
    options: [
      {
        text: 'Zuhören, beide dicht am Spalt.',
        outcomes: [
          { weight: 5, boon: 'rare', text: 'Unter dem Flüstern liegt ein Takt. Eure Herzen fallen hinein, und eine Weile geht ihr im selben Schritt.' },
          {
            weight: 3,
            text: 'Zu viele Stimmen. Eine bleibt in euch hängen und flüstert weiter, als ihr längst gegangen seid: … auf … auf …',
            effects: [
              buff('fw_fluesterlast', 'Flüsterlast', [{ stat: 'cdr', op: 'add', value: -0.1 }, { stat: 'moveSpeed', op: 'inc', value: -0.05 }], 240, 'curse:nature'),
            ],
          },
          { weight: 2, text: 'Das Flüstern bricht ab. In der Stille hört ihr den Atem des anderen deutlicher als den eigenen.', effects: [{ op: 'soulEnergy', amount: 40 }] },
        ],
      },
      {
        text: 'Die Ohren verschließen und weitergehen.',
        outcomes: [
          { weight: 6, text: 'Ihr geht vorbei. Das Flüstern folgt euch ein Stück und gibt dann auf.' },
          { weight: 3, text: 'Am Fuß des Baums, halb im Laub, liegt ein Beutel alter Münzen. Wer ihn verlor, hat nicht mehr danach gesucht.', reward: { gold: 45 } },
          { weight: 1, text: 'Wer nicht zuhört, wird gerufen. Aus dem Unterholz antworten die Dornlinge.', ambush: 1 },
        ],
      },
      {
        text: 'Dem Baum sagen, dass er schweigen darf.',
        requiresFlag: 'decision_wald_welken',
        outcomes: [
          { weight: 7, text: 'Das Flüstern hört auf, mitten im Wort. Ein Blatt löst sich und fällt. Es bleibt liegen.', effects: [heal(0.3)] },
          { weight: 3, text: 'Der Baum atmet aus, lang und hölzern. Was in ihm hing, ist leichter geworden – und ihr seid es auch.', boon: 'epic' },
        ],
      },
    ],
  },
  {
    id: 'ev_fw_laternenlicht',
    name: 'Ein Licht abseits des Wegs',
    region: R,
    staging: 'lantern_path',
    text: 'Zwischen den Stämmen, abseits des Pfads, schwankt ein kleines Licht, als trüge es jemand. Es bleibt stehen, sobald ihr stehen bleibt. Es wartet.',
    options: [
      {
        text: 'Dem Licht folgen.',
        outcomes: [
          { weight: 6, text: 'Das Licht führt euch in eine Senke voller Farn. Dort steht eine Truhe, die niemand vergraben hat, und das Licht ist fort.', reward: { gold: 60, items: [{ rarity: 'rare' }] } },
          { weight: 4, text: 'Zu spät seht ihr, dass das Licht türkis ist, nicht golden. Ein Irrlicht. Es ist nicht ihre Laterne – und es war nie allein.', ambush: 1.2 },
        ],
      },
      {
        text: 'Auf dem Weg bleiben.',
        outcomes: [
          { weight: 7, text: 'Ihr bleibt auf dem Weg. Das Licht wartet noch eine Weile, dann erlischt es, als hätte es sich anders besonnen.' },
          { weight: 3, text: 'Weiter vorn, wo der Pfad sich gabelt, wartet das andere Licht, das goldene. Es geht voraus, und wo es eben noch stand, liegen Seelenscherben im Moos.', reward: { soulShards: 15 } },
        ],
      },
      {
        text: 'Einer folgt, der andere hält Sichtkontakt.',
        outcomes: [
          { weight: 6, text: 'Einer geht, einer ruft. Das Licht weicht zurück, bevor es euch trennen kann, und lässt fallen, was es bei sich trug.', reward: { gold: 40, items: [{ rarity: 'uncommon' }] } },
          { weight: 4, text: 'Zu zweit hättet ihr es gesehen. Allein sieht man im Flüsterwald, was man sehen will. Die Dornen waren echt.', hpCostPct: 0.15 },
        ],
      },
    ],
  },
  {
    id: 'ev_fw_altes_lager',
    name: 'Ein altes Lager',
    region: R,
    staging: 'camp_abandoned',
    text: 'Ein Lager, älter, als es aussieht: Asche, die nicht mehr nach Rauch riecht, ein Topf voller Laub. Eine einzige Schlafrolle, breit genug für zwei. Daneben ein Bündel, sorgfältig verschnürt.',
    options: [
      {
        text: 'Das Bündel öffnen und nehmen, was taugt.',
        outcomes: [
          { weight: 6, text: 'Verbandszeug, ein Trank in grünem Glas, ein paar Münzen. Wer das gepackt hat, wollte wiederkommen.', reward: { gold: 30, consumables: { potion_regen: 1 } } },
          { weight: 3, text: 'Getrocknete Kräuter und ein Brief ohne Anschrift. Er beginnt mit „Falls wir uns verlieren“ und hört nach drei Wörtern auf.', reward: { xp: 60, materials: { mat_heilkraut: 3 } } },
          { weight: 1, text: 'Das Lager gehört jemandem. Er hat nur sehr lange nicht nachgesehen – und jetzt schon.', ambush: 0.8 },
        ],
      },
      {
        text: 'Das Feuer neu entfachen und rasten.',
        outcomes: [
          { weight: 7, text: 'Das Feuer brennt an. Es wärmt wenig. Es reicht.', effects: [heal(0.25)] },
          { weight: 3, text: 'Das Feuer brennt an, und sein Rauch zieht durch den Wald. Etwas folgt ihm.', effects: [heal(0.15)], ambush: 0.6 },
        ],
      },
      {
        text: 'Alles liegen lassen.',
        outcomes: [
          { weight: 7, text: 'Ihr lasst es, wie es ist. Irgendwer hat das Bündel so sorgfältig verschnürt. Es wäre unhöflich.' },
          { weight: 3, text: 'Ihr setzt euch einen Atemzug lang auf die Schlafrolle, Schulter an Schulter. Dann steht ihr auf, gleichzeitig, ohne ein Wort.', effects: [{ op: 'soulEnergy', amount: 30 }] },
        ],
      },
    ],
  },
  {
    id: 'ev_fw_wurzelbrunnen',
    name: 'Der Wurzelbrunnen',
    region: R,
    staging: 'root_well',
    text: 'Zwischen Wurzeln, dick wie Arme, steht schwarzes Wasser in einem Becken aus Stein. Es riecht nach Regen, der nie gefallen ist. Auf dem Grund liegen die Knochen kleiner Tiere, und keiner davon sieht tot aus.',
    options: [
      {
        text: 'Trinken.',
        outcomes: [
          { weight: 5, text: 'Das Wasser schmeckt nach Rinde. Eure Wunden schließen sich – zu schnell, mit einem Knistern wie von Holz, das nachwächst.', effects: [heal(0.4)] },
          { weight: 3, text: 'Bitter. Der Wald teilt, was er hat: Sterben kann er nicht. Gesund werden auch nicht.', effects: [{ op: 'status', status: 'poison', stacks: 3, duration: 8, target: 'allies' }] },
          {
            weight: 2,
            text: 'Etwas Zähes bleibt in euch. Ihr fühlt euch schwerer – und schwerer zu fällen.',
            effects: [buff('fw_wurzelzaeh', 'Wurzelzäh', [{ stat: 'maxHp', op: 'inc', value: 0.1 }, { stat: 'moveSpeed', op: 'inc', value: -0.05 }], 300, 'root:nature')],
          },
        ],
      },
      {
        text: 'Die Klingen ins Wasser tauchen.',
        outcomes: [
          {
            weight: 6,
            text: 'Die Klingen kommen grün zurück, und das Grün lässt sich nicht abwischen.',
            effects: [buff('fw_wurzelklinge', 'Wurzelklinge', [{ stat: 'dmg_nature', op: 'inc', value: 0.15 }, { stat: 'dmg_poison', op: 'inc', value: 0.15 }], 300, 'leaf:nature')],
          },
          { weight: 4, text: 'Etwas im Wasser greift nach dem Stahl und lässt nur widerwillig los. Ihr zieht. Es zieht zurück.', hpCostPct: 0.1 },
        ],
      },
      {
        text: 'Wasser für den Schössling abfüllen.',
        requiresFlag: 'decision_wald_welken',
        outcomes: [
          { weight: 8, text: 'Ihr füllt eine Flasche. Das Wasser bleibt still darin, als wüsste es, wohin es soll.', reward: { xp: 80 } },
          { weight: 2, text: 'Beim Abfüllen kräuselt sich die Oberfläche, und einen Atemzug lang flüstert sie ein einziges Wort: Erde.', reward: { xp: 80, soulShards: 10 } },
        ],
      },
    ],
  },
  {
    id: 'ev_fw_hohler_jaeger',
    name: 'Der Jäger, der anlegt',
    region: R,
    staging: 'frozen_hunter',
    text: 'Ein Jäger aus Lindholm, grün vor Moos, die Sehne bis ans Ohr gezogen. Der Pfeil zielt auf einen Hirsch, der längst nicht mehr dort steht. Seine Finger zittern seit siebenhundert Jahren.',
    options: [
      {
        text: 'Ihm die Finger öffnen und den Pfeil fliegen lassen.',
        outcomes: [
          { weight: 6, text: 'Der Pfeil fährt ins Laub. Der Jäger lässt den Bogen sinken, langsam, wie einer, der endlich absetzen darf. In seiner Tasche: sein Sold, nie ausgegeben.', reward: { gold: 70, items: [{ rarity: 'uncommon' }] } },
          { weight: 4, text: 'Das Schwirren der Sehne geht durch den ganzen Hang. Was im Unterholz geschlafen hat, ist jetzt wach.', ambush: 0.8 },
        ],
      },
      {
        text: 'Den Pfeil aus der Sehne nehmen.',
        outcomes: [
          {
            weight: 6,
            text: 'Die Spitze ist noch scharf. Sie wird es bleiben. Der Jäger zielt weiter, auf nichts, mit leerer Sehne.',
            effects: [buff('fw_lindholmer_spitze', 'Lindholmer Spitze', [{ stat: 'critChance', op: 'add', value: 0.05 }, { stat: 'dmgRanged', op: 'inc', value: 0.1 }], 300, 'arrow:nature')],
          },
          { weight: 4, text: 'Die Sehne schnellt zurück und schneidet tief. Er hat es nicht gewollt. Er will nichts mehr.', hpCostPct: 0.1 },
        ],
      },
      {
        text: 'Ihn lassen, wie er ist.',
        outcomes: [
          { weight: 8, text: 'Ihr geht vorbei. Hinter euch knarrt die Sehne. Sie hält. Alles hier hält.' },
          { weight: 2, text: 'Im Vorbeigehen legt einer von euch ihm die Hand auf die Schulter. Das Moos ist warm.', effects: [{ op: 'soulEnergy', amount: 25 }] },
        ],
      },
    ],
  },
  {
    id: 'ev_fw_stehende_laterne',
    name: 'Eine Laterne im Moos',
    region: R,
    staging: 'lantern_moss',
    requiresFlag: 'ngplus_unlocked',
    once: true,
    text: 'Mitten im Moos steht eine kleine Laterne aus Sonnenglas. Niemand trägt sie, und sie brennt trotzdem, goldgelb. Um sie herum schweigt der Wald.',
    options: [
      {
        text: 'Sich zu ihr setzen.',
        outcomes: [
          {
            weight: 7,
            text: 'Ihr setzt euch. Aus dem Laub, ganz nah und ohne Eile: „Wir erinnern uns an euch. Bleibt einen Atemzug. Es drängt nicht mehr.“',
            effects: [heal(0.3), { op: 'soulEnergy', amount: 30 }],
          },
          { weight: 3, text: 'Das Licht wird einen Moment heller, als hätte jemand die Laterne gehoben. Niemand ist da. Ihr steht trotzdem leichter auf.', boon: 'epic' },
        ],
      },
      {
        text: 'Sie mitnehmen wollen.',
        outcomes: [
          { weight: 6, text: 'Sie lässt sich nicht heben. Nicht schwer – nur nicht eure.' },
          { weight: 4, text: 'Das Glas ist warm wie eine Hand. Ihr lasst los. Unter der Laterne liegen Seelenscherben, als hätte sie getauscht.', reward: { soulShards: 30 } },
        ],
      },
    ],
  },
];

DB.events.addAll(events);
