/**
 * Event rooms of the world systems: ten usable in every region (`ev_any_*`) and four of the Flüsterwald
 * (`ev_fw_*`). They complement the narrative event rooms of the story packages (src/data/content/story/**) and
 * exercise every outcome mechanic of the ExpeditionScene: boons, rewards, effects, hp / gold costs, ambushes,
 * curses (expedition modifiers for the rest of the run) and flags.
 */
import type { EffectOp, EventRoomDef, StatMod } from '../../../types';

function buff(id: string, name: string, stats: StatMod[], duration: number, icon: string): EffectOp {
  return { op: 'buff', id, name, stats, duration, target: 'allies', icon };
}
const heal = (pct: number): EffectOp => ({ op: 'heal', pctMaxHp: pct, target: 'allies' });

export const EVENTS: EventRoomDef[] = [
  {
    id: 'ev_any_blutaltar',
    name: 'Der Blutaltar',
    staging: 'altar',
    text: 'Ein Altar aus dunklem Stein, die Rinne darin noch feucht. Wer hier gibt, dem wird gegeben – so steht es in den Stein geritzt, von vielen Händen nachgezogen.',
    options: [
      {
        text: 'Blut geben.',
        outcomes: [
          { weight: 6, hpCostPct: 0.25, boon: 'rare', text: 'Der Stein trinkt. Etwas Warmes kehrt zurück, mehr als ihr gegeben habt.' },
          { weight: 2, hpCostPct: 0.25, boon: 'epic', text: 'Der Stein trinkt lange. Als er euch loslässt, liegt ein Glanz auf euren Händen.' },
        ],
      },
      {
        text: 'Den Altar umstoßen.',
        outcomes: [
          { weight: 3, reward: { soulShards: 20 }, text: 'Unter der Platte liegen Scherben, die jemand dort versteckt hat.' },
          { weight: 2, ambush: 1, text: 'Der Stein bricht. Was darunter gewartet hat, wartet nicht länger.' },
        ],
      },
      { text: 'Weitergehen.', outcomes: [{ weight: 1, text: 'Ihr lasst den Altar, wie er ist. Die Rinne trocknet weiter.' }] },
    ],
  },
  {
    id: 'ev_any_seelenwaage',
    name: 'Die Seelenwaage',
    staging: 'altar',
    text: 'Eine Waage, hoch wie ein Mensch. In der einen Schale liegt Asche, die andere ist leer und wartet.',
    options: [
      {
        text: 'Seelenscherben in die leere Schale legen.',
        outcomes: [
          { weight: 5, boon: 'uncommon', effects: [heal(0.3)], text: 'Die Waage kommt ins Gleichgewicht. Ein Atemzug lang ist alles leicht.' },
          { weight: 2, boon: 'rare', text: 'Die Waage neigt sich zu euch. Die Asche weht davon, und etwas bleibt.' },
        ],
      },
      {
        text: 'Die Asche an euch nehmen.',
        outcomes: [
          { weight: 4, reward: { materials: { mat_seelenessenz: 2 } }, text: 'Die Asche ist warm. Sie lässt sich verwahren.' },
          { weight: 2, curse: 'mod_seelenfrost', reward: { materials: { mat_seelenessenz: 3 } }, text: 'Die Asche ist kalt. Sie nimmt etwas von eurer Wärme mit.' },
        ],
      },
    ],
  },
  {
    id: 'ev_any_gefangener',
    name: 'Der Käfig',
    staging: 'cage',
    text: 'Ein eiserner Käfig, von innen verbogen. Darin kauert jemand und hebt den Kopf, als er eure Schritte hört.',
    options: [
      {
        text: 'Das Schloss aufbrechen.',
        outcomes: [
          { weight: 5, reward: { gold: 60, xp: 80 }, text: 'Ein Bote der Zuflucht, halb verdurstet. Er drückt euch seinen Beutel in die Hand und läuft, so gut er kann.' },
          { weight: 3, ambush: 1.2, text: 'Die Gestalt richtet sich auf. Sie ist größer, als ein Mensch sein sollte.' },
          { weight: 1, boon: 'rare', text: 'Der Käfig ist leer, als ihr ihn öffnet. Nur ein Licht bleibt zurück und folgt euch.' },
        ],
      },
      { text: 'Den Käfig verschlossen lassen.', outcomes: [{ weight: 1, text: 'Ihr geht vorbei. Hinter euch wird es wieder still.' }] },
    ],
  },
  {
    id: 'ev_any_wuerfelspieler',
    name: 'Der Würfelspieler',
    staging: 'camp',
    text: 'Am Wegrand sitzt einer über einem Tuch voller Knochenwürfel. Er blickt nicht auf. Er schiebt nur zwei Würfel in eure Richtung.',
    options: [
      {
        text: 'Um Gold würfeln.',
        requiresGold: 40,
        outcomes: [
          { weight: 4, goldCost: 40, reward: { gold: 120 }, text: 'Doppelt hoch. Er zahlt ohne ein Wort.' },
          { weight: 4, goldCost: 40, text: 'Ihr verliert. Er streicht das Gold ein und schiebt die Würfel zurück.' },
          { weight: 1, goldCost: 40, boon: 'epic', text: 'Beide Würfel bleiben auf der Kante stehen. Er lacht zum ersten Mal und gibt euch etwas anderes als Gold.' },
        ],
      },
      {
        text: 'Um Lebenskraft würfeln.',
        outcomes: [
          { weight: 4, effects: [heal(0.4)], text: 'Ihr gewinnt. Die Müdigkeit fällt von euch ab.' },
          { weight: 4, hpCostPct: 0.2, text: 'Ihr verliert. Er nimmt, was ausgemacht war.' },
        ],
      },
      { text: 'Nicht spielen.', outcomes: [{ weight: 1, text: 'Er zuckt mit den Schultern und würfelt allein weiter.' }] },
    ],
  },
  {
    id: 'ev_any_verlassene_schmiede',
    name: 'Die kalte Esse',
    staging: 'forge',
    text: 'Eine Feldschmiede, längst verlassen. Auf dem Amboss liegt ein halb fertiges Stück, daneben der Hammer.',
    options: [
      {
        text: 'Das Stück fertig schmieden.',
        outcomes: [
          { weight: 5, reward: { items: [{ rarity: 'rare' }] }, text: 'Das Eisen nimmt die Schläge an. Was der andere begonnen hat, bringt ihr zu Ende.' },
          { weight: 2, reward: { items: [{ rarity: 'epic' }] }, text: 'Unter dem Zunder kommt Besseres zum Vorschein, als ihr erwartet habt.' },
          { weight: 2, reward: { materials: { mat_eisenschrott: 4 } }, text: 'Das Stück bricht beim dritten Schlag. Das Eisen ist noch zu gebrauchen.' },
        ],
      },
      {
        text: 'Die Waffen schärfen.',
        outcomes: [{ weight: 1, effects: [buff('ev_schaerfe', 'Frisch geschärft', [{ stat: 'power', op: 'add', value: 0.12 }], 300, 'sword:gold')], text: 'Der Schleifstein singt. Eine Weile schneidet alles leichter.' }],
      },
    ],
  },
  {
    id: 'ev_any_irrende_seele',
    name: 'Die irrende Seele',
    staging: 'vision',
    text: 'Ein blasses Licht treibt zwischen euch hin und her, als suche es jemanden. Es wird heller, wenn ihr nahe beieinander steht.',
    options: [
      {
        text: 'Ihr den Weg weisen.',
        outcomes: [
          { weight: 5, effects: [{ op: 'soulEnergy', amount: 40 }], reward: { xp: 60 }, text: 'Das Licht steigt auf und ist fort. Etwas von seiner Kraft bleibt zwischen euch.' },
          { weight: 2, boon: 'uncommon', text: 'Bevor es geht, berührt es euch beide an der Stirn.' },
        ],
      },
      {
        text: 'Sie an euch binden.',
        outcomes: [
          { weight: 3, boon: 'rare', text: 'Das Licht wehrt sich nicht. Es wird still und bleibt.' },
          { weight: 2, curse: 'mod_finsternis', boon: 'rare', text: 'Das Licht erlischt in eurer Hand – und mit ihm manches andere Licht auf diesem Weg.' },
        ],
      },
      { text: 'Sie ziehen lassen.', outcomes: [{ weight: 1, text: 'Das Licht sucht weiter. Ihr auch.' }] },
    ],
  },
  {
    id: 'ev_any_vergessener_vorrat',
    name: 'Der vergessene Vorrat',
    staging: 'camp',
    text: 'Unter einer Plane stehen Kisten mit dem Zeichen der Zuflucht. Jemand hat sie hier abgestellt und ist nicht zurückgekommen.',
    options: [
      {
        text: 'Vorsichtig öffnen.',
        outcomes: [
          { weight: 5, reward: { consumables: { potion_regen: 1, potion_steinhaut: 1 }, gold: 30 }, text: 'Tränke, sauber verkorkt, und ein paar Münzen für den Rückweg.' },
          { weight: 2, reward: { soulShards: 30 }, text: 'Zwischen Stroh und Lappen liegen Seelenscherben.' },
        ],
      },
      {
        text: 'Alles aufbrechen und mitnehmen.',
        outcomes: [
          { weight: 4, reward: { consumables: { potion_regen: 1, potion_steinhaut: 1, potion_laeuterung: 1 }, gold: 60, soulShards: 20 }, text: 'Ihr nehmt, was sich tragen lässt.' },
          { weight: 3, ambush: 0.8, reward: { gold: 60 }, text: 'Der Lärm bleibt nicht ungehört.' },
        ],
      },
    ],
  },
  {
    id: 'ev_any_spiegel_der_finsternis',
    name: 'Der schwarze Spiegel',
    staging: 'mirror',
    text: 'Ein Spiegel ohne Rahmen lehnt an der Wand. Er zeigt euch – aber einen Herzschlag zu spät, und mit einem Lächeln, das nicht eures ist.',
    options: [
      {
        text: 'Hineingreifen.',
        outcomes: [
          { weight: 4, boon: 'epic', curse: 'mod_blutdurst', text: 'Eure Spiegelbilder reichen euch etwas heraus. Ihr Lächeln wird breiter.' },
          { weight: 3, boon: 'rare', text: 'Das Glas ist kalt wie Wasser. Ihr zieht die Hand zurück, und sie ist nicht leer.' },
        ],
      },
      {
        text: 'Den Spiegel zerschlagen.',
        outcomes: [
          { weight: 4, reward: { soulShards: 25, materials: { mat_runenstaub: 2 } }, text: 'Die Splitter verlieren ihr Bild, einer nach dem anderen.' },
          { weight: 2, ambush: 1.3, text: 'Was im Spiegel war, ist jetzt nicht mehr im Spiegel.' },
        ],
      },
      { text: 'Den Blick abwenden.', outcomes: [{ weight: 1, text: 'Im Augenwinkel seht ihr, wie die beiden euch nachsehen.' }] },
    ],
  },
  {
    id: 'ev_any_schwur_der_gebundenen',
    name: 'Der Schwurstein',
    staging: 'shrine_ruin',
    text: 'Zwei Handabdrücke im Stein, nebeneinander, tief eingesunken. Wer hier schwor, schwor zu zweit.',
    options: [
      {
        text: 'Die Hände in die Abdrücke legen.',
        outcomes: [
          { weight: 5, effects: [buff('ev_schwur', 'Erneuerter Schwur', [{ stat: 'soulGain', op: 'add', value: 0.3 }, { stat: 'reviveSpeed', op: 'add', value: 0.3 }], 600, 'handshake:soul')], text: 'Der Stein ist warm. Für eine Weile wisst ihr ohne hinzusehen, wo der andere steht.' },
          { weight: 2, boon: 'rare', effects: [{ op: 'soulEnergy', amount: 25 }], text: 'Die Abdrücke passen. Das hätten sie nicht dürfen.' },
        ],
      },
      {
        text: 'Den Schwur eines anderen brechen.',
        outcomes: [{ weight: 1, hpCostPct: 0.15, reward: { soulShards: 40 }, text: 'Der Stein reißt. Es tut weh, als wäre es eurer gewesen. Im Riss liegen Scherben.' }],
      },
    ],
  },
  {
    id: 'ev_any_namenloses_grab',
    name: 'Das namenlose Grab',
    staging: 'grave',
    text: 'Ein frischer Hügel am Weg, darauf ein Helm und eine Laterne, die noch brennt. Kein Name.',
    options: [
      {
        text: 'Einen Augenblick innehalten.',
        outcomes: [{ weight: 1, effects: [heal(0.2), buff('ev_andacht', 'Andacht', [{ stat: 'damageTaken', op: 'more', value: -0.08 }], 300, 'halo:holy')], text: 'Die Laterne flackert nicht. Ihr geht ruhiger weiter, als ihr gekommen seid.' }],
      },
      {
        text: 'Das Grab öffnen.',
        outcomes: [
          { weight: 4, reward: { items: [{ rarity: 'rare' }], gold: 40 }, text: 'Er braucht es nicht mehr. Das sagt ihr euch.' },
          { weight: 3, curse: 'mod_hetzjagd', reward: { items: [{ rarity: 'epic' }] }, text: 'Die Laterne erlischt. Irgendwo im Dunkeln setzt sich etwas in Bewegung.' },
        ],
      },
    ],
  },
  // ── Flüsterwald ────────────────────────────────────────────────────────────
  {
    id: 'ev_fw_pilzkreis',
    name: 'Der Pilzkreis',
    region: 'fluesterwald',
    staging: 'ring',
    text: 'Ein Kreis aus Glühpilzen, so regelmäßig, als hätte ihn jemand gezeichnet. In seiner Mitte wächst nichts.',
    options: [
      {
        text: 'In den Kreis treten.',
        outcomes: [
          { weight: 4, boon: 'uncommon', effects: [heal(0.25)], text: 'Die Sporen steigen auf wie Schnee, der nach oben fällt. Ihr atmet leichter.' },
          { weight: 3, effects: [{ op: 'status', status: 'poison', stacks: 3, duration: 6, target: 'allies' }], reward: { materials: { mat_fw_gluehspore: 3 } }, text: 'Die Sporen brennen in der Kehle. Was an euch haften bleibt, lässt sich immerhin verwenden.' },
        ],
      },
      {
        text: 'Die Pilze ernten.',
        outcomes: [
          { weight: 4, reward: { materials: { mat_fw_gluehspore: 2 } }, text: 'Sie leuchten in der Tasche weiter.' },
          { weight: 2, ambush: 0.9, reward: { materials: { mat_fw_gluehspore: 2 } }, text: 'Der Kreis war nicht unbewacht.' },
        ],
      },
      { text: 'Außen herumgehen.', outcomes: [{ weight: 1, text: 'Hinter euch schließt sich der Kreis um nichts.' }] },
    ],
  },
  {
    id: 'ev_fw_ueberwucherte_statue',
    name: 'Die überwucherte Statue',
    region: 'fluesterwald',
    staging: 'statue_hall',
    text: 'Eine Wächterfigur der alten Kronwache, bis zur Brust in Wurzeln. Eine Hand ragt frei und hält etwas umschlossen.',
    options: [
      {
        text: 'Die Wurzeln lösen.',
        outcomes: [
          { weight: 4, reward: { items: [{ rarity: 'rare' }], materials: { mat_fw_fluesterholz: 2 } }, text: 'Die Wurzeln geben nach. Die Hand öffnet sich nicht, aber was sie hält, lässt sich herausziehen.' },
          { weight: 2, ambush: 1.1, text: 'Die Wurzeln geben nicht nach. Sie greifen zurück.' },
        ],
      },
      {
        text: 'Die Statue freilegen und aufrichten.',
        outcomes: [{ weight: 1, hpCostPct: 0.1, boon: 'rare', text: 'Es kostet Kraft und Haut. Als die Figur wieder steht, liegt ihr Schatten wie ein Schild über euch.' }],
      },
    ],
  },
  {
    id: 'ev_fw_hirschspur',
    name: 'Die weiße Spur',
    region: 'fluesterwald',
    staging: 'glade',
    text: 'Im Moos glimmen Hufabdrücke, jeder so groß wie ein Schild. Sie führen vom Weg ab, dorthin, wo die Bäume dichter stehen.',
    options: [
      {
        text: 'Der Spur folgen.',
        outcomes: [
          { weight: 4, reward: { xp: 120, soulShards: 25 }, text: 'Ihr seht ihn nur von fern: ein Geweih wie eine Krone aus Ästen. Er lässt etwas für euch zurück.' },
          { weight: 2, ambush: 1.4, reward: { soulShards: 40 }, text: 'Die Spur endet in einer Senke. Ihr seid nicht die Einzigen, die ihr gefolgt sind.' },
          { weight: 1, boon: 'epic', text: 'Er wartet auf euch. Als er den Kopf senkt, ist es kein Angriff.' },
        ],
      },
      { text: 'Auf dem Weg bleiben.', outcomes: [{ weight: 1, effects: [heal(0.1)], text: 'Der Weg ist ruhig. Das ist auch etwas.' }] },
    ],
  },
  {
    id: 'ev_fw_harzquelle',
    name: 'Die Harzquelle',
    region: 'fluesterwald',
    staging: 'whisper_tree',
    text: 'Aus einem geborstenen Stamm rinnt goldenes Harz und sammelt sich in einer Wurzelmulde. Es riecht nach Sommer, den es hier lange nicht gab.',
    options: [
      {
        text: 'Vom Harz kosten.',
        outcomes: [
          { weight: 4, effects: [heal(0.5), buff('ev_harz', 'Harzblut', [{ stat: 'hpRegen', op: 'add', value: 4 }], 240, 'drop:gold')], text: 'Es schmeckt bitter und dann nicht mehr. Die Wunden schließen sich von selbst.' },
          { weight: 2, effects: [{ op: 'status', status: 'root', duration: 3, target: 'allies' }, heal(0.3)], text: 'Das Harz zieht Fäden. Einen Moment lang klebt ihr fest, aber es heilt.' },
        ],
      },
      {
        text: 'Das Harz abfüllen.',
        outcomes: [{ weight: 1, reward: { materials: { mat_fw_fluesterholz: 3 }, consumables: { potion_regen: 1 } }, text: 'Die Alchemistin wird wissen, was damit anzufangen ist.' }],
      },
    ],
  },
];
