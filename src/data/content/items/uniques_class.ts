/**
 * Class weapon uniques (four per class) and their legendary powers.
 * Powers are built from the ModBundle machinery (stats, triggers, ability mods, flags). Flags and script ids
 * that need simulation support are listed in docs/PROGRESSION_GUIDE.md ("Flags und Skripte aus Item-Inhalten").
 */
import { add, trig } from './helpers';
import { unique } from './unique_builder';

// ── Vernichter ───────────────────────────────────────────────────────────────

/**
 * Seelenschneider (design brief): bonus soul damage; certain hits create soul fragments; collected fragments
 * empower the next attack; a co-op synergy causes an extra explosion.
 */
unique(
  {
    id: 'seelenschneider', name: 'Seelenschneider', base: 'base_grossschwert_t3', classes: ['vernichter'],
    fixedAffixes: ['afx_seelengebunden', 'afx_henkers'],
    lore: 'Die Klinge trennt nicht Fleisch von Knochen, sondern Seele von Leib. Was sie löst, bleibt als Splitter zurück – und verlangt danach, gesammelt zu werden.',
  },
  'Seelenschnitt',
  'Treffer verursachen zusätzlich 25 % Waffenschaden als Seelenschaden. Kritische Treffer und Kills hinterlassen ein Seelenfragment. Eingesammelte Fragmente laden die Klinge auf (bis zu 5): Dein nächster Angriff verursacht pro Ladung 20 % mehr Schaden und verbraucht sie. Löst ihr eine Koop-Synergie aus, detoniert am Ziel eine Seelenexplosion (220 % Waffenschaden).',
  {
    stats: [add('dmg_soul', 0.3)],
    triggers: [
      trig('seelenschneider_bonus', 'onHit', [{ op: 'damage', coeff: 0.25, dtype: 'soul', target: 'target', canCrit: false, tags: ['bonus'] }]),
      trig('seelenschneider_fragment_crit', 'onCrit', [{ op: 'script', id: 'item_spawn_soul_fragment', args: { count: 1, lifetime: 10 } }], { icd: 1.2 }),
      trig('seelenschneider_fragment_kill', 'onKill', [{ op: 'script', id: 'item_spawn_soul_fragment', args: { count: 1, lifetime: 10 } }], { icd: 0.5 }),
      trig('seelenschneider_collect', 'onPickup', [
        { op: 'buff', id: 'seelenschneider_ladung', name: 'Seelenladung', stats: [add('dmgBasic', 0.2), add('dmgSkill', 0.2)], duration: 8, maxStacks: 5, target: 'self', icon: 'soul:soul' },
        { op: 'vfx', fx: 'fx_soul_absorb', at: 'self' },
      ]),
      trig('seelenschneider_synergy', 'onSynergy', [
        { op: 'damage', coeff: 2.2, dtype: 'soul', target: 'aoeTarget', radius: 4, tags: ['aoe', 'explosive'], vfx: 'fx_soul_explosion' },
        { op: 'soulEnergy', amount: 4 },
      ], { icd: 1.5 }),
    ],
    // The simulation removes all stacks of the named buff after the next damaging attack ("next attack" rule).
    flags: ['consume_buff_on_attack:seelenschneider_ladung'],
  },
);

unique(
  {
    id: 'weltenspalter', name: 'Weltenspalter', base: 'base_kriegshammer_t3', classes: ['vernichter'],
    fixedAffixes: ['afx_verheerend'],
    lore: 'Als die Sonne erlosch, schlug ein Schmied in seiner Verzweiflung auf den Amboss, bis der Berg darunter riss.',
  },
  'Bebenschlag',
  'Jeder vierte Grundangriff entfesselt eine Schockwelle (120 % Waffenschaden, 3,5 m) und betäubt getroffene Gegner 1 s lang. Grundangriffe haben +0,5 m Reichweite.',
  {
    abilityMods: [{ ability: 'slot:basic', param: 'range', op: 'add', value: 0.5 }],
    triggers: [
      trig('weltenspalter_quake', 'onBasicHit', [
        { op: 'damage', coeff: 1.2, dtype: 'physical', target: 'aoeTarget', radius: 3.5, tags: ['aoe', 'melee'], vfx: 'fx_quake' },
        { op: 'status', status: 'stun', duration: 1, target: 'aoeTarget', radius: 3.5 },
        { op: 'knockback', force: 3, target: 'aoeTarget', radius: 3.5 },
      ], { cond: { everyNth: 4 } }),
    ],
  },
);

