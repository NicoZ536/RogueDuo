/**
 * Armour and jewellery uniques usable by every class, boss-specific uniques and the mythic items
 * (mythics: legendary power plus a marked extra effect, only on high difficulty / in Ewige Finsternis).
 *
 * `minDifficulty` refers to DifficultyDef.order with Wanderer = 0 … Ewige Finsternis = 4.
 */
import { add, more, trig } from './helpers';
import { unique } from './unique_builder';

// ── Armour ───────────────────────────────────────────────────────────────────

unique(
  { id: 'krone_des_wanderers', name: 'Krone des Wanderers', base: 'base_helm_medium_t2', fixedAffixes: ['afx_weisheit'], lore: 'Kein König trug sie je. Nur jene, die weitergingen.' },
  'Aufbruch',
  'Zu Beginn jedes Raums erhaltet ihr beide 10 s lang Hast und +12 % Schaden. Abgeschlossene Räume laden deine Ultimate um 6 auf.',
  {
    triggers: [
      trig('wanderer_start', 'onRoomStart', [
        { op: 'status', status: 'haste', duration: 10, target: 'allies' },
        { op: 'buff', id: 'wanderer_aufbruch', name: 'Aufbruch', stats: [add('power', 0.12)], duration: 10, target: 'allies', icon: 'footsteps' },
      ]),
      trig('wanderer_clear', 'onRoomClear', [{ op: 'ultCharge', amount: 6, target: 'self' }]),
    ],
  },
);

unique(
  { id: 'eisenherz', name: 'Eisenherz', base: 'base_armor_heavy_t2', fixedAffixes: ['afx_robust'], lore: 'Es schlägt langsamer als ein Herz. Dafür hört es nicht auf.' },
  'Letzte Reserve',
  'Fällt dein Leben unter 30 %, erhältst du 6 s lang einen Schild in Höhe von 30 % deines Lebens und wirst gefestigt (45 s Abklingzeit).',
  {
    triggers: [
      trig('eisenherz_reserve', 'onLowHp', [
        { op: 'shield', pctMaxHp: 0.3, duration: 6, target: 'self' },
        { op: 'status', status: 'fortify', duration: 6, target: 'self' },
      ], { cond: { hpBelow: 0.3 }, icd: 45 }),
    ],
  },
);

unique(
  { id: 'panzer_der_tausend_dornen', name: 'Panzer der tausend Dornen', base: 'base_armor_medium_t2', fixedAffixes: ['afx_dornig'], lore: 'Umarmungen sind nicht zu empfehlen.' },
  'Stachelkleid',
  'Erleidest du einen Treffer, schleuderst du Dornen auf Gegner im Umkreis von 3 m (50 % Waffenschaden, 1 s Abklingzeit) und lässt sie bluten.',
  {
    stats: [add('thorns', 14)],
    triggers: [
      trig('dornenpanzer_burst', 'onDamaged', [
        { op: 'damage', coeff: 0.5, dtype: 'physical', target: 'aoeSelf', radius: 3, tags: ['aoe'], vfx: 'fx_thorn_burst' },
        { op: 'status', status: 'bleed', stacks: 1, target: 'aoeSelf', radius: 3 },
      ], { icd: 1 }),
    ],
  },
);

unique(
  { id: 'handschuhe_des_duellanten', name: 'Handschuhe des Duellanten', base: 'base_gloves_medium_t2', fixedAffixes: ['afx_ausweichend'], lore: 'Erst die Parade. Dann die Antwort.' },
  'Riposte',
  'Weichst du einem Treffer aus, erhältst du 3 s lang +40 % kritische Trefferchance und dein Ausweichen lädt sich um 1 s schneller auf.',
  {
    stats: [add('dodge', 0.05)],
    triggers: [
      trig('duellant_riposte', 'onDodge', [
        { op: 'buff', id: 'duellant_riposte', name: 'Riposte', stats: [add('critChance', 0.4)], duration: 3, target: 'self', icon: 'crit' },
        { op: 'cooldown', ability: 'slot:dash', seconds: 1 },
      ]),
    ],
  },
);

