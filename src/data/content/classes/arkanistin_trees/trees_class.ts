/**
 * 'arkanistin_class' — general class tree (node prefix `arc_`, 28 nodes, 52 ranks).
 *
 * Lanes: left (x 0–2) elements & basic attacks, middle (x 3–5) Mana / Arkane Aufladung / Arkaner Strahl,
 * right (x 6–8) Flimmerschritt & survival. Two exclusive choices: the form of the Flimmerschritt (tier 2, three
 * options) and the Mana path (tier 3: Manaflut ⟷ Manabrand). Keystone: Zehrende Macht.
 *
 * Everything except the bundle flag `ar_surge` (Arkane Entladung) is expressed with stats, existing ability params
 * and standard EffectOps — see docs/classes/arkanistin.md § 5.
 */
import type { TalentNode, TalentTreeDef } from '../../../types';
import { ARKANISTIN_COLOR, add, ck, inc, more, node, pmod, rk, tree, trig } from './helpers';

/** Points that must be spent in the tree before a node of tier y becomes available. */
const TIERS = [0, 2, 5, 8, 12, 16, 20, 25, 30] as const;

const SCHRITT = ['arc_schritt_glut', 'arc_schritt_frost', 'arc_schritt_phase'];
const PFAD = ['arc_pfad_manaflut', 'arc_pfad_manabrand'];

