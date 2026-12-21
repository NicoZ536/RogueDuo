/**
 * 'ar_arkan' — specialisation tree Arkan (node prefix `ara_`, 20 nodes, 31 ranks).
 * Space control, magic missiles and manipulation. Skills: Magische Barriere, Dimensionsriss.
 * Ultimate: Arkane Singularität.
 *
 * Exclusive choices: Barriere form (Prismenschild ⟷ Beschleunigungsfeld) and the path (Raumkrümmer ⟷ Kollaps).
 * Partner nodes: Schutzgeist, Resonanzsalve, Seelenanker. Keystone: Astralleib.
 *
 * The whole tree is expressed with existing ability params (`ally_<status>` on the `ally_heal` primitive, rift
 * params `radius` / `duration` / `pull` / `explodeCoeff`) and standard EffectOps — no new flags or scripts.
 * `ally_barrier_stacks` is not listed in the AbilityDef and therefore starts at 0: Prismenschild adds the final
 * number of stacks (2).
 */
import type { EffectOp, TalentNode, TalentTreeDef } from '../../../types';
import { MISSILE_PROJ, SPEC_TIERS, add, ck, more, node, pmod, rk, tree, trig } from './helpers';

const BARRIERE_FORM = ['ara_barriere_prisma', 'ara_barriere_tempo'];
const PFAD = ['ara_pfad_raumkruemmer', 'ara_pfad_kollaps'];

/** A volley of arcane missiles (effect damage: never fires on-hit triggers again). */
function missiles(count: number, coeff: number, aim: 'nearest' | 'ring', spreadDeg?: number): EffectOp {
  const op: EffectOp = { op: 'projectile', proj: MISSILE_PROJ, count, coeff, dtype: 'arcane', aim, tags: ['arcane', 'spell', 'projectile'] };
  if (spreadDeg !== undefined) op.spreadDeg = spreadDeg;
  return op;
}

