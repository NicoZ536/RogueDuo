/**
 * Nekromant — general class tree 'nekromant_class' (30 nodes).
 * Columns: 0–2 Gebein (minions, bone armour) · 3–5 Seele (Seelenkraft, harvest) · 6–8 Fluch (curses, survival).
 * Triggers with `cond.abilityTag: 'soul_harvest'` react to every enemy death near the Nekromant (class passive).
 */
import type { TalentTreeDef } from '../../../types';
import { add, fl, flat, inc, pm, ranks, treeBuilder, trig } from './helpers';

const n = treeBuilder([0, 2, 5, 8, 11, 14, 18, 22, 26, 30]);

export const NE_TREE_CLASS: TalentTreeDef = {
  id: 'nekromant_class',
  name: 'Pfad des Totenwächters',
  desc: 'Die Grundlagen der Nekromantie: Gebein, Seele und Fluch. Hier entscheidet sich, wie du Seelenkraft gewinnst und wofür du sie einsetzt.',
  kind: 'class',
  classId: 'nekromant',
  pool: 'class',
  color: '#59c9b0',
  nodes: [
    // ── Tier 0 ────────────────────────────────────────────────────────────────
    n('nec_knochenmark', 'Knochenmark', 'passive', 3, 1, 0, 'bone:bone', 'Deine Diener erhalten +{v} % Leben.', {
      dv: { v: ranks(3, 6) },
      perRank: { stats: [add('minionHp', 0.06)] },
    }),
    n('nec_seelenhunger', 'Seelenhunger', 'passive', 3, 4, 0, 'soul:soul', '+{v} maximale Seelenkraft.', {
      dv: { v: ranks(3, 8) },
      perRank: { stats: [add('resourceMax', 8)] },
    }),
    n('nec_grabeskaelte', 'Grabeskälte', 'passive', 3, 7, 0, 'skull:shadow', '+{v} % Schatten- und Seelenschaden.', {
      dv: { v: ranks(3, 3) },
      perRank: { stats: [add('dmg_shadow', 0.03), add('dmg_soul', 0.03)] },
    }),

    // ── Tier 1 ────────────────────────────────────────────────────────────────
    n(
      'nec_knochenpanzer',
      'Knochenpanzer',
      'active',
      1,
      1,
      1,
      'armor_up:bone',
      'Schaltet die Fähigkeit Knochenpanzer frei: ein Schild aus Gebein, der beim Zerbrechen in Splittern explodiert.',
      { requires: ['nec_knochenmark'], atRank1: { grantAbilities: ['ne_knochenpanzer'] }, preview: 'ne_knochenpanzer' },
    ),
    n(
      'nec_nachhall',
      'Nachhall des Todes',
      'mechanic',
      1,
      4,
      1,
      'hourglass:soul',
      'Jeder {v}. Tod in deiner Nähe verkürzt alle deine laufenden Abklingzeiten um {v2} s.',
      {
        dv: { v: [5], v2: [1] },
        requires: ['nec_seelenhunger'],
        atRank1: {
          triggers: [
            trig('nec_nachhall', 'onKill', [{ op: 'cooldown', seconds: 1 }, { op: 'cooldown', ability: 'ne_dash', seconds: 1 }], {
              cond: { abilityTag: 'soul_harvest', everyNth: 5 },
            }),
          ],
        },
      },
    ),
    n(
      'nec_fluchzunge',
      'Fluchzunge',
      'mechanic',
      1,
      7,
      1,
      'curse:shadow',
      'Jeder Fluch, den du verhängst, gewährt dir {v} Seelenkraft (höchstens einmal alle {v2} s).',
      {
        dv: { v: [3], v2: [0.5] },
        requires: ['nec_grabeskaelte'],
        atRank1: {
          triggers: [
            trig('nec_fluchzunge', 'onStatusApplied', [{ op: 'resource', amount: 3, target: 'self' }], {
              cond: { status: 'curse' },
              icd: 0.5,
            }),
          ],
        },
      },
    ),

    // ── Tier 2 ────────────────────────────────────────────────────────────────
    n('nec_totenwache', 'Totenwache', 'passive', 3, 0, 2, 'skeleton:bone', 'Deine Diener verursachen +{v} % Schaden.', {
      dv: { v: ranks(3, 4) },
      requires: ['nec_knochenmark'],
      perRank: { stats: [add('minionDamage', 0.04)] },
    }),
    n(
      'nec_opferritual',
      'Opferritual',
      'active',
      1,
      3,
      2,
      'blood:blood',
      'Schaltet die Fähigkeit Opferritual frei: Du tauschst eigenes Leben gegen Seelenkraft und einen Schadensrausch für dich und deine Diener.',
      { requires: ['nec_nachhall'], atRank1: { grantAbilities: ['ne_opferritual'] }, preview: 'ne_opferritual' },
    ),
    n('nec_seelenfluss', 'Seelenfluss', 'passive', 3, 5, 2, 'spiral:soul', '+{v} % Abklingzeitverringerung.', {
      dv: { v: ranks(3, 2) },
      requires: ['nec_seelenhunger'],
      perRank: { stats: [add('cdr', 0.02)] },
    }),
    n(
      'nec_schwaechende_praesenz',
      'Schwächende Präsenz',
      'mechanic',
      1,
      7,
      2,
      'aura:shadow',
      'Gegner im Umkreis von {v} m um dich sind dauerhaft geschwächt und teilen weniger Schaden aus.',
      {
        dv: { v: [5] },
        requires: ['nec_fluchzunge'],
        atRank1: {
          triggers: [
            trig('nec_schwaechende_praesenz', 'onInterval', [{ op: 'status', status: 'weaken', duration: 2.5, target: 'aoeSelf', radius: 5 }], {
              interval: 2,
            }),
          ],
        },
      },
    ),

    // ── Tier 3 ────────────────────────────────────────────────────────────────
    n(
      'nec_knochensplitter',
      'Knochensplitter',
      'mechanic',
      1,
      1,
      3,
      'explosion:bone',
      'Fällt einer deiner untoten Diener, zerbirst er: {v} % Waffenschaden im Umkreis von {v2} m.',
      {
        dv: { v: [80], v2: [3] },
        requires: ['nec_totenwache'],
        atRank1: {
          triggers: [
            trig(
              'nec_knochensplitter',
              'onMinionDeath',
              [{ op: 'damage', coeff: 0.8, dtype: 'physical', target: 'aoeTarget', radius: 3, tags: ['explosive', 'summon', 'aoe'], vfx: 'burst_physical' }],
              { cond: { abilityTag: 'undead' } },
            ),
          ],
        },
      },
    ),
    n(
      'nec_bund_knochen',
      'Knochenbund',
      'branch',
      1,
      3,
      3,
      'shield:bone',
      'Bund mit dem Gebein: Für jeden lebenden Diener erleidest du {v} % weniger Schaden (höchstens {v2} Diener zählen).',
      {
        dv: { v: [3], v2: [5] },
        requires: ['nec_nachhall'],
        group: 'nec_bund',
        atRank1: {
          triggers: [
            trig(
              'nec_bund_knochen',
              'onInterval',
              [{ op: 'script', id: 'ne_per_minion_buff', args: { buff: 'nec_bund_knochen', name: 'Knochenbund', icon: 'shield:bone', stat: 'damageTaken', op: 'more', perMinion: -0.03, max: 5 } }],
              { interval: 1 },
            ),
          ],
        },
      },
    ),
    n(
      'nec_bund_seele',
      'Seelenbund',
      'branch',
      1,
      4,
      3,
      'soul:soul',
      'Bund mit der Seele: Solange du über {v} % Seelenkraft hältst, verursachst du {v2} % mehr Schaden.',
      {
        dv: { v: [70], v2: [10] },
        requires: ['nec_nachhall'],
        group: 'nec_bund',
        atRank1: {
          triggers: [
            trig(
              'nec_bund_seele',
              'onInterval',
              [{ op: 'buff', id: 'nec_bund_seele', name: 'Seelenbund', stats: [add('power', 0.1)], duration: 1.5, target: 'self', icon: 'soul:soul' }],
              { interval: 1, cond: { resourceAbove: 0.7 } },
            ),
          ],
        },
      },
    ),
    n(
      'nec_bund_fluch',
      'Fluchbund',
      'branch',
      1,
      5,
      3,
      'curse:shadow',
      'Bund mit dem Fluch: +{v} % Schaden gegen geschwächte Ziele. Tötest du einen verfluchten Gegner, springt sein Fluch für {v2} s auf alle Gegner in 4 m über.',
      {
        dv: { v: [6], v2: [4] },
        requires: ['nec_nachhall'],
        group: 'nec_bund',
        atRank1: {
          stats: [add('dmgVsStatus', 0.06)],
          triggers: [
            trig('nec_bund_fluch', 'onKill', [{ op: 'status', status: 'curse', duration: 4, target: 'aoeTarget', radius: 4 }], {
              cond: { targetStatus: 'curse' },
            }),
          ],
        },
      },
    ),
    n('nec_lebensentzug', 'Lebensentzug', 'passive', 3, 7, 3, 'heart:blood', '+{v} % Lebensraub.', {
      dv: { v: ranks(3, 1) },
      requires: ['nec_fluchzunge'],
      perRank: { stats: [add('lifesteal', 0.01)] },
    }),

    // ── Tier 4 ────────────────────────────────────────────────────────────────
    n(
      'nec_splitterpanzer',
      'Splitterpanzer',
      'mod',
      2,
      1,
      4,
      'armor_up:bone',
      'Knochenpanzer: +{v} % Splitterschaden und +{v2} Prozentpunkte Schildstärke. Auf Rang 2 erhalten auch deine Diener einen Schild in halber Stärke.',
      {
        dv: { v: ranks(2, 40), v2: ranks(2, 4) },
        requires: ['nec_knochenpanzer'],
        preview: 'ne_knochenpanzer',
        perRank: { abilityMods: [pm('ne_knochenpanzer', 'burstCoeff', 0.4, 'inc'), pm('ne_knochenpanzer', 'shieldPct', 0.04)] },
        atMax: { abilityMods: [fl('ne_knochenpanzer', 'kp_minions'), pm('ne_knochenpanzer', 'minionShieldPct', 0.5)] },
      },
    ),
    n(
      'nec_blutzoll',
      'Blutzoll',
      'mod',
      2,
      3,
      4,
      'blood:blood',
      'Opferritual: +{v} Seelenkraft und {v2} Prozentpunkte weniger LP-Kosten.',
      {
        dv: { v: ranks(2, 10), v2: ranks(2, 2) },
        requires: ['nec_opferritual'],
        preview: 'ne_opferritual',
        perRank: { abilityMods: [pm('ne_opferritual', 'resourceGain', 10), pm('ne_opferritual', 'hpCostPct', -0.02)] },
      },
    ),
    n(
      'nec_splitterseele',
      'Splitterseele',
      'mechanic',
      1,
      5,
      4,
      'shard:soul',
      'Jeder Tod in deiner Nähe schärft zusätzlich deinen Blick: +{v} % kritische Trefferchance für {v2} s, bis zu 5-fach stapelbar.',
      {
        dv: { v: [2], v2: [10] },
        requires: ['nec_nachhall'],
        atRank1: {
          triggers: [
            trig(
              'nec_splitterseele',
              'onKill',
              [{ op: 'buff', id: 'nec_splitterseele', name: 'Splitterseele', stats: [add('critChance', 0.02)], duration: 10, maxStacks: 5, target: 'self', icon: 'shard:soul' }],
              { cond: { abilityTag: 'soul_harvest' } },
            ),
          ],
        },
      },
    ),
    n('nec_dunkle_vitalitaet', 'Dunkle Vitalität', 'passive', 3, 7, 4, 'heart:shadow', '+{v} % maximale LP.', {
      dv: { v: ranks(3, 4) },
      requires: ['nec_lebensentzug'],
      perRank: { stats: [inc('maxHp', 0.04)] },
    }),

    // ── Tier 5 (Koop) ─────────────────────────────────────────────────────────
    n(
      'nec_totenpakt',
      'Totenpakt',
      'coop',
      1,
      1,
      5,
      'revive:bone',
      'Geht dein Partner zu Boden, erheben sich {v} Skelettkrieger an seiner Seite ({v2} s) und du belebst 10 s lang 50 % schneller wieder.',
      {
        dv: { v: [2], v2: [15] },
        requires: ['nec_totenwache'],
        atRank1: {
          triggers: [
            trig('nec_totenpakt', 'onAllyDowned', [
              { op: 'summon', summon: 'summon_skelettkrieger', count: 2, duration: 15, at: 'target' },
              { op: 'buff', id: 'nec_totenpakt', name: 'Totenpakt', stats: [add('reviveSpeed', 0.5)], duration: 10, target: 'self', icon: 'revive:bone' },
            ]),
          ],
        },
      },
    ),
    n(
      'nec_gemeinsame_ernte',
      'Gemeinsame Ernte',
      'coop',
      1,
      4,
      5,
      'duo:soul',
      'Stirbt ein Gegner in deiner Nähe, während dein Partner höchstens {v} m entfernt ist, erhaltet ihr 1 Seelenenergie und dein Partner wird um {v2} % seiner maximalen LP geheilt (höchstens alle 0,5 s).',
      {
        dv: { v: [10], v2: [1] },
        requires: ['nec_nachhall'],
        atRank1: {
          triggers: [
            trig(
              'nec_gemeinsame_ernte',
              'onKill',
              [
                { op: 'soulEnergy', amount: 1 },
                { op: 'heal', pctMaxHp: 0.01, target: 'partner', vfx: 'heal_soul' },
              ],
              { cond: { abilityTag: 'soul_harvest', partnerWithin: 10 }, icd: 0.5 },
            ),
          ],
        },
      },
    ),
    n(
      'nec_fluchsynergie',
      'Verfluchte Eintracht',
      'synergy',
      1,
      7,
      5,
      'link:shadow',
      'Löst du mit deinem Partner eine Synergie aus, werden alle Gegner in {v} m für 5 s verflucht und du erhältst {v2} Seelenkraft.',
      {
        dv: { v: [8], v2: [10] },
        requires: ['nec_schwaechende_praesenz'],
        atRank1: {
          triggers: [
            trig('nec_fluchsynergie', 'onSynergy', [
              { op: 'status', status: 'curse', duration: 5, target: 'aoeSelf', radius: 8 },
              { op: 'resource', amount: 10, target: 'self' },
            ]),
          ],
        },
      },
    ),

    // ── Tier 6 ────────────────────────────────────────────────────────────────
    n(
      'nec_meister_des_grabes',
      'Meister des Grabes',
      'mechanic',
      1,
      1,
      6,
      'crown:bone',
      '+1 maximaler Skelettkrieger. Jede Beschwörung gewährt dir einen Schild in Höhe von {v} % deiner maximalen LP für {v2} s (höchstens alle 3 s).',
      {
        dv: { v: [4], v2: [4] },
        requires: ['nec_totenwache'],
        preview: 'ne_skelettbeschwoerung',
        atRank1: {
          abilityMods: [pm('ne_skelettbeschwoerung', 'cap', 1)],
          triggers: [trig('nec_meister_des_grabes', 'onSummon', [{ op: 'shield', pctMaxHp: 0.04, duration: 4, target: 'self' }], { icd: 3 })],
        },
      },
    ),
    n(
      'nec_wandel_gebein',
      'Knochenabbild',
      'branch',
      1,
      3,
      6,
      'clone:bone',
      'Grabeswandel hinterlässt einen Skelettkrieger, der {v} s für dich kämpft (höchstens alle {v2} s).',
      {
        dv: { v: [8], v2: [4] },
        group: 'nec_wandel',
        preview: 'ne_dash',
        atRank1: {
          triggers: [trig('nec_wandel_gebein', 'onDash', [{ op: 'summon', summon: 'summon_skelettkrieger', count: 1, duration: 8, at: 'self' }], { icd: 4 })],
        },
      },
    ),
    n(
      'nec_wandel_seelenriss',
      'Seelenriss',
      'branch',
      1,
      4,
      6,
      'dash:soul',
      'Grabeswandel fügt allen durchquerten Gegnern {v} % Waffenschaden als Seelenschaden zu und gewährt {v2} Seelenkraft pro Treffer.',
      {
        dv: { v: [110], v2: [3] },
        group: 'nec_wandel',
        preview: 'ne_dash',
        atRank1: { abilityMods: [fl('ne_dash', 'dash_soul_trail'), pm('ne_dash', 'trailCoeff', 1.1), pm('ne_dash', 'trailResource', 3)] },
      },
    ),
    n(
      'nec_wandel_schrecken',
      'Schreckensschritt',
      'branch',
      1,
      5,
      6,
      'ghost:shadow',
      'Grabeswandel versetzt Gegner in {v} m um dich für {v2} s in Furcht (höchstens alle 6 s).',
      {
        dv: { v: [3.5], v2: [1.2] },
        group: 'nec_wandel',
        preview: 'ne_dash',
        atRank1: {
          triggers: [trig('nec_wandel_schrecken', 'onDash', [{ op: 'status', status: 'fear', duration: 1.2, target: 'aoeSelf', radius: 3.5 }], { icd: 6 })],
        },
      },
    ),
    n(
      'nec_seelenresonanz',
      'Seelenresonanz',
      'synergy',
      1,
      7,
      6,
      'handshake:soul',
      'Dein Seelenakt füllt {v} % deiner Seelenkraft auf und gewährt euch beiden 8 s lang {v2} % mehr Schaden.',
      {
        dv: { v: [50], v2: [15] },
        atRank1: {
          triggers: [
            trig('nec_seelenresonanz', 'onSoulAct', [
              { op: 'resource', pct: 0.5, target: 'self' },
              { op: 'buff', id: 'nec_seelenresonanz', name: 'Seelenresonanz', stats: [add('power', 0.15)], duration: 8, target: 'allies', icon: 'handshake:soul' },
            ]),
          ],
        },
      },
    ),

    // ── Tier 7–9 ──────────────────────────────────────────────────────────────
    n(
      'nec_seelenueberladung',
      'Seelenüberladung',
      'mechanic',
      1,
      4,
      7,
      'explosion:soul',
      'Wirkst du eine Fähigkeit, während du über {v} % Seelenkraft hältst, entlädt sich eine Seelennova: {v2} % Waffenschaden im Umkreis von 4,5 m (höchstens alle 3 s).',
      {
        dv: { v: [90], v2: [150] },
        atRank1: {
          triggers: [
            trig(
              'nec_seelenueberladung',
              'onCast',
              [{ op: 'damage', coeff: 1.5, dtype: 'soul', target: 'aoeSelf', radius: 4.5, tags: ['spell', 'aoe', 'soul', 'explosive'], vfx: 'nova_soul' }],
              { cond: { resourceAbove: 0.9 }, icd: 3 },
            ),
          ],
        },
      },
    ),
    n(
      'nec_seelengefaess',
      'Seelengefäß',
      'mechanic',
      1,
      4,
      8,
      'chalice:soul',
      'Fällst du unter 30 % LP, zerbricht ein Seelengefäß: Es heilt dich um {v} % deiner maximalen LP, gewährt 5 s lang einen Schild von {v2} % und versetzt Gegner in 5 m in Furcht. Einmal alle 90 s.',
      {
        dv: { v: [20], v2: [15] },
        requires: ['nec_seelenueberladung'],
        atRank1: {
          triggers: [
            trig(
              'nec_seelengefaess',
              'onLowHp',
              [
                { op: 'heal', pctMaxHp: 0.2, target: 'self', vfx: 'heal_soul' },
                { op: 'shield', pctMaxHp: 0.15, duration: 5, target: 'self' },
                { op: 'status', status: 'fear', duration: 1.5, target: 'aoeSelf', radius: 5 },
              ],
              { cond: { hpBelow: 0.3 }, icd: 90 },
            ),
          ],
        },
      },
    ),
    n(
      'nec_herr_der_schwelle',
      'Herr der Schwelle',
      'mastery',
      5,
      4,
      9,
      'eclipse:soul',
      '+{v} % Seelen-, Schatten- und Dienerschaden. Auf Rang 5 beginnst du jeden Raum mit {v2} % zusätzlicher Seelenkraft.',
      {
        dv: { v: ranks(5, 2), v2: flat(5, 50) },
        requires: ['nec_seelengefaess'],
        level: 25,
        perRank: { stats: [add('dmg_soul', 0.02), add('dmg_shadow', 0.02), add('minionDamage', 0.02)] },
        atMax: { triggers: [trig('nec_herr_der_schwelle', 'onRoomStart', [{ op: 'resource', pct: 0.5, target: 'self' }])] },
      },
    ),
  ],
};
