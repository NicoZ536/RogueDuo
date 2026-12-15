/**
 * Event rooms of chapter VII (bible §9.4): ev_fi_anstehende, ev_fi_baeckerei, ev_fi_sonnenuhr, ev_fi_richtstuhl,
 * ev_fi_kinderlaterne, plus the NG+ event ev_fi_laterne_ng (bible §7.4: the choir speaks openly; Liora's lantern
 * stands in for her).
 *
 * Run-long drawbacks are expressed as timed negative buffs (EffectOp 'buff') instead of `curse`, because no
 * ExpeditionModifierDef ids are registered yet (see package report).
 */
import { DB } from '../../../registry';
import type { EffectOp, EventRoomDef } from '../../../types';

/** A long, run-scale debuff on both players. */
function burden(id: string, name: string, stats: { stat: 'moveSpeed' | 'healTaken' | 'damageTaken' | 'soulGain'; op: 'add' | 'more'; value: number }[]): EffectOp {
  return { op: 'buff', id, name, stats, duration: 600, target: 'allies', icon: 'curse:shadow' };
}

const events: EventRoomDef[] = [
  {
    id: 'ev_fi_anstehende',
    name: 'Die Schlange',
    region: 'finsternis',
    staging: 'queue_city',
    text: 'Eine Reihe Menschen zieht sich quer über den Platz, Schulter an Schulter, alle mit dem Gesicht zum Sonnenhof. Zwischen einem Mann mit Werkzeugtasche und einer Frau mit Korb ist eine Lücke, genau zwei breit. Niemand rückt auf.',
    options: [
      {
        text: 'Sich in die Lücke stellen.',
        outcomes: [
          {
            weight: 6,
            text: 'Ihr steht. Lange. Niemand spricht, aber jemand neben euch atmet im selben Takt. Als ihr wieder heraustretet, ist euch kalt bis in die Fingerspitzen – und etwas in euch ist ruhiger als vorher.',
            boon: 'epic',
            effects: [
              burden('ev_fi_kaelte_der_wartenden', 'Kälte der Wartenden', [
                { stat: 'moveSpeed', op: 'add', value: -0.06 },
                { stat: 'healTaken', op: 'add', value: -0.15 },
              ]),
            ],
          },
          {
            weight: 3,
            text: 'Kaum steht ihr, schiebt sich die Reihe euch entgegen. Aus vielen Mündern, sehr leise: „Ihr seid nicht dran. Noch nicht.“',
            boon: 'rare',
            hpCostPct: 0.15,
          },
          {
            weight: 1,
            text: 'Der Mann mit der Werkzeugtasche dreht den Kopf. Zum ersten Mal seit siebenhundert Jahren. Die Reihe bricht auf.',
            ambush: 1.2,
            boon: 'rare',
          },
        ],
      },
      {
        text: 'An der Reihe entlang weitergehen.',
        outcomes: [
          {
            weight: 7,
            text: 'Ihr geht an den Anstehenden vorbei, ohne einen zu streifen. Hinter euch schließt sich die Lücke nicht.',
            reward: { xp: 400 },
          },
          {
            weight: 3,
            text: 'Am Ende der Reihe steht ein Korb, den niemand vermisst. Darin ein Beutel Münzen und ein Stück Tuch, so schwarz, dass es das Licht schluckt.',
            reward: { gold: 180, materials: { mat_fi_schattenseide: 1 } },
          },
        ],
      },
    ],
  },
  {
    id: 'ev_fi_baeckerei',
    name: 'Die Bäckerei',
    region: 'finsternis',
    staging: 'bakery',
    once: true,
    text: 'Ein Ofen ohne Glut, eine Backstube voller Mehlstaub, der mitten in der Luft stehen geblieben ist. Der Bäcker knetet einen Teig, den es nicht gibt. Neben ihm liegt ein Blech, auf dem man noch die Abdrücke von zwölf Laiben sieht.',
    options: [
      {
        text: 'Ihm das Blech abnehmen.',
        outcomes: [
          {
            weight: 6,
            text: 'Er lässt los, als hätte er darauf gewartet. Seine Hände kneten weiter, langsamer. Dann legt er sie flach auf den Tisch, und der Mehlstaub fällt zum ersten Mal zu Boden.',
            reward: { xp: 600, materials: { mat_fi_seelenasche: 1 } },
            effects: [{ op: 'heal', pctMaxHp: 0.3, target: 'allies' }],
          },
          {
            weight: 4,
            text: 'Er hält fest. Ihr zieht, er zieht, ohne aufzusehen. Dann gibt er nach, so plötzlich, dass ihr gegen den kalten Ofen stoßt.',
            hpCostPct: 0.1,
            reward: { xp: 600, gold: 250 },
          },
        ],
      },
      {
        text: 'Ihm zusehen.',
        outcomes: [
          {
            weight: 7,
            text: 'Falten, drücken, drehen. Zwölfmal, dann von vorn. Irgendwann atmet ihr im Takt seiner Hände, und es fällt euch erst auf, als ihr wieder geht.',
            effects: [
              { op: 'heal', pctMaxHp: 0.2, target: 'allies' },
              { op: 'soulEnergy', amount: 25 },
            ],
          },
          {
            weight: 3,
            text: 'Draußen schlägt eine gesprungene Glocke. Der Bäcker hebt nicht den Kopf. Ihr schon.',
            ambush: 1,
            reward: { gold: 200 },
          },
        ],
      },
    ],
  },
  {
    id: 'ev_fi_sonnenuhr',
    name: 'Die Sonnenuhr',
    region: 'finsternis',
    staging: 'sundial',
    text: 'Eine Sonnenuhr aus hellem Stein, mitten auf einem Platz. Der Zeiger wirft keinen Schatten. Ihr seht nach unten: Ihr auch nicht.',
    options: [
      {
        text: 'Die Stunde ablesen.',
        outcomes: [
          {
            weight: 5,
            text: 'Die Ziffern sind feiner gehauen, als es nötig wäre. Bei der dritten Stunde nach Mittag hat jemand mit einem Messer einen Strich in den Stein gekratzt. Daneben: „Hier.“',
            reward: { xp: 500 },
          },
          {
            weight: 5,
            text: 'Während ihr lest, flüstert es aus dem Stein, aus vielen Mündern zugleich: „Immer diese Stunde. Wir wissen es.“',
            effects: [{ op: 'soulEnergy', amount: 25 }],
            reward: { xp: 300 },
          },
        ],
      },
      {
        text: 'Das Licht des Seelenbands an den Zeiger halten.',
        outcomes: [
          {
            weight: 6,
            text: 'Einen Atemzug lang fällt ein Schatten auf den Stein, cyanfarben und dünn wie ein Faden. Er zeigt auf keine Zahl. Er zeigt auf euch.',
            boon: 'rare',
          },
          {
            weight: 4,
            text: 'Der Schatten fällt – und der Zeiger springt mit einem Knall aus dem Stein. Irgendetwas in der Stadt hat es bemerkt.',
            boon: 'epic',
            ambush: 1.3,
          },
        ],
      },
      {
        text: 'Weitergehen.',
        outcomes: [
          {
            weight: 8,
            text: 'Hier ist seit siebenhundert Jahren Nachmittag. Ein paar Augenblicke mehr fallen nicht auf.',
            reward: { gold: 120 },
          },
          {
            weight: 2,
            text: 'Beim Weggehen seht ihr noch einmal nach unten. Noch immer kein Schatten. Ihr geht schneller.',
            effects: [
              { op: 'buff', id: 'ev_fi_eile', name: 'Eile', stats: [{ stat: 'moveSpeed', op: 'add', value: 0.06 }], duration: 300, target: 'allies', icon: 'speed' },
            ],
          },
        ],
      },
    ],
  },
  {
    id: 'ev_fi_richtstuhl',
    name: 'Der Richtstuhl',
    region: 'finsternis',
    staging: 'court_hall',
    text: 'Ein Stuhl mit hoher Lehne vor einem Pult. Darauf ein aufgeschlagenes Register, eine Feder aus Knochen und ein Name ohne Vermerk: „Wendel Ohm, Seiler, einundsechzig Jahre.“ Vor dem Pult wartet ein Hohler in Seilerschürze und sieht euch an, als hättet ihr hier etwas zu sagen.',
    options: [
      {
        text: '„Durchlass gewährt“ eintragen.',
        outcomes: [
          {
            weight: 6,
            text: 'Die Feder kratzt. Der Seiler nickt, dreht sich um und stellt sich ans Ende der Reihe. Er ist nicht schneller als vorher. Aber er sieht sich nicht mehr um.',
            reward: { xp: 700, soulShards: 4 },
          },
          {
            weight: 4,
            text: 'Kaum steht die Tinte, sagen viele Stimmen aus dem Register: „Einer. Ihr habt einen gezählt. Wir sind mehr.“',
            boon: 'rare',
            reward: { xp: 400 },
          },
        ],
      },
      {
        text: '„Festgehalten“ eintragen.',
        outcomes: [
          {
            weight: 5,
            text: 'Die Feder kratzt. Der Seiler bleibt, wo er steht. Auf dem Pult liegt danach etwas, das vorher nicht da war: Gold, abgezählt wie eine Gebühr.',
            reward: { gold: 450 },
            effects: [burden('ev_fi_schuld_des_gerichts', 'Schuld des Gerichts', [{ stat: 'damageTaken', op: 'more', value: 0.08 }])],
          },
          {
            weight: 5,
            text: 'Im Saal rührt es sich. Die Büttel des Gerichts erinnern sich an ihre Pflicht.',
            ambush: 1.4,
            reward: { gold: 300 },
          },
        ],
      },
      {
        text: 'Die Feder zerbrechen.',
        outcomes: [
          {
            weight: 7,
            text: 'Die Feder ist aus Knochen und bricht leicht. Der Seiler sieht euch lange an. Dann setzt er sich auf den Richtstuhl, weil es sonst niemand tut.',
            boon: 'uncommon',
            reward: { xp: 500 },
          },
          {
            weight: 3,
            text: 'Ein Splitter fährt euch in die Hand. Es blutet kaum. Ihr wisst nicht, ob das gut ist.',
            hpCostPct: 0.12,
            boon: 'rare',
          },
        ],
      },
    ],
  },
  {
    id: 'ev_fi_kinderlaterne',
    name: 'Eine zweite Laterne',
    region: 'finsternis',
    staging: 'lantern_shop',
    once: true,
    text: 'Ein Laternenmacherladen, die Fensterläden halb offen. Im Fenster hängt eine kleine Laterne aus Sonnenglas: dieselbe Form, dieselbe schiefe Tülle wie die des Mädchens. Auf dem Ladentisch liegt das Auftragsbuch, aufgeschlagen.',
    options: [
      {
        text: 'Im Auftragsbuch lesen.',
        outcomes: [
          {
            weight: 8,
            text: 'Zwei Zeilen sind doppelt unterstrichen. Beide in derselben Sache, beide für denselben Kunden.',
            reward: { xp: 300, lore: ['lore_fi_14'] },
          },
          {
            weight: 2,
            text: 'Beim Aufschlagen fällt ein getrocknetes Blatt aus dem Buch. Es lag genau auf der Seite, die ihr gesucht hättet.',
            reward: { xp: 300, lore: ['lore_fi_14'], materials: { mat_fi_schattenseide: 1 } },
          },
        ],
      },
      {
        text: 'Die Laterne aus dem Fenster nehmen.',
        outcomes: [
          {
            weight: 5,
            text: 'Das Glas ist warm. Nicht vom Feuer. Ihr hängt sie zurück, weil sie nicht euch gehört.',
            boon: 'rare',
          },
          {
            weight: 5,
            text: 'Kaum hängt sie nicht mehr im Fenster, erlöschen draußen die Laternenpfähle, einer nach dem anderen. Ihr hängt sie hastig zurück. Zu spät.',
            ambush: 1.2,
            reward: { items: [{ rarity: 'rare', kind: 'amulet' }] },
          },
        ],
      },
      {
        text: 'Den Laden verlassen.',
        outcomes: [
          {
            weight: 9,
            text: 'Die Tür klemmt beim Schließen, wie Türen klemmen, die zu lange offen standen.',
            reward: { xp: 150 },
          },
          {
            weight: 1,
            text: 'Im Gehen hört ihr ein Klicken. Die Tülle der Laterne im Fenster hat sich gedreht – zu euch hin.',
            boon: 'uncommon',
          },
        ],
      },
    ],
  },
  {
    id: 'ev_fi_laterne_ng',
    name: 'Die Laterne am Brunnen',
    region: 'finsternis',
    staging: 'fountain_black',
    requiresFlag: 'ngplus_unlocked',
    text: 'Am schwarzen Brunnen steht eine kleine Laterne aus Sonnenglas. Niemand trägt sie. Sie brennt. Das Wasser zeigt kein Spiegelbild, nur Stimmen, freundlich und sehr nah.',
    options: [
      {
        text: 'Zuhören.',
        outcomes: [
          {
            weight: 6,
            text: '„Ihr seid wieder da. Wir freuen uns. Erzählt es ruhig noch einmal. Wir kennen das Ende nicht auswendig.“',
            boon: 'epic',
          },
          {
            weight: 4,
            text: '„Hier. Für den Weg. Ihr habt uns damals etwas dagelassen. Wir geben es zurück.“',
            reward: { soulShards: 10, consumables: { potion_seele: 1 } },
          },
        ],
      },
      {
        text: 'Die Laterne mitnehmen.',
        outcomes: [
          {
            weight: 7,
            text: 'Sie lässt sich nicht heben. Ihr Licht folgt euch trotzdem ein Stück, bis zur nächsten Ecke, und bleibt dort stehen wie jemand, der winkt.',
            effects: [
              { op: 'buff', id: 'ev_fi_laternenschein', name: 'Laternenschein', stats: [{ stat: 'soulGain', op: 'add', value: 0.15 }], duration: 600, target: 'allies', icon: 'lantern:gold' },
            ],
          },
          {
            weight: 3,
            text: 'Ihr greift zu, und das Licht geht aus. Dann wieder an. Ihr hättet schwören können, dass es gelacht hat.',
            hpCostPct: 0.1,
            boon: 'legendary',
          },
        ],
      },
    ],
  },
];

DB.events.addAll(events);
