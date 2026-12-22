/**
 * Nekromant — ability modification tree 'nekromant_mods' (12 nodes).
 * One column block per signature skill: an upgrade direction on tier 0 and three mutually exclusive behaviour
 * variants on tier 1 (flag + numbers as param mods). Flag behaviour: docs/classes/nekromant.md.
 */
import type { TalentTreeDef } from '../../../types';
import { fl, flat, pm, ranks, treeBuilder } from './helpers';

const n = treeBuilder([0, 1]);

const SK = 'ne_skelettbeschwoerung';
const SR = 'ne_seelenraub';
const TF = 'ne_todesfluch';

export const NE_TREE_MODS: TalentTreeDef = {
  id: 'nekromant_mods',
  name: 'Verbotene Riten',
  desc: 'Verändert, wie deine drei Grundzauber funktionieren. Pro Zauber ist nur eine Abwandlung gleichzeitig möglich.',
  kind: 'mods',
  classId: 'nekromant',
  pool: 'class',
  color: '#59c9b0',
  nodes: [
    // ── Skelettbeschwörung ────────────────────────────────────────────────────
    n(
      'nem_sk_verstaerkung',
      'Gehärtetes Gebein',
      'mod',
      3,
      1,
      0,
      'skeleton:bone',
      'Skelettbeschwörung: +{v} % Skelettschaden und +{v2} % Schaden beim Hervorbrechen. Auf Rang 3: +1 m Radius beim Hervorbrechen.',
      {
        dv: { v: ranks(3, 8), v2: ranks(3, 20) },
        preview: SK,
        perRank: { abilityMods: [pm(SK, 'dmgMul', 0.08), pm(SK, 'impactCoeff', 0.2, 'inc')] },
        atMax: { abilityMods: [pm(SK, 'impactRadius', 1)] },
      },
    ),
    n(
      'nem_sk_schuetzen',
      'Knochenschützen',
      'branch',
      1,
      0,
      1,
      'bow:bone',
      'Deine Skelettkrieger werden zu Knochenschützen: Sie schießen aus {v} m Entfernung, haben aber {v2} % weniger Leben.',
      {
        dv: { v: [9], v2: [30] },
        requires: ['nem_sk_verstaerkung'],
        level: 8,
        group: 'nem_skelett',
        preview: SK,
        atRank1: { abilityMods: [fl(SK, 'sk_archers'), pm(SK, 'archerRange', 9), pm(SK, 'hpMul', -0.3)] },
      },
    ),
    n(
      'nem_sk_opferbrut',
      'Opferbrut',
      'branch',
      1,
      1,
      1,
      'bomb:bone',
      'Statt Kriegern erheben sich {v} zusätzliche Knochenläufer, die auf Gegner zurennen und für {v2} % Waffenschaden explodieren. Sie halten nur 6 s, und die Beschwörung kostet 5 Seelenkraft weniger.',
      {
        dv: { v: [2], v2: [130] },
        requires: ['nem_sk_verstaerkung'],
        level: 8,
        group: 'nem_skelett',
        preview: SK,
        atRank1: {
          abilityMods: [
            fl(SK, 'sk_kamikaze'),
            pm(SK, 'count', 2),
            pm(SK, 'explodeCoeff', 1.3),
            pm(SK, 'explodeRadius', 2.5),
            pm(SK, 'duration', -0.85, 'more'),
            pm(SK, 'cost', -5),
          ],
        },
      },
    ),
    n(
      'nem_sk_seelengebunden',
      'Seelengebundene',
      'branch',
      1,
      2,
      1,
      'ghost:bone',
      'Deine Skelettkrieger werden zu seelengebundenen Schemen: Sie verursachen Seelenschaden, zählen als Geister, und jeder ihrer Treffer gewährt dir {v} Seelenkraft. Ihre Dauer ist halbiert.',
      {
        dv: { v: [1] },
        requires: ['nem_sk_verstaerkung'],
        level: 8,
        group: 'nem_skelett',
        preview: SK,
        atRank1: { abilityMods: [fl(SK, 'sk_soulbound'), pm(SK, 'hitResource', 1), pm(SK, 'duration', -0.5, 'more')] },
      },
    ),

    // ── Seelenraub ────────────────────────────────────────────────────────────
    n(
      'nem_sr_tiefer_zug',
      'Tiefer Zug',
      'mod',
      3,
      4,
      0,
      'soul:soul',
      'Seelenraub: +{v} % Schaden und +{v2} Seelenkraft. Auf Rang 3: −1 s Abklingzeit.',
      {
        dv: { v: ranks(3, 15), v2: ranks(3, 2) },
        preview: SR,
        perRank: { abilityMods: [pm(SR, 'coeff', 0.15, 'inc'), pm(SR, 'resourceGain', 2)] },
        atMax: { abilityMods: [pm(SR, 'cooldown', -1)] },
      },
    ),
    n(
      'nem_sr_seelenkette',
      'Seelenkette',
      'branch',
      1,
      3,
      1,
      'chain:soul',
      'Seelenraub springt auf bis zu {v} weitere Gegner über (je 20 % weniger Schaden) und raubt von jedem Seelenkraft – dafür {v2} Seelenkraft weniger pro Ziel.',
      {
        dv: { v: [3], v2: [8] },
        requires: ['nem_sr_tiefer_zug'],
        level: 8,
        group: 'nem_seelenraub',
        preview: SR,
        atRank1: { abilityMods: [fl(SR, 'sr_chain'), pm(SR, 'chains', 3), pm(SR, 'resourceGain', -8)] },
      },
    ),
    n(
      'nem_sr_seelenfessel',
      'Seelenfessel',
      'branch',
      1,
      4,
      1,
      'link:soul',
      'Seelenraub wird zu einem {v} s langen Kanal: Alle 0,25 s {v2} % Waffenschaden und 4 Seelenkraft, dazu wird das Ziel verlangsamt. Du bewegst dich dabei nur langsam.',
      {
        dv: { v: [2], v2: [36] },
        requires: ['nem_sr_tiefer_zug'],
        level: 8,
        group: 'nem_seelenraub',
        preview: SR,
        atRank1: {
          abilityMods: [
            fl(SR, 'sr_channel'),
            pm(SR, 'channel', 2),
            pm(SR, 'tickCoeff', 0.36),
            pm(SR, 'tickResource', 4),
          ],
        },
      },
    ),
    n(
      'nem_sr_lebensraub',
      'Lebensraub',
      'branch',
      1,
      5,
      1,
      'heart:blood',
      'Seelenraub stiehlt Leben statt Seelenkraft: Er heilt dich um {v} Prozentpunkte mehr und deinen Partner in 12 m um {v2} % seiner maximalen LP – erzeugt aber keine Seelenkraft mehr.',
      {
        dv: { v: [6], v2: [5] },
        requires: ['nem_sr_tiefer_zug'],
        level: 8,
        group: 'nem_seelenraub',
        preview: SR,
        atRank1: {
          abilityMods: [fl(SR, 'sr_lifedrain'), fl(SR, 'dtype:shadow'), pm(SR, 'healPct', 0.06), pm(SR, 'partnerHealPct', 0.05), pm(SR, 'resourceGain', -1, 'more')],
        },
      },
    ),

    // ── Todesfluch ────────────────────────────────────────────────────────────
    n(
      'nem_tf_langes_leiden',
      'Langes Leiden',
      'mod',
      3,
      7,
      0,
      'curse:shadow',
      'Todesfluch: +{v} % Waffenschaden pro Sekunde und +{v2} s Dauer. Auf Rang 3 springt er auf 1 zusätzlichen Gegner über.',
      {
        dv: { v: ranks(3, 3), v2: ranks(3, 1) },
        preview: TF,
        perRank: { abilityMods: [pm(TF, 'tickCoeff', 0.03), pm(TF, 'duration', 1)] },
        atMax: { abilityMods: [pm(TF, 'jumps', 1)] },
      },
    ),
    n(
      'nem_tf_seuche',
      'Seuchenfluch',
      'branch',
      1,
      6,
      1,
      'poison:poison',
      'Der Fluch wird zur Seuche und verursacht Giftschaden. Statt beim Tod überzuspringen, steckt jeder Verfluchte alle {v} s Gegner in {v2} m um sich an.',
      {
        dv: { v: [2], v2: [2.5] },
        requires: ['nem_tf_langes_leiden'],
        level: 8,
        group: 'nem_todesfluch',
        preview: TF,
        atRank1: { abilityMods: [fl(TF, 'tf_plague'), fl(TF, 'dtype:poison'), fl(TF, 'tag:poison'), pm(TF, 'spreadInterval', 2), pm(TF, 'spreadRadius', 2.5), pm(TF, 'jumps', -1, 'more')] },
      },
    ),
    n(
      'nem_tf_todesurteil',
      'Todesurteil',
      'branch',
      1,
      7,
      1,
      'skull:shadow',
      'Der Fluch trifft nur noch ein Ziel und verursacht keinen Schaden über Zeit. Dafür vollstreckt er sich nach {v} s mit {v2} % Waffenschaden (+50 % gegen Ziele unter 35 % LP).',
      {
        dv: { v: [4], v2: [600] },
        requires: ['nem_tf_langes_leiden'],
        level: 8,
        group: 'nem_todesfluch',
        preview: TF,
        atRank1: {
          abilityMods: [
            fl(TF, 'tf_doom'),
            pm(TF, 'radius', -1, 'more'),
            pm(TF, 'tickCoeff', -1, 'more'),
            pm(TF, 'doomDelay', 4),
            pm(TF, 'doomCoeff', 6),
            pm(TF, 'doomLowHpBonus', 0.5),
          ],
        },
      },
    ),
    n(
      'nem_tf_fluchsiegel',
      'Fluchsiegel',
      'branch',
      1,
      8,
      1,
      'trap:shadow',
      'Todesfluch wird als Siegel am Boden platziert und erhält {v} zusätzliche Aufladung. Das Siegel löst aus, sobald ein Gegner es betritt, verflucht alle im Wirkungsbereich und verwurzelt sie für {v2} s.',
      {
        dv: { v: flat(1, 1), v2: [1.2] },
        requires: ['nem_tf_langes_leiden'],
        level: 8,
        group: 'nem_todesfluch',
        preview: TF,
        atRank1: { abilityMods: [fl(TF, 'tf_sigil'), pm(TF, 'charges', 1), pm(TF, 'sigilRoot', 1.2)] },
      },
    ),
  ],
};
