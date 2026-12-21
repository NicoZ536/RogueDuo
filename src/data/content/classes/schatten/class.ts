/** Schatten — class definition (mobility, ambush, critical hits; resource: Fokus). */
import type { ClassDef, SpecDef } from '../../../types';
import { AMBUSH_TAG, ambushBuff, trig } from './helpers';

const ASSASSINE: SpecDef = {
  id: 'sc_assassine',
  name: 'Assassine',
  desc:
    'Hoher Einzelzielschaden aus dem Hinterhalt. Zeichnet ein Opfer mit dem Todeszeichen, zermürbt es mit ' +
    'kritischen Treffern und beendet den Kampf mit der Hinrichtung.',
  icon: 'stab:blood',
  color: '#c8384a',
  tree: 'sc_assassine',
  ultimate: 'sc_todestanz',
};

const TRICKSTER: SpecDef = {
  id: 'sc_trickster',
  name: 'Trickster',
  desc:
    'Täuschung, Teleportation und Kontrolle. Doppelgänger ziehen die Aufmerksamkeit auf sich, Rauch blendet, ' +
    'Fallen fesseln – und der Trickster steht längst woanders.',
  icon: 'mask:shadow',
  color: '#9a6be0',
  tree: 'sc_trickster',
  ultimate: 'sc_maskenball',
};

const GIFTMEISTER: SpecDef = {
  id: 'sc_giftmeister',
  name: 'Giftmeister',
  desc:
    'Gift, Schaden über Zeit und Schwächungen. Stapelt Gifte mit jeder Klinge, füllt den Raum mit Giftwolken ' +
    'und lässt Gegner zerfallen, während sie noch kämpfen.',
  icon: 'poison:poison',
  color: '#8fd94a',
  tree: 'sc_giftmeister',
  ultimate: 'sc_seuchensturm',
};

export const SCHATTEN_CLASS: ClassDef = {
  id: 'schatten',
  name: 'Schatten',
  title: 'Klinge der Finsternis',
  role: 'Mobilität · Hinterhalt · Kritische Treffer',
  desc:
    'Ein blitzschneller Meuchler, der Kämpfe über Positionierung gewinnt: hinein, zuschlagen, verschwinden. ' +
    'Der Schatten verursacht enormen Schaden aus dem Hinterhalt, hält aber wenig aus und lebt von Ausweichen, ' +
    'Tarnung und dem richtigen Moment.',
  lore:
    'Als die Finsternis die Sonne verschlang, verloren die Menschen ihre Schatten nicht – sie wurden nur tiefer. ' +
    'Die Namenlosen der Dämmergilde lernten, in ihnen zu gehen. Einst Spione und gedungene Klingen der alten ' +
    'Könige, dienen die letzten von ihnen nun niemandem mehr außer der Zuflucht. Sie tragen keine Wappen, ' +
    'schwören keine Eide und sprechen ihren wahren Namen nur einem einzigen Menschen aus: demjenigen, an den ' +
    'ihr Seelenband sie bindet.',
  color: '#7d5bd0',
  complexity: 3,
  model: 'schatten',
  resource: {
    name: 'Fokus',
    color: '#f2d16b',
    max: 100,
    regen: 12,
    startPct: 1,
    onBasicHit: 4,
    decay: 0,
  },
  baseStats: {
    maxHp: 170,
    hpRegen: 0.7,
    armor: 18,
    weaponDamage: 12,
    critChance: 0.08,
    critDamage: 0.1,
    dodge: 0.05,
    moveSpeed: 0,
    attackSpeed: 0,
  },
  perLevel: {
    maxHp: 17,
    hpRegen: 0.09,
    armor: 1.6,
    weaponDamage: 1.2,
  },
  weapons: ['dolche', 'katanas', 'armbrust'],
  basicAttacks: {
    dolche: 'sc_basic_dolche',
    katanas: 'sc_basic_katanas',
    armbrust: 'sc_basic_armbrust',
  },
  dash: 'sc_dash',
  starterSkills: ['sc_schattenschritt', 'sc_sprengbolzen', 'sc_schattenfalle'],
  specs: [ASSASSINE, TRICKSTER, GIFTMEISTER],
  classTree: 'schatten_class',
  modsTree: 'schatten_mods',
  passivesTree: 'schatten_passives',
  passive: {
    name: 'Hinterhalt',
    desc:
      'Nach einem Dash, aus der Tarnung heraus und mit Schattenschritt bereitest du einen Hinterhalt vor: ' +
      'Dein nächster direkter Treffer innerhalb von 3 s trifft garantiert kritisch, verursacht 20 % mehr ' +
      'Schaden und gewährt 12 Fokus.',
    bundle: {
      // Engine flag: consumes the buff `sc_hinterhalt` on the next direct hit and tags that hit with 'ambush'.
      flags: ['sc_ambush'],
      triggers: [
        trig('sc_passive_ambush_ready', 'onDash', [ambushBuff()]),
        trig(
          'sc_passive_ambush_focus',
          'onHit',
          [
            { op: 'resource', amount: 12, target: 'self' },
            { op: 'vfx', fx: 'burst_shadow_small', at: 'target', scale: 0.8 },
          ],
          { cond: { abilityTag: AMBUSH_TAG }, icd: 0.25 },
        ),
      ],
    },
  },
  voiceProfile: 'schatten',
};