unique(
  { id: 'griff_des_winters', name: 'Griff des Winters', base: 'base_gloves_light_t2', region: 'frostkrone', fixedAffixes: ['afx_tueckisch'], lore: 'Was du berührst, erinnert sich an die Kälte.' },
  'Klirrende Kälte',
  'Kritische Treffer unterkühlen. Jede fünfte Unterkühlung, die du verursachst, friert das Ziel 1,5 s lang ein. +15 % Schaden gegen Ziele mit Statuseffekten.',
  {
    stats: [add('dmgVsStatus', 0.15)],
    triggers: [
      trig('winter_chill', 'onCrit', [{ op: 'status', status: 'chill', stacks: 1, target: 'target' }]),
      trig('winter_freeze', 'onStatusApplied', [{ op: 'status', status: 'freeze', duration: 1.5, target: 'target' }], { cond: { status: 'chill', everyNth: 5 } }),
    ],
  },
);

unique(
  { id: 'siebenmeilenstiefel', name: 'Siebenmeilenstiefel', base: 'base_boots_light_t2', fixedAffixes: ['afx_schnell'], lore: 'Der linke kennt den Weg. Der rechte die Abkürzung.' },
  'Weiter, immer weiter',
  '+1 Ausweichladung. Nach dem Ausweichen bewegst du dich 2 s lang 25 % schneller und hinterlässt eine Glutspur.',
  {
    stats: [add('dashCharges', 1)],
    triggers: [
      trig('siebenmeilen_rush', 'onDash', [
        { op: 'buff', id: 'siebenmeilen_schwung', name: 'Schwung', stats: [add('moveSpeed', 0.25)], duration: 2, target: 'self', icon: 'speed' },
        { op: 'zone', zone: 'item_fire_trail', at: 'self', duration: 2.5 },
      ]),
    ],
  },
);

unique(
  { id: 'sturmlaeufer', name: 'Sturmläufer', base: 'base_boots_medium_t2', fixedAffixes: ['afx_gewandtheit'], lore: 'Wo sie auftreten, riecht die Luft nach Gewitter.' },
  'Donnerschritt',
  'Dein Ausweichen explodiert am Startpunkt und am Ziel: 80 % Waffenschaden als Blitzschaden im Umkreis von 3 m, getroffene Gegner werden geschockt.',
  {
    triggers: [
      trig('sturmlaeufer_blast', 'onDash', [
        { op: 'damage', coeff: 0.8, dtype: 'lightning', target: 'aoeSelf', radius: 3, tags: ['aoe', 'explosive'], vfx: 'fx_lightning_burst' },
        { op: 'status', status: 'shock', target: 'aoeSelf', radius: 3 },
      ]),
    ],
  },
);

unique(
  { id: 'maske_des_gauklers', name: 'Maske des Gauklers', base: 'base_helm_light_t2', fixedAffixes: ['afx_unbeugsamkeit'], lore: 'Sie lächelt. Immer. Auch von innen.' },
  'Zugabe',
  '+1 Trankladung. Tränke entfernen zusätzlich alle negativen Effekte und gewähren 5 s lang Hast und Macht.',
  {
    stats: [add('potionCharges', 1)],
    triggers: [
      trig('gaukler_encore', 'onPotion', [
        { op: 'cleanse', target: 'self' },
        { op: 'status', status: 'haste', duration: 5, target: 'self' },
        { op: 'status', status: 'might', duration: 5, target: 'self' },
      ]),
    ],
  },
);

// ── Jewellery ────────────────────────────────────────────────────────────────

unique(
  { id: 'auge_des_sturms', name: 'Auge des Sturms', base: 'base_amulet_moon', fixedAffixes: ['afx_knisternd'], lore: 'In der Mitte ist es still. Dort trägst du es.' },
  'Wetterleuchten',
  'Im Kampf schlägt alle 6 s ein Blitz in einen zufälligen Gegner ein (140 % Waffenschaden) und springt auf bis zu 3 weitere über.',
  {
    triggers: [
      trig('sturmauge_strike', 'onInterval', [{ op: 'damage', coeff: 1.4, dtype: 'lightning', target: 'random', radius: 12, chains: 3, tags: ['spell'], vfx: 'fx_lightning_strike' }], { interval: 6 }),
    ],
  },
);

