/**
 * Nekromant — specialisation tree 'ne_seelen' (20 nodes): Seelenkraft as ammunition, soul damage, spirits.
 * Branch 1 (tier 3): Seelenbrand (spend) vs. Seelenhort (hoard). Branch 2 (tier 6): what spirits do for you.
 */
import type { TalentTreeDef } from '../../../types';
import { add, fl, flat, more, pm, ranks, treeBuilder, trig } from './helpers';

const n = treeBuilder([0, 2, 4, 6, 9, 11, 14, 18, 20]);

export const NE_TREE_SEELEN: TalentTreeDef = {
  id: 'ne_seelen',
  name: 'Seelen',
  desc: 'Seelenkraft als Waffe. Fragmente sammeln, in Explosionen entladen und Geister auf die Lebenden hetzen.',
  kind: 'spec',
  classId: 'nekromant',
  specId: 'ne_seelen',
  pool: 'class',
  color: '#6fe3e1',
  nodes: [
    // ── Tier 0 ────────────────────────────────────────────────────────────────
    n('nese_seelenfeuer', 'Seelenfeuer', 'passive', 3, 3, 0, 'flame:soul', '+{v} % Seelenschaden.', {
      dv: { v: ranks(3, 4) },
      perRank: { stats: [add('dmg_soul', 0.04)] },
    }),
    n('nese_weites_gefaess', 'Weites Gefäß', 'passive', 3, 5, 0, 'chalice:soul', '+{v} maximale Seelenkraft und +{v2} Seelenkraft pro Sekunde.', {
      dv: { v: ranks(3, 10), v2: ranks(3, 0.5) },
      perRank: { stats: [add('resourceMax', 10), add('resourceRegen', 0.5)] },
    }),

    // ── Tier 1 ────────────────────────────────────────────────────────────────
    n(
      'nese_zehrende_seelen',
      'Zehrende Seelen',
      'mechanic',
      1,
      2,
      1,
      'drop:soul',
      'Dein Seelenschaden verursacht mit {v} % Wahrscheinlichkeit {v2} s Seelenfäule.',
      {
        dv: { v: [20], v2: [3] },
        atRank1: {
          triggers: [
            trig('nese_zehrende_seelen', 'onHit', [{ op: 'status', status: 'soulrot', stacks: 1, duration: 3, target: 'target' }], {
              cond: { dtype: 'soul' },
              chance: 0.2,
            }),
          ],
        },
      },
    ),
    n(
      'nese_seelenexplosion',
      'Seelenexplosion',
      'active',
      1,
      4,
      1,
      'explosion:soul',
      'Schaltet die Fähigkeit Seelenexplosion frei: eine verzögerte Detonation, die deine Seelenfragmente verbraucht.',
      { level: 4, atRank1: { grantAbilities: ['ne_seelenexplosion'] }, preview: 'ne_seelenexplosion' },
    ),
    n(
      'nese_geisterecho',
      'Geisterecho',
      'mechanic',
      1,
      6,
      1,
      'ghost:soul',
      'Tötest du einen Gegner mit Seelenschaden, erhebt sich mit {v} % Wahrscheinlichkeit sein Geist und kämpft {v2} s für dich.',
      {
        dv: { v: [25], v2: [8] },
        atRank1: {
          triggers: [
            trig('nese_geisterecho', 'onKill', [{ op: 'summon', summon: 'summon_geist', count: 1, duration: 8, at: 'target' }], {
              cond: { dtype: 'soul' },
              chance: 0.25,
              icd: 1,
            }),
          ],
        },
      },
    ),

    // ── Tier 2 ────────────────────────────────────────────────────────────────
    n(
      'nese_nachbeben',
      'Nachbeben',
      'mod',
      2,
      2,
      2,
      'quake:soul',
      'Seelenexplosion: +{v} m Radius und +{v2} % Waffenschaden je verbrauchtem Seelenfragment.',
      {
        dv: { v: ranks(2, 0.5), v2: ranks(2, 10) },
        requires: ['nese_seelenexplosion'],
        preview: 'ne_seelenexplosion',
        perRank: { abilityMods: [pm('ne_seelenexplosion', 'radius', 0.5), pm('ne_seelenexplosion', 'fragmentCoeff', 0.1)] },
      },
    ),
    n(
      'nese_seelenschwarm',
      'Seelenschwarm',
      'active',
      1,
      4,
      2,
      'ghost:soul',
      'Schaltet die Fähigkeit Seelenschwarm frei: suchende Seelen, die sich ihre Ziele selbst wählen und Seelenfäule hinterlassen.',
      { requires: ['nese_seelenexplosion'], level: 8, atRank1: { grantAbilities: ['ne_seelenschwarm'] }, preview: 'ne_seelenschwarm' },
    ),
    n(
      'nese_hungrige_geister',
      'Hungrige Geister',
      'mechanic',
      1,
      6,
      2,
      'fang:soul',
      'Jeder Treffer eines deiner Geister gewährt dir 1 Seelenkraft (höchstens 6 pro Sekunde).',
      { requires: ['nese_geisterecho'], atRank1: { flags: ['ne_ghost_hits_grant_resource'] } },
    ),

    // ── Tier 3: Zweig "Quelle" ────────────────────────────────────────────────
    n(
      'nese_seelenbrand',
      'Seelenbrand',
      'branch',
      1,
      3,
      3,
      'flame:soul',
      'Verbrennen: Jede gewirkte Fähigkeit gewährt dir +{v} % Schaden für {v2} s, bis zu 8-fach stapelbar.',
      {
        dv: { v: [3], v2: [6] },
        group: 'nese_quelle',
        atRank1: {
          triggers: [
            trig('nese_seelenbrand', 'onCast', [
              { op: 'buff', id: 'nese_seelenbrand', name: 'Seelenbrand', stats: [add('power', 0.03)], duration: 6, maxStacks: 8, target: 'self', icon: 'flame:soul' },
            ]),
          ],
        },
      },
    ),
    n(
      'nese_seelenhort',
      'Seelenhort',
      'branch',
      1,
      5,
      3,
      'orb:soul',
      'Horten: Solange du über 60 % Seelenkraft hältst, verursachst du +{v} % Seelenschaden und erleidest {v2} % weniger Schaden.',
      {
        dv: { v: [12], v2: [10] },
        group: 'nese_quelle',
        atRank1: {
          triggers: [
            trig(
              'nese_seelenhort',
              'onInterval',
              [
                {
                  op: 'buff',
                  id: 'nese_seelenhort',
                  name: 'Seelenhort',
                  stats: [add('dmg_soul', 0.12), more('damageTaken', -0.1)],
                  duration: 1.5,
                  target: 'self',
                  icon: 'orb:soul',
                },
              ],
              { interval: 1, cond: { resourceAbove: 0.6 } },
            ),
          ],
        },
      },
    ),
    n(
      'nese_schwarmgeist',
      'Schwarmgeist',
      'mod',
      2,
      7,
      3,
      'spiral:soul',
      'Seelenschwarm: +{v} Seelen. Auf Rang 2 hinterlässt jede Seele {v2} zusätzlichen Stapel Seelenfäule.',
      {
        dv: { v: ranks(2, 1), v2: flat(2, 1) },
        requires: ['nese_seelenschwarm'],
        preview: 'ne_seelenschwarm',
        perRank: { abilityMods: [pm('ne_seelenschwarm', 'count', 1)] },
        atMax: { abilityMods: [pm('ne_seelenschwarm', 'rotStacks', 1)] },
      },
    ),

    // ── Tier 4 ────────────────────────────────────────────────────────────────
    n(
      'nese_geteilte_seele',
      'Geteilte Seele',
      'coop',
      1,
      1,
      4,
      'duo:soul',
      'Wirkst du eine Seelenfähigkeit, während dein Partner höchstens 10 m entfernt ist, erhält er 5 s lang +{v} % Schaden und wird um {v2} % seiner maximalen LP geheilt (höchstens alle 4 s).',
      {
        dv: { v: [8], v2: [2] },
        atRank1: {
          triggers: [
            trig(
              'nese_geteilte_seele',
              'onCast',
              [
                { op: 'buff', id: 'nese_geteilte_seele', name: 'Geteilte Seele', stats: [add('power', 0.08)], duration: 5, target: 'partner', icon: 'duo:soul' },
                { op: 'heal', pctMaxHp: 0.02, target: 'partner', vfx: 'heal_soul' },
              ],
              { cond: { abilityTag: 'soul', partnerWithin: 10 }, icd: 4 },
            ),
          ],
        },
      },
    ),
    n(
      'nese_geisterarmee',
      'Geisterarmee',
      'ultimate',
      1,
      4,
      4,
      'summon:soul',
      'Schaltet die ultimative Fähigkeit Geisterarmee frei: Du öffnest die Schwelle und ein Schwarm Geister jagt alles Lebende.',
      { requires: ['nese_seelenschwarm'], level: 12, atRank1: { grantAbilities: ['ne_geisterarmee'] }, preview: 'ne_geisterarmee' },
    ),

    // ── Tier 5 ────────────────────────────────────────────────────────────────
    n(
      'nese_widerhall',
      'Widerhall',
      'synergy',
      1,
      2,
      5,
      'link:soul',
      'Löst du mit deinem Partner eine Synergie aus, ruft ihr Widerhall {v} Geister herbei (8 s) und gewährt dir {v2} Seelenkraft.',
      {
        dv: { v: [2], v2: [15] },
        atRank1: {
          triggers: [
            trig('nese_widerhall', 'onSynergy', [
              { op: 'summon', summon: 'summon_geist', count: 2, duration: 8, at: 'self' },
              { op: 'resource', amount: 15, target: 'self' },
            ]),
          ],
        },
      },
    ),
    n(
      'nese_heerschar',
      'Heerschar',
      'mod',
      3,
      4,
      5,
      'users:soul',
      'Geisterarmee: +{v} Geister und +{v} s Dauer. Auf Rang 3 detonieren die Geister am Ende für je {v2} % Waffenschaden.',
      {
        dv: { v: ranks(3, 1), v2: flat(3, 100) },
        requires: ['nese_geisterarmee'],
        preview: 'ne_geisterarmee',
        perRank: { abilityMods: [pm('ne_geisterarmee', 'count', 1), pm('ne_geisterarmee', 'duration', 1)] },
        atMax: { abilityMods: [fl('ne_geisterarmee', 'ga_explode_end'), pm('ne_geisterarmee', 'endCoeff', 1)] },
      },
    ),
    n(
      'nese_aetherhaut',
      'Ätherhaut',
      'mechanic',
      1,
      6,
      5,
      'barrier:soul',
      'Ein Fünftel jedes Schadens, den du erleidest, trägt stattdessen deine Seelenkraft (1 Seelenkraft je 1 % deiner maximalen LP), solange sie reicht.',
      { atRank1: { flags: ['ne_soul_shield'] } },
    ),

    // ── Tier 6: Zweig "Geister" ───────────────────────────────────────────────
    n(
      'nese_rachegeister',
      'Rachegeister',
      'branch',
      1,
      3,
      6,
      'explosion:soul',
      'Erlischt einer deiner Geister, detoniert er: {v} % Waffenschaden als Seelenschaden im Umkreis von {v2} m.',
      {
        dv: { v: [80], v2: [2.5] },
        group: 'nese_geister',
        atRank1: {
          triggers: [
            trig(
              'nese_rachegeister',
              'onMinionDeath',
              [{ op: 'damage', coeff: 0.8, dtype: 'soul', target: 'aoeTarget', radius: 2.5, tags: ['explosive', 'soul', 'aoe', 'summon'], vfx: 'burst_soul' }],
              { cond: { abilityTag: 'spirit' } },
            ),
          ],
        },
      },
    ),
    n(
      'nese_seelenchor',
      'Seelenchor',
      'branch',
      1,
      5,
      6,
      'music:soul',
      'Jeder deiner aktiven Geister erhöht deinen Schaden um {v} % (höchstens {v2} Geister zählen).',
      {
        dv: { v: [2], v2: [6] },
        group: 'nese_geister',
        atRank1: {
          triggers: [
            trig(
              'nese_seelenchor',
              'onInterval',
              [{ op: 'script', id: 'ne_per_minion_buff', args: { buff: 'nese_seelenchor', name: 'Seelenchor', icon: 'music:soul', stat: 'power', op: 'add', perMinion: 0.02, max: 6, tag: 'spirit' } }],
              { interval: 1 },
            ),
          ],
        },
      },
    ),

    // ── Tier 7–8 ──────────────────────────────────────────────────────────────
    n(
      'nese_ueberfliessende_seele',
      'Überfließende Seele',
      'keystone',
      1,
      4,
      7,
      'eclipse:soul',
      '+{v2} maximale Seelenkraft. Seelenexplosion verbraucht deine gesamte Seelenkraft und verursacht je zusätzlich verbrauchtem Punkt +{v} % Schaden. Der Preis: Deine Grundangriffe erzeugen keine Seelenkraft mehr.',
      {
        dv: { v: [1.2], v2: [50] },
        level: 30,
        preview: 'ne_seelenexplosion',
        atRank1: {
          stats: [add('resourceMax', 50)],
          abilityMods: [fl('ne_seelenexplosion', 'se_overflow'), pm('ne_seelenexplosion', 'overflowPct', 0.012)],
          flags: ['ne_no_basic_resource'],
        },
      },
    ),
    n(
      'nese_meister_der_seelen',
      'Meister der Seelen',
      'mastery',
      5,
      4,
      8,
      'soul:legendary',
      '+{v} % Seelenschaden und +{v2} maximale Seelenkraft. Auf Rang 5 erhebt sich aus jedem 8. Tod in deiner Nähe ein Geist.',
      {
        dv: { v: ranks(5, 2), v2: ranks(5, 4) },
        perRank: { stats: [add('dmg_soul', 0.02), add('resourceMax', 4)] },
        atMax: {
          triggers: [
            trig('nese_meister_der_seelen', 'onKill', [{ op: 'summon', summon: 'summon_geist', count: 1, duration: 8, at: 'target' }], {
              cond: { abilityTag: 'soul_harvest', everyNth: 8 },
            }),
          ],
        },
      },
    ),
  ],
};
