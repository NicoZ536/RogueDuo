/**
 * 'vernichter_class' — general class tree "Pfad der Eisenwacht" (node prefix `vnc_`, 27 nodes, 52 ranks).
 * Three lanes: left (x 0–2) rage economy and basic attacks, middle (x 3–5) the three signature skills
 * (Zerschmetterer, Wirbelsturm, Kriegsschrei), right (x 6–8) toughness, Schlachtenzorn and co-op.
 * Exclusive choices: dash form (Wutsprung / Eisenschritt) and rage style (Schwelende / Entfesselte Wut).
 * Everything except the keystone flag `vn_rage_no_decay` uses params, statuses and effect ops the sim already has.
 */
import type { TalentNode, TalentTreeDef } from '../../../types';
import { LEVEL_KEYSTONE, SCHLACHTENZORN_STACK, VERNICHTER_COLOR, add, ck, inc, more, node, pmod, rk, tree, trig } from './helpers';

const TIERS = [0, 2, 5, 8, 12, 16, 20, 25, 30] as const;

const nodes: TalentNode[] = [
  // ── Tier 0 ────────────────────────────────────────────────────────────────
  node('vnc_eisenwacht', 'Eid der Eisenwacht', 'passive', 3, [4, 0], 'seal:blood', 'Maximale LP +{v} %, Nahkampfschaden +{v2} %.', {
    v: { v: rk(3, 3), v2: rk(2, 3) },
    perRank: { stats: [inc('maxHp', 0.03), add('dmgMelee', 0.02)] },
  }),

  // ── Tier 1 ────────────────────────────────────────────────────────────────
  node('vnc_aufgestaute_wut', 'Aufgestaute Wut', 'passive', 3, [1, 1], 'rage:blood', 'Maximale Wut +{v}. Zu Beginn jedes Raums erhältst du {v2} Wut.', {
    requires: ['vnc_eisenwacht'],
    v: { v: rk(5, 3), v2: ck(20, 3) },
    perRank: { stats: [add('resourceMax', 5)] },
    atRank1: { triggers: [trig('vnc_aufgestaute_wut', 'onRoomStart', [{ op: 'resource', amount: 20, target: 'self' }])] },
  }),
  node('vnc_hallender_schrei', 'Hallender Schrei', 'mod', 3, [4, 1], 'roar:physical', 'Kriegsschrei: Abklingzeit −{v} %, Radius +{v2} m.', {
    requires: ['vnc_eisenwacht'],
    previewAbility: 'vn_kriegsschrei',
    v: { v: rk(8, 3), v2: rk(0.5, 3) },
    perRank: { abilityMods: [pmod('vn_kriegsschrei', 'cooldown', 'inc', -0.08), pmod('vn_kriegsschrei', 'radius', 'add', 0.5)] },
  }),
  node('vnc_narbengewebe', 'Narbengewebe', 'passive', 3, [7, 1], 'armor:physical', 'Rüstung +{v} %, LP-Regeneration +{v2} pro Sekunde.', {
    requires: ['vnc_eisenwacht'],
    v: { v: rk(5, 3), v2: rk(0.6, 3) },
    perRank: { stats: [inc('armor', 0.05), add('hpRegen', 0.6)] },
  }),

  // ── Tier 2 ────────────────────────────────────────────────────────────────
  node(
    'vnc_ansturm_wutsprung',
    'Wutsprung',
    'branch',
    1,
    [0, 2],
    'dash:blood',
    'Ansturm erzeugt {v} Wut und verleiht dir {v2} s Hast, seine Abklingzeit ist aber {v3} s länger. Schließt Eisenschritt aus.',
    {
      requires: ['vnc_aufgestaute_wut'],
      exclusiveGroup: 'vnc_ansturm_form',
      previewAbility: 'vn_dash',
      v: { v: [10], v2: [2], v3: [1] },
      atRank1: {
        abilityMods: [pmod('vn_dash', 'self_haste', 'add', 2), pmod('vn_dash', 'cooldown', 'add', 1)],
        triggers: [trig('vnc_ansturm_wutsprung', 'onDash', [{ op: 'resource', amount: 10, target: 'self' }])],
      },
    },
  ),
  node(
    'vnc_ansturm_eisenschritt',
    'Eisenschritt',
    'branch',
    1,
    [2, 2],
    'dash:physical',
    'Ansturm verleiht dir {v} s Bollwerk und macht dich {v2} s unaufhaltsam, reicht aber {v3} m weniger weit. Schließt Wutsprung aus.',
    {
      requires: ['vnc_aufgestaute_wut'],
      exclusiveGroup: 'vnc_ansturm_form',
      previewAbility: 'vn_dash',
      v: { v: [3], v2: [1], v3: [1.5] },
      atRank1: {
        abilityMods: [pmod('vn_dash', 'self_fortify', 'add', 3), pmod('vn_dash', 'self_unstoppable', 'add', 1), pmod('vn_dash', 'distance', 'add', -1.5)],
      },
    },
  ),
  node('vnc_zertruemmern', 'Zertrümmern', 'mod', 3, [4, 2], 'smash:physical', 'Zerschmetterer: Schaden +{v} % (auch das Nachbeben), Betäubung +{v2} s.', {
    requires: ['vnc_hallender_schrei'],
    previewAbility: 'vn_zerschmetterer',
    v: { v: rk(8, 3), v2: rk(0.15, 3) },
    perRank: {
      abilityMods: [
        pmod('vn_zerschmetterer', 'coeff', 'inc', 0.08),
        pmod('vn_zerschmetterer', 'aftershockCoeff', 'inc', 0.08),
        pmod('vn_zerschmetterer', 'st_stun_dur', 'add', 0.15),
      ],
    },
  }),
  node(
    'vnc_schmerz_zu_zorn',
    'Schmerz zu Zorn',
    'mechanic',
    1,
    [7, 2],
    'heart_broken:blood',
    'Erlittene Treffer erzeugen {v} zusätzliche Wut (höchstens alle 0,5 s). Fällst du unter 35 % LP, erhältst du sofort {v2} Wut und {v3} Stapel Macht (höchstens alle 10 s).',
    {
      requires: ['vnc_narbengewebe'],
      v: { v: [3], v2: [40], v3: [2] },
      atRank1: {
        triggers: [
          trig('vnc_schmerz_zu_zorn_hit', 'onDamaged', [{ op: 'resource', amount: 3, target: 'self' }], { icd: 0.5 }),
          trig(
            'vnc_schmerz_zu_zorn_low',
            'onLowHp',
            [
              { op: 'resource', amount: 40, target: 'self' },
              { op: 'status', status: 'might', stacks: 2, target: 'self' },
            ],
            { cond: { hpBelow: 0.35 }, icd: 10 },
          ),
        ],
      },
    },
  ),

  // ── Tier 3 ────────────────────────────────────────────────────────────────
  node(
    'vnc_waffenmeister',
    'Waffenmeister',
    'passive',
    3,
    [1, 3],
    'greatsword:physical',
    'Großschwert: Schwungbogen +{v}°. Kriegshammer: Betäubung des Bodenschlags +{v2} s. Doppelaxt: Blutungschance +{v3} %.',
    {
      requires: ['vnc_ansturm_wutsprung', 'vnc_ansturm_eisenschritt'],
      requiresAny: true,
      v: { v: rk(10, 3), v2: rk(0.15, 3), v3: rk(10, 3) },
      perRank: {
        abilityMods: [
          pmod('vn_basic_grossschwert', 'arc', 'add', 10),
          pmod('vn_basic_grossschwert', 'arc3', 'add', 10),
          pmod('vn_basic_kriegshammer', 'stunDur', 'add', 0.15),
          pmod('vn_basic_doppelaxt', 'st_bleed', 'add', 0.1),
        ],
      },
    },
  ),
  node('vnc_klingensturm', 'Klingensturm', 'mod', 3, [4, 3], 'spin:physical', 'Wirbelsturm: Schaden +{v} %, Radius +{v2} m.', {
    requires: ['vnc_zertruemmern'],
    previewAbility: 'vn_wirbelsturm',
    v: { v: rk(8, 3), v2: rk(0.2, 3) },
    perRank: { abilityMods: [pmod('vn_wirbelsturm', 'coeff', 'inc', 0.08), pmod('vn_wirbelsturm', 'radius', 'add', 0.2)] },
  }),
  node(
    'vnc_lodernder_zorn',
    'Lodernder Zorn',
    'mechanic',
    1,
    [7, 3],
    'flame:blood',
    'Fähigkeitstreffer gegen Elitegegner und Bosse gewähren ebenfalls einen Stapel Schlachtenzorn (höchstens alle {v} s).',
    {
      requires: ['vnc_schmerz_zu_zorn'],
      v: { v: [2] },
      atRank1: {
        triggers: [
          trig('vnc_lodernder_zorn_elite', 'onSkillHit', [SCHLACHTENZORN_STACK], { cond: { targetIsElite: true }, icd: 2 }),
          trig('vnc_lodernder_zorn_boss', 'onSkillHit', [SCHLACHTENZORN_STACK], { cond: { targetIsBoss: true }, icd: 2 }),
        ],
      },
    },
  ),

  // ── Tier 4 ────────────────────────────────────────────────────────────────
  node(
    'vnc_wut_schwelend',
    'Schwelende Wut',
    'branch',
    1,
    [0, 4],
    'rage:fire',
    'Solange deine Wut bei mindestens {v} % liegt, verursachst du {v2} % mehr Schaden und greifst {v3} % schneller an. Schließt Entfesselte Wut aus.',
    {
      requires: ['vnc_waffenmeister'],
      exclusiveGroup: 'vnc_wut_form',
      v: { v: [60], v2: [10], v3: [6] },
      atRank1: {
        triggers: [
          trig(
            'vnc_wut_schwelend',
            'onInterval',
            [{ op: 'buff', id: 'vnc_wut_schwelend', name: 'Schwelende Wut', stats: [add('power', 0.1), add('attackSpeed', 0.06)], duration: 1.5, target: 'self', icon: 'rage:fire' }],
            { interval: 1, cond: { resourceAbove: 0.6 } },
          ),
        ],
      },
    },
  ),
  node(
    'vnc_wut_entfesselt',
    'Entfesselte Wut',
    'branch',
    1,
    [2, 4],
    'explosion:blood',
    'Wirkst du eine Fähigkeit, während deine Wut unter {v} % liegt, verkürzen sich die laufenden Abklingzeiten deiner Fähigkeiten um {v2} s (höchstens alle {v3} s). Schließt Schwelende Wut aus.',
    {
      requires: ['vnc_waffenmeister'],
      exclusiveGroup: 'vnc_wut_form',
      v: { v: [50], v2: [1.5], v3: [3] },
      atRank1: { triggers: [trig('vnc_wut_entfesselt', 'onCast', [{ op: 'cooldown', seconds: 1.5 }], { cond: { resourceBelow: 0.5 }, icd: 3 })] },
    },
  ),
  node(
    'vnc_schlagfolge',
    'Schlagfolge',
    'mechanic',
    1,
    [4, 4],
    'chain:physical',
    'Zerschmetterer und Wirbelsturm verkürzen beim Wirken die laufende Abklingzeit des jeweils anderen um {v} s.',
    {
      requires: ['vnc_klingensturm'],
      v: { v: [2] },
      atRank1: {
        triggers: [
          trig('vnc_schlagfolge_zs', 'onCast', [{ op: 'cooldown', ability: 'vn_wirbelsturm', seconds: 2 }], { cond: { abilityId: 'vn_zerschmetterer' } }),
          trig('vnc_schlagfolge_ws', 'onCast', [{ op: 'cooldown', ability: 'vn_zerschmetterer', seconds: 2 }], { cond: { abilityId: 'vn_wirbelsturm' } }),
        ],
      },
    },
  ),
  node(
    'vnc_waffenbrueder',
    'Waffenbrüder',
    'coop',
    1,
    [6, 4],
    'duo:blood',
    'Wirkst du Kriegsschrei, während dein Partner höchstens {v} m entfernt ist, erhaltet ihr beide {v2} s Hast und werdet um {v3} % eurer maximalen LP geheilt.',
    {
      requires: ['vnc_lodernder_zorn'],
      v: { v: [8], v2: [4], v3: [6] },
      atRank1: {
        triggers: [
          trig(
            'vnc_waffenbrueder',
            'onCast',
            [
              { op: 'status', status: 'haste', duration: 4, target: 'allies' },
              { op: 'heal', pctMaxHp: 0.06, target: 'allies', vfx: 'heal_blood' },
            ],
            { cond: { abilityId: 'vn_kriegsschrei', partnerWithin: 8 } },
          ),
        ],
      },
    },
  ),
  node('vnc_unbeugsam', 'Unbeugsam', 'passive', 2, [8, 4], 'fist:physical', 'Kontrolleffekte gegen dich sind {v} % kürzer, erlittener Schaden −{v2} %.', {
    requires: ['vnc_lodernder_zorn'],
    v: { v: rk(8, 2), v2: rk(2, 2) },
    perRank: { stats: [add('ccResist', 0.08), more('damageTaken', -0.02)] },
  }),

  // ── Tier 5 ────────────────────────────────────────────────────────────────
  node(
    'vnc_blutzoll',
    'Blutzoll',
    'passive',
    3,
    [1, 5],
    'blood:blood',
    'Schaden gegen Ziele mit negativen Effekten +{v} %. Grundangriffstreffer gegen blutende Ziele erzeugen {v2} zusätzliche Wut (höchstens alle {v3} s).',
    {
      requires: ['vnc_wut_schwelend', 'vnc_wut_entfesselt'],
      requiresAny: true,
      v: { v: rk(3, 3), v2: ck(2, 3), v3: ck(0.4, 3) },
      perRank: { stats: [add('dmgVsStatus', 0.03)] },
      atRank1: { triggers: [trig('vnc_blutzoll', 'onBasicHit', [{ op: 'resource', amount: 2, target: 'self' }], { cond: { targetStatus: 'bleed' }, icd: 0.4 })] },
    },
  ),
  node('vnc_markerschuetternd', 'Markerschütternd', 'mod', 2, [3, 5], 'roar:blood', 'Kriegsschrei: erzeugt {v} zusätzliche Wut, Schwäche hält {v2} s länger an.', {
    requires: ['vnc_schlagfolge'],
    previewAbility: 'vn_kriegsschrei',
    v: { v: rk(5, 2), v2: rk(1.5, 2) },
    perRank: { abilityMods: [pmod('vn_kriegsschrei', 'cost', 'add', -5), pmod('vn_kriegsschrei', 'st_weaken_dur', 'add', 1.5)] },
  }),
  node(
    'vnc_zermalmer',
    'Zermalmer',
    'passive',
    2,
    [5, 5],
    'hammer:physical',
    'Fähigkeitsschaden +{v} %. Treffer gegen betäubte Gegner machen sie {v2} s lang verwundbar (höchstens alle {v3} s).',
    {
      requires: ['vnc_schlagfolge'],
      v: { v: rk(3, 2), v2: ck(3, 2), v3: ck(4, 2) },
      perRank: { stats: [add('dmgSkill', 0.03)] },
      atRank1: {
        triggers: [trig('vnc_zermalmer', 'onHit', [{ op: 'status', status: 'vulnerable', duration: 3, target: 'target' }], { cond: { targetStatus: 'stun' }, icd: 4 })],
      },
    },
  ),
  node(
    'vnc_blutsbande',
    'Blutsbande',
    'synergy',
    1,
    [7, 5],
    'link:blood',
    'Löst du mit deinem Partner eine Synergie aus, erhältst du {v} Wut und einen Stapel Schlachtenzorn (höchstens alle {v2} s).',
    {
      requires: ['vnc_waffenbrueder'],
      v: { v: [25], v2: [3] },
      atRank1: { triggers: [trig('vnc_blutsbande', 'onSynergy', [{ op: 'resource', amount: 25, target: 'self' }, SCHLACHTENZORN_STACK], { icd: 3 })] },
    },
  ),

  // ── Tier 6 ────────────────────────────────────────────────────────────────
  node(
    'vnc_wuchtiger_rhythmus',
    'Wuchtiger Rhythmus',
    'passive',
    2,
    [1, 6],
    'time:physical',
    'Angriffstempo +{v} %. Jeder {v2}. Grundangriffstreffer löst eine Schockwelle aus, die Gegnern im Umkreis von {v3} m um das Ziel {v4} % Angriffskraft als Schaden zufügt.',
    {
      requires: ['vnc_blutzoll'],
      v: { v: rk(3, 2), v2: ck(4, 2), v3: ck(2.5, 2), v4: ck(60, 2) },
      perRank: { stats: [add('attackSpeed', 0.03)] },
      atRank1: {
        triggers: [
          trig('vnc_wuchtiger_rhythmus', 'onBasicHit', [{ op: 'damage', coeff: 0.6, dtype: 'physical', target: 'aoeTarget', radius: 2.5, tags: ['aoe'], vfx: 'burst_physical' }], {
            cond: { everyNth: 4 },
          }),
        ],
      },
    },
  ),
  node('vnc_urgewalt', 'Urgewalt', 'mod', 2, [4, 6], 'quake:physical', 'Zerschmetterer ignoriert weitere {v} % der gegnerischen Rüstung und kostet {v2} Wut weniger.', {
    requires: ['vnc_zermalmer'],
    previewAbility: 'vn_zerschmetterer',
    v: { v: rk(15, 2), v2: rk(4, 2) },
    perRank: { abilityMods: [pmod('vn_zerschmetterer', 'armorPen', 'add', 0.15), pmod('vn_zerschmetterer', 'cost', 'add', -4)] },
  }),
  node(
    'vnc_letztes_gefecht',
    'Letztes Gefecht',
    'coop',
    1,
    [7, 6],
    'revive:blood',
    'Wird dein Partner kampfunfähig, erhältst du {v} Wut, {v2} Stapel Bollwerk und wirst {v3} s unaufhaltsam. Solange er am Boden liegt, belebst du ihn im Kampf {v4} % schneller wieder.',
    {
      requires: ['vnc_blutsbande'],
      v: { v: [50], v2: [2], v3: [3], v4: [40] },
      atRank1: {
        triggers: [
          trig('vnc_letztes_gefecht_down', 'onAllyDowned', [
            { op: 'resource', amount: 50, target: 'self' },
            { op: 'status', status: 'fortify', stacks: 2, duration: 8, target: 'self' },
            { op: 'status', status: 'unstoppable', duration: 3, target: 'self' },
          ]),
          trig(
            'vnc_letztes_gefecht_wacht',
            'onInterval',
            [{ op: 'buff', id: 'vnc_letztes_gefecht', name: 'Letztes Gefecht', stats: [add('reviveSpeed', 0.4)], duration: 1.5, target: 'self', icon: 'revive:blood' }],
            { interval: 1, cond: { partnerDowned: true } },
          ),
        ],
      },
    },
  ),

  // ── Tier 7 ────────────────────────────────────────────────────────────────
  node('vnc_schlaechter', 'Schlächter', 'passive', 3, [1, 7], 'skull:blood', 'Schaden gegen Elitegegner +{v} %, gegen Bosse +{v2} %.', {
    requires: ['vnc_wuchtiger_rhythmus'],
    v: { v: rk(3, 3), v2: rk(3, 3) },
    perRank: { stats: [add('dmgVsElite', 0.03), add('dmgVsBoss', 0.03)] },
  }),
  node(
    'vnc_kriegsherr',
    'Kriegsherr',
    'mod',
    1,
    [4, 7],
    'banner:blood',
    'Kriegsschrei verleiht {v} Stapel Macht statt einem und zusätzlich {v2} s Bollwerk für dich und deinen Partner.',
    {
      requires: ['vnc_urgewalt'],
      previewAbility: 'vn_kriegsschrei',
      v: { v: [2], v2: [6] },
      atRank1: { abilityMods: [pmod('vn_kriegsschrei', 'ally_might_stacks', 'add', 2), pmod('vn_kriegsschrei', 'ally_fortify', 'add', 6)] },
    },
  ),
  node(
    'vnc_zaeher_hund',
    'Zäher Hund',
    'passive',
    3,
    [7, 7],
    'heart:blood',
    'Maximale LP +{v} %. Tötest du einen Gegner, während du unter 50 % LP bist, heilst du dich um {v2} % deiner maximalen LP (höchstens einmal pro Sekunde).',
    {
      requires: ['vnc_letztes_gefecht'],
      v: { v: rk(3, 3), v2: ck(3, 3) },
      perRank: { stats: [inc('maxHp', 0.03)] },
      atRank1: { triggers: [trig('vnc_zaeher_hund', 'onKill', [{ op: 'heal', pctMaxHp: 0.03, target: 'self', vfx: 'heal_blood' }], { cond: { hpBelow: 0.5 }, icd: 1 })] },
    },
  ),

  // ── Tier 8 ────────────────────────────────────────────────────────────────
  node(
    'vnc_ewiger_zorn',
    'Ewiger Zorn',
    'keystone',
    1,
    [4, 8],
    'eclipse:blood',
    'Deine Wut verfällt außerhalb des Kampfes nicht mehr, und deine maximale Wut steigt um {v}. Dafür erzeugt Kriegsschrei keine Wut mehr, und du erleidest {v2} % mehr Schaden.',
    {
      requires: ['vnc_kriegsherr'],
      requiredLevel: LEVEL_KEYSTONE,
      v: { v: [50], v2: [8] },
      atRank1: {
        stats: [add('resourceMax', 50), more('damageTaken', 0.08)],
        abilityMods: [pmod('vn_kriegsschrei', 'cost', 'more', -1)],
        flags: ['vn_rage_no_decay'],
      },
    },
  ),
];

export const VERNICHTER_CLASS_TREE: TalentTreeDef = tree(
  {
    id: 'vernichter_class',
    name: 'Pfad der Eisenwacht',
    desc: 'Die Grundlagen des Vernichters: Wut, Waffenkunst, Zerschmetterer, Wirbelsturm und Kriegsschrei – und der Zorn, der mit jedem gefallenen Gegner wächst.',
    kind: 'class',
    color: VERNICHTER_COLOR,
  },
  TIERS,
  nodes,
);