const nodes: TalentNode[] = [
  // ── Tier 0 ────────────────────────────────────────────────────────────────
  node('arc_studium', 'Arkanes Studium', 'passive', 3, [4, 0], 'tome:arcane', 'Erhöht deinen Zauberschaden um {v} % und dein maximales Mana um {v2}.', {
    v: { v: rk(2, 3), v2: rk(4, 3) },
    perRank: { stats: [add('dmgSpell', 0.02), add('resourceMax', 4)] },
  }),

  // ── Tier 1 ────────────────────────────────────────────────────────────────
  node(
    'arc_kettenfunke',
    'Kettenfunke',
    'passive',
    3,
    [1, 1],
    'chain_lightning:arcane',
    'Grundangriffe verursachen {v} % mehr Schaden. Jeder {v4}. Grundangriffstreffer entlädt einen Funken, der dem Ziel {v2} % Waffenschaden als Arkanschaden zufügt und auf bis zu {v3} weitere Gegner überspringt.',
    {
      requires: ['arc_studium'],
      v: { v: rk(4, 3), v2: ck(50, 3), v3: ck(2, 3), v4: ck(4, 3) },
      perRank: { stats: [add('dmgBasic', 0.04)] },
      atRank1: {
        triggers: [
          trig('arc_kettenfunke', 'onBasicHit', [{ op: 'damage', coeff: 0.5, dtype: 'arcane', target: 'target', chains: 2, tags: ['arcane', 'spell'], vfx: 'chain_arcane' }], {
            cond: { everyNth: 4 },
          }),
        ],
      },
    },
  ),
  node(
    'arc_manafluss',
    'Manafluss',
    'passive',
    3,
    [4, 1],
    'mana:arcane',
    'Du regenerierst {v} Mana pro Sekunde zusätzlich. Grundangriffstreffer stellen {v2} zusätzliches Mana wieder her.',
    {
      requires: ['arc_studium'],
      v: { v: rk(0.5, 3), v2: ck(1, 3) },
      perRank: { stats: [add('resourceRegen', 0.5)] },
      atRank1: { triggers: [trig('arc_manafluss', 'onBasicHit', [{ op: 'resource', amount: 1, target: 'self' }])] },
    },
  ),
  node('arc_flimmerfokus', 'Flimmerfokus', 'mod', 3, [7, 1], 'teleport:arcane', 'Flimmerschritt: Abklingzeit −{v} %, Reichweite +{v2} m.', {
    requires: ['arc_studium'],
    previewAbility: 'ar_dash',
    v: { v: rk(8, 3), v2: rk(0.5, 3) },
    perRank: { abilityMods: [pmod('ar_dash', 'cooldown', 'inc', -0.08), pmod('ar_dash', 'distance', 'add', 0.5)] },
  }),

  // ── Tier 2 ────────────────────────────────────────────────────────────────
  node('arc_brandbeschleuniger', 'Brandbeschleuniger', 'mod', 3, [0, 2], 'fireball:fire', 'Feuerball: Wirkzeit −{v} %, Manakosten −{v2}.', {
    requires: ['arc_kettenfunke'],
    previewAbility: 'ar_feuerball',
    v: { v: rk(10, 3), v2: rk(2, 3) },
    perRank: { abilityMods: [pmod('ar_feuerball', 'windup', 'inc', -0.1), pmod('ar_feuerball', 'cost', 'add', -2)] },
  }),
  node(
    'arc_frostpanzer',
    'Frostpanzer',
    'mod',
    2,
    [2, 2],
    'armor_up:frost',
    'Frostnova umgibt dich {v} s lang mit Bollwerk (12 % weniger erlittener Schaden je Stapel). Auf Rang 2 erhältst du {v2} Stapel.',
    {
      requires: ['arc_kettenfunke'],
      previewAbility: 'ar_frostnova',
      v: { v: rk(2, 2), v2: ck(2, 2) },
      perRank: { abilityMods: [pmod('ar_frostnova', 'self_fortify', 'add', 2)] },
      atMax: { abilityMods: [pmod('ar_frostnova', 'self_fortify_stacks', 'add', 2)] },
    },
  ),
  node(
    'arc_linsenschliff',
    'Linsenschliff',
    'mod',
    3,
    [4, 2],
    'lens:arcane',
    'Arkaner Strahl: Reichweite +{v} m, Strahl je Seite {v2} m breiter. Auf Rang 3 schwenkt er {v3} % schneller.',
    {
      requires: ['arc_manafluss'],
      previewAbility: 'ar_arkaner_strahl',
      v: { v: rk(1, 3), v2: rk(0.1, 3), v3: ck(100, 3) },
      perRank: { abilityMods: [pmod('ar_arkaner_strahl', 'range', 'add', 1), pmod('ar_arkaner_strahl', 'width', 'add', 0.1)] },
      atMax: { abilityMods: [pmod('ar_arkaner_strahl', 'turnRate', 'inc', 1)] },
    },
  ),
  node(
    'arc_schritt_glut',
    'Glutsprung',
    'branch',
    1,
    [6, 2],
    'explosion:fire',
    'Flimmerschritt hinterlässt am Startpunkt eine Explosion: {v} % Waffenschaden als Feuerschaden im Umkreis von {v2} m, Getroffene geraten in Brand. Schließt Frostsprung und Phasensprung aus.',
    {
      requires: ['arc_flimmerfokus'],
      exclusiveGroup: 'arc_schritt',
      previewAbility: 'ar_dash',
      v: { v: [120], v2: [3] },
      atRank1: {
        triggers: [
          trig('arc_schritt_glut', 'onDash', [
            { op: 'damage', coeff: 1.2, dtype: 'fire', target: 'aoeSelf', radius: 3, tags: ['fire', 'aoe', 'spell'], vfx: 'explosion_fire' },
            { op: 'status', status: 'burn', target: 'aoeSelf', radius: 3 },
          ]),
        ],
      },
    },
  ),
  node(
    'arc_schritt_frost',
    'Frostsprung',
    'branch',
    1,
    [7, 2],
    'frost_nova:frost',
    'Flimmerschritt hinterlässt am Startpunkt {v} s lang ein Eisfeld mit {v2} m Radius, das Gegner schädigt und unterkühlt. Schließt Glutsprung und Phasensprung aus.',
    {
      requires: ['arc_flimmerfokus'],
      exclusiveGroup: 'arc_schritt',
      previewAbility: 'ar_dash',
      v: { v: [4], v2: [3] },
      atRank1: { triggers: [trig('arc_schritt_frost', 'onDash', [{ op: 'zone', zone: 'ice_field', at: 'self', duration: 4, radius: 3 }])] },
    },
  ),
  node(
    'arc_schritt_phase',
    'Phasensprung',
    'branch',
    1,
    [8, 2],
    'barrier:arcane',
    'Nach dem Flimmerschritt wehrt eine Barriere {v} s lang den nächsten Treffer ab. Die Abklingzeit des Flimmerschritts steigt um {v2} s. Schließt Glutsprung und Frostsprung aus.',
    {
      requires: ['arc_flimmerfokus'],
      exclusiveGroup: 'arc_schritt',
      previewAbility: 'ar_dash',
      v: { v: [2.5], v2: [1.5] },
      atRank1: { abilityMods: [pmod('ar_dash', 'self_barrier', 'add', 2.5), pmod('ar_dash', 'cooldown', 'add', 1.5)] },
    },
  ),

  // ── Tier 3 ────────────────────────────────────────────────────────────────
  node(
    'arc_elementarwechsel',
    'Elementarwechsel',
    'mechanic',
    1,
    [1, 3],
    'spiral:arcane',
    'Wirkst du eine Feuer-, Frost- oder Arkanfähigkeit, verursachen die beiden anderen Elemente {v2} s lang {v} % mehr Schaden.',
    {
      requires: ['arc_brandbeschleuniger', 'arc_frostpanzer'],
      requiresAny: true,
      v: { v: [10], v2: [5] },
      atRank1: {
        triggers: [
          trig(
            'arc_wechsel_feuer',
            'onCast',
            [{ op: 'buff', id: 'arc_wechsel_feuer', name: 'Elementarwechsel: Glut', icon: 'flame:fire', stats: [add('dmg_frost', 0.1), add('dmg_arcane', 0.1)], duration: 5, target: 'self' }],
            { cond: { abilityTag: 'fire' } },
          ),
          trig(
            'arc_wechsel_frost',
            'onCast',
            [{ op: 'buff', id: 'arc_wechsel_frost', name: 'Elementarwechsel: Reif', icon: 'snowflake:frost', stats: [add('dmg_fire', 0.1), add('dmg_arcane', 0.1)], duration: 5, target: 'self' }],
            { cond: { abilityTag: 'frost' } },
          ),
          trig(
            'arc_wechsel_arkan',
            'onCast',
            [{ op: 'buff', id: 'arc_wechsel_arkan', name: 'Elementarwechsel: Äther', icon: 'energy:arcane', stats: [add('dmg_fire', 0.1), add('dmg_frost', 0.1)], duration: 5, target: 'self' }],
            { cond: { abilityTag: 'arcane' } },
          ),
        ],
      },
    },
  ),
  node(
    'arc_pfad_manaflut',
    'Manaflut',
    'branch',
    1,
    [3, 3],
    'wave:arcane',
    'Dein maximales Mana steigt um {v}. Solange dein Mana zu mindestens {v2} % gefüllt ist, verursachst du {v3} % mehr Zauberschaden. Schließt Manabrand aus.',
    {
      requires: ['arc_manafluss'],
      exclusiveGroup: 'arc_pfad',
      v: { v: [20], v2: [70], v3: [12] },
      atRank1: {
        stats: [add('resourceMax', 20)],
        triggers: [
          trig('arc_pfad_manaflut', 'onInterval', [{ op: 'buff', id: 'arc_manaflut', name: 'Manaflut', icon: 'wave:arcane', stats: [add('dmgSpell', 0.12)], duration: 1.5, target: 'self' }], {
            interval: 1,
            cond: { resourceAbove: 0.7 },
          }),
        ],
      },
    },
  ),
  node(
    'arc_pfad_manabrand',
    'Manabrand',
    'branch',
    1,
    [5, 3],
    'ember:arcane',
    'Solange dein Mana unter {v} % liegt, wirkst du {v2} % schneller und regenerierst {v3} Mana pro Sekunde zusätzlich. Schließt Manaflut aus.',
    {
      requires: ['arc_manafluss'],
      exclusiveGroup: 'arc_pfad',
      v: { v: [35], v2: [20], v3: [3] },
      atRank1: {
        triggers: [
          trig(
            'arc_pfad_manabrand',
            'onInterval',
            [{ op: 'buff', id: 'arc_manabrand', name: 'Manabrand', icon: 'ember:arcane', stats: [add('castSpeed', 0.2), add('resourceRegen', 3)], duration: 1.5, target: 'self' }],
            { interval: 1, cond: { resourceBelow: 0.35 } },
          ),
        ],
      },
    },
  ),
  node('arc_schutzrunen', 'Schutzrunen', 'passive', 3, [7, 3], 'rune_stone:arcane', 'Maximale LP +{v} %, alle Resistenzen +{v2} %.', {
    requires: SCHRITT,
    requiresAny: true,
    v: { v: rk(3, 3), v2: rk(2, 3) },
    perRank: { stats: [inc('maxHp', 0.03), add('resAll', 0.02)] },
  }),

  // ── Tier 4 ────────────────────────────────────────────────────────────────
  node(
    'arc_kritische_masse',
    'Kritische Masse',
    'passive',
    3,
    [1, 4],
    'crit:arcane',
    'Kritische Trefferchance +{v} %. Kritische Treffer stellen {v2} Mana wieder her (höchstens alle {v3} s).',
    {
      requires: ['arc_elementarwechsel'],
      v: { v: rk(1.5, 3), v2: ck(3, 3), v3: ck(0.5, 3) },
      perRank: { stats: [add('critChance', 0.015)] },
      atRank1: { triggers: [trig('arc_kritische_masse', 'onCrit', [{ op: 'resource', amount: 3, target: 'self' }], { icd: 0.5 })] },
    },
  ),
  node(
    'arc_zauberfluss',
    'Zauberfluss',
    'mechanic',
    1,
    [4, 4],
    'hourglass:arcane',
    'Jede {v}. gewirkte Fähigkeit verkürzt die laufenden Abklingzeiten deiner Fähigkeiten um {v2} s und stellt {v3} Mana wieder her.',
    {
      requires: PFAD,
      requiresAny: true,
      v: { v: [4], v2: [1.5], v3: [10] },
      atRank1: {
        triggers: [
          trig(
            'arc_zauberfluss',
            'onCast',
            [
              { op: 'cooldown', seconds: 1.5 },
              { op: 'resource', amount: 10, target: 'self' },
            ],
            { cond: { everyNth: 4 } },
          ),
        ],
      },
    },
  ),
  node(
    'arc_manaschild',
    'Manaschild',
    'mechanic',
    1,
    [7, 4],
    'barrier:arcane',
    'Erleidest du Schaden, während dein Mana zu mindestens {v} % gefüllt ist, verbrennst du {v} % deines maximalen Manas und erhältst {v3} s lang einen Schild in Höhe von {v2} % deiner maximalen LP (höchstens alle {v4} s).',
    {
      requires: ['arc_schutzrunen'],
      v: { v: [15], v2: [10], v3: [4], v4: [6] },
      atRank1: {
        triggers: [
          trig(
            'arc_manaschild',
            'onDamaged',
            [
              { op: 'resource', pct: -0.15, target: 'self' },
              { op: 'shield', pctMaxHp: 0.1, duration: 4, target: 'self' },
            ],
            { cond: { resourceAbove: 0.15 }, icd: 6 },
          ),
        ],
      },
    },
  ),

  // ── Tier 5 ────────────────────────────────────────────────────────────────
  node(
    'arc_waffenkunde',
    'Waffenkunde',
    'passive',
    3,
    [0, 5],
    'wand:arcane',
    'Vertieft die Eigenheit deiner Waffe. Runenbuch: Radius aller Runen +{v} %. Magierstab: Wirkzeit der Lanze −{v2} %. Zauberstab: Reichweite +{v3} m; auf Rang 3 feuert jeder dritte Angriff {v4} zusätzlichen Funken.',
    {
      requires: ['arc_kritische_masse'],
      v: { v: rk(10, 3), v2: rk(8, 3), v3: rk(0.5, 3), v4: ck(1, 3) },
      perRank: {
        abilityMods: [
          pmod('ar_basic_runenbuch', 'radius', 'inc', 0.1),
          pmod('ar_basic_runenbuch', 'radius3', 'inc', 0.1),
          pmod('ar_basic_magierstab', 'windup', 'inc', -0.08),
          pmod('ar_basic_zauberstab', 'range', 'add', 0.5),
        ],
      },
      atMax: { abilityMods: [pmod('ar_basic_zauberstab', 'count3', 'add', 1)] },
    },
  ),
  node(
    'arc_resonanzkaskade',
    'Resonanzkaskade',
    'synergy',
    1,
    [2, 5],
    'link:arcane',
    'Löst du eine Synergie oder Elementarreaktion aus, erhältst du {v} Mana und deine laufenden Abklingzeiten verkürzen sich um {v2} s (höchstens alle {v3} s).',
    {
      requires: ['arc_kritische_masse'],
      v: { v: [15], v2: [2], v3: [3] },
      atRank1: {
        triggers: [
          trig(
            'arc_resonanzkaskade',
            'onSynergy',
            [
              { op: 'resource', amount: 15, target: 'self' },
              { op: 'cooldown', seconds: 2 },
            ],
            { icd: 3 },
          ),
        ],
      },
    },
  ),
  node(
    'arc_seelenleiter',
    'Seelenleiter',
    'coop',
    1,
    [4, 5],
    'soul:soul',
    'Löst du einen Seelenakt aus (oder dein Partner in Resonanz mit dir), wird dein Mana vollständig aufgefüllt und beide Spieler erhalten {v} s lang Hast.',
    {
      requires: ['arc_zauberfluss'],
      v: { v: [6] },
      atRank1: {
        triggers: [
          trig('arc_seelenleiter', 'onSoulAct', [
            { op: 'resource', pct: 1, target: 'self' },
            { op: 'status', status: 'haste', duration: 6, target: 'allies' },
          ]),
        ],
      },
    },
  ),
  node('arc_zeitkruemmung', 'Zeitkrümmung', 'passive', 3, [7, 5], 'time:arcane', 'Abklingzeiten −{v} %, Abklingzeit des Flimmerschritts zusätzlich −{v2} %.', {
    requires: ['arc_manaschild'],
    v: { v: rk(2, 3), v2: rk(4, 3) },
    perRank: { stats: [add('cdr', 0.02), add('dashCdr', 0.04)] },
  }),

  // ── Tier 6 ────────────────────────────────────────────────────────────────
  node(
    'arc_thermoschock',
    'Thermoschock',
    'mechanic',
    1,
    [1, 6],
    'explosion:frost',
    'Feuertreffer deiner Fähigkeiten auf unterkühlte Gegner und Frosttreffer auf brennende Gegner lösen einen Thermoschock aus: {v} % Waffenschaden im Umkreis von {v2} m (je Richtung höchstens alle {v3} s).',
    {
      requires: ['arc_resonanzkaskade'],
      v: { v: [90], v2: [2.5], v3: [1] },
      atRank1: {
        triggers: [
          trig('arc_thermoschock_feuer', 'onSkillHit', [{ op: 'damage', coeff: 0.9, dtype: 'frost', target: 'aoeTarget', radius: 2.5, tags: ['frost', 'aoe', 'spell'], vfx: 'explosion_frost' }], {
            cond: { dtype: 'fire', targetStatus: 'chill' },
            icd: 1,
          }),
          trig('arc_thermoschock_frost', 'onSkillHit', [{ op: 'damage', coeff: 0.9, dtype: 'fire', target: 'aoeTarget', radius: 2.5, tags: ['fire', 'aoe', 'spell'], vfx: 'explosion_fire' }], {
            cond: { dtype: 'frost', targetStatus: 'burn' },
            icd: 1,
          }),
        ],
      },
    },
  ),
  node(
    'arc_entladung',
    'Arkane Entladung',
    'mechanic',
    1,
    [4, 6],
    'energy:arcane',
    'Hat Arkane Aufladung 5 Stapel, kostet deine nächste Fähigkeit kein Mana und ihre Abklingzeit beginnt um die Hälfte verkürzt. Danach verfallen alle Stapel der Aufladung.',
    { requires: ['arc_zauberfluss'], atRank1: { flags: ['ar_surge'] } },
  ),
  node(
    'arc_letzte_zuflucht',
    'Letzte Zuflucht',
    'mechanic',
    1,
    [7, 6],
    'revive:arcane',
    'Fällst du unter {v} % LP, erhältst du {v2} Barrieren ({v3} s) und der Flimmerschritt gewinnt sofort eine Aufladung zurück (höchstens alle {v4} s).',
    {
      requires: ['arc_zeitkruemmung'],
      v: { v: [30], v2: [2], v3: [5], v4: [45] },
      atRank1: {
        triggers: [
          trig(
            'arc_letzte_zuflucht',
            'onLowHp',
            [
              { op: 'status', status: 'barrier', stacks: 2, duration: 5, target: 'self' },
              { op: 'cooldown', ability: 'slot:dash', pct: 1 },
            ],
            { cond: { hpBelow: 0.3 }, icd: 45 },
          ),
        ],
      },
    },
  ),

  // ── Tier 7 ────────────────────────────────────────────────────────────────
  node('arc_elementarmeister', 'Dreiklang der Elemente', 'passive', 3, [2, 7], 'star:arcane', 'Feuer-, Frost- und Arkanschaden +{v} %.', {
    requires: ['arc_thermoschock'],
    v: { v: rk(2, 3) },
    perRank: { stats: [add('dmg_fire', 0.02), add('dmg_frost', 0.02), add('dmg_arcane', 0.02)] },
  }),
  node(
    'arc_grosses_finale',
    'Großes Finale',
    'passive',
    2,
    [4, 7],
    'eclipse:arcane',
    'Deine ultimative Fähigkeit lädt {v} % schneller auf. Wirkst du sie, erhältst du {v2} % deines maximalen Manas zurück.',
    {
      requires: ['arc_entladung'],
      v: { v: rk(5, 2), v2: ck(50, 2) },
      perRank: { stats: [add('ultCharge', 0.05)] },
      atRank1: { triggers: [trig('arc_grosses_finale', 'onUltimate', [{ op: 'resource', pct: 0.5, target: 'self' }])] },
    },
  ),
  node(
    'arc_geteilte_weisheit',
    'Geteilte Weisheit',
    'coop',
    1,
    [6, 7],
    'duo:arcane',
    'Solange dein Partner höchstens {v} m entfernt ist, sind eure Abklingzeiten um {v2} % verkürzt.',
    {
      requires: ['arc_letzte_zuflucht'],
      v: { v: [8], v2: [6] },
      atRank1: {
        triggers: [
          trig(
            'arc_geteilte_weisheit',
            'onInterval',
            [{ op: 'buff', id: 'arc_geteilte_weisheit', name: 'Geteilte Weisheit', icon: 'duo:arcane', stats: [add('cdr', 0.06)], duration: 1.5, target: 'allies' }],
            { interval: 1, cond: { partnerWithin: 8 } },
          ),
        ],
      },
    },
  ),

  // ── Tier 8 ────────────────────────────────────────────────────────────────
  node(
    'arc_zehrende_macht',
    'Zehrende Macht',
    'keystone',
    1,
    [4, 8],
    'void:arcane',
    'Du verursachst {v} % mehr Schaden und jeder getötete Gegner stellt {v3} zusätzliches Mana wieder her. Dafür regeneriert dein Mana {v2} % langsamer.',
    {
      requires: ['arc_grosses_finale'],
      requiredLevel: 30,
      v: { v: [18], v2: [60], v3: [5] },
      atRank1: {
        stats: [more('power', 0.18), more('resourceRegen', -0.6)],
        triggers: [trig('arc_zehrende_macht', 'onKill', [{ op: 'resource', amount: 5, target: 'self' }])],
      },
    },
  ),
];

export const ARKANISTIN_CLASS_TREE: TalentTreeDef = tree(
  {
    id: 'arkanistin_class',
    name: 'Pfad der Weberin',
    desc: 'Allgemeiner Klassenbaum: Mana und Arkane Aufladung, die drei Grundzauber, der Flimmerschritt und das Zusammenspiel der Elemente.',
    kind: 'class',
    color: ARKANISTIN_COLOR,
  },
  TIERS,
  nodes,
);
