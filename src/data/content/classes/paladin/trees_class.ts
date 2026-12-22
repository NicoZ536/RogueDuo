/**
 * 'paladin_class' — general class tree (node prefix `pac_`, 29 nodes, 53 ranks).
 *
 * Lanes: left (x 0–2) holy offence / Lichtlanze, middle (x 3–5) Glaube & Inbrunst / Richtspruch / Vergeltungsschlag,
 * right (x 6–8) shields & toughness. Two exclusive choices: the dash form (tier 2) and the oath (tier 5).
 */
import type { TalentNode, TalentTreeDef } from '../../../types';
import { PALADIN_COLOR, add, aflag, ck, inc, more, node, pmod, rk, tree, trig } from './helpers';

/** Points that must be spent in the tree before a node of tier y becomes available. */
const TIERS = [0, 2, 5, 8, 12, 16, 20, 25, 30] as const;

const nodes: TalentNode[] = [
  // ── Tier 0 ────────────────────────────────────────────────────────────────
  node('pac_eidschwur', 'Eidschwur', 'passive', 3, [4, 0], 'seal:holy', 'Erhöht deine maximalen LP um {v} % und deinen Heiligschaden um {v2} %.', {
    v: { v: rk(2, 3), v2: rk(2, 3) },
    perRank: { stats: [inc('maxHp', 0.02), add('dmg_holy', 0.02)] },
  }),

  // ── Tier 1 ────────────────────────────────────────────────────────────────
  node(
    'pac_gerechter_zorn',
    'Gerechter Zorn',
    'passive',
    3,
    [1, 1],
    'slash:holy',
    'Grundangriffe verursachen {v} % mehr Schaden. Jeder 4. Grundangriffstreffer entfesselt eine Lichtwelle, die Gegnern im Umkreis von 2,2 m um das Ziel {v2} % Waffenschaden als Heiligschaden zufügt.',
    {
      requires: ['pac_eidschwur'],
      v: { v: rk(4, 3), v2: ck(40, 3) },
      perRank: { stats: [add('dmgBasic', 0.04)] },
      atRank1: {
        triggers: [
          trig(
            'pac_gerechter_zorn',
            'onBasicHit',
            [{ op: 'damage', coeff: 0.4, dtype: 'holy', target: 'aoeTarget', radius: 2.2, tags: ['holy', 'aoe'], vfx: 'nova_holy_small' }],
            { cond: { everyNth: 4 } },
          ),
        ],
      },
    },
  ),
  node(
    'pac_glaubenskraft',
    'Glaubenskraft',
    'passive',
    3,
    [4, 1],
    'faith:holy',
    'Treffer mit Grundangriffen und Fähigkeiten gewähren {v} zusätzlichen Glauben.',
    { requires: ['pac_eidschwur'], v: { v: rk(0.5, 3) }, perRank: { stats: [add('resourceOnHit', 0.5)] } },
  ),
  node('pac_schildhand', 'Schildhand', 'passive', 3, [7, 1], 'armor_up:holy', 'Erhöht deine Rüstung um {v} % und die Stärke deiner Schilde um {v2} %.', {
    requires: ['pac_eidschwur'],
    v: { v: rk(5, 3), v2: rk(4, 3) },
    perRank: { stats: [inc('armor', 0.05), add('shieldPower', 0.04)] },
  }),

  // ── Tier 2 ────────────────────────────────────────────────────────────────
  node(
    'pac_dash_rammbock',
    'Rammbock',
    'branch',
    1,
    [0, 2],
    'smash:physical',
    'Schildansturm wird zum Rammbock: Er verursacht {v} % mehr Schaden, betäubt getroffene Gegner {v2} s lang und stoppt am ersten Elitegegner oder Boss, statt ihn zu durchqueren. Schließt Lichtschritt aus.',
    {
      requires: ['pac_gerechter_zorn'],
      exclusiveGroup: 'pac_dash',
      previewAbility: 'pa_dash',
      v: { v: [100], v2: [0.6] },
      atRank1: { abilityMods: [aflag('pa_dash', 'rammbock'), pmod('pa_dash', 'coeff', 'inc', 1), pmod('pa_dash', 'stunDuration', 'add', 0.6)] },
    },
  ),
  node(
    'pac_dash_lichtschritt',
    'Lichtschritt',
    'branch',
    1,
    [2, 2],
    'teleport:holy',
    'Schildansturm wird zum Lichtschritt: Du teleportierst dich ans Ziel, ohne Schaden zu verursachen, erhältst {v} zusätzliche Aufladung und hinterlässt am Startpunkt {v2} s lang Geweihten Boden, der Verbündete heilt und Gegnern schadet. Schließt Rammbock aus.',
    {
      requires: ['pac_gerechter_zorn'],
      exclusiveGroup: 'pac_dash',
      previewAbility: 'pa_dash',
      v: { v: [1], v2: [3] },
      atRank1: {
        abilityMods: [aflag('pa_dash', 'lichtschritt'), pmod('pa_dash', 'charges', 'add', 1)],
        triggers: [trig('pac_dash_lichtschritt', 'onDash', [{ op: 'zone', zone: 'pa_geweihter_boden', at: 'self', duration: 3 }])],
      },
    },
  ),
  node(
    'pac_richtspruch',
    'Richtspruch',
    'active',
    1,
    [4, 2],
    'taunt:holy',
    'Schaltet die Fähigkeit Richtspruch frei: Heiligschaden im Umkreis des Ziels, markiert Gegner und zwingt sie, dich anzugreifen.',
    { requires: ['pac_glaubenskraft'], requiredLevel: 4, previewAbility: 'pa_richtspruch', atRank1: { grantAbilities: ['pa_richtspruch'] } },
  ),
  node(
    'pac_unbeugsam',
    'Unbeugsam',
    'passive',
    2,
    [7, 2],
    'armor:holy',
    'Du erleidest {v} % weniger Schaden. Wirst du unter 50 % LP getroffen, bist du {v2} s lang gefestigt (höchstens alle 10 s).',
    {
      requires: ['pac_schildhand'],
      v: { v: rk(2, 2), v2: ck(3, 2) },
      perRank: { stats: [more('damageTaken', -0.02)] },
      atRank1: {
        triggers: [trig('pac_unbeugsam', 'onDamaged', [{ op: 'status', status: 'fortify', duration: 3, target: 'self' }], { cond: { hpBelow: 0.5 }, icd: 10 })],
      },
    },
  ),

  // ── Tier 3 ────────────────────────────────────────────────────────────────
  node('pac_lanzenmeister', 'Lanzenmeister', 'mod', 3, [1, 3], 'light_ray:holy', 'Lichtlanze: Abklingzeit −{v} %, Reichweite +{v2} m.', {
    requires: ['pac_gerechter_zorn'],
    previewAbility: 'pa_lichtlanze',
    v: { v: rk(6, 3), v2: rk(1, 3) },
    perRank: { abilityMods: [pmod('pa_lichtlanze', 'cooldown', 'inc', -0.06), pmod('pa_lichtlanze', 'range', 'add', 1)] },
  }),
  node(
    'pac_lodernde_inbrunst',
    'Lodernde Inbrunst',
    'mechanic',
    1,
    [3, 3],
    'flame:holy',
    'Solange du inbrünstig bist (Glaube ab 50 %), sind dein Angriffstempo um {v} % und dein Bewegungstempo um {v2} % erhöht.',
    {
      requires: ['pac_glaubenskraft'],
      v: { v: [8], v2: [5] },
      atRank1: {
        triggers: [
          trig(
            'pac_lodernde_inbrunst',
            'onInterval',
            [{ op: 'buff', id: 'pac_lodernde_inbrunst', name: 'Lodernde Inbrunst', stats: [add('attackSpeed', 0.08), add('moveSpeed', 0.05)], duration: 1.5, target: 'self', icon: 'flame:holy' }],
            { interval: 1, cond: { resourceAbove: 0.5 } },
          ),
        ],
      },
    },
  ),
  node(
    'pac_kettenurteil',
    'Kettenurteil',
    'mod',
    1,
    [5, 3],
    'chain:holy',
    'Richtspruch: Radius +{v} m, Markierung +{v2} s. Stirbt ein markierter Gegner, springt die Markierung auf den nächsten Feind über.',
    {
      requires: ['pac_richtspruch'],
      previewAbility: 'pa_richtspruch',
      v: { v: [2], v2: [2] },
      atRank1: {
        abilityMods: [pmod('pa_richtspruch', 'radius', 'add', 2), pmod('pa_richtspruch', 'markDuration', 'add', 2), aflag('pa_richtspruch', 'kettenurteil')],
      },
    },
  ),
  node('pac_schildmeister', 'Schildmeister', 'mod', 3, [7, 3], 'shield:holy', 'Heiliger Schild: Abklingzeit −{v} %, Lichtstoß beim Brechen +{v2} % Schaden.', {
    requires: ['pac_schildhand'],
    previewAbility: 'pa_heiliger_schild',
    v: { v: rk(6, 3), v2: rk(15, 3) },
    perRank: { abilityMods: [pmod('pa_heiliger_schild', 'cooldown', 'inc', -0.06), pmod('pa_heiliger_schild', 'burstCoeff', 'inc', 0.15)] },
  }),

  // ── Tier 4 ────────────────────────────────────────────────────────────────
  node(
    'pac_lichtfunken',
    'Lichtfunken',
    'passive',
    2,
    [0, 4],
    'star:holy',
    'Heiligschaden +{v} %. Treffer mit heiligen Fähigkeiten schleudern mit 25 % Chance einen zielsuchenden Lichtfunken auf den nächsten Gegner ({v2} % Waffenschaden, höchstens alle 0,5 s).',
    {
      requires: ['pac_lanzenmeister'],
      v: { v: rk(2, 2), v2: ck(35, 2) },
      perRank: { stats: [add('dmg_holy', 0.02)] },
      atRank1: {
        triggers: [
          trig('pac_lichtfunken', 'onSkillHit', [{ op: 'projectile', proj: 'pa_lichtfunke', count: 1, coeff: 0.35, dtype: 'holy', aim: 'nearest', tags: ['holy', 'projectile'] }], {
            cond: { dtype: 'holy' },
            chance: 0.25,
            icd: 0.5,
          }),
        ],
      },
    },
  ),
  node(
    'pac_gewitterlanze',
    'Gewitterlanze',
    'mod',
    1,
    [1, 4],
    'bolt:lightning',
    'Lichtlanze wird zur Blitzfähigkeit: Alle ihre Formen verursachen Blitzschaden statt Heiligschaden und schocken getroffene Gegner mit {v} % Wahrscheinlichkeit. Ihre Heilung und die Göttliche Nova bleiben erhalten.',
    {
      requires: ['pac_lanzenmeister'],
      previewAbility: 'pa_lichtlanze',
      v: { v: [40] },
      atRank1: {
        abilityMods: [aflag('pa_lichtlanze', 'dtype:lightning'), aflag('pa_lichtlanze', 'tag:lightning'), pmod('pa_lichtlanze', 'st_shock', 'add', 0.4)],
      },
    },
  ),
  node(
    'pac_heilende_hand',
    'Heilende Hand',
    'passive',
    2,
    [2, 4],
    'hand:holy',
    'Du erhältst {v} % Lebensraub. Jeder 5. Grundangriffstreffer heilt den am schwersten verwundeten Verbündeten um {v2} % seiner maximalen LP.',
    {
      requires: ['pac_lanzenmeister'],
      v: { v: rk(1, 2), v2: ck(2, 2) },
      perRank: { stats: [add('lifesteal', 0.01)] },
      atRank1: {
        triggers: [trig('pac_heilende_hand', 'onBasicHit', [{ op: 'heal', pctMaxHp: 0.02, target: 'lowestAlly', vfx: 'heal_holy_small' }], { cond: { everyNth: 5 } })],
      },
    },
  ),
  node(
    'pac_gegenschlag',
    'Gegenschlag',
    'mod',
    3,
    [4, 4],
    'smash:holy',
    'Vergeltungsschlag: Schaden +{v} %. Das Zeitfenster für den garantierten kritischen Konter verlängert sich um {v2} s.',
    {
      requires: ['pac_lodernde_inbrunst', 'pac_kettenurteil'],
      requiresAny: true,
      previewAbility: 'pa_vergeltungsschlag',
      v: { v: rk(6, 3), v2: rk(0.2, 3) },
      perRank: { abilityMods: [pmod('pa_vergeltungsschlag', 'coeff', 'inc', 0.06), pmod('pa_vergeltungsschlag', 'counterWindow', 'add', 0.2)] },
    },
  ),
  node(
    'pac_waechtereid',
    'Wächtereid',
    'coop',
    1,
    [6, 4],
    'duo:holy',
    'Solange dein Partner höchstens 6 m entfernt ist, erleidet er {v} % weniger Schaden und deine Rüstung ist um {v2} % erhöht.',
    {
      requires: ['pac_unbeugsam', 'pac_schildmeister'],
      requiresAny: true,
      v: { v: [6], v2: [10] },
      atRank1: {
        triggers: [
          trig(
            'pac_waechtereid',
            'onInterval',
            [
              { op: 'buff', id: 'pac_waechtereid_partner', name: 'Wächtereid', stats: [more('damageTaken', -0.06)], duration: 1.5, target: 'partner', icon: 'duo:holy' },
              { op: 'buff', id: 'pac_waechtereid_self', name: 'Wächtereid', stats: [inc('armor', 0.1)], duration: 1.5, target: 'self', icon: 'duo:holy' },
            ],
            { interval: 1, cond: { partnerWithin: 6 } },
          ),
        ],
      },
    },
  ),
  node(
    'pac_schildbrecher',
    'Berstendes Licht',
    'passive',
    2,
    [8, 4],
    'explosion:holy',
    'Schildstärke +{v} %. Bricht dein Schild, erhältst du {v2} Glaube und Gegner im Umkreis von 3 m erleiden {v3} % Waffenschaden als Heiligschaden (höchstens alle 4 s).',
    {
      requires: ['pac_schildmeister'],
      v: { v: rk(4, 2), v2: ck(10, 2), v3: ck(50, 2) },
      perRank: { stats: [add('shieldPower', 0.04)] },
      atRank1: {
        triggers: [
          trig(
            'pac_schildbrecher',
            'onShieldBreak',
            [
              { op: 'resource', amount: 10, target: 'self' },
              { op: 'damage', coeff: 0.5, dtype: 'holy', target: 'aoeSelf', radius: 3, tags: ['holy', 'aoe'], vfx: 'burst_holy' },
            ],
            { icd: 4 },
          ),
        ],
      },
    },
  ),

  // ── Tier 5 ────────────────────────────────────────────────────────────────
  node(
    'pac_blendendes_licht',
    'Blendendes Licht',
    'passive',
    1,
    [1, 5],
    'eye:holy',
    'Kritische Treffer mit Heiligschaden blenden das Ziel {v} s lang (höchstens alle 3 s).',
    {
      requires: ['pac_lichtfunken', 'pac_heilende_hand'],
      requiresAny: true,
      v: { v: [2] },
      atRank1: {
        triggers: [trig('pac_blendendes_licht', 'onCrit', [{ op: 'status', status: 'blind', duration: 2, target: 'target' }], { cond: { dtype: 'holy' }, icd: 3 })],
      },
    },
  ),
  node(
    'pac_eid_des_richters',
    'Eid des Richters',
    'branch',
    1,
    [3, 5],
    'crit:holy',
    'Du verursachst {v} % mehr Schaden. Inbrünstige Grundangriffe verursachen weitere {v2} % Waffenschaden als Heiligschaden, und kritische Treffer gewähren {v3} Glaube (höchstens einmal pro Sekunde). Schließt den Eid des Hüters aus.',
    {
      requires: ['pac_gegenschlag'],
      exclusiveGroup: 'pac_eid',
      v: { v: [8], v2: [15], v3: [3] },
      atRank1: {
        stats: [add('power', 0.08)],
        triggers: [
          trig(
            'pac_eid_des_richters_smite',
            'onBasicHit',
            [{ op: 'damage', coeff: 0.15, dtype: 'holy', target: 'target', tags: ['holy', 'fervor'], canCrit: false, vfx: 'hit_holy_small' }],
            { cond: { resourceAbove: 0.5 } },
          ),
          trig('pac_eid_des_richters_faith', 'onCrit', [{ op: 'resource', amount: 3, target: 'self' }], { icd: 1 }),
        ],
      },
    },
  ),
  node(
    'pac_eid_des_hueters',
    'Eid des Hüters',
    'branch',
    1,
    [5, 5],
    'halo:holy',
    'Solange du inbrünstig bist, erleidest du {v} % weniger Schaden, und inbrünstige Grundangriffe gewähren dem am schwersten verwundeten Verbündeten einen Schild in Höhe von {v2} % seiner maximalen LP (4 s, einmal pro Sekunde). Schließt den Eid des Richters aus.',
    {
      requires: ['pac_gegenschlag'],
      exclusiveGroup: 'pac_eid',
      v: { v: [8], v2: [2] },
      atRank1: {
        triggers: [
          trig(
            'pac_eid_des_hueters_guard',
            'onInterval',
            [{ op: 'buff', id: 'pac_eid_des_hueters', name: 'Eid des Hüters', stats: [more('damageTaken', -0.08)], duration: 1.5, target: 'self', icon: 'halo:holy' }],
            { interval: 1, cond: { resourceAbove: 0.5 } },
          ),
          trig('pac_eid_des_hueters_shield', 'onBasicHit', [{ op: 'shield', pctMaxHp: 0.02, duration: 4, target: 'lowestAlly' }], {
            cond: { resourceAbove: 0.5 },
            icd: 1,
          }),
        ],
      },
    },
  ),
  node('pac_fels', 'Fels in der Brandung', 'passive', 3, [7, 5], 'rock:holy', 'Erhöht deine maximalen LP um {v} % und deine LP-Regeneration um {v2} pro Sekunde.', {
    requires: ['pac_waechtereid', 'pac_schildbrecher'],
    requiresAny: true,
    v: { v: rk(3, 3), v2: rk(1.5, 3) },
    perRank: { stats: [inc('maxHp', 0.03), add('hpRegen', 1.5)] },
  }),

  // ── Tier 6 ────────────────────────────────────────────────────────────────
  node(
    'pac_seelenlicht',
    'Seelenlicht',
    'synergy',
    1,
    [1, 6],
    'link:soul',
    'Löst du mit deinem Partner eine Synergie aus, werden beide Spieler um {v} % ihrer maximalen LP geheilt und du erhältst {v2} Glaube (höchstens alle 3 s).',
    {
      requires: ['pac_blendendes_licht'],
      v: { v: [5], v2: [15] },
      atRank1: {
        triggers: [
          trig(
            'pac_seelenlicht',
            'onSynergy',
            [
              { op: 'heal', pctMaxHp: 0.05, target: 'allies', vfx: 'heal_holy' },
              { op: 'resource', amount: 15, target: 'self' },
            ],
            { icd: 3 },
          ),
        ],
      },
    },
  ),
  node(
    'pac_glaubenssturm',
    'Glaubenssturm',
    'mechanic',
    1,
    [4, 6],
    'storm:holy',
    'Wirkst du eine Fähigkeit mit mindestens 90 % Glaube, verkürzen sich die laufenden Abklingzeiten deiner Fähigkeiten um {v} % (höchstens alle 6 s).',
    {
      requires: ['pac_eid_des_richters', 'pac_eid_des_hueters'],
      requiresAny: true,
      v: { v: [20] },
      atRank1: { triggers: [trig('pac_glaubenssturm', 'onCast', [{ op: 'cooldown', pct: 0.2 }], { cond: { resourceAbove: 0.9 }, icd: 6 })] },
    },
  ),
  node(
    'pac_schutzengel',
    'Schutzengel',
    'coop',
    1,
    [7, 6],
    'wing:holy',
    'Wird dein Partner kampfunfähig, bist du {v} s lang unaufhaltsam, erhältst einen Schild in Höhe von {v2} % deiner maximalen LP (8 s) und belebst 10 s lang {v3} % schneller wieder.',
    {
      requires: ['pac_fels'],
      v: { v: [4], v2: [20], v3: [50] },
      atRank1: {
        triggers: [
          trig('pac_schutzengel', 'onAllyDowned', [
            { op: 'status', status: 'unstoppable', duration: 4, target: 'self' },
            { op: 'shield', pctMaxHp: 0.2, duration: 8, target: 'self' },
            { op: 'buff', id: 'pac_schutzengel', name: 'Schutzengel', stats: [add('reviveSpeed', 0.5)], duration: 10, target: 'self', icon: 'wing:holy' },
          ]),
        ],
      },
    },
  ),

  // ── Tier 7 ────────────────────────────────────────────────────────────────
  node(
    'pac_segen_der_rueckkehr',
    'Segen der Rückkehr',
    'coop',
    1,
    [2, 7],
    'revive:holy',
    'Nach einer Wiederbelebung (ob du belebst oder belebt wirst) werden beide Spieler um {v} % ihrer maximalen LP geheilt und sind 10 s lang gesegnet; du erhältst {v2} % Ultimate-Aufladung.',
    {
      requires: ['pac_seelenlicht'],
      v: { v: [25], v2: [20] },
      atRank1: {
        triggers: [
          trig('pac_segen_der_rueckkehr', 'onRevive', [
            { op: 'heal', pctMaxHp: 0.25, target: 'allies', vfx: 'heal_holy_big' },
            { op: 'status', status: 'blessed', duration: 10, target: 'allies' },
            { op: 'ultCharge', amount: 20, target: 'self' },
          ]),
        ],
      },
    },
  ),
  node(
    'pac_hingabe',
    'Hingabe',
    'passive',
    3,
    [4, 7],
    'chalice:holy',
    'Deine ultimative Fähigkeit lädt {v} % schneller auf. Setzt du sie ein, wird dein Glaube vollständig aufgefüllt.',
    {
      requires: ['pac_glaubenssturm'],
      v: { v: rk(5, 3) },
      perRank: { stats: [add('ultCharge', 0.05)] },
      atRank1: { triggers: [trig('pac_hingabe', 'onUltimate', [{ op: 'resource', pct: 1, target: 'self' }])] },
    },
  ),
  node(
    'pac_unerschuetterlich',
    'Unerschütterlich',
    'passive',
    3,
    [6, 7],
    'totem:holy',
    'Erhöht deinen Widerstand gegen Kontrolleffekte um {v} % und alle Resistenzen um {v2} %.',
    { requires: ['pac_schutzengel'], v: { v: rk(6, 3), v2: rk(2, 3) }, perRank: { stats: [add('ccResist', 0.06), add('resAll', 0.02)] } },
  ),

  // ── Tier 8 ────────────────────────────────────────────────────────────────
  node(
    'pac_gefaess_des_lichts',
    'Gefäß des Lichts',
    'keystone',
    1,
    [4, 8],
    'eclipse:holy',
    'Du bist dauerhaft inbrünstig: Alle Effekte, die einen Mindestwert an Glaube verlangen, gelten immer als erfüllt. Dafür kosten deine Fähigkeiten {v} % mehr Glaube.',
    {
      requires: ['pac_hingabe'],
      requiredLevel: 30,
      v: { v: [35] },
      atRank1: { flags: ['pa_fervor_always'], abilityMods: [pmod('slot:skill', 'cost', 'inc', 0.35)] },
    },
  ),
];

export const PALADIN_CLASS_TREE: TalentTreeDef = tree(
  {
    id: 'paladin_class',
    name: 'Eid des Paladins',
    desc: 'Allgemeiner Klassenbaum: Glaube und Inbrunst, Grundfähigkeiten, Ausweichschritt und die Wahl deines Eids.',
    kind: 'class',
    color: PALADIN_COLOR,
  },
  TIERS,
  nodes,
);