unique(
  { id: 'herzstein', name: 'Herzstein', base: 'base_amulet_bone', fixedAffixes: ['afx_fuersorge'], lore: 'Er schlägt für zwei.' },
  'Geteiltes Glück',
  'Sammelst du eine Lebens- oder Seelenkugel ein, wird dein Partner um 6 % seines Lebens geheilt und ihr erhaltet beide 4 s lang einen kleinen Schild.',
  {
    stats: [add('pickupRadius', 0.4)],
    triggers: [
      trig('herzstein_share', 'onPickup', [
        { op: 'heal', pctMaxHp: 0.06, target: 'partner' },
        { op: 'shield', pctMaxHp: 0.05, duration: 4, target: 'allies' },
      ], { icd: 1 }),
    ],
  },
);

unique(
  { id: 'talisman_der_resonanz', name: 'Talisman der Resonanz', base: 'base_amulet_soul', fixedAffixes: ['afx_seelenbands'], lore: 'Er summt, wenn zwei dasselbe wollen.' },
  'Gleichklang',
  'Jede Koop-Synergie lädt die Ultimate beider Spieler um 8 auf, erzeugt 5 Seelenenergie und verkürzt deine Abklingzeiten um 2 s.',
  {
    triggers: [
      trig('resonanz_chord', 'onSynergy', [
        { op: 'ultCharge', amount: 8, target: 'allies' },
        { op: 'soulEnergy', amount: 5 },
        { op: 'cooldown', seconds: 2 },
      ], { icd: 2 }),
    ],
  },
);

unique(
  { id: 'band_der_zwei_seelen', name: 'Band der zwei Seelen', base: 'base_ring_emerald', fixedAffixes: ['afx_seelenbands'], lore: 'Gegossen aus einem Stück. Getragen von zweien.' },
  'Nie allein',
  'Ist dein Partner näher als 6 m, erhaltet ihr beide alle 2 s Regeneration. Eine Wiederbelebung gewährt euch beiden einen Schild (25 % Leben, 5 s) und macht euch 2 s unaufhaltsam.',
  {
    stats: [add('reviveSpeed', 0.25)],
    triggers: [
      trig('zweiseelen_near', 'onInterval', [{ op: 'status', status: 'regen', duration: 2.5, target: 'allies' }], { interval: 2, cond: { partnerWithin: 6 } }),
      trig('zweiseelen_revive', 'onRevive', [
        { op: 'shield', pctMaxHp: 0.25, duration: 5, target: 'allies' },
        { op: 'status', status: 'unstoppable', duration: 2, target: 'allies' },
      ]),
    ],
  },
);

unique(
  { id: 'ring_des_letzten_atemzugs', name: 'Ring des letzten Atemzugs', base: 'base_ring_onyx', fixedAffixes: ['afx_retters'], lore: 'Er wurde nie abgenommen. Nur weitergegeben.' },
  'Nicht heute',
  'Geht dein Partner zu Boden, erhältst du 10 s lang Hast, Macht und +50 % Wiederbelebungstempo. Fällt dein eigenes Leben unter 25 %, heilst du dich um 12 % (40 s Abklingzeit).',
  {
    triggers: [
      trig('atemzug_fury', 'onAllyDowned', [
        { op: 'status', status: 'haste', duration: 10, target: 'self' },
        { op: 'status', status: 'might', duration: 10, target: 'self' },
        { op: 'buff', id: 'atemzug_eile', name: 'Nicht heute', stats: [add('reviveSpeed', 0.5)], duration: 10, target: 'self', icon: 'revive' },
      ]),
      trig('atemzug_gasp', 'onLowHp', [{ op: 'heal', pctMaxHp: 0.12, target: 'self' }], { cond: { hpBelow: 0.25 }, icd: 40 }),
    ],
  },
);

unique(
  { id: 'siegelring_der_zuflucht', name: 'Siegelring der Zuflucht', base: 'base_ring_iron', fixedAffixes: ['afx_gluecks'], lore: 'Das Wappen zeigt eine Tür. Sie steht offen.' },
  'Heimkehr',
  'Jeder abgeschlossene Raum heilt beide Spieler um 8 % und erzeugt 3 Seelenenergie. Elite-Kills gewähren 15 s lang +20 % Goldfund und Magiefund.',
  {
    triggers: [
      trig('zuflucht_rest', 'onRoomClear', [{ op: 'heal', pctMaxHp: 0.08, target: 'allies' }, { op: 'soulEnergy', amount: 3 }]),
      trig('zuflucht_bounty', 'onEliteKill', [
        { op: 'buff', id: 'zuflucht_beute', name: 'Beuteglück', stats: [add('goldFind', 0.2), add('magicFind', 0.2)], duration: 15, target: 'allies', icon: 'coins:gold' },
      ]),
    ],
  },
);

