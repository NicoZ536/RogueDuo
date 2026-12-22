/** Nekromant — class definition, resource, specialisations and the class passive "Seelenernte". */
import type { ClassDef, SpecDef } from '../../../types';
import { add, trig } from './helpers';

export const NE_SPECS: [SpecDef, SpecDef, SpecDef] = [
  {
    id: 'ne_skelette',
    name: 'Skelette',
    desc:
      'Herr über ein Heer aus Gebein. Skelettkrieger binden die Front, Skelettmagier feuern aus der zweiten Reihe, ' +
      'und wenn es eng wird, sprengst du deine eigenen Diener – oder rufst den Knochengolem.',
    icon: 'skeleton:bone',
    color: '#e8dfc8',
    tree: 'ne_skelette',
    ultimate: 'ne_knochengolem',
  },
  {
    id: 'ne_seelen',
    name: 'Seelen',
    desc:
      'Seelenkraft ist Munition. Du sammelst Seelenfragmente aus jedem Tod, entlädst sie in Seelenexplosionen und ' +
      'lässt kurzlebige Geister für dich jagen. Hoher magischer Schaden, wenig Körper auf dem Feld.',
    icon: 'ghost:soul',
    color: '#6fe3e1',
    tree: 'ne_seelen',
    ultimate: 'ne_geisterarmee',
  },
  {
    id: 'ne_flueche',
    name: 'Flüche',
    desc:
      'Niemand stirbt schnell, aber alle sterben. Flüche, Seelenfäule und verrottender Boden zermürben ganze Gruppen, ' +
      'Totenhände halten sie fest – und die Schwarze Ernte holt am Ende alles auf einmal ein.',
    icon: 'curse:shadow',
    color: '#9a6be0',
    tree: 'ne_flueche',
    ultimate: 'ne_schwarze_ernte',
  },
];

export const NEKROMANT: ClassDef = {
  id: 'nekromant',
  name: 'Nekromant',
  title: 'Hüter der letzten Schwelle',
  role: 'Beschwörer · Seelenschaden · Flüche',
  desc:
    'Der Nekromant kämpft nie allein: Skelette, Geister und Flüche erledigen die Arbeit, während er die Seelen der ' +
    'Gefallenen erntet. Jeder Tod in seiner Nähe – ob durch ihn, seine Diener oder seinen Partner – nährt seine ' +
    'Seelenkraft. Zerbrechlich, aber mit der richtigen Vorbereitung beherrscht er das ganze Schlachtfeld.',
  lore:
    'Als die Finsternis die Sonne verschlang, blieben die Toten nicht mehr liegen. Die Totenwächter von Morvain hatten ' +
    'ein Jahrtausend lang nur eine Aufgabe: die Schwelle zwischen den Lebenden und den Gegangenen zu hüten. Er ist der ' +
    'Letzte von ihnen. Wo andere in den Erhobenen nur Schrecken sehen, hört er Stimmen, die um Ruhe bitten – und die ' +
    'bereit sind, ein letztes Mal zu kämpfen, wenn man ihnen dafür den Heimweg verspricht. Er hat es jeder einzelnen ' +
    'versprochen. Die Rechnung dafür trägt er an der Sense.',
  color: '#59c9b0',
  complexity: 3,
  model: 'nekromant',
  resource: {
    name: 'Seelenkraft',
    color: '#6fe3e1',
    max: 100,
    regen: 0.5,
    startPct: 0.3,
    onBasicHit: 3,
    decay: 0,
  },
  baseStats: {
    maxHp: 172,
    hpRegen: 0.7,
    armor: 14,
    weaponDamage: 12,
    res_shadow: 0.15,
    res_soul: 0.15,
    critChance: 0.05,
    critDamage: 0,
    moveSpeed: 0,
  },
  perLevel: {
    maxHp: 17,
    hpRegen: 0.08,
    armor: 1.3,
    weaponDamage: 1.2,
  },
  weapons: ['knochensense', 'seelenstab', 'ritualbuch'],
  basicAttacks: {
    knochensense: 'ne_basic_knochensense',
    seelenstab: 'ne_basic_seelenstab',
    ritualbuch: 'ne_basic_ritualbuch',
  },
  dash: 'ne_dash',
  starterSkills: ['ne_skelettbeschwoerung', 'ne_seelenraub', 'ne_todesfluch'],
  specs: NE_SPECS,
  classTree: 'nekromant_class',
  modsTree: 'nekromant_mods',
  passivesTree: 'nekromant_passives',
  passive: {
    name: 'Seelenernte',
    desc:
      'Jeder Gegner, der im Umkreis von 8 m um dich stirbt – gleich durch wen –, gewährt dir 6 Seelenkraft (Elite und ' +
      'Bosse zusätzlich 12) und ein Seelenfragment: +3 % Seelen-, Schatten- und Dienerschaden für 10 s, bis zu 5-fach ' +
      'stapelbar. Fällt einer deiner untoten Diener (Skelette, Golem), erhältst du 4 Seelenkraft. Untote Diener folgen ' +
      'dir in den nächsten Raum.',
    bundle: {
      // Engine: turns nearby enemy deaths (any killer) into "harvest" kill events, see docs/classes/nekromant.md.
      flags: ['ne_soul_harvest'],
      triggers: [
        trig(
          'ne_passive_harvest',
          'onKill',
          [
            { op: 'resource', amount: 6, target: 'self' },
            {
              op: 'buff',
              id: 'ne_seelenfragment',
              name: 'Seelenfragment',
              stats: [add('dmg_soul', 0.03), add('dmg_shadow', 0.03), add('minionDamage', 0.03)],
              duration: 10,
              maxStacks: 5,
              target: 'self',
              icon: 'shard:soul',
            },
          ],
          { cond: { abilityTag: 'soul_harvest' } },
        ),
        trig('ne_passive_harvest_elite', 'onEliteKill', [{ op: 'resource', amount: 12, target: 'self' }], {
          cond: { abilityTag: 'soul_harvest' },
        }),
        trig('ne_passive_minion_death', 'onMinionDeath', [{ op: 'resource', amount: 4, target: 'self' }], {
          cond: { abilityTag: 'undead' },
        }),
        // Engine: rooms start without summons; the script raises the undead that were alive when the last room was left.
        trig('ne_passive_march', 'onRoomStart', [{ op: 'script', id: 'ne_undead_march' }]),
      ],
    },
  },
  voiceProfile: 'nekromant',
};
