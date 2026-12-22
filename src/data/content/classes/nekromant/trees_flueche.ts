/**
 * Nekromant — specialisation tree 'ne_flueche' (20 nodes): debuffs, damage over time, control.
 * Branch 1 (tier 3): Lehre der Qual (DoT) vs. Lehre der Ohnmacht (control). Branch 2 (tier 6): how cursed enemies end.
 */
import type { TalentTreeDef } from '../../../types';
import { add, fl, flat, more, pm, ranks, treeBuilder, trig } from './helpers';

const n = treeBuilder([0, 2, 4, 6, 9, 11, 14, 18, 20]);

export const NE_TREE_FLUECHE: TalentTreeDef = {
  id: 'ne_flueche',
  name: 'Flüche',
  desc: 'Schwächen, zermürben, festhalten. Je mehr Leid auf einem Gegner lastet, desto reicher fällt die Ernte aus.',
  kind: 'spec',
  classId: 'nekromant',
  specId: 'ne_flueche',
  pool: 'class',
  color: '#9a6be0',
  nodes: [
    // ── Tier 0 ────────────────────────────────────────────────────────────────
    n('nef_bosheit', 'Bosheit', 'passive', 3, 3, 0, 'poison:shadow', '+{v} % Schaden über Zeit.', {
      dv: { v: ranks(3, 3) },
      perRank: { stats: [add('dmgDot', 0.03)] },
    }),
    n('nef_lange_schatten', 'Lange Schatten', 'passive', 3, 5, 0, 'hourglass:shadow', 'Deine Statuseffekte halten {v} % länger an.', {
      dv: { v: ranks(3, 6) },
      perRank: { stats: [add('statusDuration', 0.06)] },
    }),

    // ── Tier 1 ────────────────────────────────────────────────────────────────
    n(
      'nef_fluch_der_schwaeche',
      'Fluch der Schwäche',
      'mechanic',
      1,
      2,
      1,
      'armor_down:shadow',
      'Jeder Fluch, den du verhängst, schwächt das Ziel zusätzlich für {v} s.',
      {
        dv: { v: [4] },
        atRank1: {
          triggers: [
            trig('nef_fluch_der_schwaeche', 'onStatusApplied', [{ op: 'status', status: 'weaken', duration: 4, target: 'target' }], {
              cond: { status: 'curse' },
            }),
          ],
        },
      },
    ),
    n(
      'nef_siechtum',
      'Siechtum',
      'active',
      1,
      4,
      1,
      'cloud:shadow',
      'Schaltet die Fähigkeit Siechtum frei: verrottender Boden, der Gegner verlangsamt und mit Seelenfäule überzieht.',
      { level: 4, atRank1: { grantAbilities: ['ne_siechtum'] }, preview: 'ne_siechtum' },
    ),
    n(
      'nef_verderbnis',
      'Verderbnis',
      'mechanic',
      1,
      6,
      1,
      'drop:shadow',
      'Grundangriffe gegen verfluchte Ziele verursachen {v} Stapel Seelenfäule für {v2} s (höchstens einmal pro Sekunde).',
      {
        dv: { v: [1], v2: [3] },
        atRank1: {
          triggers: [
            trig('nef_verderbnis', 'onBasicHit', [{ op: 'status', status: 'soulrot', stacks: 1, duration: 3, target: 'target' }], {
              cond: { targetStatus: 'curse' },
              icd: 1,
            }),
          ],
        },
      },
    ),

    // ── Tier 2 ────────────────────────────────────────────────────────────────
    n(
      'nef_tiefes_siechtum',
      'Tiefes Siechtum',
      'mod',
      2,
      2,
      2,
      'cloud:poison',
      'Siechtum: +{v} m Radius und +{v2} s Dauer.',
      {
        dv: { v: ranks(2, 0.5), v2: ranks(2, 1.5) },
        requires: ['nef_siechtum'],
        preview: 'ne_siechtum',
        perRank: { abilityMods: [pm('ne_siechtum', 'radius', 0.5), pm('ne_siechtum', 'duration', 1.5)] },
      },
    ),
    n(
      'nef_grabesgriff',
      'Grabesgriff',
      'active',
      1,
      4,
      2,
      'hand:shadow',
      'Schaltet die Fähigkeit Grabesgriff frei: Totenhände verwurzeln und schwächen alle Gegner im Zielbereich.',
      { requires: ['nef_siechtum'], level: 8, atRank1: { grantAbilities: ['ne_grabesgriff'] }, preview: 'ne_grabesgriff' },
    ),
    n(
      'nef_todesangst',
      'Todesangst',
      'mechanic',
      1,
      6,
      2,
      'ghost:shadow',
      'Tötest du einen verfluchten Gegner, fliehen alle Gegner in {v} m für {v2} s (höchstens alle 3 s).',
      {
        dv: { v: [4], v2: [1.2] },
        requires: ['nef_verderbnis'],
        atRank1: {
          triggers: [
            trig('nef_todesangst', 'onKill', [{ op: 'status', status: 'fear', duration: 1.2, target: 'aoeTarget', radius: 4 }], {
              cond: { targetStatus: 'curse' },
              icd: 3,
            }),
          ],
        },
      },
    ),

    // ── Tier 3: Zweig "Lehre" ─────────────────────────────────────────────────
    n(
      'nef_lehre_qual',
      'Lehre der Qual',
      'branch',
      1,
      3,
      3,
      'blood:shadow',
      '+{v} % Schaden über Zeit, und deine Schaden-über-Zeit-Effekte können kritisch treffen.',
      {
        dv: { v: [10] },
        group: 'nef_lehre',
        atRank1: { stats: [add('dmgDot', 0.1)], flags: ['ne_dot_crit'] },
      },
    ),
    n(
      'nef_lehre_ohnmacht',
      'Lehre der Ohnmacht',
      'branch',
      1,
      5,
      3,
      'chain:shadow',
      'Jeder Fluch, den du verhängst, verlangsamt das Ziel für {v} s, und Grabesgriff hält {v2} s länger fest.',
      {
        dv: { v: [4], v2: [1] },
        group: 'nef_lehre',
        atRank1: {
          abilityMods: [pm('ne_grabesgriff', 'rootDuration', 1)],
          triggers: [
            trig('nef_lehre_ohnmacht', 'onStatusApplied', [{ op: 'status', status: 'slow', duration: 4, target: 'target' }], {
              cond: { status: 'curse' },
            }),
          ],
        },
      },
    ),
    n(
      'nef_wuergegriff',
      'Würgegriff',
      'mod',
      2,
      7,
      3,
      'hand:blood',
      'Grabesgriff: +{v} % Schaden und +{v2} s Schwächung. Auf Rang 2 verstummen Getroffene zusätzlich für 2 s.',
      {
        dv: { v: ranks(2, 40), v2: ranks(2, 1) },
        requires: ['nef_grabesgriff'],
        preview: 'ne_grabesgriff',
        perRank: { abilityMods: [pm('ne_grabesgriff', 'coeff', 0.4, 'inc'), pm('ne_grabesgriff', 'weakenDuration', 1)] },
        atMax: { abilityMods: [fl('ne_grabesgriff', 'gg_silence'), pm('ne_grabesgriff', 'silenceDuration', 2)] },
      },
    ),

    // ── Tier 4 ────────────────────────────────────────────────────────────────
    n(
      'nef_geteiltes_leid',
      'Geteiltes Leid',
      'coop',
      1,
      1,
      4,
      'duo:shadow',
      'Verfluchst du einen Gegner, während dein Partner höchstens {v} m entfernt ist, verursacht er 6 s lang {v2} % mehr Schaden gegen geschwächte Ziele.',
      {
        dv: { v: [12], v2: [10] },
        atRank1: {
          triggers: [
            trig(
              'nef_geteiltes_leid',
              'onStatusApplied',
              [{ op: 'buff', id: 'nef_geteiltes_leid', name: 'Geteiltes Leid', stats: [add('dmgVsStatus', 0.1)], duration: 6, target: 'partner', icon: 'duo:shadow' }],
              { cond: { status: 'curse', partnerWithin: 12 }, icd: 2 },
            ),
          ],
        },
      },
    ),
    n(
      'nef_schwarze_ernte',
      'Schwarze Ernte',
      'ultimate',
      1,
      4,
      4,
      'scythe:shadow',
      'Schaltet die ultimative Fähigkeit Schwarze Ernte frei: Eine Schattensense erntet alles Leid im weiten Umkreis auf einmal.',
      { requires: ['nef_grabesgriff'], level: 12, atRank1: { grantAbilities: ['ne_schwarze_ernte'] }, preview: 'ne_schwarze_ernte' },
    ),

    // ── Tier 5 ────────────────────────────────────────────────────────────────
    n(
      'nef_zwillingsfluch',
      'Zwillingsfluch',
      'synergy',
      1,
      2,
      5,
      'link:shadow',
      'Löst du mit deinem Partner eine Synergie aus, werden alle Gegner in {v} m verflucht und für {v2} s verwundbar – und die Abklingzeit von Todesfluch wird zurückgesetzt.',
      {
        dv: { v: [8], v2: [5] },
        atRank1: {
          triggers: [
            trig('nef_zwillingsfluch', 'onSynergy', [
              { op: 'status', status: 'curse', duration: 5, target: 'aoeSelf', radius: 8 },
              { op: 'status', status: 'vulnerable', duration: 5, target: 'aoeSelf', radius: 8 },
              { op: 'cooldown', ability: 'ne_todesfluch', pct: 1 },
            ]),
          ],
        },
      },
    ),
    n(
      'nef_reiche_ernte',
      'Reiche Ernte',
      'mod',
      3,
      4,
      5,
      'scythe:soul',
      'Schwarze Ernte: Hinrichtungsschwelle +{v} Prozentpunkte und +{v2} Prozentpunkte Schaden je Schwächung. Auf Rang 3: +10 Seelenkraft je geernteter Seele.',
      {
        dv: { v: ranks(3, 2), v2: ranks(3, 3) },
        requires: ['nef_schwarze_ernte'],
        preview: 'ne_schwarze_ernte',
        perRank: { abilityMods: [pm('ne_schwarze_ernte', 'executePct', 0.02), pm('ne_schwarze_ernte', 'perDebuffPct', 0.03)] },
        atMax: { abilityMods: [pm('ne_schwarze_ernte', 'harvestResource', 10)] },
      },
    ),
    n(
      'nef_seelenpein',
      'Seelenpein',
      'mechanic',
      1,
      6,
      5,
      'explosion:shadow',
      'Jede {v}. Seelenfäule, die du verursachst, entlädt sich: {v2} % Waffenschaden als Seelenschaden im Umkreis von 3 m (höchstens alle 0,5 s).',
      {
        dv: { v: [6], v2: [80] },
        atRank1: {
          triggers: [
            trig(
              'nef_seelenpein',
              'onStatusApplied',
              [{ op: 'damage', coeff: 0.8, dtype: 'soul', target: 'aoeTarget', radius: 3, tags: ['explosive', 'curse', 'soul', 'aoe'], vfx: 'burst_soul' }],
              { cond: { status: 'soulrot', everyNth: 6 }, icd: 0.5 },
            ),
          ],
        },
      },
    ),

    // ── Tier 6: Zweig "Ende" ──────────────────────────────────────────────────
    n(
      'nef_vollstreckung',
      'Vollstreckung',
      'branch',
      1,
      3,
      6,
      'skull:shadow',
      'Deine Treffer gegen verfluchte Ziele unter {v} % LP reißen zusätzlich {v2} % ihrer maximalen LP heraus (Bosse: ein Zehntel davon).',
      {
        dv: { v: [20], v2: [6] },
        group: 'nef_ende',
        atRank1: {
          triggers: [
            trig(
              'nef_vollstreckung',
              'onHit',
              [{ op: 'damage', pctTargetMaxHp: 0.06, dtype: 'shadow', target: 'target', tags: ['curse'], canCrit: false, vfx: 'hit_shadow' }],
              { cond: { targetStatus: 'curse', targetHpBelow: 0.2 }, icd: 0.75 },
            ),
          ],
        },
      },
    ),
    n(
      'nef_ewiges_leiden',
      'Ewiges Leiden',
      'branch',
      1,
      5,
      6,
      'hourglass:shadow',
      'Fähigkeitstreffer gegen verfluchte Ziele erneuern den Fluch für {v2} s und fügen einen Stapel Seelenfäule hinzu. +{v} % Schaden gegen Bosse.',
      {
        dv: { v: [5], v2: [4] },
        group: 'nef_ende',
        atRank1: {
          stats: [add('dmgVsBoss', 0.05)],
          triggers: [
            trig(
              'nef_ewiges_leiden',
              'onSkillHit',
              [
                { op: 'status', status: 'curse', duration: 4, target: 'target' },
                { op: 'status', status: 'soulrot', stacks: 1, duration: 3, target: 'target' },
              ],
              { cond: { targetStatus: 'curse' }, icd: 1 },
            ),
          ],
        },
      },
    ),

    // ── Tier 7–8 ──────────────────────────────────────────────────────────────
    n(
      'nef_fluchfuerst',
      'Fluchfürst',
      'keystone',
      1,
      4,
      7,
      'crown:shadow',
      '+{v} % Schaden über Zeit, +40 % Statusdauer, und alle 3 s wird ein zufälliger Gegner in 10 m verflucht. Der Preis: Der Fluch frisst auch an dir – du erleidest {v2} % mehr Schaden und erhältst 25 % weniger Heilung.',
      {
        dv: { v: [15], v2: [12] },
        level: 30,
        atRank1: {
          stats: [add('dmgDot', 0.15), add('statusDuration', 0.4), more('damageTaken', 0.12), add('healTaken', -0.25)],
          triggers: [trig('nef_fluchfuerst', 'onInterval', [{ op: 'status', status: 'curse', duration: 4, target: 'random', radius: 10 }], { interval: 3 })],
        },
      },
    ),
    n(
      'nef_meister_der_flueche',
      'Meister der Flüche',
      'mastery',
      5,
      4,
      8,
      'curse:legendary',
      '+{v} % Schaden über Zeit und Statusdauer. Auf Rang 5 springt Todesfluch auf {v2} zusätzlichen Gegner über.',
      {
        dv: { v: ranks(5, 2), v2: flat(5, 1) },
        perRank: { stats: [add('dmgDot', 0.02), add('statusDuration', 0.02)] },
        atMax: { abilityMods: [pm('ne_todesfluch', 'jumps', 1)] },
      },
    ),
  ],
};