// ── Boss uniques ─────────────────────────────────────────────────────────────

unique(
  { id: 'geweih_des_waldhueters', name: 'Geweih des Waldhüters', base: 'base_helm_medium_t1', region: 'fluesterwald', boss: 'boss_waldhueter', fixedAffixes: ['afx_meisterlich'], lore: 'Der Wald hat seinen Hüter verloren. Das Geweih hat einen neuen gefunden.' },
  'Hüter des Hains',
  'Zu Beginn jedes Raums erscheint ein Naturgeist an deiner Seite. Stehst du im Kampf, wächst alle 8 s geweihter Waldboden unter dir, der Verbündete heilt.',
  {
    stats: [add('dmg_nature', 0.12)],
    triggers: [
      trig('waldhueter_spirit', 'onRoomStart', [{ op: 'summon', summon: 'summon_naturgeist', count: 1, duration: 30, at: 'self' }]),
      trig('waldhueter_ground', 'onInterval', [{ op: 'zone', zone: 'item_holy_ground', at: 'self', duration: 4 }], { interval: 8 }),
    ],
  },
);

unique(
  { id: 'malgraths_glutfaust', name: 'Malgraths Glutfaust', base: 'base_gloves_heavy_t2', region: 'aschelande', boss: 'boss_malgrath', fixedAffixes: ['afx_rasend'], lore: 'Der Flammenfürst ballte sie ein letztes Mal. Sie ist noch heiß.' },
  'Flammenfaust',
  'Jeder sechste Grundangriffstreffer schleudert eine Feuerkugel (150 % Waffenschaden, explodiert im Umkreis von 2,2 m) auf das Ziel und setzt es in Brand.',
  {
    triggers: [
      trig('glutfaust_orb', 'onBasicHit', [
        { op: 'projectile', proj: 'item_fire_orb', count: 1, coeff: 1.5, dtype: 'fire', aim: 'target', tags: ['projectile', 'fire', 'explosive'] },
        { op: 'status', status: 'burn', stacks: 1, target: 'target' },
      ], { cond: { everyNth: 6 } }),
    ],
  },
);

unique(
  { id: 'ylvaras_traene', name: 'Ylvaras Träne', base: 'base_amulet_moon', region: 'frostkrone', boss: 'boss_ylvara', fixedAffixes: ['afx_frostig'], lore: 'Die Eiskönigin weinte nur einmal. Die Träne ist nie gefallen.' },
  'Gefrorener Augenblick',
  'Erleidest du unter 50 % Leben Schaden, frieren alle Gegner im Umkreis von 5 m 2 s lang ein und du erhältst eine Barriere (20 s Abklingzeit).',
  {
    triggers: [
      trig('ylvara_freeze', 'onDamaged', [
        { op: 'status', status: 'freeze', duration: 2, target: 'aoeSelf', radius: 5 },
        { op: 'status', status: 'barrier', duration: 3, target: 'self' },
        { op: 'vfx', fx: 'fx_frost_nova', at: 'self', scale: 1.4 },
      ], { cond: { hpBelow: 0.5 }, icd: 20 }),
    ],
  },
);

unique(
  { id: 'krone_des_letzten_koenigs', name: 'Krone des letzten Königs', base: 'base_helm_heavy_t2', region: 'versunkenes_reich', boss: 'boss_letzter_koenig', fixedAffixes: ['afx_apotheose'], lore: 'Sein Reich versank. Der Anspruch nicht.' },
  'Königsrecht',
  'Deine Ultimate verflucht alle Gegner im Raum und macht sie 6 s lang verwundbar. Elite-Kills laden deine Ultimate um 10 auf.',
  {
    triggers: [
      trig('koenig_decree', 'onUltimate', [
        { op: 'status', status: 'curse', duration: 6, target: 'allEnemies' },
        { op: 'status', status: 'vulnerable', duration: 6, target: 'allEnemies' },
      ]),
      trig('koenig_tribute', 'onEliteKill', [{ op: 'ultCharge', amount: 10, target: 'self' }]),
    ],
  },
);