unique(
  {
    id: 'roter_hunger', name: 'Roter Hunger', base: 'base_doppelaxt_t3', classes: ['vernichter'],
    fixedAffixes: ['afx_vampirisch'],
    lore: 'Die Axt war nie satt. Ihr letzter Träger auch nicht.',
  },
  'Unstillbar',
  'Kills gewähren 6 s lang „Roter Hunger“ (+6 % Angriffstempo und +1 % Lebensraub, bis zu 5-fach). Fällt dein Leben unter 30 %, heilst du dich sofort um 20 % und wirst 3 s unaufhaltsam (60 s Abklingzeit).',
  {
    triggers: [
      trig('roter_hunger_stack', 'onKill', [
        { op: 'buff', id: 'roter_hunger', name: 'Roter Hunger', stats: [add('attackSpeed', 0.06), add('lifesteal', 0.01)], duration: 6, maxStacks: 5, target: 'self', icon: 'blood:blood' },
      ]),
      trig('roter_hunger_rescue', 'onLowHp', [
        { op: 'heal', pctMaxHp: 0.2, target: 'self' },
        { op: 'status', status: 'unstoppable', duration: 3, target: 'self' },
      ], { cond: { hpBelow: 0.3 }, icd: 60 }),
    ],
  },
);

unique(
  {
    id: 'zornesglut', name: 'Zornesglut', base: 'base_grossschwert_t2', classes: ['vernichter'], region: 'aschelande',
    fixedAffixes: ['afx_lodernd'],
    lore: 'In den Aschelanden gehärtet, wo selbst der Regen brennt.',
  },
  'Flächenbrand',
  'Fähigkeitstreffer setzen Gegner in Brand. Stirbt ein brennender Gegner, explodiert er (90 % Waffenschaden als Feuer, 3 m) und entzündet Umstehende. +20 % Schaden gegen Ziele mit Statuseffekten.',
  {
    stats: [add('dmgVsStatus', 0.2)],
    triggers: [
      trig('zornesglut_ignite', 'onSkillHit', [{ op: 'status', status: 'burn', stacks: 1, target: 'target' }]),
      trig('zornesglut_burst', 'onKill', [
        { op: 'damage', coeff: 0.9, dtype: 'fire', target: 'aoeTarget', radius: 3, tags: ['aoe', 'explosive'], vfx: 'fx_fire_burst' },
        { op: 'status', status: 'burn', stacks: 1, target: 'aoeTarget', radius: 3 },
      ], { cond: { targetStatus: 'burn' } }),
    ],
  },
);

// ── Arkanistin ───────────────────────────────────────────────────────────────

unique(
  {
    id: 'sternenfall', name: 'Sternenfall', base: 'base_magierstab_t3', classes: ['arkanistin'],
    fixedAffixes: ['afx_verheerend'],
    lore: 'Die Sterne sind nicht verschwunden. Sie warten nur auf ein Ziel.',
  },
  'Meteorruf',
  'Jede dritte gewirkte Fähigkeit ruft einen Meteor auf einen zufälligen Gegner (200 % Waffenschaden als Feuer, 3 m) und hinterlässt eine Glutspur. Feuerfähigkeiten erhalten die Meteor-Variante.',
  {
    abilityMods: [{ ability: 'tag:fire', flag: 'meteor' }],
    triggers: [
      trig('sternenfall_meteor', 'onCast', [
        { op: 'damage', coeff: 2, dtype: 'fire', target: 'random', radius: 12, tags: ['aoe', 'spell'], vfx: 'fx_meteor' },
        { op: 'zone', zone: 'item_fire_trail', at: 'target', duration: 4 },
      ], { cond: { everyNth: 3 } }),
    ],
  },
);