const nodes: TalentNode[] = [
  // ── Tier 0 ────────────────────────────────────────────────────────────────
  node('ara_arkane_macht', 'Arkane Macht', 'passive', 3, [4, 0], 'energy:arcane', 'Arkanschaden +{v} %, Stärke deiner Schilde +{v2} %.', {
    v: { v: rk(3, 3), v2: rk(4, 3) },
    perRank: { stats: [add('dmg_arcane', 0.03), add('shieldPower', 0.04)] },
  }),

  // ── Tier 1 ────────────────────────────────────────────────────────────────
  node(
    'ara_magische_barriere',
    'Magische Barriere',
    'active',
    1,
    [1, 1],
    'barrier:arcane',
    'Schaltet die Fähigkeit Magische Barriere frei: ein Schild für dich und deinen Partner samt einer Barriere, die den nächsten Treffer abwehrt.',
    { requires: ['ara_arkane_macht'], requiredLevel: 5, previewAbility: 'ar_magische_barriere', atRank1: { grantAbilities: ['ar_magische_barriere'] } },
  ),
  node(
    'ara_arkane_geschosse',
    'Arkane Geschosse',
    'mechanic',
    1,
    [7, 1],
    'star:arcane',
    'Jede {v}. gewirkte Fähigkeit entfesselt {v2} Arkangeschosse auf den nächsten Gegner (je {v3} % Waffenschaden).',
    {
      requires: ['ara_arkane_macht'],
      v: { v: [3], v2: [3], v3: [50] },
      atRank1: { triggers: [trig('ara_arkane_geschosse', 'onCast', [missiles(3, 0.5, 'nearest', 24)], { cond: { everyNth: 3 } })] },
    },
  ),

  // ── Tier 2 ────────────────────────────────────────────────────────────────
  node('ara_barrierenkunst', 'Barrierenkunst', 'mod', 3, [1, 2], 'barrier:arcane', 'Magische Barriere: Schild +{v} % der maximalen LP, Abklingzeit −{v2} s.', {
    requires: ['ara_magische_barriere'],
    previewAbility: 'ar_magische_barriere',
    v: { v: rk(4, 3), v2: rk(1.5, 3) },
    perRank: { abilityMods: [pmod('ar_magische_barriere', 'shieldPct', 'add', 0.04), pmod('ar_magische_barriere', 'cooldown', 'add', -1.5)] },
  }),
  node(
    'ara_dimensionsriss',
    'Dimensionsriss',
    'active',
    1,
    [4, 2],
    'rift:arcane',
    'Schaltet die Fähigkeit Dimensionsriss frei: ein Riss, der Gegner ansaugt, schädigt und beim Kollaps explodiert.',
    { requires: ['ara_arkane_macht'], requiredLevel: 8, previewAbility: 'ar_dimensionsriss', atRank1: { grantAbilities: ['ar_dimensionsriss'] } },
  ),

  // ── Tier 3 ────────────────────────────────────────────────────────────────
  node(
    'ara_barriere_prisma',
    'Prismenschild',
    'branch',
    1,
    [0, 3],
    'crystal:arcane',
    'Die Barriere wehrt {v} Treffer ab statt einem, der Schild ist dafür {v2} % schwächer. Schließt Beschleunigungsfeld aus.',
    {
      requires: ['ara_barrierenkunst'],
      exclusiveGroup: 'ara_barriere_form',
      previewAbility: 'ar_magische_barriere',
      v: { v: [2], v2: [50] },
      atRank1: { abilityMods: [pmod('ar_magische_barriere', 'ally_barrier_stacks', 'add', 2), pmod('ar_magische_barriere', 'shieldPct', 'more', -0.5)] },
    },
  ),
  node(
    'ara_barriere_tempo',
    'Beschleunigungsfeld',
    'branch',
    1,
    [2, 3],
    'speed:arcane',
    'Magische Barriere gewährt dir und deinem Partner zusätzlich {v} s lang Hast (+25 % Bewegungs-, +20 % Angriffs- und Zaubertempo). Ihre Abklingzeit steigt um {v2} s. Schließt Prismenschild aus.',
    {
      requires: ['ara_barrierenkunst'],
      exclusiveGroup: 'ara_barriere_form',
      previewAbility: 'ar_magische_barriere',
      v: { v: [5], v2: [4] },
      atRank1: { abilityMods: [pmod('ar_magische_barriere', 'ally_haste', 'add', 5), pmod('ar_magische_barriere', 'cooldown', 'add', 4)] },
    },
  ),
  node('ara_ereignishorizont', 'Ereignishorizont', 'mod', 3, [4, 3], 'void:arcane', 'Dimensionsriss: Radius +{v} m, Sog +{v2} m/s.', {
    requires: ['ara_dimensionsriss'],
    previewAbility: 'ar_dimensionsriss',
    v: { v: rk(0.4, 3), v2: rk(0.5, 3) },
    perRank: { abilityMods: [pmod('ar_dimensionsriss', 'radius', 'add', 0.4), pmod('ar_dimensionsriss', 'pull', 'add', 0.5)] },
  }),
  node(
    'ara_destabilisieren',
    'Destabilisieren',
    'mechanic',
    1,
    [7, 3],
    'armor_down:arcane',
    'Direkte Arkantreffer deiner Fähigkeiten senken alle Resistenzen des Ziels {v3} s lang um {v} % (bis zu {v2} Stapel) – auch für deinen Partner.',
    {
      requires: ['ara_arkane_geschosse'],
      v: { v: [3], v2: [5], v3: [5] },
      atRank1: {
        triggers: [
          trig(
            'ara_destabilisieren',
            'onSkillHit',
            [{ op: 'buff', id: 'ara_destabilisiert', name: 'Destabilisiert', icon: 'armor_down:arcane', stats: [add('resAll', -0.03)], duration: 5, maxStacks: 5, target: 'target' }],
            { cond: { dtype: 'arcane' } },
          ),
        ],
      },
    },
  ),

  // ── Tier 4 ────────────────────────────────────────────────────────────────
  node(
    'ara_schutzgeist',
    'Schutzgeist',
    'coop',
    1,
    [1, 4],
    'handshake:arcane',
    'Solange dein Partner höchstens {v} m entfernt ist, erhält er alle {v2} s einen Schild in Höhe von {v3} % seiner maximalen LP ({v4} s).',
    {
      requires: BARRIERE_FORM,
      requiresAny: true,
      v: { v: [10], v2: [3], v3: [4], v4: [4] },
      atRank1: {
        triggers: [trig('ara_schutzgeist', 'onInterval', [{ op: 'shield', pctMaxHp: 0.04, duration: 4, target: 'partner' }], { interval: 3, cond: { partnerWithin: 10 } })],
      },
    },
  ),
  node(
    'ara_pfad_raumkruemmer',
    'Raumkrümmer',
    'branch',
    1,
    [3, 4],
    'spiral:arcane',
    'Dimensionsriss hält {v} s länger, bevor er kollabiert. Sein Kollaps betäubt getroffene Gegner {v2} s lang. Schließt Kollaps aus.',
    {
      requires: ['ara_ereignishorizont'],
      exclusiveGroup: 'ara_pfad',
      previewAbility: 'ar_dimensionsriss',
      v: { v: [1], v2: [1.2] },
      atRank1: {
        abilityMods: [pmod('ar_dimensionsriss', 'duration', 'add', 1)],
        triggers: [trig('ara_pfad_raumkruemmer', 'onSkillHit', [{ op: 'status', status: 'stun', duration: 1.2, target: 'target' }], { cond: { abilityId: 'ar_dimensionsriss' } })],
      },
    },
  ),
  node(
    'ara_pfad_kollaps',
    'Kollaps',
    'branch',
    1,
    [5, 4],
    'explosion:arcane',
    'Dimensionsriss kollabiert {v} s früher, seine Explosion verursacht {v2} % mehr Schaden und seine Abklingzeit sinkt um {v3} s. Schließt Raumkrümmer aus.',
    {
      requires: ['ara_ereignishorizont'],
      exclusiveGroup: 'ara_pfad',
      previewAbility: 'ar_dimensionsriss',
      v: { v: [1.5], v2: [50], v3: [4] },
      atRank1: {
        abilityMods: [pmod('ar_dimensionsriss', 'duration', 'add', -1.5), pmod('ar_dimensionsriss', 'explodeCoeff', 'inc', 0.5), pmod('ar_dimensionsriss', 'cooldown', 'add', -4)],
      },
    },
  ),
  node(
    'ara_resonanzsalve',
    'Resonanzsalve',
    'synergy',
    1,
    [7, 4],
    'link:arcane',
    'Löst du eine Synergie oder Elementarreaktion aus, feuerst du {v} Arkangeschosse auf den nächsten Gegner (je {v2} % Waffenschaden) und das Seelenband erhält {v3} Seelenenergie (höchstens alle {v4} s).',
    {
      requires: ['ara_destabilisieren'],
      v: { v: [5], v2: [60], v3: [4], v4: [3] },
      atRank1: { triggers: [trig('ara_resonanzsalve', 'onSynergy', [missiles(5, 0.6, 'nearest', 40), { op: 'soulEnergy', amount: 4 }], { icd: 3 })] },
    },
  ),

  // ── Tier 5 ────────────────────────────────────────────────────────────────
  node(
    'ara_zeitschleife',
    'Zeitschleife',
    'mechanic',
    1,
    [1, 5],
    'time:arcane',
    'Wehrt deine Barriere oder dein Schild einen Treffer vollständig ab, verkürzen sich deine laufenden Abklingzeiten um {v} s und du erhältst {v2} Mana (höchstens alle {v3} s).',
    {
      requires: ['ara_schutzgeist'],
      v: { v: [2], v2: [6], v3: [1] },
      atRank1: {
        triggers: [
          trig(
            'ara_zeitschleife',
            'onBlock',
            [
              { op: 'cooldown', seconds: 2 },
              { op: 'resource', amount: 6, target: 'self' },
            ],
            { icd: 1 },
          ),
        ],
      },
    },
  ),
  node(
    'ara_singularitaet',
    'Arkane Singularität',
    'ultimate',
    1,
    [4, 5],
    'void:arcane',
    'Schaltet die ultimative Fähigkeit Arkane Singularität frei: ein Schlund, der Gegner unaufhaltsam ansaugt und schließlich detoniert.',
    { requires: PFAD, requiresAny: true, requiredLevel: 10, previewAbility: 'ar_arkane_singularitaet', atRank1: { grantAbilities: ['ar_arkane_singularitaet'] } },
  ),
  node(
    'ara_seelenanker',
    'Seelenanker',
    'coop',
    1,
    [7, 5],
    'revive:arcane',
    'Wird dein Partner kampfunfähig, schleudert ein Dimensionsstoß Gegner im Umkreis von {v} m von ihm weg und schwächt sie. Nach jeder Wiederbelebung erhalten beide Spieler {v2} Barrieren ({v3} s).',
    {
      requires: ['ara_resonanzsalve'],
      v: { v: [5], v2: [2], v3: [6] },
      atRank1: {
        triggers: [
          trig('ara_seelenanker_sturz', 'onAllyDowned', [
            { op: 'knockback', force: 6, target: 'aoeTarget', radius: 5 },
            { op: 'status', status: 'weaken', target: 'aoeTarget', radius: 5 },
            { op: 'vfx', fx: 'nova_arcane', at: 'target', scale: 5 },
          ]),
          trig('ara_seelenanker_rueckkehr', 'onRevive', [{ op: 'status', status: 'barrier', stacks: 2, duration: 6, target: 'allies' }]),
        ],
      },
    },
  ),

  // ── Tier 6 ────────────────────────────────────────────────────────────────
  node('ara_massenanziehung', 'Massenanziehung', 'mod', 2, [4, 6], 'void:arcane', 'Arkane Singularität: Radius +{v} m, Explosionsschaden +{v2} %.', {
    requires: ['ara_singularitaet'],
    previewAbility: 'ar_arkane_singularitaet',
    v: { v: rk(0.75, 2), v2: rk(15, 2) },
    perRank: { abilityMods: [pmod('ar_arkane_singularitaet', 'radius', 'add', 0.75), pmod('ar_arkane_singularitaet', 'explodeCoeff', 'inc', 0.15)] },
  }),
  node(
    'ara_sternenregen',
    'Sternenregen',
    'mechanic',
    1,
    [7, 6],
    'star:arcane',
    'Wirkst du deine ultimative Fähigkeit, entfesselst du {v} Arkangeschosse in alle Richtungen (je {v2} % Waffenschaden).',
    {
      requires: ['ara_seelenanker'],
      v: { v: [10], v2: [80] },
      atRank1: { triggers: [trig('ara_sternenregen', 'onUltimate', [missiles(10, 0.8, 'ring')])] },
    },
  ),

  // ── Tier 7 ────────────────────────────────────────────────────────────────
  node(
    'ara_astralleib',
    'Astralleib',
    'keystone',
    1,
    [3, 7],
    'ghost:arcane',
    'Jede gewirkte Fähigkeit umgibt dich {v2} s lang mit einem Schild in Höhe von {v} % deiner maximalen LP. Dafür sind deine maximalen LP um {v3} % verringert.',
    {
      requires: ['ara_singularitaet'],
      requiredLevel: 30,
      v: { v: [6], v2: [5], v3: [25] },
      atRank1: {
        stats: [more('maxHp', -0.25)],
        triggers: [trig('ara_astralleib', 'onCast', [{ op: 'shield', pctMaxHp: 0.06, duration: 5, target: 'self' }])],
      },
    },
  ),
  node('ara_meisterin_des_arkanen', 'Meisterin des Arkanen', 'mastery', 5, [5, 7], 'star:arcane', 'Arkanschaden +{v} %, Abklingzeiten −{v2} %.', {
    requires: ['ara_massenanziehung'],
    v: { v: rk(2, 5), v2: rk(1, 5) },
    perRank: { stats: [add('dmg_arcane', 0.02), add('cdr', 0.01)] },
  }),
];

export const ARKANISTIN_ARKAN_TREE: TalentTreeDef = tree(
  {
    id: 'ar_arkan',
    name: 'Arkan',
    desc: 'Raumkontrolle, magische Geschosse und Manipulation. Magische Barriere, Dimensionsriss und die ultimative Fähigkeit Arkane Singularität.',
    kind: 'spec',
    specId: 'ar_arkan',
    color: '#d06bff',
  },
  SPEC_TIERS,
  nodes,
);

// `ck` is re-exported for symmetry with the other tree modules (kept out of the node table above on purpose).
void ck;
