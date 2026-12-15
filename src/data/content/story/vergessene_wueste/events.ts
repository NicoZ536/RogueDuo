/**
 * Chapter V event rooms (bible §9.4) plus one NG+ event (Liora's lantern as a prop, the chorus speaks openly,
 * bible §7.4). No outcome sets a flag, so none of them is `once` except the quest-relevant debt note.
 * Chorus lines in outcome texts are marked with »…« guillemets (UI may render them in italics).
 */
import { DB } from '../../../registry';
import type { EventRoomDef } from '../../../types';

const R = 'vergessene_wueste' as const;

const events: EventRoomDef[] = [
  {
    id: 'ev_vw_namenloser_grabstein',
    name: 'Der glatte Stein',
    region: R,
    staging: 'blank_grave',
    text:
      'Ein Grabstein, so glatt geschliffen, dass sich die schwarze Sonne darin spiegelt. Davor liegt ein Meißel, als hätte ihn eben noch jemand benutzt. Der Stein wartet auf einen Namen.',
    options: [
      {
        text: 'Den eigenen Namen einritzen.',
        outcomes: [
          {
            weight: 3,
            text: 'Der Stein nimmt die Kerben willig an. Als ihr aufseht, wisst ihr einen Atemzug lang nicht mehr, wessen Name es war. Ihr fühlt euch trotzdem leichter.',
            reward: { xp: 2500, soulShards: 10 },
          },
          {
            weight: 2,
            text: 'Kaum seid ihr fertig, rieselt Sand in die Rillen und füllt sie aus. Etwas in euch wird stumpf.',
            effects: [{ op: 'status', status: 'weaken', duration: 90, target: 'allies' }],
            reward: { xp: 1500 },
          },
        ],
      },
      {
        text: 'Einander die Namen einritzen.',
        outcomes: [
          {
            weight: 3,
            text: 'Jeder schreibt den Namen des anderen. Der Sand weht darüber und lässt ihn stehen. Was einer für den anderen festhält, nimmt er nicht.',
            boon: 'rare',
            effects: [{ op: 'soulEnergy', amount: 30 }],
          },
          {
            weight: 1,
            text: 'Der Meißel rutscht ab und fährt in die Hand, die den Stein hält. Der Name steht trotzdem.',
            hpCostPct: 0.12,
            boon: 'uncommon',
          },
        ],
      },
      {
        text: 'Den Stein glatt lassen.',
        outcomes: [
          {
            weight: 2,
            text: 'Ihr lasst ihn, wie er ist. Manches muss man niemandem zurückgeben. Unter dem Meißel liegen ein paar Münzen, die keiner mehr vermisst.',
            reward: { gold: 180 },
          },
          {
            weight: 1,
            text: 'Als ihr geht, hört ihr hinter euch ein Kratzen. Ihr dreht euch nicht um. »Einer muss uns doch aufschreiben.«',
            reward: { xp: 1200 },
          },
        ],
      },
    ],
  },
  {
    id: 'ev_vw_stundenglas',
    name: 'Das Stundenglas',
    region: R,
    staging: 'hourglass',
    text:
      'Ein Stundenglas, mannshoch, in einem Gestell aus Messing. Der Sand darin rinnt nicht. Er steht still in der Enge, ein Korn über dem anderen, seit dem Nachmittag, an dem es dunkel wurde.',
    options: [
      {
        text: 'Das Glas umdrehen.',
        outcomes: [
          {
            weight: 3,
            text: 'Das Gestell knarrt, der Sand gibt nach und fällt. Für eine Weile geht die Zeit für euch ein wenig schneller als für alles andere.',
            effects: [
              { op: 'status', status: 'haste', duration: 120, target: 'allies' },
              { op: 'cooldown', pct: 1 },
            ],
          },
          {
            weight: 2,
            text: 'Der Sand fällt – aufwärts. Die Zeit nimmt sich ihren Anteil zurück. Unten im Sockel klirrt etwas, das sie dafür liegen lässt.',
            effects: [{ op: 'status', status: 'slow', duration: 45, target: 'allies' }],
            reward: { soulShards: 20 },
          },
        ],
      },
      {
        text: 'Das Glas zerschlagen.',
        outcomes: [
          {
            weight: 2,
            text: 'Sonnenglas, alt und noch warm. Die Scherben glimmen in euren Händen nach.',
            reward: { materials: { mat_vw_sonnenglas: 3 } },
          },
          {
            weight: 2,
            text: 'Mit dem Klirren beginnt irgendwo im Gemäuer ein Uhrwerk zu ticken. Und noch eines. Sie kommen nachsehen.',
            ambush: 1.2,
            reward: { materials: { mat_vw_sonnenglas: 2 } },
          },
        ],
      },
      {
        text: 'Weitergehen.',
        outcomes: [
          { weight: 1, text: 'Ihr lasst es stehen. Es hat lange gewartet. Es kann weiter warten.', reward: { xp: 800 } },
          { weight: 1, text: 'Im Vorbeigehen fällt ein einzelnes Korn. Ihr wisst nicht, ob ihr es euch eingebildet habt.' },
        ],
      },
    ],
  },
  {
    id: 'ev_vw_fata_morgana',
    name: 'Die Stadt in der Luft',
    region: R,
    staging: 'mirage',
    text:
      'Über den Dünen hängt eine Stadt. Weiße Dächer, Kuppeln aus Glas, Rauch aus hundert Schornsteinen. Sie flimmert, als wäre Mittag in einem Land, in dem es seit siebenhundert Jahren Nachmittag ist.',
    options: [
      {
        text: 'Hingehen.',
        outcomes: [
          {
            weight: 3,
            text: 'Die Stadt weicht nicht zurück. Ihr geht durch Gassen, in denen Schreiber an offenen Fenstern sitzen und euch nicht sehen. Dann seid ihr wieder im Sand und haltet ein Blatt, das nicht verweht.',
            reward: { lore: ['lore_vw_09'], xp: 2500 },
          },
          {
            weight: 1,
            text: 'Die Gassen werfen keine Schatten. Die Gestalten darin schon. Sie drehen sich alle zugleich zu euch um.',
            hpCostPct: 0.15,
            ambush: 1,
          },
        ],
      },
      {
        text: 'Stehen bleiben und zusehen.',
        outcomes: [
          {
            weight: 2,
            text: 'Ihr seht zu, bis die Stadt verblasst, Dach um Dach. Zuletzt bleibt eine Glocke, die kein Geräusch macht. Ihr fühlt euch ausgeruht, ohne zu wissen, warum.',
            effects: [{ op: 'heal', pctMaxHp: 0.3, target: 'allies' }],
          },
          {
            weight: 1,
            text: 'Ihr seht zu, bis ihr vergessen habt, warum ihr stehen geblieben seid. Der andere stößt euch an. Es ist schon gut.',
            boon: 'uncommon',
          },
        ],
      },
    ],
  },
  {
    id: 'ev_vw_buchkaefer_nest',
    name: 'Das Nest',
    region: R,
    staging: 'beetle_nest',
    text:
      'Unter einem eingestürzten Regal raschelt es. Buchkäfer, Hunderte, um einen Klumpen aus zerkautem Pergament. Daneben ein letzter Stapel Bücher, den sie noch nicht gefunden haben.',
    options: [
      {
        text: 'Ihnen ein Buch hinwerfen.',
        outcomes: [
          {
            weight: 3,
            text: 'Der Schwarm stürzt sich auf das Buch und gibt das Nest frei. Darin liegt, was sie nicht fressen konnten: Metall.',
            reward: { items: [{ rarity: 'rare' }], gold: 120 },
          },
          {
            weight: 1,
            text: 'Das Buch reicht ihnen nicht. Sie wollen wissen, was ihr sonst noch bei euch tragt.',
            ambush: 0.8,
            reward: { items: [{ rarity: 'uncommon' }] },
          },
        ],
      },
      {
        text: 'Das Nest ausräuchern.',
        outcomes: [
          {
            weight: 3,
            text: 'Das Pergament fängt sofort Feuer. Der Schwarm bricht hervor, und mit ihm etwas Größeres.',
            ambush: 1.3,
            reward: { materials: { mat_vw_skarabaeenpanzer: 2 }, gold: 250 },
          },
          {
            weight: 1,
            text: 'Das Nest brennt aus, ohne dass sich etwas regt. Es war schon verlassen. In der Asche glänzt Chitin.',
            reward: { materials: { mat_vw_skarabaeenpanzer: 1 } },
          },
        ],
      },
      {
        text: 'Die Bücher retten und gehen.',
        outcomes: [
          {
            weight: 2,
            text: 'Ihr nehmt die Bücher und lasst die Käfer in Ruhe. Die meisten Seiten sind leer. Auf einer steht ein einzelner Satz, den ihr behaltet.',
            reward: { xp: 2000 },
          },
          {
            weight: 1,
            text: 'Kaum habt ihr den Stapel angehoben, zerfällt er zu Sand. »Ihr wart zu spät. Wie immer.«',
            effects: [{ op: 'status', status: 'curse', duration: 60, target: 'allies' }],
            reward: { soulShards: 15 },
          },
        ],
      },
    ],
  },
  {
    id: 'ev_vw_quendels_schuldschein',
    name: 'Der Schuldschein',
    region: R,
    staging: 'camp_merchant',
    once: true,
    text:
      'Meister Quendel hat sein Kontobuch auf der ersten Seite aufgeschlagen und hält sie euch hin, ohne loszulassen. „Werte Kundschaft, die älteste Zeile. Eine Laterne aus Sonnenglas, klein, für ein Krankenzimmer im Palast. Im Voraus bezahlt, Frühjahr 1284. Nie geliefert. Ich kam nicht mehr rechtzeitig.“',
    options: [
      {
        text: 'Die Zeile lesen.',
        outcomes: [
          {
            weight: 3,
            text: 'Neben der Zeile steht in Quendels Hand: „Empfängerin: Ihre Hoheit. Lieferung offen.“ Er klappt das Buch zu. „Ich weiß, dass es zu spät ist. Das Buch weiß es nicht.“',
            reward: { xp: 3000 },
          },
          {
            weight: 1,
            text: 'Unter der Zeile steht ein zweiter Vermerk, sehr viel später: „Eine Laterne gesehen, im Wald, in der Hand eines Kindes. Nicht meine Ware. Gut so.“',
            reward: { xp: 3000, soulShards: 10 },
          },
        ],
      },
      {
        text: 'Einen Teil der Schuld bezahlen (300 Gold).',
        requiresGold: 300,
        outcomes: [
          {
            weight: 3,
            text: 'Quendel wiegt das Gold, lange. „Auf Treu und Waage: Das deckt nichts. Aber es ist angezahlt.“ Er gibt euch etwas aus seinem Bestand, damit die Waage stimmt.',
            goldCost: 300,
            boon: 'rare',
          },
          {
            weight: 1,
            text: 'Quendel schiebt das Gold zurück. „Nicht von euch. Von euch nehme ich nichts, das schwerer wiegt, als es sollte.“ Ihr findet die Münzen später trotzdem in eurer Tasche wieder, und ein Stück mehr.',
            reward: { items: [{ rarity: 'rare', kind: 'ring' }] },
          },
        ],
      },
    ],
  },
  {
    id: 'ev_vw_laterne_im_sand',
    name: 'Eine Laterne im Sand',
    region: R,
    staging: 'lantern_dune',
    requiresFlag: 'ngplus_unlocked',
    text:
      'Auf dem Kamm einer Düne steht eine kleine Laterne aus Sonnenglas und brennt. Niemand trägt sie. Der Sand um sie herum ist unberührt, und der Wind macht einen Bogen um ihr Licht.',
    options: [
      {
        text: 'Sich zur Laterne setzen.',
        outcomes: [
          {
            weight: 3,
            text: 'Das Licht wärmt nicht. Es reicht. Aus dem Sand kommen Stimmen, viele, ganz nah und freundlich: »Bleibt einen Atemzug. Wir erzählen es euch noch einmal. Diesmal von unserer Seite.«',
            effects: [{ op: 'heal', pctMaxHp: 0.5, target: 'allies' }],
            reward: { lore: ['lore_ng_vw_01'] },
          },
          {
            weight: 2,
            text: 'Ihr sitzt, bis die Glut in der Laterne kleiner wird. »Merek war hier. Er weiß jetzt alles wieder. Seid freundlich zu ihm.«',
            effects: [{ op: 'heal', pctMaxHp: 0.5, target: 'allies' }],
            reward: { lore: ['lore_ng_vw_02'] },
          },
        ],
      },
      {
        text: 'Ein wenig Licht mitnehmen.',
        outcomes: [
          {
            weight: 2,
            text: 'Ihr haltet die Hände über das Glas. Etwas vom Licht bleibt an euren Fingern. »Nehmt es. Sie hätte es euch auch gegeben.«',
            boon: 'epic',
          },
          {
            weight: 1,
            text: 'Das Licht lässt sich nicht nehmen. Aber als ihr die Hände zurückzieht, ist eure Seelenenergie voller als vorher.',
            effects: [{ op: 'soulEnergy', amount: 50 }],
          },
        ],
      },
      {
        text: 'Sie brennen lassen und weitergehen.',
        outcomes: [
          { weight: 1, text: 'Ihr geht. Als ihr euch umseht, brennt sie noch. »Danke, dass ihr sie stehen lasst.«', reward: { soulShards: 30 } },
          { weight: 1, text: 'Ihr geht. Hinter euch wird es nicht dunkler.', reward: { xp: 4000 } },
        ],
      },
    ],
  },
];

DB.events.addAll(events);