unique(
  {
    id: 'frostherz', name: 'Frostherz', base: 'base_zauberstab_t3', classes: ['arkanistin'], region: 'frostkrone',
    fixedAffixes: ['afx_frostig'],
    lore: 'Ein Splitter aus Ylvaras Thronsaal. Er taut nicht – er wartet.',
  },
  'Splitterfrost',
  'Frosttreffer unterkühlen Gegner. Wird ein Gegner eingefroren, zerspringt eine Frostnova (110 % Waffenschaden, 3,5 m) und du erhältst 4 s lang einen Schild in Höhe von 8 % deines Lebens.',
  {
    triggers: [
      trig('frostherz_chill', 'onHit', [{ op: 'status', status: 'chill', stacks: 1, target: 'target' }], { cond: { dtype: 'frost' } }),
      trig('frostherz_nova', 'onStatusApplied', [
        { op: 'damage', coeff: 1.1, dtype: 'frost', target: 'aoeTarget', radius: 3.5, tags: ['aoe', 'spell'], vfx: 'fx_frost_nova' },
        { op: 'shield', pctMaxHp: 0.08, duration: 4, target: 'self' },
      ], { cond: { status: 'freeze' }, icd: 1 }),
    ],
  },
);

unique(
  {
    id: 'kodex_der_unendlichkeit', name: 'Kodex der Unendlichkeit', base: 'base_runenbuch_t3', classes: ['arkanistin'],
    fixedAffixes: ['afx_eile'],
    lore: 'Die letzte Seite verweist auf die erste. Wer zu Ende liest, beginnt von vorn.',
  },
  'Zeitschleife',
  'Kritische Treffer verkürzen alle laufenden Abklingzeiten um 1 s (1 s interne Abklingzeit). Gewirkte Fähigkeiten geben dir mit 15 % Chance 10 % deiner Ressource zurück.',
  {
    triggers: [
      trig('kodex_rewind', 'onCrit', [{ op: 'cooldown', seconds: 1 }], { icd: 1 }),
      trig('kodex_refund', 'onCast', [{ op: 'resource', pct: 0.1, target: 'self' }, { op: 'vfx', fx: 'fx_arcane_spark', at: 'self' }], { chance: 0.15 }),
    ],
  },
);

unique(
  {
    id: 'gewitterrute', name: 'Gewitterrute', base: 'base_zauberstab_t2', classes: ['arkanistin'],
    fixedAffixes: ['afx_knisternd'],
    lore: 'Sie zieht Blitze an. Auch bei klarem Himmel. Auch unter der Erde.',
  },
  'Kettenentladung',
  'Kritische Treffer entladen einen Kettenblitz (60 % Waffenschaden), der auf bis zu 4 weitere Gegner überspringt und sie schockt. Geschockte Gegner laden deine Ultimate schneller auf.',
  {
    triggers: [
      trig('gewitterrute_chain', 'onCrit', [
        { op: 'damage', coeff: 0.6, dtype: 'lightning', target: 'target', chains: 4, tags: ['spell'], vfx: 'fx_chain_lightning' },
        { op: 'status', status: 'shock', target: 'target' },
      ], { icd: 0.6 }),
      trig('gewitterrute_charge', 'onHit', [{ op: 'ultCharge', amount: 0.6, target: 'self' }], { cond: { targetStatus: 'shock' }, icd: 0.5 }),
    ],
  },
);

// ── Schatten ─────────────────────────────────────────────────────────────────

unique(
  {
    id: 'nachtfluesterer', name: 'Nachtflüsterer', base: 'base_dolche_t3', classes: ['schatten'],
    fixedAffixes: ['afx_meuchlers'],
    lore: 'Man sagt, die Klingen flüstern den Namen des nächsten Opfers. Man sagt es leise.',
  },
  'Aus dem Nichts',
  'Ausweichen hüllt dich 1,5 s in Schatten (Tarnung). Treffer aus der Tarnung verursachen zusätzlich 150 % Waffenschaden als Schattenschaden und markieren das Ziel.',
  {
    triggers: [
      trig('nachtfluesterer_cloak', 'onDash', [{ op: 'status', status: 'stealth', duration: 1.5, target: 'self' }]),
      trig('nachtfluesterer_ambush', 'onHit', [
        { op: 'damage', coeff: 1.5, dtype: 'shadow', target: 'target', tags: ['melee'], vfx: 'fx_shadow_strike' },
        { op: 'status', status: 'mark', target: 'target' },
      ], { cond: { selfStatus: 'stealth' }, icd: 1 }),
    ],
  },
);

