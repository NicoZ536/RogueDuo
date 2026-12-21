/**
 * 'ar_feuer' — specialisation tree Feuer (node prefix `arf_`, 20 nodes, 33 ranks).
 * Explosive damage, burn and burning ground. Skills: Meteor, Flammenwand. Ultimate: Inferno.
 *
 * Exclusive choices: Meteor form (Komet ⟷ Sternschnuppen), Flammenwand form (Feuerring ⟷ Flammenschneise) and the
 * path (Flächenbrand ⟷ Weißglut). Partner nodes: Kettenreaktion, Kreuzfeuer, Letzte Glut. Keystone: Weltenbrand.
 *
 * Engine requirements of this tree (docs/classes/arkanistin.md § 5): ability flag `ar_flammenwand` · `ring`,
 * bundle flag `ar_burn_spread`, effect script `ar_burn_detonate`. Weltenbrand uses the engine-generic flags
 * `dtype:fire` / `tag:fire`.
 */
import type { TalentNode, TalentTreeDef } from '../../../types';
import { SPEC_TIERS, add, aflag, more, node, pmod, rk, ck, tree, trig } from './helpers';

const METEOR_FORM = ['arf_meteor_komet', 'arf_meteor_schauer'];
const WAND_FORM = ['arf_wand_feuerring', 'arf_wand_schneise'];
const PFAD = ['arf_pfad_flaechenbrand', 'arf_pfad_weissglut'];

