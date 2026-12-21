/**
 * 'pa_schutz' — specialisation tree Schutz (node prefix `pas_`, 20 nodes, 35 ranks).
 * Shields, damage reduction and team defence. Skills: Schildwurf, Lichtwächter. Ultimate: Göttlicher Schutz.
 * Exclusive choices: Schildwurf form (Richter / Hüter) and Lichtwächter form (Banner / Racheengel).
 */
import type { TalentNode, TalentTreeDef } from '../../../types';
import { LEVEL_SKILL_1, LEVEL_SKILL_2, LEVEL_ULTIMATE, SPEC_TIERS, add, aflag, ck, inc, more, node, pmod, rk, tree, trig } from './helpers';

const nodes: TalentNode[] = [
  // ── Tier 0 ────────────────────────────────────────────────────────────────
  node('pas_bollwerk', 'Bollwerk', 'passive', 3, [4, 0], 'armor_up:rare', 'Rüstung +{v} %, Schildstärke +{v2} %.', {
    v: { v: rk(6, 3), v2: rk(4, 3) },
    perRank: { stats: [inc('armor', 0.06), add('shieldPower', 0.04)] },
  }),

  // ── Tier 1 ────────────────────────────────────────────────────────────────
  node(
    'pas_schildwurf',
    'Schildwurf',
    'active',
    1,
    [2, 1],
    'shield:legendary',
    'Schaltet die Fähigkeit Schildwurf frei: ein Schild aus Licht, der zwischen Gegnern springt, sie schwächt und dir bei jedem Treffer einen Schild gewährt.',
    { requires: ['pas_bollwerk'], requiredLevel: LEVEL_SKILL_1, previewAbility: 'pa_schildwurf', atRank1: { grantAbilities: ['pa_schildwurf'] } },
  ),
  node(
    'pas_eiserner_wille',
    'Eiserner Wille',
    'passive',
    3,
    [6, 1],
    'helm:holy',
    'Du erleidest {v} % weniger Schaden. Fängt ein Schild einen Treffer vollständig ab, erhältst du {v2} Glaube (höchstens einmal pro Sekunde).',
    {
      requires: ['pas_bollwerk'],
      v: { v: rk(1.5, 3), v2: ck(6, 3) },
      perRank: { stats: [more('damageTaken', -0.015)] },
      atRank1: { triggers: [trig('pas_eiserner_wille', 'onBlock', [{ op: 'resource', amount: 6, target: 'self' }], { icd: 1 })] },
    },
  ),

  // ── Tier 2 ────────────────────────────────────────────────────────────────
  node('pas_wurfkunst', 'Wurfkunst', 'mod', 3, [1, 2], 'spin:holy', 'Schildwurf: +{v} Sprung, Schild je Treffer +{v2} % deiner maximalen LP.', {
    requires: ['pas_schildwurf'],
    previewAbility: 'pa_schildwurf',
    v: { v: rk(1, 3), v2: rk(0.5, 3) },
    perRank: { abilityMods: [pmod('pa_schildwurf', 'bounces', 'add', 1), pmod('pa_schildwurf', 'shieldPctPerHit', 'add', 0.005)] },
  }),
  node(
    'pas_lichtwaechter',
    'Lichtwächter',
    'active',
    1,
    [4, 2],
    'golem:holy',
    'Schaltet die Fähigkeit Lichtwächter frei: ein Wächter aus Licht, der Gegner verspottet und Verbündeten in seiner Nähe regelmäßig Schilde gewährt.',
    { requires: ['pas_bollwerk'], requiredLevel: LEVEL_SKILL_2, previewAbility: 'pa_lichtwaechter', atRank1: { grantAbilities: ['pa_lichtwaechter'] } },
  ),
  node(
    'pas_schildreflex',
    'Schildreflex',
    'passive',
    2,
    [7, 2],
    'thorn:holy',
    'Nahkampfangreifer erleiden {v} % deines Waffenschadens als Dornenschaden. Fängt ein Schild einen Treffer vollständig ab, trifft ein Lichtstoß Gegner im Umkreis von 3 m für {v2} % Waffenschaden (höchstens alle 1,5 s).',
    {
      requires: ['pas_eiserner_wille'],
      v: { v: rk(15, 2), v2: ck(50, 2) },
      perRank: { stats: [add('thorns', 0.15)] },
      atRank1: {
        triggers: [
          trig('pas_schildreflex', 'onBlock', [{ op: 'damage', coeff: 0.5, dtype: 'holy', target: 'aoeSelf', radius: 3, tags: ['holy', 'aoe'], vfx: 'burst_holy_small' }], {
            icd: 1.5,
          }),
        ],
      },
    },
  ),

  // ── Tier 3 ────────────────────────────────────────────────────────────────
  node(
    'pas_wurf_richter',
    'Schild des Richters',
    'branch',
    1,
    [0, 3],
    'spear:holy',
    'Der Schild springt nicht mehr, sondern durchschlägt alle Gegner in gerader Linie – auf dem Hin- und auf dem Rückweg. Er verursacht {v} % mehr Schaden und betäubt beim ersten Treffer {v2} s lang. Schließt Schild des Hüters aus.',
    {
      requires: ['pas_wurfkunst'],
      exclusiveGroup: 'pas_wurf_form',
      previewAbility: 'pa_schildwurf',
      v: { v: [40], v2: [0.5] },
      atRank1: {
        abilityMods: [
          aflag('pa_schildwurf', 'richter'),
          pmod('pa_schildwurf', 'bounces', 'more', -1),
          pmod('pa_schildwurf', 'coeff', 'inc', 0.4),
          pmod('pa_schildwurf', 'stunDuration', 'add', 0.5),
        ],
      },
    },
  ),
  node(
    'pas_wurf_hueter',
    'Schild des Hüters',
    'branch',
    1,
    [2, 3],
    'handshake:holy',
    'Der Schild springt zusätzlich zu deinem Partner und deinem Lichtwächter (zählt nicht als Sprung) und gewährt ihnen einen Schild in Höhe von {v} % deiner maximalen LP. Schließt Schild des Richters aus.',
    {
      requires: ['pas_wurfkunst'],
      exclusiveGroup: 'pas_wurf_form',
      previewAbility: 'pa_schildwurf',
      v: { v: [6] },
      atRank1: { abilityMods: [aflag('pa_schildwurf', 'hueter'), pmod('pa_schildwurf', 'allyShieldPct', 'add', 0.06)] },
    },
  ),
  node('pas_wachsamer_waechter', 'Wachsamer Wächter', 'mod', 2, [4, 3], 'eye:holy', 'Lichtwächter: Dauer +{v} s, Schildimpuls +{v2} % deiner maximalen LP.', {
    requires: ['pas_lichtwaechter'],
    previewAbility: 'pa_lichtwaechter',
    v: { v: rk(3, 2), v2: rk(1, 2) },
    perRank: { abilityMods: [pmod('pa_lichtwaechter', 'duration', 'add', 3), pmod('pa_lichtwaechter', 'guardShieldPct', 'add', 0.01)] },
  }),
  node('pas_ruestung_des_glaubens', 'Rüstung des Glaubens', 'passive', 3, [7, 3], 'armor:holy', 'Alle Resistenzen +{v} %, Rüstung +{v2} %.', {
    requires: ['pas_schildreflex'],
    v: { v: rk(2, 3), v2: rk(4, 3) },
    perRank: { stats: [add('resAll', 0.02), inc('armor', 0.04)] },
  }),

  // ── Tier 4 ────────────────────────────────────────────────────────────────
  node(
    'pas_schildbrueder',
    'Schildbrüder',
    'coop',
    1,
    [1, 4],
    'duo:holy',
    'Wirkst du eine Schildfähigkeit, während dein Partner höchstens 10 m entfernt ist, erhält er einen Schild in Höhe von {v} % seiner maximalen LP (5 s, höchstens alle 3 s).',
    {
      requires: ['pas_wurf_richter', 'pas_wurf_hueter'],
      requiresAny: true,
      v: { v: [5] },
      atRank1: {
        triggers: [
          trig('pas_schildbrueder', 'onCast', [{ op: 'shield', pctMaxHp: 0.05, duration: 5, target: 'partner' }], {
            cond: { abilityTag: 'shield', partnerWithin: 10 },
            icd: 3,
          }),
        ],
      },
    },
  ),
  node(
    'pas_waechter_banner',
    'Banner des Lichts',
    'branch',
    1,
    [3, 4],
    'banner:holy',
    'Der Lichtwächter wird zu einem unangreifbaren Banner, das nicht kämpft und nicht verspottet. Verbündete im Umkreis seines Schildimpulses erleiden {v} % weniger Schaden und regenerieren {v2} % ihrer maximalen LP pro Sekunde; das Banner hält {v3} s länger. Schließt Racheengel aus.',
    {
      requires: ['pas_wachsamer_waechter'],
      exclusiveGroup: 'pas_waechter_form',
      previewAbility: 'pa_lichtwaechter',
      v: { v: [10], v2: [1.5], v3: [4] },
      atRank1: {
        abilityMods: [
          aflag('pa_lichtwaechter', 'banner'),
          pmod('pa_lichtwaechter', 'bannerDr', 'add', 0.1),
          pmod('pa_lichtwaechter', 'bannerHealPct', 'add', 0.015),
          pmod('pa_lichtwaechter', 'duration', 'add', 4),
        ],
      },
    },
  ),
  node(
    'pas_waechter_racheengel',
    'Racheengel',
    'branch',
    1,
    [5, 4],
    'wing:holy',
    'Der Lichtwächter verspottet nicht mehr, sondern begleitet deinen Partner (allein: dich). Er fängt {v} % des Schadens ab, den sein Schützling erleidet, und verursacht {v2} % mehr Schaden. Schließt Banner des Lichts aus.',
    {
      requires: ['pas_wachsamer_waechter'],
      exclusiveGroup: 'pas_waechter_form',
      previewAbility: 'pa_lichtwaechter',
      v: { v: [25], v2: [40] },
      atRank1: {
        abilityMods: [aflag('pa_lichtwaechter', 'racheengel'), pmod('pa_lichtwaechter', 'redirectPct', 'add', 0.25), pmod('pa_lichtwaechter', 'guardDamageBonus', 'add', 0.4)],
      },
    },
  ),
  node(
    'pas_herausforderung',
    'Herausforderung',
    'mechanic',
    1,
    [7, 4],
    'taunt:holy',
    'Gegner greifen bevorzugt dich an (doppelte Bedrohung). Wirst du getroffen, während mindestens 3 Gegner in deiner Nähe sind, bist du {v} s lang gefestigt (höchstens alle 6 s).',
    {
      requires: ['pas_ruestung_des_glaubens'],
      v: { v: [3] },
      atRank1: {
        flags: ['pa_threat_up'],
        triggers: [trig('pas_herausforderung', 'onDamaged', [{ op: 'status', status: 'fortify', duration: 3, target: 'self' }], { cond: { enemiesNear: 3 }, icd: 6 })],
      },
    },
  ),

  // ── Tier 5 ────────────────────────────────────────────────────────────────
  node(
    'pas_schutzgeluebde',
    'Schutzgelübde',
    'coop',
    1,
    [1, 5],
    'link:holy',
    'Solange dein Partner höchstens 6 m entfernt ist, werden 15 % des Schadens, den er erleidet, auf dich umgeleitet. Du selbst erleidest {v} % weniger Schaden.',
    {
      requires: ['pas_schildbrueder'],
      v: { v: [4] },
      atRank1: { flags: ['pa_guard_link'], stats: [more('damageTaken', -0.04)] },
    },
  ),
  node(
    'pas_goettlicher_schutz',
    'Göttlicher Schutz',
    'ultimate',
    1,
    [4, 5],
    'barrier:holy',
    'Schaltet die ultimative Fähigkeit Göttlicher Schutz frei: eine Kuppel aus Licht, die Gegner hinausschleudert, Geschosse abfängt und Verbündete darin nahezu unverwundbar macht.',
    {
      requires: ['pas_waechter_banner', 'pas_waechter_racheengel'],
      requiresAny: true,
      requiredLevel: LEVEL_ULTIMATE,
      previewAbility: 'pa_goettlicher_schutz',
      atRank1: { grantAbilities: ['pa_goettlicher_schutz'] },
    },
  ),
  node(
    'pas_gesegnete_einheit',
    'Gesegnete Einheit',
    'synergy',
    1,
    [7, 5],
    'link:soul',
    'Löst du mit deinem Partner eine Synergie aus, erhalten beide Spieler einen Schild in Höhe von {v} % ihrer maximalen LP (6 s) und sind {v2} s lang gefestigt (höchstens alle 5 s).',
    {
      requires: ['pas_herausforderung'],
      v: { v: [8], v2: [4] },
      atRank1: {
        triggers: [
          trig(
            'pas_gesegnete_einheit',
            'onSynergy',
            [
              { op: 'shield', pctMaxHp: 0.08, duration: 6, target: 'allies' },
              { op: 'status', status: 'fortify', duration: 4, target: 'allies' },
            ],
            { icd: 5 },
          ),
        ],
      },
    },
  ),

  // ── Tier 6 ────────────────────────────────────────────────────────────────
  node('pas_heilige_zuflucht', 'Heilige Zuflucht', 'mod', 2, [4, 6], 'aura:holy', 'Göttlicher Schutz: Dauer +{v} s, Radius +{v2} m.', {
    requires: ['pas_goettlicher_schutz'],
    previewAbility: 'pa_goettlicher_schutz',
    v: { v: rk(1, 2), v2: rk(0.75, 2) },
    perRank: { abilityMods: [pmod('pa_goettlicher_schutz', 'duration', 'add', 1), pmod('pa_goettlicher_schutz', 'radius', 'add', 0.75)] },
  }),

  // ── Tier 7 ────────────────────────────────────────────────────────────────
  node(
    'pas_unzerbrechlich',
    'Unzerbrechlich',
    'keystone',
    1,
    [3, 7],
    'lock:holy',
    'Schilde, die du gewährst, verfallen nicht mehr mit der Zeit (insgesamt höchstens 40 % der maximalen LP des Trägers), und du erleidest {v} % weniger Schaden. Dafür ist dein Waffenschaden um {v2} % verringert.',
    {
      requires: ['pas_goettlicher_schutz'],
      requiredLevel: 30,
      v: { v: [10], v2: [20] },
      atRank1: { flags: ['pa_shields_persist'], stats: [more('damageTaken', -0.1), more('weaponDamage', -0.2)] },
    },
  ),
  node('pas_meister_des_schutzes', 'Meister des Schutzes', 'mastery', 5, [5, 7], 'shield:holy', 'Maximale LP +{v} %, Schildstärke +{v2} %.', {
    requires: ['pas_heilige_zuflucht'],
    v: { v: rk(2, 5), v2: rk(3, 5) },
    perRank: { stats: [inc('maxHp', 0.02), add('shieldPower', 0.03)] },
  }),
];

export const PALADIN_SCHUTZ_TREE: TalentTreeDef = tree(
  {
    id: 'pa_schutz',
    name: 'Schutz',
    desc: 'Schilde, Schadensreduktion und Teamverteidigung. Schildwurf, Lichtwächter und die ultimative Fähigkeit Göttlicher Schutz.',
    kind: 'spec',
    specId: 'pa_schutz',
    color: '#8fb8ff',
  },
  SPEC_TIERS,
  nodes,
);