unique(
  {
    id: 'zwillingsmonde', name: 'Zwillingsmonde', base: 'base_katanas_t3', classes: ['schatten'],
    fixedAffixes: ['afx_grausam'],
    lore: 'Eine Klinge für den Mond, der fiel. Eine für den, der noch fallen wird.',
  },
  'Offene Wunden',
  'Kritische Treffer lassen Gegner bluten. Jeder dritte Treffer gegen blutende Gegner löst einen Nachschnitt aus (80 % Waffenschaden) und gewährt 5 Fokus.',
  {
    triggers: [
      trig('zwillingsmonde_bleed', 'onCrit', [{ op: 'status', status: 'bleed', stacks: 1, target: 'target' }]),
      trig('zwillingsmonde_echo', 'onHit', [
        { op: 'damage', coeff: 0.8, dtype: 'physical', target: 'target', tags: ['melee'], vfx: 'fx_slash_echo' },
        { op: 'resource', amount: 5, target: 'self' },
      ], { cond: { targetStatus: 'bleed', everyNth: 3 } }),
    ],
  },
);

unique(
  {
    id: 'sturmbote', name: 'Sturmbote', base: 'base_armbrust_t3', classes: ['schatten'],
    fixedAffixes: ['afx_zielsicher'],
    lore: 'Der erste Bolzen ist eine Warnung. Die nächsten sechs sind keine.',
  },
  'Bolzenhagel',
  'Grundangriffe feuern ein zusätzliches Projektil. Jeder fünfte Grundangriffstreffer entfesselt einen Ring aus 8 Bolzensplittern (je 45 % Waffenschaden).',
  {
    stats: [add('projCount', 1)],
    triggers: [
      trig('sturmbote_ring', 'onBasicHit', [{ op: 'projectile', proj: 'item_bolt_shard', count: 8, coeff: 0.45, dtype: 'physical', aim: 'ring', tags: ['ranged', 'projectile'] }], { cond: { everyNth: 5 } }),
    ],
  },
);

unique(
  {
    id: 'giftzahn', name: 'Giftzahn', base: 'base_dolche_t2', classes: ['schatten'],
    fixedAffixes: ['afx_giftig'],
    lore: 'Aus dem Fang einer Schlange, die noch lebt und ihn zurückwill.',
  },
  'Ansteckung',
  'Grundangriffe vergiften. Stirbt ein vergifteter Gegner, platzt er in einer Fäulniswolke und überträgt 2 Giftstapel auf Gegner im Umkreis von 4 m.',
  {
    stats: [add('dmg_poison', 0.15)],
    triggers: [
      trig('giftzahn_coat', 'onBasicHit', [{ op: 'status', status: 'poison', stacks: 1, target: 'target' }]),
      trig('giftzahn_spread', 'onKill', [
        { op: 'status', status: 'poison', stacks: 2, target: 'aoeTarget', radius: 4 },
        { op: 'zone', zone: 'item_poison_cloud', at: 'target', duration: 4 },
      ], { cond: { targetStatus: 'poison' } }),
    ],
  },
);

// ── Druidin ──────────────────────────────────────────────────────────────────

unique(
  {
    id: 'herz_des_hains', name: 'Herz des Hains', base: 'base_naturstab_t3', classes: ['druidin'],
    fixedAffixes: ['afx_hains'],
    lore: 'Der Hain schenkt Leben. Wem er es nimmt, entscheidet er selbst.',
  },
  'Blühende Dornen',
  'Deine Heilungen lassen am geheilten Ziel Dornen erblühen: Gegner im Umkreis von 4 m erleiden 70 % Waffenschaden als Naturschaden und werden 1 s verwurzelt (0,8 s interne Abklingzeit).',
  {
    stats: [add('healPower', 0.12)],
    triggers: [
      trig('herz_des_hains_bloom', 'onHeal', [
        { op: 'damage', coeff: 0.7, dtype: 'nature', target: 'aoeTarget', radius: 4, tags: ['aoe', 'spell'], vfx: 'fx_thorn_bloom' },
        { op: 'status', status: 'root', duration: 1, target: 'aoeTarget', radius: 4 },
      ], { icd: 0.8 }),
    ],
  },
);