unique(
  { id: 'schlundpfad', name: 'Schlundpfad', base: 'base_boots_heavy_t2', region: 'vergessene_wueste', boss: 'boss_sandverschlinger', fixedAffixes: ['afx_gewandtheit'], lore: 'Unter diesen Sohlen wartet noch immer etwas. Es hat nur den Besitzer gewechselt.' },
  'Der Boden hat Hunger',
  'Weichst du aus, bricht hinter dir der Sand ein: Gegner im Umkreis von 5 m werden zu der Stelle gerissen, die du verlässt, erleiden 110 % Waffenschaden und sind 2,5 s lang verlangsamt (3 s Abklingzeit).',
  {
    triggers: [
      trig('schlundpfad_maw', 'onDash', [
        { op: 'script', id: 'item_pull', args: { radius: 5 } },
        { op: 'damage', coeff: 1.1, dtype: 'physical', target: 'aoeSelf', radius: 5, tags: ['aoe'], vfx: 'fx_quake' },
        { op: 'status', status: 'slow', duration: 2.5, target: 'aoeSelf', radius: 5 },
      ], { icd: 3 }),
    ],
  },
);

unique(
  { id: 'kehle_der_leere', name: 'Kehle der Leere', base: 'base_amulet_soul', region: 'abgrund', boss: 'boss_stimme_der_leere', fixedAffixes: ['afx_entfesselung'], lore: 'Sie sprach mit tausend Stimmen. Diese hier hat nie gelernt zu schweigen.' },
  'Das letzte Wort',
  'Jede vierte gewirkte Fähigkeit hallt nach: Gegner im Umkreis von 6 m erleiden 160 % Waffenschaden als Arkanschaden und verstummen für 2,5 s – sie greifen dann nur noch mit ihrem einfachsten Angriff an. Verkürzt deine Abklingzeiten um 1,5 s.',
  {
    triggers: [
      trig('kehle_echo', 'onCast', [
        { op: 'damage', coeff: 1.6, dtype: 'arcane', target: 'aoeSelf', radius: 6, tags: ['aoe', 'spell'], vfx: 'fx_shadow_burst' },
        { op: 'status', status: 'silence', duration: 2.5, target: 'aoeSelf', radius: 6 },
        { op: 'cooldown', seconds: 1.5 },
      ], { cond: { everyNth: 4 } }),
    ],
  },
);

unique(
  { id: 'verschlungene_sonne', name: 'Verschlungene Sonne', base: 'base_ring_onyx', region: 'finsternis', boss: 'boss_nharos', fixedAffixes: ['afx_henkers'], lore: 'Nharos trug sie im Bauch wie andere ein schlechtes Gewissen. Sie glimmt noch.' },
  'Ereignishorizont',
  'Deine Ultimate öffnet unter dir 5 s lang einen Leerenriss, reißt Gegner im Umkreis von 8 m zu dir und macht sie leerenberührt. Stirbt ein leerenberührter Gegner, heilst du dich um 3 % und deine Ultimate lädt sich um 2 auf.',
  {
    triggers: [
      trig('sonne_horizon', 'onUltimate', [
        { op: 'script', id: 'item_pull', args: { radius: 8 } },
        { op: 'status', status: 'voidtouched', stacks: 1, target: 'aoeSelf', radius: 8 },
        { op: 'zone', zone: 'item_void_rift', at: 'self', duration: 5 },
        { op: 'vfx', fx: 'fx_devour', at: 'self', scale: 1.4 },
      ]),
      trig('sonne_feast', 'onKill', [{ op: 'heal', pctMaxHp: 0.03, target: 'self' }, { op: 'ultCharge', amount: 2, target: 'self' }], { cond: { targetStatus: 'voidtouched' } }),
    ],
  },
);

// ── Mythics ──────────────────────────────────────────────────────────────────

