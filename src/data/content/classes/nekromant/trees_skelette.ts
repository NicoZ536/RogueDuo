/**
 * Nekromant — specialisation tree 'ne_skelette' (19 nodes): command over undead units.
 * Branch 1 (tier 3): Horde vs. Elitegarde — army composition. Branch 2 (tier 6): what a fallen minion leaves behind.
 */
import type { TalentTreeDef } from '../../../types';
import { add, fl, flat, more, pm, ranks, treeBuilder, trig } from './helpers';

const n = treeBuilder([0, 2, 4, 6, 9, 11, 14, 18, 20]);

export const NE_TREE_SKELETTE: TalentTreeDef = {
  id: 'ne_skelette',
  name: 'Skelette',
  desc: 'Ein Heer aus Gebein. Mehr Diener, bessere Diener – und die Entscheidung, ob sie für dich kämpfen oder für dich explodieren.',
  kind: 'spec',
  classId: 'nekromant',
  specId: 'ne_skelette',
  pool: 'class',
  color: '#e8dfc8',
  nodes: [
    // ── Tier 0 ────────────────────────────────────────────────────────────────
    n('nesk_knochenhandwerk', 'Knochenhandwerk', 'passive', 3, 3, 0, 'bone:bone', 'Deine Diener erhalten +{v} % Leben.', {
      dv: { v: ranks(3, 8) },
      perRank: { stats: [add('minionHp', 0.08)] },
    }),
    n('nesk_scharfe_klingen', 'Rostige Klingen', 'passive', 3, 5, 0, 'sword:bone', 'Deine Diener verursachen +{v} % Schaden.', {
      dv: { v: ranks(3, 4) },
      perRank: { stats: [add('minionDamage', 0.04)] },
    }),

    // ── Tier 1 ────────────────────────────────────────────────────────────────
    n(
      'nesk_grabesruf',
      'Grabesruf',
      'mod',
      2,
      2,
      1,
      'horn:bone',
      'Skelettbeschwörung: −{v} s Abklingzeit und −{v2} Seelenkraft Kosten.',
      {
        dv: { v: ranks(2, 0.75), v2: ranks(2, 3) },
        preview: 'ne_skelettbeschwoerung',
        perRank: { abilityMods: [pm('ne_skelettbeschwoerung', 'cooldown', -0.75), pm('ne_skelettbeschwoerung', 'cost', -3)] },
      },
    ),
    n(
      'nesk_skelettmagier',
      'Skelettmagier',
      'active',
      1,
      4,
      1,
      'skeleton:shadow',
      'Schaltet die Fähigkeit Skelettmagier frei: ein Fernkämpfer aus Gebein, der Gegner mit Schattenbolzen beschießt.',
      { level: 4, atRank1: { grantAbilities: ['ne_skelettmagier'] }, preview: 'ne_skelettmagier' },
    ),
    n(
      'nesk_angriffsbefehl',
      'Angriffsbefehl',
      'mechanic',
      1,
      6,
      1,
      'target:bone',
      'Deine Diener stürzen sich auf das Ziel deines Grundangriffs und greifen {v2} s lang {v} % schneller an.',
      {
        dv: { v: [20], v2: [3] },
        atRank1: {
          triggers: [
            trig('nesk_angriffsbefehl', 'onBasicHit', [{ op: 'script', id: 'ne_minion_command', args: { haste: 0.2, duration: 3 } }], { icd: 1 }),
          ],
        },
      },
    ),

    // ── Tier 2 ────────────────────────────────────────────────────────────────
    n(
      'nesk_knochenernte',
      'Knochenernte',
      'mechanic',
      1,
      2,
      2,
      'bone:soul',
      'Fällt einer deiner untoten Diener, erhältst du {v} Seelenkraft und die Abklingzeit von Skelettbeschwörung sinkt um {v2} s.',
      {
        dv: { v: [8], v2: [1.5] },
        requires: ['nesk_grabesruf'],
        atRank1: {
          triggers: [
            trig(
              'nesk_knochenernte',
              'onMinionDeath',
              [
                { op: 'resource', amount: 8, target: 'self' },
                { op: 'cooldown', ability: 'ne_skelettbeschwoerung', seconds: 1.5 },
              ],
              { cond: { abilityTag: 'undead' } },
            ),
          ],
        },
      },
    ),
    n(
      'nesk_leichenexplosion',
      'Leichenexplosion',
      'active',
      1,
      4,
      2,
      'explosion:shadow',
      'Schaltet die Fähigkeit Leichenexplosion frei: Du sprengst deine eigenen Skelette – sie erheben sich kurz darauf erneut.',
      { requires: ['nesk_skelettmagier'], level: 8, atRank1: { grantAbilities: ['ne_leichenexplosion'] }, preview: 'ne_leichenexplosion' },
    ),
    n(
      'nesk_magierzirkel',
      'Magierzirkel',
      'mod',
      2,
      6,
      2,
      'tome:shadow',
      'Skelettmagier verursachen +{v} % Schaden. Auf Rang 2: +1 Skelettmagier, und ihre Bolzen verfluchen für {v2} s.',
      {
        dv: { v: ranks(2, 15), v2: flat(2, 3) },
        requires: ['nesk_skelettmagier'],
        preview: 'ne_skelettmagier',
        perRank: { abilityMods: [pm('ne_skelettmagier', 'dmgMul', 0.15)] },
        atMax: {
          abilityMods: [pm('ne_skelettmagier', 'cap', 1), fl('ne_skelettmagier', 'sm_curse_bolts'), pm('ne_skelettmagier', 'curseDuration', 3)],
        },
      },
    ),

    // ── Tier 3: Zweig "Trupp" ─────────────────────────────────────────────────
    n(
      'nesk_horde',
      'Horde',
      'branch',
      1,
      3,
      3,
      'users:bone',
      'Masse statt Klasse: +2 maximale Skelettkrieger und +1 pro Beschwörung, aber jedes Skelett hat {v} % weniger Leben und {v2} % weniger Schaden.',
      {
        dv: { v: [25], v2: [15] },
        group: 'nesk_trupp',
        preview: 'ne_skelettbeschwoerung',
        atRank1: {
          abilityMods: [
            pm('ne_skelettbeschwoerung', 'cap', 2),
            pm('ne_skelettbeschwoerung', 'count', 1),
            pm('ne_skelettbeschwoerung', 'hpMul', -0.25),
            pm('ne_skelettbeschwoerung', 'dmgMul', -0.15),
          ],
        },
      },
    ),
    n(
      'nesk_elitegarde',
      'Elitegarde',
      'branch',
      1,
      5,
      3,
      'helm:bone',
      'Klasse statt Masse: Nur noch 2 Skelettkrieger (1 pro Beschwörung) – dafür Grabwächter mit +{v} % Leben, +{v2} % Schaden und Rundumschlägen.',
      {
        dv: { v: [90], v2: [80] },
        group: 'nesk_trupp',
        preview: 'ne_skelettbeschwoerung',
        atRank1: {
          abilityMods: [
            fl('ne_skelettbeschwoerung', 'sk_elite'),
            pm('ne_skelettbeschwoerung', 'cap', -2),
            pm('ne_skelettbeschwoerung', 'count', -1),
            pm('ne_skelettbeschwoerung', 'hpMul', 0.9),
            pm('ne_skelettbeschwoerung', 'dmgMul', 0.8),
            pm('ne_skelettbeschwoerung', 'cleaveRadius', 2.2),
          ],
        },
      },
    ),
    n(
      'nesk_sprengknochen',
      'Sprengknochen',
      'mod',
      2,
      7,
      3,
      'bomb:bone',
      'Leichenexplosion: +{v} m Radius und +{v2} % Schaden. Auf Rang 2 erheben sich gesprengte Diener 1,5 s früher.',
      {
        dv: { v: ranks(2, 0.5), v2: ranks(2, 30) },
        requires: ['nesk_leichenexplosion'],
        preview: 'ne_leichenexplosion',
        perRank: { abilityMods: [pm('ne_leichenexplosion', 'radius', 0.5), pm('ne_leichenexplosion', 'coeff', 0.3, 'inc'), pm('ne_leichenexplosion', 'fallbackCoeff', 0.3, 'inc')] },
        atMax: { abilityMods: [pm('ne_leichenexplosion', 'reviveDelay', -1.5)] },
      },
    ),

    // ── Tier 4 ────────────────────────────────────────────────────────────────
    n(
      'nesk_knochengolem',
      'Knochengolem',
      'ultimate',
      1,
      4,
      4,
      'golem:bone',
      'Schaltet die ultimative Fähigkeit Knochengolem frei: ein Koloss aus Gebein, der beim Auftauchen alles betäubt und danach die Front hält.',
      { requires: ['nesk_leichenexplosion'], level: 12, atRank1: { grantAbilities: ['ne_knochengolem'] }, preview: 'ne_knochengolem' },
    ),
    n(
      'nesk_knochenwache',
      'Knochenwache',
      'coop',
      1,
      7,
      4,
      'shield:bone',
      'Ist dein Partner höchstens {v} m entfernt, weicht ihm eines deiner Skelette nicht von der Seite und verspottet seine Angreifer. Er erleidet dabei {v2} % weniger Schaden.',
      {
        dv: { v: [12], v2: [6] },
        atRank1: {
          triggers: [
            trig(
              'nesk_knochenwache',
              'onInterval',
              [
                { op: 'script', id: 'ne_guard_partner', args: { guards: 1, taunt: 2 } },
                { op: 'buff', id: 'nesk_knochenwache', name: 'Knochenwache', stats: [more('damageTaken', -0.06)], duration: 2.5, target: 'partner', icon: 'shield:bone' },
              ],
              { interval: 2, cond: { partnerWithin: 12 } },
            ),
          ],
        },
      },
    ),

    // ── Tier 5 ────────────────────────────────────────────────────────────────
    n(
      'nesk_totentanz',
      'Totentanz',
      'synergy',
      1,
      2,
      5,
      'spin:bone',
      'Löst du mit deinem Partner eine Synergie aus, geraten deine Diener 6 s in Raserei: +{v} % Angriffstempo und +{v2} % Schaden.',
      {
        dv: { v: [40], v2: [25] },
        atRank1: {
          triggers: [trig('nesk_totentanz', 'onSynergy', [{ op: 'script', id: 'ne_minion_frenzy', args: { haste: 0.4, dmg: 0.25, duration: 6 } }])],
        },
      },
    ),
    n(
      'nesk_golemherz',
      'Golemherz',
      'mod',
      3,
      4,
      5,
      'heart:bone',
      'Knochengolem: +{v} s Dauer und +{v2} % Aufschlagschaden. Auf Rang 3 verspottet der Golem alle 6 s sämtliche Gegner in 8 m und härtet dabei kurz aus.',
      {
        dv: { v: ranks(3, 3), v2: ranks(3, 40) },
        requires: ['nesk_knochengolem'],
        preview: 'ne_knochengolem',
        perRank: { abilityMods: [pm('ne_knochengolem', 'duration', 3), pm('ne_knochengolem', 'slamCoeff', 0.4, 'inc')] },
        atMax: { abilityMods: [fl('ne_knochengolem', 'kg_taunt_pulse'), pm('ne_knochengolem', 'pulseInterval', 6)] },
      },
    ),

    // ── Tier 6: Zweig "Tod der Diener" ────────────────────────────────────────
    n(
      'nesk_wiederkehr',
      'Wiederkehr',
      'branch',
      1,
      3,
      6,
      'revive:bone',
      'Fällt einer deiner untoten Diener, erhebt er sich mit {v} % Wahrscheinlichkeit als Skelettkrieger für {v2} s erneut.',
      {
        dv: { v: [35], v2: [20] },
        group: 'nesk_tod',
        atRank1: {
          triggers: [
            trig('nesk_wiederkehr', 'onMinionDeath', [{ op: 'summon', summon: 'summon_skelettkrieger', count: 1, duration: 20, at: 'target' }], {
              cond: { abilityTag: 'undead' },
              chance: 0.35,
            }),
          ],
        },
      },
    ),
    n(
      'nesk_knochensturm',
      'Knochensturm',
      'branch',
      1,
      5,
      6,
      'storm:bone',
      'Fällt einer deiner untoten Diener, schleudert er {v} Knochensplitter in alle Richtungen (je {v2} % Waffenschaden, durchschlagen einen Gegner).',
      {
        dv: { v: [8], v2: [45] },
        group: 'nesk_tod',
        atRank1: {
          triggers: [
            trig(
              'nesk_knochensturm',
              'onMinionDeath',
              [{ op: 'script', id: 'ne_bone_storm', args: { proj: 'ne_proj_knochensplitter', count: 8, coeff: 0.45 } }],
              { cond: { abilityTag: 'undead' } },
            ),
          ],
        },
      },
    ),

    // ── Tier 7–8 ──────────────────────────────────────────────────────────────
    n(
      'nesk_herr_der_legion',
      'Herr der Legion',
      'keystone',
      1,
      4,
      7,
      'crown:bone',
      '+1 maximaler Skelettkrieger, +1 maximaler Skelettmagier und +{v} % Dienerschaden. Ein Viertel des Schadens, den du erleidest, tragen deine untoten Diener für dich. Der Preis: Deine eigenen Grundangriffe und Fähigkeiten verursachen {v2} % weniger Schaden.',
      {
        dv: { v: [20], v2: [25] },
        level: 30,
        atRank1: {
          stats: [add('minionCount', 1), add('minionDamage', 0.2), add('dmgBasic', -0.25), add('dmgSkill', -0.25)],
          flags: ['ne_legion_redirect'],
        },
      },
    ),
    n(
      'nesk_meister_der_gebeine',
      'Meister der Gebeine',
      'mastery',
      5,
      4,
      8,
      'skeleton:legendary',
      '+{v} % Leben und Schaden deiner Diener. Auf Rang 5 ruft Skelettbeschwörung {v2} Skelett mehr pro Wirkung.',
      {
        dv: { v: ranks(5, 2), v2: flat(5, 1) },
        preview: 'ne_skelettbeschwoerung',
        perRank: { stats: [add('minionDamage', 0.02), add('minionHp', 0.02)] },
        atMax: { abilityMods: [pm('ne_skelettbeschwoerung', 'count', 1)] },
      },
    ),
  ],
};