const nodes: TalentNode[] = [
  // ── Tier 0 ────────────────────────────────────────────────────────────────
  node('arf_pyromanie', 'Pyromanie', 'passive', 3, [4, 0], 'flame:fire', 'Feuerschaden +{v} %, Chance auf Statuseffekte +{v2} %.', {
    v: { v: rk(3, 3), v2: rk(3, 3) },
    perRank: { stats: [add('dmg_fire', 0.03), add('statusChance', 0.03)] },
  }),

  // ── Tier 1 ────────────────────────────────────────────────────────────────
  node(
    'arf_meteor',
    'Meteor',
    'active',
    1,
    [1, 1],
    'meteor:fire',
    'Schaltet die Fähigkeit Meteor frei: Nach kurzer Verzögerung schlägt ein Meteor am Zielort ein, setzt Gegner in Brand und hinterlässt ein Feuerfeld.',
    { requires: ['arf_pyromanie'], requiredLevel: 4, previewAbility: 'ar_meteor', atRank1: { grantAbilities: ['ar_meteor'] } },
  ),
  node(
    'arf_sengende_hitze',
    'Sengende Hitze',
    'passive',
    3,
    [7, 1],
    'ember:fire',
    'Schaden über Zeit +{v} %. Direkte Feuertreffer deiner Fähigkeiten setzen Gegner mit {v2} % Chance in Brand.',
    {
      requires: ['arf_pyromanie'],
      v: { v: rk(4, 3), v2: ck(25, 3) },
      perRank: { stats: [add('dmgDot', 0.04)] },
      atRank1: { triggers: [trig('arf_sengende_hitze', 'onSkillHit', [{ op: 'status', status: 'burn', target: 'target' }], { cond: { dtype: 'fire' }, chance: 0.25 })] },
    },
  ),

  // ── Tier 2 ────────────────────────────────────────────────────────────────
  node('arf_einschlagskrater', 'Einschlagskrater', 'mod', 3, [1, 2], 'explosion:fire', 'Meteor: Radius +{v} m, Einschlagsverzögerung −{v2} s.', {
    requires: ['arf_meteor'],
    previewAbility: 'ar_meteor',
    v: { v: rk(0.3, 3), v2: rk(0.15, 3) },
    perRank: { abilityMods: [pmod('ar_meteor', 'radius', 'add', 0.3), pmod('ar_meteor', 'delay', 'add', -0.15)] },
  }),
  node(
    'arf_flammenwand',
    'Flammenwand',
    'active',
    1,
    [4, 2],
    'flame:fire',
    'Schaltet die Fähigkeit Flammenwand frei: eine Wand aus Feuer quer zur Zielrichtung, die Gegner verbrennt, solange sie darin stehen.',
    { requires: ['arf_pyromanie'], requiredLevel: 8, previewAbility: 'ar_flammenwand', atRank1: { grantAbilities: ['ar_flammenwand'] } },
  ),
  node(
    'arf_lauffeuer',
    'Lauffeuer',
    'passive',
    2,
    [7, 2],
    'wind:fire',
    'Deine Statuseffekte halten {v} % länger. Stirbt ein Gegner, der durch dich brennt, springt sein Brand auf alle Gegner im Umkreis von 3,5 m über.',
    {
      requires: ['arf_sengende_hitze'],
      v: { v: rk(8, 2) },
      perRank: { stats: [add('statusDuration', 0.08)] },
      atRank1: { flags: ['ar_burn_spread'] },
    },
  ),

  // ── Tier 3 ────────────────────────────────────────────────────────────────
  node(
    'arf_meteor_komet',
    'Komet',
    'branch',
    1,
    [0, 3],
    'meteor:fire',
    'Meteor wird zum Kometen: {v} % mehr Einschlagsschaden und +{v2} m Radius, aber er schlägt {v3} s später ein und seine Abklingzeit steigt um {v4} s. Schließt Sternschnuppen aus.',
    {
      requires: ['arf_einschlagskrater'],
      exclusiveGroup: 'arf_meteor_form',
      previewAbility: 'ar_meteor',
      v: { v: [50], v2: [1], v3: [0.5], v4: [4] },
      atRank1: {
        abilityMods: [pmod('ar_meteor', 'coeff', 'inc', 0.5), pmod('ar_meteor', 'radius', 'add', 1), pmod('ar_meteor', 'delay', 'add', 0.5), pmod('ar_meteor', 'cooldown', 'add', 4)],
      },
    },
  ),
  node(
    'arf_meteor_schauer',
    'Sternschnuppen',
    'branch',
    1,
    [2, 3],
    'star:fire',
    'Meteor erhält {v} zusätzliche Aufladung und {v2} s weniger Abklingzeit. Jeder Einschlag verursacht dafür {v3} % weniger Schaden und ist {v4} m kleiner. Schließt Komet aus.',
    {
      requires: ['arf_einschlagskrater'],
      exclusiveGroup: 'arf_meteor_form',
      previewAbility: 'ar_meteor',
      v: { v: [1], v2: [3], v3: [30], v4: [0.6] },
      atRank1: {
        abilityMods: [pmod('ar_meteor', 'charges', 'add', 1), pmod('ar_meteor', 'cooldown', 'add', -3), pmod('ar_meteor', 'coeff', 'more', -0.3), pmod('ar_meteor', 'radius', 'add', -0.6)],
      },
    },
  ),
  node(
    'arf_wand_feuerring',
    'Feuerring',
    'branch',
    1,
    [4, 3],
    'aura:fire',
    'Flammenwand wird zu einem geschlossenen Ring um dich (Ringradius = halbe Wandlänge). Er hält {v} s länger und verlangsamt jeden Gegner, den er verbrennt. Schließt Flammenschneise aus.',
    {
      requires: ['arf_flammenwand'],
      exclusiveGroup: 'arf_wand_form',
      previewAbility: 'ar_flammenwand',
      v: { v: [2] },
      atRank1: { abilityMods: [aflag('ar_flammenwand', 'ring'), pmod('ar_flammenwand', 'duration', 'add', 2), pmod('ar_flammenwand', 'st_slow', 'add', 1)] },
    },
  ),
  node(
    'arf_wand_schneise',
    'Flammenschneise',
    'branch',
    1,
    [6, 3],
    'slash:fire',
    'Flammenwand ist {v} % länger und verursacht {v2} % mehr Schaden, erlischt aber {v3} s früher. Schließt Feuerring aus.',
    {
      requires: ['arf_flammenwand'],
      exclusiveGroup: 'arf_wand_form',
      previewAbility: 'ar_flammenwand',
      v: { v: [50], v2: [40], v3: [2] },
      atRank1: {
        abilityMods: [pmod('ar_flammenwand', 'radius', 'inc', 0.5), pmod('ar_flammenwand', 'tickCoeff', 'inc', 0.4), pmod('ar_flammenwand', 'duration', 'add', -2)],
      },
    },
  ),
  node(
    'arf_brandmal',
    'Brandmal',
    'mechanic',
    1,
    [8, 3],
    'target:fire',
    'Gegner, die du in Brand setzt, erleiden {v2} s lang {v} % mehr Schaden aus allen Quellen – auch von deinem Partner.',
    {
      requires: ['arf_lauffeuer'],
      v: { v: [8], v2: [4] },
      atRank1: {
        triggers: [
          trig('arf_brandmal', 'onStatusApplied', [{ op: 'buff', id: 'arf_brandmal', name: 'Brandmal', icon: 'target:fire', stats: [more('damageTaken', 0.08)], duration: 4, target: 'target' }], {
            cond: { status: 'burn' },
          }),
        ],
      },
    },
  ),

  // ── Tier 4 ────────────────────────────────────────────────────────────────
  node(
    'arf_kettenreaktion',
    'Kettenreaktion',
    'synergy',
    1,
    [1, 4],
    'link:fire',
    'Löst du eine Synergie oder Elementarreaktion aus, entsteht an ihrem Ort {v} s lang ein Feuerfeld ({v4} % Waffenschaden je Impuls) und deine ultimative Fähigkeit lädt sich um {v2} auf (höchstens alle {v3} s).',
    {
      requires: METEOR_FORM,
      requiresAny: true,
      v: { v: [5], v2: [6], v3: [4], v4: [30] },
      atRank1: {
        triggers: [
          trig(
            'arf_kettenreaktion',
            'onSynergy',
            [
              { op: 'zone', zone: 'fire_field', at: 'target', duration: 5, coeff: 0.3, dtype: 'fire' },
              { op: 'ultCharge', amount: 6, target: 'self' },
            ],
            { icd: 4 },
          ),
        ],
      },
    },
  ),
  node(
    'arf_pfad_flaechenbrand',
    'Flächenbrand',
    'branch',
    1,
    [3, 4],
    'flame:fire',
    'Deine Flächen sind {v} % größer und dein Schaden über Zeit ist um {v2} % erhöht. Jede {v3}. Entzündung hinterlässt unter dem Ziel {v4} s lang ein Feuerfeld (höchstens alle {v5} s). Schließt Weißglut aus.',
    {
      requires: WAND_FORM,
      requiresAny: true,
      exclusiveGroup: 'arf_pfad',
      v: { v: [15], v2: [25], v3: [5], v4: [3], v5: [1.5] },
      atRank1: {
        stats: [add('areaSize', 0.15), add('dmgDot', 0.25)],
        // the icd is essential: the field itself ignites enemies, without it fields would breed fields
        triggers: [trig('arf_pfad_flaechenbrand', 'onStatusApplied', [{ op: 'zone', zone: 'fire_field', at: 'target', duration: 3, dtype: 'fire' }], { cond: { status: 'burn', everyNth: 5 }, icd: 1.5 })],
      },
    },
  ),
  node(
    'arf_pfad_weissglut',
    'Weißglut',
    'branch',
    1,
    [5, 4],
    'crit:fire',
    'Feuerfähigkeiten treffen mit {v} % höherer Chance kritisch. Kritische Feuertreffer lassen den Brand des Ziels verpuffen: je Stapel {v2} % Waffenschaden an allen Gegnern im Umkreis von {v3} m, der Brand erlischt (höchstens alle {v4} s). Schließt Flächenbrand aus.',
    {
      requires: WAND_FORM,
      requiresAny: true,
      exclusiveGroup: 'arf_pfad',
      v: { v: [10], v2: [45], v3: [2.5], v4: [0.5] },
      atRank1: {
        abilityMods: [pmod('tag:fire', 'critBonus', 'add', 0.1)],
        triggers: [
          trig('arf_pfad_weissglut', 'onCrit', [{ op: 'script', id: 'ar_burn_detonate', args: { coeffPerStack: 0.45, radius: 2.5 } }], {
            cond: { dtype: 'fire', targetStatus: 'burn' },
            icd: 0.5,
          }),
        ],
      },
    },
  ),
  node(
    'arf_kreuzfeuer',
    'Kreuzfeuer',
    'coop',
    1,
    [7, 4],
    'duo:fire',
    'Solange dein Partner mehr als {v} m von dir entfernt kämpft (oder du allein bist), verursachst du {v2} % mehr Flächenschaden. Wirkst du eine Feuerfähigkeit, während er höchstens {v} m entfernt ist, erhält er {v4} s lang {v3} % mehr Schaden.',
    {
      requires: ['arf_brandmal'],
      v: { v: [6], v2: [12], v3: [8], v4: [5] },
      atRank1: {
        triggers: [
          trig('arf_kreuzfeuer_fern', 'onInterval', [{ op: 'buff', id: 'arf_kreuzfeuer', name: 'Kreuzfeuer', icon: 'duo:fire', stats: [add('dmgAoe', 0.12)], duration: 1.5, target: 'self' }], {
            interval: 1,
            cond: { partnerBeyond: 6 },
          }),
          trig('arf_kreuzfeuer_nah', 'onCast', [{ op: 'buff', id: 'arf_flammenpakt', name: 'Flammenpakt', icon: 'flame:fire', stats: [add('power', 0.08)], duration: 5, target: 'partner' }], {
            cond: { abilityTag: 'fire', partnerWithin: 6 },
          }),
        ],
      },
    },
  ),

  // ── Tier 5 ────────────────────────────────────────────────────────────────
  node(
    'arf_inferno',
    'Inferno',
    'ultimate',
    1,
    [4, 5],
    'meteor:fire',
    'Schaltet die ultimative Fähigkeit Inferno frei: Ein Meteorhagel geht auf das Zielgebiet nieder und setzt alles in Brand.',
    { requires: PFAD, requiresAny: true, requiredLevel: 12, previewAbility: 'ar_inferno', atRank1: { grantAbilities: ['ar_inferno'] } },
  ),
  node(
    'arf_letzte_glut',
    'Letzte Glut',
    'coop',
    1,
    [7, 5],
    'revive:fire',
    'Wird dein Partner kampfunfähig, lodert um ihn eine Feuernova auf ({v} % Waffenschaden im Umkreis von {v2} m, stößt Gegner zurück). Deine Fähigkeiten sind sofort wieder bereit und du erhältst {v3} s lang {v4} Stapel Macht.',
    {
      requires: ['arf_kreuzfeuer'],
      v: { v: [150], v2: [4], v3: [8], v4: [3] },
      atRank1: {
        triggers: [
          trig('arf_letzte_glut', 'onAllyDowned', [
            { op: 'damage', coeff: 1.5, dtype: 'fire', target: 'aoeTarget', radius: 4, tags: ['fire', 'aoe', 'spell'], vfx: 'nova_fire' },
            { op: 'knockback', force: 4, target: 'aoeTarget', radius: 4 },
            { op: 'cooldown', pct: 1 },
            { op: 'status', status: 'might', stacks: 3, duration: 8, target: 'self' },
          ]),
        ],
      },
    },
  ),

  // ── Tier 6 ────────────────────────────────────────────────────────────────
  node('arf_hoellenregen', 'Höllenregen', 'mod', 3, [4, 6], 'storm:fire', 'Inferno: {v} zusätzliche(r) Meteor(e), Einschlagsradius +{v2} m.', {
    requires: ['arf_inferno'],
    previewAbility: 'ar_inferno',
    v: { v: rk(1, 3), v2: rk(0.2, 3) },
    perRank: { abilityMods: [pmod('ar_inferno', 'count', 'add', 1), pmod('ar_inferno', 'radius', 'add', 0.2)] },
  }),

  // ── Tier 7 ────────────────────────────────────────────────────────────────
  node(
    'arf_weltenbrand',
    'Weltenbrand',
    'keystone',
    1,
    [3, 7],
    'eclipse:fire',
    'Alle deine Zauber verursachen Feuerschaden und zählen als Feuerfähigkeiten – auch Frostnova, Arkaner Strahl und deine Grundangriffe. Feuerschaden +{v} %. Dafür erleidest du {v2} % mehr Schaden.',
    {
      requires: ['arf_inferno'],
      requiredLevel: 30,
      v: { v: [15], v2: [15] },
      atRank1: {
        abilityMods: [aflag('tag:spell', 'dtype:fire'), aflag('tag:spell', 'tag:fire')],
        stats: [add('dmg_fire', 0.15), more('damageTaken', 0.15)],
      },
    },
  ),
  node('arf_meisterin_des_feuers', 'Meisterin des Feuers', 'mastery', 5, [5, 7], 'sun:fire', 'Feuerschaden +{v} %, Flächenschaden +{v2} %.', {
    requires: ['arf_hoellenregen'],
    v: { v: rk(2, 5), v2: rk(2, 5) },
    perRank: { stats: [add('dmg_fire', 0.02), add('dmgAoe', 0.02)] },
  }),
];

export const ARKANISTIN_FEUER_TREE: TalentTreeDef = tree(
  {
    id: 'ar_feuer',
    name: 'Feuer',
    desc: 'Explosionen, Brand und brennender Boden. Meteor, Flammenwand und die ultimative Fähigkeit Inferno.',
    kind: 'spec',
    specId: 'ar_feuer',
    color: '#ff7a3c',
  },
  SPEC_TIERS,
  nodes,
);