unique(
  { id: 'eklipse', name: 'Eklipse', base: 'base_amulet_sun', rarity: 'mythic', ngPlus: true, fixedAffixes: ['afx_maechtig', 'afx_entfesselung'], lore: 'Sonne und Mond in einem Stein. Sie haben sich nie vertragen.' },
  'Sonnenfinsternis',
  'Im Kampf scheint dauerhaft der Mond (+25 % Abklingzeitreduktion, +4 % Lebensraub); alle 16 s bricht für 8 s die Sonne durch (+25 % Schaden). Zusatzeffekt: Löst du einen Seelenakt aus, erleiden alle Gegner im Raum 300 % Waffenschaden als Seelenschaden und ihr erhaltet beide 5 s lang Sonne und Mond zugleich.',
  {
    triggers: [
      trig('eklipse_sun', 'onInterval', [{ op: 'buff', id: 'eklipse_sonne', name: 'Sonnenphase', stats: [add('power', 0.25)], duration: 8, target: 'self', icon: 'sun:holy' }], { interval: 16 }),
      // The moon buff is refreshed continuously in combat; the sun phase is layered on top every 16 s.
      trig('eklipse_moon', 'onInterval', [
        { op: 'buff', id: 'eklipse_mond', name: 'Mondphase', stats: [add('cdr', 0.25), add('lifesteal', 0.04)], duration: 4, target: 'self', icon: 'moon:shadow' },
      ], { interval: 4 }),
      trig('eklipse_totality', 'onSoulAct', [
        { op: 'damage', coeff: 3, dtype: 'soul', target: 'allEnemies', tags: ['aoe'], vfx: 'fx_eclipse' },
        { op: 'buff', id: 'eklipse_sonne', name: 'Sonnenphase', stats: [add('power', 0.25)], duration: 5, target: 'allies', icon: 'sun:holy' },
        { op: 'buff', id: 'eklipse_mond', name: 'Mondphase', stats: [add('cdr', 0.25), add('lifesteal', 0.04)], duration: 5, target: 'allies', icon: 'moon:shadow' },
      ]),
    ],
  },
);

unique(
  { id: 'schlund_des_verschlingers', name: 'Schlund des Verschlingers', base: 'base_armor_heavy_t2', rarity: 'mythic', ngPlus: true, region: 'finsternis', boss: 'boss_nharos', fixedAffixes: ['afx_vital', 'afx_fuersorge'], lore: 'Nharos verschlang Welten. Seine Rüstung hat den Appetit geerbt.' },
  'Unersättlich',
  '+6 % Lebensraub, aber du erleidest 10 % mehr Schaden. Kills gewähren 10 s lang „Gefräßigkeit“ (+3 % Schaden, bis zu 15-fach). Zusatzeffekt: Fällt dein Leben unter 25 %, verschlingst du die Umgebung – Gegner im Umkreis von 6 m verlieren 8 % ihres maximalen Lebens und du heilst dich um 35 % (60 s Abklingzeit).',
  {
    stats: [add('lifesteal', 0.06), more('damageTaken', 0.1)],
    triggers: [
      trig('schlund_gorge', 'onKill', [{ op: 'buff', id: 'schlund_gefraessigkeit', name: 'Gefräßigkeit', stats: [add('power', 0.03)], duration: 10, maxStacks: 15, target: 'self', icon: 'void:void' }]),
      trig('schlund_devour', 'onLowHp', [
        { op: 'damage', pctTargetMaxHp: 0.08, dtype: 'shadow', target: 'aoeSelf', radius: 6, canCrit: false, tags: ['aoe'], vfx: 'fx_devour' },
        { op: 'heal', pctMaxHp: 0.35, target: 'self' },
      ], { cond: { hpBelow: 0.25 }, icd: 60 }),
    ],
  },
);

unique(
  { id: 'krone_der_ewigen_finsternis', name: 'Krone der Ewigen Finsternis', base: 'base_helm_light_t2', rarity: 'mythic', ngPlus: true, minDifficulty: 4, fixedAffixes: ['afx_meisterlich', 'afx_eile'], lore: 'Wer sie trägt, sieht im Dunkeln. Und das Dunkel sieht zurück.' },
  'Herrschaft der Nacht',
  'Fähigkeiten haben eine zusätzliche Aufladung. Jede zehnte gewirkte Fähigkeit öffnet am Ziel einen Leerenriss. Zusatzeffekt: Sterben leerenberührte Gegner, laden sie deine Ultimate um 4 auf und erzeugen 2 Seelenenergie.',
  {
    abilityMods: [{ ability: 'slot:skill', param: 'charges', op: 'add', value: 1 }],
    triggers: [
      trig('finsterkrone_rift', 'onCast', [{ op: 'zone', zone: 'item_void_rift', at: 'target', duration: 5 }], { cond: { everyNth: 10 } }),
      trig('finsterkrone_feast', 'onKill', [{ op: 'ultCharge', amount: 4, target: 'self' }, { op: 'soulEnergy', amount: 2 }], { cond: { targetStatus: 'voidtouched' } }),
    ],
  },
);

