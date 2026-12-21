/**
 * Paladin — class definition.
 *
 * Signature mechanic "Inbrunst" (class passive): Glaube is built by hitting and by being hit; while it is at or
 * above 50 % the paladin's basic attacks smite and heal. Spending Glaube on skills therefore competes with keeping
 * the fervor up — talents push the class towards either side of that trade-off.
 *
 * TriggerCond.resourceAbove / resourceBelow are used as FRACTIONS of the maximum resource (0.5 = 50 %),
 * consistent with hpBelow / hpAbove. See docs/classes/paladin.md ("Engine-Anforderungen").
 */
import type { ClassDef } from '../../../types';
import { PALADIN_COLOR, trig } from './helpers';

export const PALADIN_CLASS: ClassDef = {
  id: 'paladin',
  name: 'Paladin',
  title: 'Eidträger des letzten Lichts',
  role: 'Schutz · Unterstützung · Vergeltung',
  desc:
    'Ein gepanzerter Streiter, der an vorderster Front steht. Der Paladin schützt sich und seinen Partner mit ' +
    'Schilden aus Licht, heilt mit geweihten Schlägen und zahlt jeden erlittenen Treffer mit heiligem Zorn zurück. ' +
    'Sein Glaube wächst mit jedem Hieb, den er austeilt oder einsteckt.',
  lore:
    'Als die Finsternis die sieben Siegel brach, verstummten die Tempel. Die Paladine des Morgenordens schworen ' +
    'ihren letzten Eid nicht mehr auf einen Gott, sondern auf das Licht selbst – auf den Funken, der in jedem ' +
    'Lebenden weiterbrennt. Ihre Ordensburg ist gefallen, ihre Banner sind Asche. Doch wer den Eid trägt, trägt ' +
    'das Licht in sich: Es heilt, es schirmt, und es richtet.',
  color: PALADIN_COLOR,
  complexity: 2,
  model: 'paladin',
  resource: {
    name: 'Glaube',
    color: '#ffd97a',
    max: 100,
    regen: 0,
    startPct: 0.4,
    onBasicHit: 3,
    decay: 1.5,
  },
  baseStats: {
    maxHp: 240,
    hpRegen: 1.1,
    armor: 34,
    weaponDamage: 12,
    resAll: 0.05,
    res_holy: 0.15,
    critChance: 0.05,
    critDamage: 0,
    attackSpeed: 0,
    moveSpeed: 0,
    ccResist: 0.1,
    potionCharges: 3,
  },
  perLevel: {
    maxHp: 24,
    hpRegen: 0.12,
    armor: 2.6,
    weaponDamage: 1.2,
  },
  weapons: ['hammer', 'schwert_schild', 'morgenstern'],
  basicAttacks: {
    hammer: 'pa_basic_hammer',
    schwert_schild: 'pa_basic_schwert_schild',
    morgenstern: 'pa_basic_morgenstern',
  },
  dash: 'pa_dash',
  starterSkills: ['pa_heiliger_schild', 'pa_lichtlanze', 'pa_vergeltungsschlag'],
  specs: [
    {
      id: 'pa_licht',
      name: 'Licht',
      desc:
        'Heilung und Lichtschaden. Weiht den Boden, segnet Verbündete aus der Ferne und lässt jede Heilung auch ' +
        'Feinde versengen. Ultimative Fähigkeit: Erlösung.',
      icon: 'sun:holy',
      color: '#ffe9a8',
      tree: 'pa_licht',
      ultimate: 'pa_erloesung',
    },
    {
      id: 'pa_schutz',
      name: 'Schutz',
      desc:
        'Schilde, Schadensreduktion und Teamverteidigung. Bindet Gegner an sich, wirft Schilde aus Licht und ruft ' +
        'einen Lichtwächter. Ultimative Fähigkeit: Göttlicher Schutz.',
      icon: 'shield:rare',
      color: '#8fb8ff',
      tree: 'pa_schutz',
      ultimate: 'pa_goettlicher_schutz',
    },
    {
      id: 'pa_vergeltung',
      name: 'Vergeltung',
      desc:
        'Gegenangriffe und heiliger Nahkampfschaden. Springt mitten in den Feind, wird durch erlittene Treffer ' +
        'stärker und zahlt sie doppelt zurück. Ultimative Fähigkeit: Heiliger Sturm.',
      icon: 'smash:fire',
      color: '#ff9d5c',
      tree: 'pa_vergeltung',
      ultimate: 'pa_heiliger_sturm',
    },
  ],
  classTree: 'paladin_class',
  modsTree: 'paladin_mods',
  passivesTree: 'paladin_passives',
  passive: {
    name: 'Inbrunst',
    desc:
      'Jeder erlittene Treffer gewährt 5 Glaube – auch wenn ein Schild ihn abfängt. Solange dein Glaube bei mindestens 50 % liegt, bist du inbrünstig: ' +
      'Grundangriffe verursachen zusätzlich 15 % Waffenschaden als Heiligschaden und heilen einmal pro Sekunde den ' +
      'am schwersten verwundeten Verbündeten um 1 % seiner maximalen LP.',
    bundle: {
      triggers: [
        // onDamaged = a hit that cost HP, onBlock = a hit fully absorbed by a shield (mutually exclusive events).
        trig('pa_passive_faith_on_damaged', 'onDamaged', [{ op: 'resource', amount: 5, target: 'self' }], { icd: 0.4 }),
        trig('pa_passive_faith_on_block', 'onBlock', [{ op: 'resource', amount: 5, target: 'self' }], { icd: 0.4 }),
        trig(
          'pa_passive_fervor_smite',
          'onBasicHit',
          [{ op: 'damage', coeff: 0.15, dtype: 'holy', target: 'target', tags: ['holy', 'fervor'], canCrit: false, vfx: 'hit_holy_small' }],
          { cond: { resourceAbove: 0.5 } },
        ),
        trig('pa_passive_fervor_heal', 'onBasicHit', [{ op: 'heal', pctMaxHp: 0.01, target: 'lowestAlly', vfx: 'heal_holy_small' }], {
          cond: { resourceAbove: 0.5 },
          icd: 1,
        }),
      ],
    },
  },
  voiceProfile: 'paladin',
};
