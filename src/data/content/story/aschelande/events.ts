/**
 * Chapter II – Aschelande: event rooms ev_al_* (docs/STORY_BIBLE.md §9.4) plus one NG+-only event
 * (ev_al_letzte_marke; bible §7.4: the lantern as a prop, the choir open and friendly).
 *
 * No ExpeditionModifierDef ids exist yet, so "curses" are expressed as timed debuff effects instead of
 * EventOutcome.curse. Buff durations are in seconds.
 */
import { DB } from '../../../registry';
import type { EventRoomDef } from '../../../types';
import { NB } from './helpers';

const events: EventRoomDef[] = [
  {
    id: 'ev_al_warteschlange',
    name: 'Die Reihe',
    region: 'aschelande',
    staging: 'queue_pyre',
    text: 'Eine Reihe Hohler, Schulter an Schulter, reicht bis zu einem kleinen Scheiterhaufen. Das Feuer ist fast heruntergebrannt. Der Vorderste hält eine Blechmarke in der offenen Hand, als warte er darauf, dass jemand sie abnimmt.',
    options: [
      {
        text: 'Ihn vorlassen und das Feuer neu entfachen.',
        outcomes: [
          {
            weight: 60,
            text: 'Das Feuer nimmt ihn, ohne dass er zuckt. Die Marke fällt in die Glut. Die Hitze schlägt euch ins Gesicht – und hinterlässt etwas, das bleibt.',
            hpCostPct: 0.1,
            boon: 'rare',
          },
          {
            weight: 40,
            text: 'Die Flammen schlagen höher als gedacht und greifen nach euren Ärmeln. Er geht trotzdem. Ihr behaltet die Brandwunden und einen Rest seiner Wärme.',
            hpCostPct: 0.2,
            boon: 'uncommon',
          },
        ],
      },
      {
        text: 'Vorbeigehen.',
        outcomes: [
          { weight: 70, text: 'Niemand dreht sich nach euch um. Die Reihe wartet weiter. Sie ist es gewohnt.', reward: { xp: 150 } },
          {
            weight: 30,
            text: 'Am Ende der Reihe hebt einer den Kopf. Dann zwei. Dann alle. Ihr seid warm, und sie erinnern sich daran, wie das war.',
            ambush: 1,
          },
        ],
      },
      {
        text: 'Ihnen sagen, dass sie wegtreten dürfen.',
        requiresFlag: 'decision_glut_loeschen',
        outcomes: [
          {
            weight: 70,
            text: 'Sie rühren sich nicht. Aber der Vorderste legt seine Marke auf den Boden, sehr vorsichtig, wie man etwas zurückgibt, das man nur geliehen hat.',
            reward: { soulShards: 20 },
          },
          {
            weight: 30,
            text: 'Einer nach dem anderen setzt sich in die Asche. Es dauert lange. Keiner von euch sagt etwas, bis der Letzte sitzt.',
            reward: { xp: 400 },
          },
        ],
      },
    ],
  },
  {
    id: 'ev_al_zaehlstein',
    name: 'Der Zählstein',
    region: 'aschelande',
    staging: 'tally_stone',
    text: 'Ein mannshoher Stein, über und über mit Kerben bedeckt, in Fünfergruppen. Neben jeder Gruppe eine Zahl, die letzte noch scharfkantig. Am Fuß liegt ein stumpfer Meißel.',
    options: [
      {
        text: 'Eine Kerbe hinzufügen.',
        outcomes: [
          {
            weight: 55,
            text: 'Der Stein nimmt die Kerbe an wie Wachs. Irgendwo hinter dem Dunst ruft eine Stimme die nächste Zahl.',
            boon: 'uncommon',
          },
          {
            weight: 45,
            text: 'Der Meißel springt ab und reißt euch die Hand auf. Der Stein nimmt nur, was er schon kennt.',
            hpCostPct: 0.08,
            effects: [
              { op: 'buff', id: 'ev_al_zaehlstein_hand', name: 'Aufgerissene Hand', stats: [{ stat: 'attackSpeed', op: 'add', value: -0.08 }], duration: 240, target: 'allies', icon: 'hand:blood' },
            ],
          },
        ],
      },
      {
        text: 'Die eigene Nummer suchen.',
        outcomes: [
          {
            weight: 70,
            text: `Ihr sucht lange. Es gibt keine. Nicht vor 9${NB}412, nicht danach.`,
            reward: { xp: 300 },
          },
          {
            weight: 30,
            text: 'Ganz unten, halb unter Asche, zwei Kerben dicht nebeneinander, frischer als alle anderen. Keine Zahl daneben. Ihr lasst sie, wie sie sind.',
            reward: { soulShards: 25 },
          },
        ],
      },
      {
        text: 'Weitergehen, ohne zu lesen.',
        outcomes: [
          { weight: 80, text: 'Der Stein bleibt zurück. Die Zahlen nicht ganz.' },
          {
            weight: 20,
            text: 'Hinter dem Stein liegt ein Ledersack mit Sold, nie ausgezahlt. Die Münzen sind leichter, als sie sein sollten.',
            reward: { gold: 90 },
          },
        ],
      },
    ],
  },
  {
    id: 'ev_al_glutopfer',
    name: 'Glutopfer',
    region: 'aschelande',
    staging: 'forge_altar',
    text: 'Eine Esse ohne Schmied, die trotzdem brennt. Auf dem Rand liegen geschmolzene Münzen, festgebacken wie Wachs auf einem Altar. Die Schmiede der Glutmark haben hier geopfert, bevor sie gossen.',
    options: [
      {
        text: 'Eine Handvoll Gold opfern.',
        requiresGold: 100,
        outcomes: [
          { weight: 50, text: 'Das Gold schmilzt und läuft in die Rinne. Eure Klingen nehmen die Hitze an.', goldCost: 100, boon: 'rare' },
          {
            weight: 30,
            text: 'Aus der Schlacke am Grund hebt sich etwas, das nicht hineingefallen ist.',
            goldCost: 100,
            reward: { items: [{ rarity: 'rare' }] },
          },
          { weight: 20, text: 'Das Feuer frisst und gibt nichts zurück. Es war nie anders.', goldCost: 100 },
        ],
      },
      {
        text: 'Den ganzen Beutel hineinwerfen.',
        requiresGold: 300,
        outcomes: [
          { weight: 45, text: 'Die Esse flammt weiß auf. Für einen Atemzug ist es hier heller als unter der Korona.', goldCost: 300, boon: 'epic' },
          {
            weight: 30,
            text: 'Im Feuer liegt plötzlich ein Stück Arbeit, das kein Mensch geschmiedet hat. Es ist noch heiß.',
            goldCost: 300,
            reward: { items: [{ rarity: 'epic' }] },
          },
          { weight: 25, text: 'Eine Stichflamme schlägt euch zurück. Das Gold ist fort, die Brandwunden bleiben.', goldCost: 300, hpCostPct: 0.2 },
        ],
      },
      {
        text: 'Nichts geben.',
        outcomes: [
          { weight: 70, text: 'Die Esse brennt weiter, als hättet ihr nichts zu sagen gehabt.' },
          { weight: 30, text: 'Die Esse faucht. Aus der Asche ringsum stemmen sich Aschlinge hoch.', ambush: 0.8 },
        ],
      },
    ],
  },
  {
    id: 'ev_al_feldpost',
    name: 'Feldpost',
    region: 'aschelande',
    staging: 'mail_sack',
    text: 'Ein Postsack der Feldkanzlei, der Riemen verkohlt, der Inhalt trocken. Briefe nach Kolbach, nach Breitenfurt, nach Esse am Grat. Keiner davon ist je abgegangen.',
    options: [
      {
        text: 'Die Briefe lesen.',
        outcomes: [
          {
            weight: 60,
            text: 'Lauter kleine Dinge: Sold, Stiefel, ein Hund, der hoffentlich gefüttert wird. Einer der Briefe ist mit „Dein Jannik“ unterschrieben.',
            reward: { xp: 400, lore: ['lore_al_04'] },
          },
          {
            weight: 40,
            text: 'Ganz unten ein Brief ohne Absender und ohne Anschrift. Darin nur eine Zeile: „Wir warten auf Antwort.“',
            reward: { xp: 250, soulShards: 15 },
          },
        ],
      },
      {
        text: 'Die Briefe verbrennen, wie es der Kaplan tut.',
        outcomes: [
          {
            weight: 60,
            text: 'Ihr sprecht kein Gebet. Die Asche steigt trotzdem gerade nach oben, wie gesegnet.',
            boon: 'uncommon',
          },
          {
            weight: 40,
            text: 'Asche zu Asche. Das Feuer wärmt wenig. Es reicht.',
            effects: [{ op: 'heal', pctMaxHp: 0.3, target: 'allies' }],
          },
        ],
      },
      {
        text: 'Den Sack liegen lassen.',
        outcomes: [
          { weight: 75, text: 'Man liest nicht anderer Leute Post. Auch nicht nach siebenhundert Jahren.' },
          {
            weight: 25,
            text: 'Beim Weggehen fällt euch ein Brief vor die Füße, als hätte ihn jemand nachgeworfen. Ihr steckt ihn ein.',
            reward: { lore: ['lore_al_04'] },
          },
        ],
      },
    ],
  },
  {
    id: 'ev_al_marens_versteck',
    name: 'Marens Versteck',
    region: 'aschelande',
    staging: 'camp_hidden',
    requiresFlag: 'decision_maren_verschweigen',
    once: true,
    text: 'Zwischen zwei umgestürzten Kühltrögen: eine Feuerstelle ohne Rauch, eine Decke, ein loser Stein. Niemand ist da. Die Glut unter der Asche ist frisch.',
    options: [
      {
        text: 'Verbandszeug und Öl unter den Stein legen.',
        requiresGold: 80,
        outcomes: [
          {
            weight: 65,
            text: 'Ihr legt alles unter den Stein. Als ihr euch umdreht, liegt auf der Decke ein Kiesel mit zwei Kerben. Er war vorher nicht da.',
            goldCost: 80,
            reward: { soulShards: 40 },
          },
          {
            weight: 35,
            text: 'Sie steht hinter euch, ohne dass ihr sie gehört habt. Sie nimmt das Bündel, nickt einmal und ist wieder fort. „Nicht stehen bleiben.“',
            goldCost: 80,
            boon: 'rare',
          },
        ],
      },
      {
        text: 'Nur nachsehen, ob sie lebt.',
        outcomes: [
          { weight: 60, text: 'Die Decke ist noch warm. Sie war heute hier. Das muss reichen.', reward: { xp: 300 } },
          {
            weight: 40,
            text: 'Im Ruß auf dem Stein steht, mit dem Finger geschrieben: „Zählt eure Funken.“ Darunter: „Danke.“ Das zweite Wort ist wieder halb verwischt.',
            reward: { xp: 300, soulShards: 15 },
          },
        ],
      },
      {
        text: 'Gehen und nichts anrühren.',
        outcomes: [
          { weight: 60, text: 'Ihr lasst alles, wie es ist. Jemand hat sich Mühe gegeben, dass es nach nichts aussieht.' },
          {
            weight: 40,
            text: 'Als ihr geht, hört ihr hinter euch, wie ein Stein zur Seite geschoben wird. Ihr dreht euch nicht um.',
            reward: { xp: 200 },
          },
        ],
      },
    ],
  },
  {
    id: 'ev_al_letzte_marke',
    name: 'Die letzte Marke',
    region: 'aschelande',
    staging: 'tally_stone_lantern',
    requiresFlag: 'ngplus_unlocked',
    once: true,
    text: 'Auf einem Zählstein steht eine kleine Laterne aus Sonnenglas und brennt. Niemand hat sie angezündet. Daneben liegt im Ruß eine einzelne Blechmarke ohne Nummer.',
    options: [
      {
        text: 'Die Marke aufheben.',
        outcomes: [
          {
            weight: 60,
            text: '„Die haben wir für euch aufgehoben.“ Viele Stimmen, ganz nah, ohne jede Drohung.',
            reward: { soulShards: 50 },
          },
          {
            weight: 40,
            text: '„Ihr steht nicht mehr an. Wir auch nicht. Danke fürs Zählen.“',
            boon: 'epic',
          },
        ],
      },
      {
        text: 'Die Laterne näher ans Feuer stellen.',
        outcomes: [
          {
            weight: 50,
            text: 'Das Feuer wärmt wenig. Es reicht.',
            effects: [{ op: 'heal', pctMaxHp: 0.5, target: 'allies' }],
          },
          {
            weight: 50,
            text: 'Das Licht der Laterne legt sich auf den Stein, und für einen Atemzug sind alle Kerben fort.',
            boon: 'rare',
          },
        ],
      },
    ],
  },
];

DB.events.addAll(events);