unique(
  { id: 'zwillingsseele', name: 'Zwillingsseele', base: 'base_ring_ruby', rarity: 'mythic', minDifficulty: 3, fixedAffixes: ['afx_verbunden', 'afx_retters'], lore: 'Es gibt zwei davon. Der andere findet immer den Weg zu deinem Partner.' },
  'Ein Herz, zwei Körper',
  'Heilst du jemanden, wird dein Partner um 2 % seines Lebens mitgeheilt. Ist dein Partner näher als 10 m, erleidet ihr beide 8 % weniger Schaden. Zusatzeffekt: Jede Wiederbelebung entfesselt eine Seelenresonanz – 400 % Waffenschaden als Seelenschaden im Umkreis von 8 m und volle Seelenenergie.',
  {
    stats: [add('ultCharge', 0.1)],
    triggers: [
      trig('zwilling_mend', 'onHeal', [{ op: 'heal', pctMaxHp: 0.02, target: 'partner' }], { icd: 0.5 }),
      trig('zwilling_guard', 'onInterval', [{ op: 'buff', id: 'zwilling_schutz', name: 'Zwillingsschutz', stats: [more('damageTaken', -0.08)], duration: 2.5, target: 'allies', icon: 'duo:soul' }], { interval: 2, cond: { partnerWithin: 10 } }),
      trig('zwilling_resonance', 'onRevive', [
        { op: 'damage', coeff: 4, dtype: 'soul', target: 'aoeSelf', radius: 8, tags: ['aoe', 'explosive'], vfx: 'fx_soul_explosion' },
        { op: 'soulEnergy', amount: 100 },
      ]),
    ],
  },
);

unique(
  { id: 'stundenglas_der_aeonen', name: 'Stundenglas der Äonen', base: 'base_gloves_light_t2', rarity: 'mythic', minDifficulty: 3, fixedAffixes: ['afx_flink', 'afx_gewandtheit'], lore: 'Der Sand fällt nach oben. Niemand weiß, wie viel noch übrig ist.' },
  'Gestohlene Zeit',
  'Setzt du deine Ultimate ein, werden alle anderen Abklingzeiten zurückgesetzt. Zusatzeffekt: Jede achte gewirkte Fähigkeit lädt deine Ultimate um 10 auf und gewährt beiden Spielern 3 s lang Hast.',
  {
    stats: [add('cdr', 0.08)],
    triggers: [
      trig('stundenglas_reset', 'onUltimate', [{ op: 'cooldown', pct: 1 }]),
      trig('stundenglas_steal', 'onCast', [{ op: 'ultCharge', amount: 10, target: 'self' }, { op: 'status', status: 'haste', duration: 3, target: 'allies' }], { cond: { everyNth: 8 } }),
    ],
  },
);

unique(
  { id: 'weltenbrand', name: 'Weltenbrand', base: 'base_ring_ruby', rarity: 'mythic', ngPlus: true, fixedAffixes: ['afx_lodernd', 'afx_henkers'], lore: 'Der Funke, der übrig blieb, als die Sonne starb.' },
  'Alles brennt',
  'Deine Treffer haben 25 % Chance, Gegner in Brand zu setzen. Brennende Gegner erleiden 20 % mehr Schaden von dir. Zusatzeffekt: Kritische Treffer gegen brennende Gegner lassen die Flammen explodieren (120 % Waffenschaden als Feuer, 3 m, 0,8 s Abklingzeit) und springen auf Umstehende über.',
  {
    stats: [add('dmg_fire', 0.2), add('dmgVsStatus', 0.2)],
    triggers: [
      trig('weltenbrand_ignite', 'onHit', [{ op: 'status', status: 'burn', stacks: 1, target: 'target' }], { chance: 0.25 }),
      trig('weltenbrand_burst', 'onCrit', [
        { op: 'damage', coeff: 1.2, dtype: 'fire', target: 'aoeTarget', radius: 3, tags: ['aoe', 'explosive'], vfx: 'fx_fire_burst' },
        { op: 'status', status: 'burn', stacks: 1, target: 'aoeTarget', radius: 3 },
      ], { cond: { targetStatus: 'burn' }, icd: 0.8 }),
    ],
  },
);
