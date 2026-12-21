/**
 * 'vn_waechter' — specialisation tree Wächter (node prefix `vnw_`, 20 nodes, 35 ranks).
 * Defence, control and protecting the partner. Skills: Unaufhaltsam, Erderschütterung. Ultimate: Ehernes Bollwerk.
 * Exclusive choices: stance of Unaufhaltsam (Fels in der Brandung / Lebender Rammbock) and quake form
 * (Fesselnde Erde / Berstende Erde).
 * Behaviour flags (src/sim/scripts/vernichter.ts): ability flags `vn_unaufhaltsam:ram`, `vn_kriegsschrei:taunt`; bundle flag `vn_immovable`.
 */
import type { TalentNode, TalentTreeDef } from '../../../types';
import { LEVEL_KEYSTONE, LEVEL_SKILL_1, LEVEL_SKILL_2, LEVEL_ULTIMATE, SPEC_TIERS, add, aflag, ck, inc, more, node, pmod, rk, tree, trig } from './helpers';

const nodes: TalentNode[] = [
  // ── Tier 0 ────────────────────────────────────────────────────────────────
  node('vnw_eisenhaut', 'Eisenhaut', 'passive', 3, [4, 0], 'armor:physical', 'Rüstung +{v} %, maximale LP +{v2} %.', {
    v: { v: rk(6, 3), v2: rk(2, 3) },
    perRank: { stats: [inc('armor', 0.06), inc('maxHp', 0.02)] },
  }),

  // ── Tier 1 ────────────────────────────────────────────────────────────────
  node(
    'vnw_unaufhaltsam',
    'Unaufhaltsam',
    'active',
    1,
    [2, 1],
    'fist:physical',
    'Schaltet die Fähigkeit Unaufhaltsam frei: Du brichst alle Fesseln, wirst immun gegen Kontrolleffekte und erhältst Bollwerk sowie einen Schild.',
    { requires: ['vnw_eisenhaut'], requiredLevel: LEVEL_SKILL_1, previewAbility: 'vn_unaufhaltsam', atRank1: { grantAbilities: ['vn_unaufhaltsam'] } },
  ),
  node(
    'vnw_standfest',
    'Standfest',
    'passive',
    3,
    [6, 1],
    'rock:physical',
    'Kontrolleffekte gegen dich sind {v} % kürzer. Fängt ein Schild einen Treffer vollständig ab, erhältst du {v2} Wut (höchstens alle {v3} s).',
    {
      requires: ['vnw_eisenhaut'],
      v: { v: rk(6, 3), v2: ck(5, 3), v3: ck(0.5, 3) },
      perRank: { stats: [add('ccResist', 0.06)] },
      atRank1: { triggers: [trig('vnw_standfest', 'onBlock', [{ op: 'resource', amount: 5, target: 'self' }], { icd: 0.5 })] },
    },
  ),

  // ── Tier 2 ────────────────────────────────────────────────────────────────
  node('vnw_eiserner_wille', 'Eiserner Wille', 'mod', 3, [1, 2], 'shield:physical', 'Unaufhaltsam: Schild +{v} % der maximalen LP, Abklingzeit −{v2} %.', {
    requires: ['vnw_unaufhaltsam'],
    previewAbility: 'vn_unaufhaltsam',
    v: { v: rk(4, 3), v2: rk(6, 3) },
    perRank: { abilityMods: [pmod('vn_unaufhaltsam', 'shieldPct', 'add', 0.04), pmod('vn_unaufhaltsam', 'cooldown', 'inc', -0.06)] },
  }),
  node(
    'vnw_erderschuetterung',
    'Erderschütterung',
    'active',
    1,
    [4, 2],
    'quake:physical',
    'Schaltet die Fähigkeit Erderschütterung frei: Eine Schockwelle läuft durch den Boden, verlangsamt Gegner und stößt sie zurück.',
    { requires: ['vnw_eisenhaut'], requiredLevel: LEVEL_SKILL_2, previewAbility: 'vn_erderschuetterung', atRank1: { grantAbilities: ['vn_erderschuetterung'] } },
  ),
  node(
    'vnw_gegenwehr',
    'Gegenwehr',
    'passive',
    2,
    [7, 2],
    'thorn:physical',
    'Nahkampfangreifer erleiden {v} % deiner Angriffskraft als Dornenschaden. Solange du Bollwerk hast, beantwortest du jeden erlittenen Treffer mit einem Gegenschlag für {v2} % Angriffskraft (höchstens alle {v3} s).',
    {
      requires: ['vnw_standfest'],
      v: { v: rk(25, 2), v2: ck(80, 2), v3: ck(0.5, 2) },
      perRank: { stats: [add('thorns', 0.25)] },
      atRank1: {
        triggers: [
          trig('vnw_gegenwehr', 'onDamaged', [{ op: 'damage', coeff: 0.8, dtype: 'physical', target: 'target', canCrit: false, vfx: 'hit_physical' }], {
            cond: { selfStatus: 'fortify' },
            icd: 0.5,
          }),
        ],
      },
    },
  ),

  // ── Tier 3 ────────────────────────────────────────────────────────────────
  node(
    'vnw_haltung_fels',
    'Fels in der Brandung',
    'branch',
    1,
    [0, 3],
    'rock:physical',
    'Unaufhaltsam verleiht {v} Stapel Bollwerk statt einem und hält {v2} s länger an, seine Abklingzeit ist aber {v3} s länger. Schließt Lebender Rammbock aus.',
    {
      requires: ['vnw_eiserner_wille'],
      exclusiveGroup: 'vnw_haltung',
      previewAbility: 'vn_unaufhaltsam',
      v: { v: [3], v2: [2], v3: [6] },
      atRank1: {
        abilityMods: [
          pmod('vn_unaufhaltsam', 'self_fortify_stacks', 'add', 3),
          pmod('vn_unaufhaltsam', 'self_unstoppable', 'add', 2),
          pmod('vn_unaufhaltsam', 'cooldown', 'add', 6),
        ],
      },
    },
  ),
  node(
    'vnw_haltung_rammbock',
    'Lebender Rammbock',
    'branch',
    1,
    [2, 3],
    'dash:physical',
    'Unaufhaltsam verleiht {v} s Hast. Solange es wirkt, erleiden Gegner, die du berührst, {v2} % Angriffskraft als Schaden, werden zurückgestoßen und {v3} s betäubt (einmal je Gegner). Der Schild ist dafür {v4} % schwächer. Schließt Fels in der Brandung aus.',
    {
      requires: ['vnw_eiserner_wille'],
      exclusiveGroup: 'vnw_haltung',
      previewAbility: 'vn_unaufhaltsam',
      v: { v: [4], v2: [80], v3: [0.5], v4: [50] },
      atRank1: {
        abilityMods: [
          aflag('vn_unaufhaltsam', 'ram'),
          pmod('vn_unaufhaltsam', 'self_haste', 'add', 4),
          pmod('vn_unaufhaltsam', 'ramCoeff', 'add', 0.8),
          pmod('vn_unaufhaltsam', 'ramStun', 'add', 0.5),
          pmod('vn_unaufhaltsam', 'shieldPct', 'more', -0.5),
        ],
      },
    },
  ),
  node('vnw_bebende_erde', 'Bebende Erde', 'mod', 3, [4, 3], 'quake:physical', 'Erderschütterung: Länge +{v} m, Verlangsamung +{v2} s.', {
    requires: ['vnw_erderschuetterung'],
    previewAbility: 'vn_erderschuetterung',
    v: { v: rk(1, 3), v2: rk(0.5, 3) },
    perRank: {
      abilityMods: [
        pmod('vn_erderschuetterung', 'length', 'add', 1),
        pmod('vn_erderschuetterung', 'range', 'add', 1),
        pmod('vn_erderschuetterung', 'st_slow_dur', 'add', 0.5),
      ],
    },
  }),

  // ── Tier 4 ────────────────────────────────────────────────────────────────
  node(
    'vnw_schutzschwur',
    'Schutzschwur',
    'coop',
    1,
    [1, 4],
    'handshake:physical',
    'Wirkst du Unaufhaltsam, während dein Partner höchstens {v} m entfernt ist, erhält er einen Schild in Höhe von {v2} % seiner maximalen LP und {v3} s Bollwerk.',
    {
      requires: ['vnw_haltung_fels', 'vnw_haltung_rammbock'],
      requiresAny: true,
      v: { v: [10], v2: [15], v3: [6] },
      atRank1: {
        triggers: [
          trig(
            'vnw_schutzschwur',
            'onCast',
            [
              { op: 'shield', pctMaxHp: 0.15, duration: 6, target: 'partner' },
              { op: 'status', status: 'fortify', duration: 6, target: 'partner' },
            ],
            { cond: { abilityId: 'vn_unaufhaltsam', partnerWithin: 10 } },
          ),
        ],
      },
    },
  ),
  node(
    'vnw_beben_fessel',
    'Fesselnde Erde',
    'branch',
    1,
    [3, 4],
    'root:physical',
    'Erderschütterung verwurzelt getroffene Gegner {v} s lang, stößt sie aber nicht mehr zurück. Schließt Berstende Erde aus.',
    {
      requires: ['vnw_bebende_erde'],
      exclusiveGroup: 'vnw_beben_form',
      previewAbility: 'vn_erderschuetterung',
      v: { v: [1.5] },
      atRank1: {
        abilityMods: [
          pmod('vn_erderschuetterung', 'st_root', 'add', 1),
          pmod('vn_erderschuetterung', 'st_root_dur', 'add', 1.5),
          pmod('vn_erderschuetterung', 'knockback', 'more', -1),
        ],
      },
    },
  ),
  node(
    'vnw_beben_bersten',
    'Berstende Erde',
    'branch',
    1,
    [5, 4],
    'explosion:physical',
    'Erderschütterung verursacht {v} % mehr Schaden und macht Getroffene {v2} s lang verwundbar, kostet aber {v3} Wut mehr. Schließt Fesselnde Erde aus.',
    {
      requires: ['vnw_bebende_erde'],
      exclusiveGroup: 'vnw_beben_form',
      previewAbility: 'vn_erderschuetterung',
      v: { v: [40], v2: [4], v3: [10] },
      atRank1: {
        abilityMods: [
          pmod('vn_erderschuetterung', 'coeff', 'inc', 0.4),
          pmod('vn_erderschuetterung', 'st_vulnerable', 'add', 1),
          pmod('vn_erderschuetterung', 'st_vulnerable_dur', 'add', 4),
          pmod('vn_erderschuetterung', 'cost', 'add', 10),
        ],
      },
    },
  ),
  node(
    'vnw_bollwerk_der_zwei',
    'Bollwerk der Zwei',
    'synergy',
    1,
    [7, 4],
    'link:physical',
    'Löst du mit deinem Partner eine Synergie aus, erhaltet ihr beide einen Schild in Höhe von {v} % eurer maximalen LP, und die laufende Abklingzeit von Unaufhaltsam sinkt um {v2} s (höchstens alle {v3} s).',
    {
      requires: ['vnw_gegenwehr'],
      v: { v: [10], v2: [3], v3: [4] },
      atRank1: {
        triggers: [
          trig(
            'vnw_bollwerk_der_zwei',
            'onSynergy',
            [
              { op: 'shield', pctMaxHp: 0.1, duration: 6, target: 'allies' },
              { op: 'cooldown', ability: 'vn_unaufhaltsam', seconds: 3 },
            ],
            { icd: 4 },
          ),
        ],
      },
    },
  ),

  // ── Tier 5 ────────────────────────────────────────────────────────────────
  node(
    'vnw_herausforderer',
    'Herausforderer',
    'mod',
    1,
    [1, 5],
    'taunt:physical',
    'Kriegsschrei zwingt Gegner im Wirkungsbereich {v} s lang, dich anzugreifen (Bosse ausgenommen), und verleiht dir {v2} s Bollwerk.',
    {
      requires: ['vnw_schutzschwur'],
      previewAbility: 'vn_kriegsschrei',
      v: { v: [4], v2: [5] },
      atRank1: {
        abilityMods: [aflag('vn_kriegsschrei', 'taunt'), pmod('vn_kriegsschrei', 'tauntDur', 'add', 4), pmod('vn_kriegsschrei', 'self_fortify', 'add', 5)],
      },
    },
  ),
  node(
    'vnw_bollwerk',
    'Ehernes Bollwerk',
    'ultimate',
    1,
    [4, 5],
    'shield:holy',
    'Schaltet die ultimative Fähigkeit Ehernes Bollwerk frei: ein gewaltiger Schild für dich und deinen Partner, ihr werdet unaufhaltsam, und Gegner um dich werden erschüttert und betäubt.',
    {
      requires: ['vnw_beben_fessel', 'vnw_beben_bersten'],
      requiresAny: true,
      requiredLevel: LEVEL_ULTIMATE,
      previewAbility: 'vn_bollwerk',
      atRank1: { grantAbilities: ['vn_bollwerk'] },
    },
  ),
  node(
    'vnw_letzte_bastion',
    'Letzte Bastion',
    'passive',
    2,
    [7, 5],
    'tower:physical',
    'Erlittener Schaden −{v} %. Fällst du unter 35 % LP, erhältst du einen Schild in Höhe von {v2} % deiner maximalen LP und wirst {v3} s unaufhaltsam (höchstens alle {v4} s).',
    {
      requires: ['vnw_bollwerk_der_zwei'],
      v: { v: rk(3, 2), v2: ck(20, 2), v3: ck(2, 2), v4: ck(45, 2) },
      perRank: { stats: [more('damageTaken', -0.03)] },
      atRank1: {
        triggers: [
          trig(
            'vnw_letzte_bastion',
            'onLowHp',
            [
              { op: 'shield', pctMaxHp: 0.2, duration: 6, target: 'self' },
              { op: 'status', status: 'unstoppable', duration: 2, target: 'self' },
            ],
            { cond: { hpBelow: 0.35 }, icd: 45 },
          ),
        ],
      },
    },
  ),

  // ── Tier 6 ────────────────────────────────────────────────────────────────
  node('vnw_ehernes_herz', 'Ehernes Herz', 'mod', 2, [4, 6], 'heart:holy', 'Ehernes Bollwerk: Schilddauer +{v} s, Radius +{v2} m.', {
    requires: ['vnw_bollwerk'],
    previewAbility: 'vn_bollwerk',
    v: { v: rk(2, 2), v2: rk(1, 2) },
    perRank: { abilityMods: [pmod('vn_bollwerk', 'shieldDur', 'add', 2), pmod('vn_bollwerk', 'radius', 'add', 1)] },
  }),
  node(
    'vnw_wacht_am_gefallenen',
    'Wacht am Gefallenen',
    'coop',
    1,
    [7, 6],
    'revive:holy',
    'Solange dein Partner im Kampf am Boden liegt, erleidest du {v} % weniger Schaden und belebst {v2} % schneller wieder. Nach einer Wiederbelebung erhaltet ihr beide einen Schild in Höhe von {v3} % eurer maximalen LP.',
    {
      requires: ['vnw_letzte_bastion'],
      v: { v: [25], v2: [50], v3: [20] },
      atRank1: {
        triggers: [
          trig(
            'vnw_wacht_am_gefallenen_wacht',
            'onInterval',
            [{ op: 'buff', id: 'vnw_wacht_am_gefallenen', name: 'Wacht am Gefallenen', stats: [more('damageTaken', -0.25), add('reviveSpeed', 0.5)], duration: 1.5, target: 'self', icon: 'revive:holy' }],
            { interval: 1, cond: { partnerDowned: true } },
          ),
          trig('vnw_wacht_am_gefallenen_revive', 'onRevive', [{ op: 'shield', pctMaxHp: 0.2, duration: 6, target: 'allies' }]),
        ],
      },
    },
  ),

  // ── Tier 7 ────────────────────────────────────────────────────────────────
  node(
    'vnw_koloss',
    'Koloss',
    'keystone',
    1,
    [3, 7],
    'golem:physical',
    'Maximale LP +{v} %, erlittener Schaden −{v2} %, und du kannst weder zurückgestoßen noch herangezogen werden. Dafür bewegst du dich {v3} % langsamer, und Ansturm hat {v4} Aufladung weniger.',
    {
      requires: ['vnw_bollwerk'],
      requiredLevel: LEVEL_KEYSTONE,
      v: { v: [25], v2: [10], v3: [15], v4: [1] },
      atRank1: {
        stats: [more('maxHp', 0.25), more('damageTaken', -0.1), more('moveSpeed', -0.15)],
        abilityMods: [pmod('vn_dash', 'charges', 'add', -1)],
        flags: ['vn_immovable'],
      },
    },
  ),
  node('vnw_meister_der_wacht', 'Meister der Wacht', 'mastery', 5, [5, 7], 'shield:physical', 'Rüstung +{v} %, maximale LP +{v2} %, Nahkampfschaden +{v3} %.', {
    requires: ['vnw_ehernes_herz'],
    v: { v: rk(4, 5), v2: rk(2, 5), v3: rk(3, 5) },
    perRank: { stats: [inc('armor', 0.04), inc('maxHp', 0.02), add('dmgMelee', 0.03)] },
  }),
];

export const VERNICHTER_WAECHTER_TREE: TalentTreeDef = tree(
  {
    id: 'vn_waechter',
    name: 'Wächter',
    desc: 'Verteidigung, Kontrolle und Schutz des Partners. Unaufhaltsam, Erderschütterung und die ultimative Fähigkeit Ehernes Bollwerk.',
    kind: 'spec',
    specId: 'vn_waechter',
    color: '#c9c2b0',
  },
  SPEC_TIERS,
  nodes,
);