unique(
  {
    id: 'mondernte', name: 'Mondernte', base: 'base_sichel_t3', classes: ['druidin'],
    fixedAffixes: ['afx_zersetzend'],
    lore: 'Geerntet wird bei Nacht. Gesät wird mit dem, was übrig bleibt.',
  },
  'Kreislauf',
  'Kills heilen den Verbündeten mit dem niedrigsten Leben um 4 % und gewähren ihm Regeneration. Jeder Statuseffekt, den du verursachst, gibt dir 3 Essenz.',
  {
    stats: [add('dmgDot', 0.15)],
    triggers: [
      trig('mondernte_harvest', 'onKill', [
        { op: 'heal', pctMaxHp: 0.04, target: 'lowestAlly' },
        { op: 'status', status: 'regen', duration: 4, target: 'lowestAlly' },
      ], { icd: 0.5 }),
      trig('mondernte_essence', 'onStatusApplied', [{ op: 'resource', amount: 3, target: 'self' }], { icd: 0.3 }),
    ],
  },
);

unique(
  {
    id: 'rosenkoenigin', name: 'Rosenkönigin', base: 'base_dornenzepter_t3', classes: ['druidin'],
    fixedAffixes: ['afx_wuchernd'],
    lore: 'Sie regierte einen Garten. Niemand, der ihn betrat, hat ihn je verlassen.',
  },
  'Hofstaat aus Dornen',
  'Erleidest du Schaden, wächst neben dir eine Dornenranke (6 s Abklingzeit). Deine Diener verwurzeln getroffene Gegner mit 20 % Chance. Du reflektierst Dornenschaden.',
  {
    stats: [add('thorns', 12), add('minionDamage', 0.15)],
    triggers: [
      trig('rosenkoenigin_vine', 'onDamaged', [{ op: 'summon', summon: 'summon_dornenranke', count: 1, duration: 10, at: 'self' }], { icd: 6 }),
    ],
    flags: ['minions_root_on_hit'],
  },
);

unique(
  {
    id: 'rudelruf', name: 'Rudelruf', base: 'base_naturstab_t2', classes: ['druidin'], region: 'fluesterwald',
    fixedAffixes: ['afx_gebieterisch'],
    lore: 'Im Flüsterwald antwortet immer etwas. Mit diesem Stab antwortet es dir.',
  },
  'Leitwolf',
  'Du kannst einen zusätzlichen Diener führen. Beschwörst du einen Diener, erhalten beide Spieler 5 s lang Hast. Stirbt ein Diener, heilt er dich um 5 %.',
  {
    stats: [add('minionCount', 1)],
    triggers: [
      trig('rudelruf_howl', 'onSummon', [{ op: 'status', status: 'haste', duration: 5, target: 'allies' }], { icd: 8 }),
      trig('rudelruf_bond', 'onMinionDeath', [{ op: 'heal', pctMaxHp: 0.05, target: 'self' }]),
    ],
  },
);

// ── Paladin ──────────────────────────────────────────────────────────────────

unique(
  {
    id: 'morgenroete', name: 'Morgenröte', base: 'base_hammer_t3', classes: ['paladin'],
    fixedAffixes: ['afx_geweiht'],
    lore: 'Er glüht in dem Rot, das der Himmel vergessen hat.',
  },
  'Erster Strahl',
  'Jeder fünfte Treffer entfesselt eine Lichtwelle: 130 % Waffenschaden als Lichtschaden im Umkreis von 4 m, und beide Spieler werden um 3 % ihres Lebens geheilt.',
  {
    triggers: [
      trig('morgenroete_wave', 'onHit', [
        { op: 'damage', coeff: 1.3, dtype: 'holy', target: 'aoeTarget', radius: 4, tags: ['aoe', 'melee'], vfx: 'fx_light_wave' },
        { op: 'heal', pctMaxHp: 0.03, target: 'allies' },
      ], { cond: { everyNth: 5 } }),
    ],
  },
);

unique(
  {
    id: 'aegis_der_zuflucht', name: 'Ägis der Letzten Zuflucht', base: 'base_schwert_schild_t3', classes: ['paladin'],
    fixedAffixes: ['afx_kreuzfahrers'],
    lore: 'Der Schild, hinter dem die Zuflucht gegründet wurde. Er hat seitdem keinen Schritt zurück gemacht.',
  },
  'Unverrückbar',
  'Blockst du einen Treffer vollständig mit einem Schild, erleiden Gegner im Umkreis von 3,5 m 100 % Waffenschaden als Lichtschaden und werden geschwächt. Bricht dein Schild, wirst du 1,5 s unverwundbar (30 s Abklingzeit).',
  {
    stats: [add('shieldPower', 0.2)],
    triggers: [
      trig('aegis_riposte', 'onBlock', [
        { op: 'damage', coeff: 1, dtype: 'holy', target: 'aoeSelf', radius: 3.5, tags: ['aoe'], vfx: 'fx_holy_burst' },
        { op: 'status', status: 'weaken', duration: 4, target: 'aoeSelf', radius: 3.5 },
      ], { icd: 1.5 }),
      trig('aegis_last_stand', 'onShieldBreak', [{ op: 'status', status: 'invulnerable', duration: 1.5, target: 'self' }], { icd: 30 }),
    ],
  },
);

unique(
  {
    id: 'suehnestern', name: 'Sühnestern', base: 'base_morgenstern_t3', classes: ['paladin'],
    fixedAffixes: ['afx_schlaechters'],
    lore: 'Jede Wunde, die sein Träger empfängt, wird gewissenhaft verzinst.',
  },
  'Vergeltung',
  'Erlittene Treffer gewähren 8 s lang „Vergeltung“ (+5 % Schaden, bis zu 6-fach). Erleidest du unter 50 % Leben Schaden, blendet eine Lichtexplosion Gegner im Umkreis von 4 m und verursacht 150 % Waffenschaden als Lichtschaden (8 s Abklingzeit).',
  {
    stats: [add('thorns', 10)],
    triggers: [
      trig('suehnestern_wrath', 'onDamaged', [
        { op: 'buff', id: 'suehnestern_vergeltung', name: 'Vergeltung', stats: [add('power', 0.05)], duration: 8, maxStacks: 6, target: 'self', icon: 'morningstar:holy' },
      ], { icd: 0.5 }),
      trig('suehnestern_judgement', 'onDamaged', [
        { op: 'damage', coeff: 1.5, dtype: 'holy', target: 'aoeSelf', radius: 4, tags: ['aoe'], vfx: 'fx_holy_burst' },
        { op: 'status', status: 'blind', duration: 3, target: 'aoeSelf', radius: 4 },
      ], { cond: { hpBelow: 0.5 }, icd: 8 }),
    ],
  },
);

unique(
  {
    id: 'lichtbringer', name: 'Lichtbringer', base: 'base_hammer_t2', classes: ['paladin'],
    fixedAffixes: ['afx_entfesselung'],
    lore: 'Sein Träger geht voran. Das ist der ganze Zauber.',
  },
  'Fanal',
  'Setzt du deine Ultimate ein, werden beide Spieler gesegnet und um 15 % ihres Lebens geheilt. Kritische Treffer laden deine Ultimate zusätzlich auf.',
  {
    stats: [add('ultCharge', 0.1)],
    triggers: [
      trig('lichtbringer_beacon', 'onUltimate', [
        { op: 'status', status: 'blessed', duration: 8, target: 'allies' },
        { op: 'heal', pctMaxHp: 0.15, target: 'allies', vfx: 'fx_holy_heal' },
      ]),
      trig('lichtbringer_zeal', 'onCrit', [{ op: 'ultCharge', amount: 1.5, target: 'self' }], { icd: 1 }),
    ],
  },
);

// ── Nekromant ────────────────────────────────────────────────────────────────

unique(
  {
    id: 'stiller_schnitter', name: 'Der Stille Schnitter', base: 'base_knochensense_t3', classes: ['nekromant'],
    fixedAffixes: ['afx_vampirisch'],
    lore: 'Er spricht nicht. Er zählt nur.',
  },
  'Letzte Ernte',
  'Kills beschwören 8 s lang einen Geist (4 s Abklingzeit). Treffer gegen Nicht-Boss-Gegner unter 15 % Leben richten sie hin.',
  {
    triggers: [
      trig('schnitter_ghost', 'onKill', [{ op: 'summon', summon: 'summon_geist', count: 1, duration: 8, at: 'target' }], { icd: 4 }),
      trig('schnitter_execute', 'onHit', [{ op: 'damage', pctTargetMaxHp: 0.2, dtype: 'soul', target: 'target', canCrit: false, tags: ['execute'], vfx: 'fx_reap' }], { cond: { targetHpBelow: 0.15, targetIsBoss: false } }),
    ],
  },
);

unique(
  {
    id: 'chor_der_toten', name: 'Chor der Toten', base: 'base_seelenstab_t3', classes: ['nekromant'],
    fixedAffixes: ['afx_beschwoerers'],
    lore: 'Jede Stimme darin gehörte einmal jemandem. Jetzt gehören sie dir.',
  },
  'Vielstimmig',
  'Deine Diener erben deine Treffer-Effekte: Ihre Angriffe lösen deine „Bei Treffer“-Auslöser aus. Stirbt ein Diener, explodiert er (80 % Waffenschaden als Schattenschaden, 3 m). +1 maximaler Diener.',
  {
    stats: [add('minionCount', 1)],
    triggers: [
      trig('chor_requiem', 'onMinionDeath', [{ op: 'damage', coeff: 0.8, dtype: 'shadow', target: 'aoeTarget', radius: 3, tags: ['aoe', 'explosive'], vfx: 'fx_shadow_burst' }]),
    ],
    flags: ['minions_inherit_onhit'],
  },
);

unique(
  {
    id: 'buch_der_tausend_namen', name: 'Buch der tausend Namen', base: 'base_ritualbuch_t3', classes: ['nekromant'],
    fixedAffixes: ['afx_qual'],
    lore: 'Wer darin steht, schuldet etwas. Es stehen alle darin.',
  },
  'Schuldschein',
  'Verfluchst du einen Gegner, wird er zusätzlich geschwächt und von Seelenfäule befallen. Stirbt ein verfluchter Gegner, springt der Fluch auf Gegner im Umkreis von 5 m über.',
  {
    triggers: [
      trig('namen_debt', 'onStatusApplied', [
        { op: 'status', status: 'weaken', target: 'target' },
        { op: 'status', status: 'soulrot', stacks: 1, target: 'target' },
      ], { cond: { status: 'curse' } }),
      trig('namen_inherit', 'onKill', [{ op: 'status', status: 'curse', target: 'aoeTarget', radius: 5 }], { cond: { targetStatus: 'curse' } }),
    ],
  },
);

unique(
  {
    id: 'seelenfessel', name: 'Seelenfessel', base: 'base_seelenstab_t2', classes: ['nekromant'],
    fixedAffixes: ['afx_seelengebunden'],
    lore: 'Zwei Enden. Eines hältst du. Das andere hält dich.',
  },
  'Gebundene Seelen',
  'Fähigkeitstreffer erzeugen 1 Seelenenergie (1 s Abklingzeit). Ist dein Partner näher als 8 m, erhaltet ihr beide alle 3 s „Seelenfessel“ (+8 % Seelenschaden und +5 % Schaden, 4 s).',
  {
    stats: [add('dmg_soul', 0.15)],
    triggers: [
      trig('seelenfessel_siphon', 'onSkillHit', [{ op: 'soulEnergy', amount: 1 }], { icd: 1 }),
      trig('seelenfessel_link', 'onInterval', [
        { op: 'buff', id: 'seelenfessel_band', name: 'Seelenfessel', stats: [add('dmg_soul', 0.08), add('power', 0.05)], duration: 4, target: 'allies', icon: 'link:soul' },
      ], { interval: 3, cond: { partnerWithin: 8 } }),
    ],
  },
);
