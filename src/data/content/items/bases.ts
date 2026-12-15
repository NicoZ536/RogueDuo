/**
 * Item bases: 18 weapon families × 3 tiers, armour (4 slots × 3 weights × 2 tiers), 4 amulets, 5 rings and the
 * technical base every artifact item uses.
 *
 * Id scheme: `base_<family>_t<1..3>`, `base_<slot>_<weight>_t<1..2>`, `base_amulet_<name>`, `base_ring_<name>`.
 * Tiers are selected by item level through `minIlvl` (weapons 1 / 20 / 40, armour 1 / 30).
 */
import type { WeaponFamilyId } from '../../../shared/ids';
import { DB } from '../../registry';
import type { ItemBaseDef, StatId, StatRange } from '../../types';
import { range } from './helpers';

type Gender = NonNullable<ItemBaseDef['gender']>;

interface FamilySpec {
  family: WeaponFamilyId;
  icon: string;
  /** Weapon damage factor relative to the baseline (slow two-handers hit harder). */
  dmg: number;
  /** Family-typical second implicit. */
  second: { stat: StatId; lo: [number, number]; hi: [number, number] };
  tiers: [string, Gender, string][]; // name, gender, flavour text
}

const WEAPON_TIER_MIN_ILVL = [1, 20, 40];
const WEAPON_TIER_FACTOR = [1, 1.08, 1.16];

const FAMILIES: FamilySpec[] = [
  // Vernichter
  {
    family: 'grossschwert', icon: 'greatsword', dmg: 1.15,
    second: { stat: 'critDamage', lo: [0.06, 0.1], hi: [0.2, 0.3] },
    tiers: [
      ['Großschwert', 'n', 'Schwer, schartig, zuverlässig.'],
      ['Zweihänder', 'm', 'Die Klinge eines Scharfrichters der alten Garde.'],
      ['Eklipsenklinge', 'f', 'Im Schatten der verfinsterten Sonne geschmiedet.'],
    ],
  },
  {
    family: 'kriegshammer', icon: 'warhammer', dmg: 1.25,
    second: { stat: 'statusChance', lo: [0.05, 0.08], hi: [0.14, 0.2] },
    tiers: [
      ['Kriegshammer', 'm', 'Wer getroffen wird, bleibt liegen.'],
      ['Schmetterhammer', 'm', 'Bricht Schilde, Mauern und Mut.'],
      ['Erdspalter', 'm', 'Sein Aufprall ist noch im nächsten Tal zu spüren.'],
    ],
  },
  {
    family: 'doppelaxt', icon: 'double_axe', dmg: 1.1,
    second: { stat: 'attackSpeed', lo: [0.03, 0.05], hi: [0.08, 0.12] },
    tiers: [
      ['Doppelaxt', 'f', 'Zwei Schneiden, kein Erbarmen.'],
      ['Henkersaxt', 'f', 'Sie hat mehr Urteile vollstreckt, als Richter sprachen.'],
      ['Blutmondaxt', 'f', 'Ihr Stahl glänzt rot, auch ohne Blut.'],
    ],
  },
  // Arkanistin
  {
    family: 'zauberstab', icon: 'wand', dmg: 0.95,
    second: { stat: 'castSpeed', lo: [0.04, 0.06], hi: [0.1, 0.15] },
    tiers: [
      ['Zauberstab', 'm', 'Schlicht, schnell, tödlich in geübter Hand.'],
      ['Funkenrute', 'f', 'Die Spitze knistert vor ungeduldiger Magie.'],
      ['Sternenstab', 'm', 'Ein Splitter Nachthimmel, in Silber gefasst.'],
    ],
  },
  {
    family: 'runenbuch', icon: 'book', dmg: 0.9,
    second: { stat: 'cdr', lo: [0.03, 0.05], hi: [0.08, 0.12] },
    tiers: [
      ['Runenbuch', 'n', 'Jede Seite ein Zauber, jede Rune ein Versprechen.'],
      ['Siegelfoliant', 'm', 'Mit sieben Schließen gegen neugierige Augen gesichert.'],
      ['Äonenkodex', 'm', 'Geschrieben, bevor es Sprache gab.'],
    ],
  },
  {
    family: 'magierstab', icon: 'staff', dmg: 1.1,
    second: { stat: 'areaSize', lo: [0.04, 0.07], hi: [0.12, 0.18] },
    tiers: [
      ['Magierstab', 'm', 'Der lange Stab der Akademie von Vael.'],
      ['Erzstab', 'm', 'Sein Kristall bündelt mehr, als ein Geist tragen sollte.'],
      ['Weltenstab', 'm', 'Wo er aufsetzt, wird die Wirklichkeit dünn.'],
    ],
  },
  // Schatten
  {
    family: 'dolche', icon: 'daggers', dmg: 0.8,
    second: { stat: 'attackSpeed', lo: [0.05, 0.08], hi: [0.12, 0.18] },
    tiers: [
      ['Dolche', 'pl', 'Zwei Klingen für zwei Atemzüge.'],
      ['Stilette', 'pl', 'Schmal genug für jede Rüstungsfuge.'],
      ['Nachtklingen', 'pl', 'Man hört sie erst, wenn es zu spät ist.'],
    ],
  },
  {
    family: 'katanas', icon: 'katana', dmg: 0.9,
    second: { stat: 'critChance', lo: [0.02, 0.03], hi: [0.05, 0.08] },
    tiers: [
      ['Katanas', 'pl', 'Ein Paar geschwungener Klingen aus dem Osten.'],
      ['Zwillingsklingen', 'pl', 'Gemeinsam geschmiedet, gemeinsam geführt.'],
      ['Schattenkatanas', 'pl', 'Sie schneiden zuerst das Licht.'],
    ],
  },
  {
    family: 'armbrust', icon: 'crossbow', dmg: 1,
    second: { stat: 'dmgRanged', lo: [0.04, 0.07], hi: [0.12, 0.18] },
    tiers: [
      ['Armbrust', 'f', 'Leise gespannt, laut im Ergebnis.'],
      ['Repetierarmbrust', 'f', 'Ein Magazin voller schlechter Nachrichten.'],
      ['Sturmarmbrust', 'f', 'Ihre Bolzen überholen den eigenen Knall.'],
    ],
  },
  // Druidin
  {
    family: 'naturstab', icon: 'staff:nature', dmg: 0.95,
    second: { stat: 'healPower', lo: [0.05, 0.08], hi: [0.14, 0.2] },
    tiers: [
      ['Naturstab', 'm', 'Noch treibt er im Frühling aus.'],
      ['Hainstab', 'm', 'Geschnitten aus dem ältesten Baum des Hains – mit dessen Erlaubnis.'],
      ['Weltenast', 'm', 'Ein Zweig des Baumes, der die Welt trägt.'],
    ],
  },
  {
    family: 'sichel', icon: 'sickle', dmg: 0.85,
    second: { stat: 'dmgDot', lo: [0.05, 0.08], hi: [0.14, 0.2] },
    tiers: [
      ['Sichel', 'f', 'Für Kräuter gedacht. Für anderes geeignet.'],
      ['Erntesichel', 'f', 'Was sie schneidet, wächst nicht nach.'],
      ['Mondsichel', 'f', 'Bei Neumond ist ihre Schneide unsichtbar.'],
    ],
  },
  {
    family: 'dornenzepter', icon: 'scepter:nature', dmg: 1,
    second: { stat: 'dmg_nature', lo: [0.05, 0.08], hi: [0.14, 0.2] },
    tiers: [
      ['Dornenzepter', 'n', 'Umwunden von Ranken, die niemand gepflanzt hat.'],
      ['Rankenzepter', 'n', 'Es wächst in der Hand weiter.'],
      ['Rosenzepter', 'n', 'Schön wie eine Krönung, grausam wie ein Thronstreit.'],
    ],
  },
  // Paladin
  {
    family: 'hammer', icon: 'hammer', dmg: 1.15,
    second: { stat: 'healPower', lo: [0.04, 0.07], hi: [0.12, 0.18] },
    tiers: [
      ['Streithammer', 'm', 'Die Waffe derer, die kein Blut vergießen dürfen.'],
      ['Richthammer', 'm', 'Jeder Schlag ein Urteil.'],
      ['Sonnenhammer', 'm', 'Er erinnert sich an das Licht vor der Finsternis.'],
    ],
  },
  {
    family: 'schwert_schild', icon: 'sword_shield', dmg: 0.95,
    second: { stat: 'armor', lo: [6, 10], hi: [60, 90] },
    tiers: [
      ['Schwert und Schild', 'n', 'Angriff und Zuflucht in zwei Händen.'],
      ['Ritterschwert und Turmschild', 'n', 'Hinter diesem Schild haben schon Dörfer überlebt.'],
      ['Lichtklinge und Bollwerk', 'f', 'Die letzte Wehr des Ordens der Morgenwacht.'],
    ],
  },
  {
    family: 'morgenstern', icon: 'morningstar', dmg: 1.05,
    second: { stat: 'dmg_holy', lo: [0.05, 0.08], hi: [0.14, 0.2] },
    tiers: [
      ['Morgenstern', 'm', 'Für Sünder mit dicker Rüstung.'],
      ['Büßerstern', 'm', 'Jeder Dorn steht für eine vergebene Schuld.'],
      ['Dämmerstern', 'm', 'Er leuchtet, kurz bevor er trifft.'],
    ],
  },
  // Nekromant
  {
    family: 'knochensense', icon: 'scythe', dmg: 1.1,
    second: { stat: 'lifesteal', lo: [0.01, 0.015], hi: [0.03, 0.045] },
    tiers: [
      ['Knochensense', 'f', 'Der Stiel war einmal ein Oberschenkel.'],
      ['Rippensense', 'f', 'Aus dem Brustkorb eines Riesen gebogen.'],
      ['Totensense', 'f', 'Sie erntet, was längst fällig war.'],
    ],
  },
  {
    family: 'seelenstab', icon: 'staff:soul', dmg: 0.95,
    second: { stat: 'minionDamage', lo: [0.06, 0.1], hi: [0.18, 0.26] },
    tiers: [
      ['Seelenstab', 'm', 'In seinem Kristall flüstert jemand.'],
      ['Geisterstab', 'm', 'Die Toten folgen seinem Wink.'],
      ['Klagestab', 'm', 'Sein Heulen ruft, was keine Ruhe findet.'],
    ],
  },
  {
    family: 'ritualbuch', icon: 'tome', dmg: 0.9,
    second: { stat: 'statusDuration', lo: [0.06, 0.1], hi: [0.18, 0.26] },
    tiers: [
      ['Ritualbuch', 'n', 'Die Tinte ist nicht ganz getrocknet. Nie.'],
      ['Totenbuch', 'n', 'Ein Verzeichnis aller, die noch etwas schulden.'],
      ['Grimoire der Stille', 'n', 'Wer daraus liest, wird nicht mehr unterbrochen.'],
    ],
  },
];

function scaleRange(r: [number, number], f: number, digits: number): [number, number] {
  const p = Math.pow(10, digits);
  return [Math.round(r[0] * f * p) / p, Math.round(r[1] * f * p) / p];
}

const weaponBases: ItemBaseDef[] = [];
for (const fam of FAMILIES) {
  fam.tiers.forEach(([name, gender, desc], i) => {
    const f = WEAPON_TIER_FACTOR[i] as number;
    const flatSecond = fam.second.stat === 'armor';
    weaponBases.push({
      id: `base_${fam.family}_t${i + 1}`,
      name,
      kind: 'weapon',
      weaponFamily: fam.family,
      implicit: [
        range('weaponDamage', scaleRange([8, 11], fam.dmg * f, 0), scaleRange([95, 120], fam.dmg * f, 0)),
        range(fam.second.stat, scaleRange(fam.second.lo, f, flatSecond ? 0 : 3), scaleRange(fam.second.hi, f, flatSecond ? 0 : 3)),
      ],
      icon: fam.icon,
      model: `weapon_${fam.family}`,
      desc,
      minIlvl: WEAPON_TIER_MIN_ILVL[i],
      gender,
    });
  });
}

// ── Armour ───────────────────────────────────────────────────────────────────

type Weight = 'light' | 'medium' | 'heavy';
type ArmorSlot = 'helm' | 'armor' | 'gloves' | 'boots';

/** Armour value share of each slot (chest piece = 1). */
const SLOT_FACTOR: Record<ArmorSlot, number> = { helm: 0.7, armor: 1, gloves: 0.55, boots: 0.55 };
const WEIGHT_ARMOR: Record<Weight, { lo: [number, number]; hi: [number, number] }> = {
  light: { lo: [4, 6], hi: [40, 55] },
  medium: { lo: [7, 10], hi: [70, 95] },
  heavy: { lo: [11, 15], hi: [110, 145] },
};
/** Weight-typical second implicit: light = resistances, medium = dodge, heavy = life. */
function weightImplicit(weight: Weight, slot: ArmorSlot, f: number): StatRange {
  const s = SLOT_FACTOR[slot] * f;
  if (weight === 'light') return range('resAll', scaleRange([0.015, 0.025], s, 3), scaleRange([0.04, 0.06], s, 3));
  if (weight === 'medium') return range('dodge', scaleRange([0.01, 0.015], s, 3), scaleRange([0.025, 0.04], s, 3));
  return range('maxHp', scaleRange([10, 16], s, 0), scaleRange([110, 160], s, 0));
}

const ARMOR_NAMES: Record<Weight, Record<ArmorSlot, [string, Gender][]>> = {
  light: {
    helm: [['Stoffkapuze', 'f'], ['Seidenschleier', 'm']],
    armor: [['Stoffrobe', 'f'], ['Sternenrobe', 'f']],
    gloves: [['Stoffhandschuhe', 'pl'], ['Seidenhandschuhe', 'pl']],
    boots: [['Stoffschuhe', 'pl'], ['Seidenschuhe', 'pl']],
  },
  medium: {
    helm: [['Lederkappe', 'f'], ['Jägerhaube', 'f']],
    armor: [['Lederwams', 'n'], ['Schuppenwams', 'n']],
    gloves: [['Lederhandschuhe', 'pl'], ['Jägerhandschuhe', 'pl']],
    boots: [['Lederstiefel', 'pl'], ['Jägerstiefel', 'pl']],
  },
  heavy: {
    helm: [['Eisenhelm', 'm'], ['Bollwerkhelm', 'm']],
    armor: [['Kettenpanzer', 'm'], ['Plattenpanzer', 'm']],
    gloves: [['Panzerhandschuhe', 'pl'], ['Plattenfäuste', 'pl']],
    boots: [['Eisenstiefel', 'pl'], ['Plattenstiefel', 'pl']],
  },
};
const ARMOR_TIER_MIN_ILVL = [1, 30];
const ARMOR_TIER_FACTOR = [1, 1.12];

const armorBases: ItemBaseDef[] = [];
for (const weight of ['light', 'medium', 'heavy'] as Weight[]) {
  for (const slot of ['helm', 'armor', 'gloves', 'boots'] as ArmorSlot[]) {
    ARMOR_NAMES[weight][slot].forEach(([name, gender], i) => {
      const f = ARMOR_TIER_FACTOR[i] as number;
      const a = WEIGHT_ARMOR[weight];
      const implicit: StatRange[] = [
        range('armor', scaleRange(a.lo, SLOT_FACTOR[slot] * f, 0), scaleRange(a.hi, SLOT_FACTOR[slot] * f, 0)),
        weightImplicit(weight, slot, f),
      ];
      if (slot === 'boots') implicit.push(range('moveSpeed', [0.02, 0.03], [0.04, 0.06]));
      armorBases.push({
        id: `base_${slot}_${weight}_t${i + 1}`,
        name,
        kind: slot,
        implicit,
        icon: slot === 'armor' ? 'armor' : slot,
        weight,
        minIlvl: ARMOR_TIER_MIN_ILVL[i],
        gender,
      });
    });
  }
}

// ── Jewellery ────────────────────────────────────────────────────────────────

const jewelryBases: ItemBaseDef[] = [
  { id: 'base_amulet_bone', name: 'Knochenamulett', kind: 'amulet', gender: 'n', icon: 'amulet:bone', implicit: [range('maxHp', [10, 16], [110, 160])], desc: 'Ein Fingerknochen an einer Lederschnur. Er ist warm.' },
  { id: 'base_amulet_moon', name: 'Mondsteinamulett', kind: 'amulet', gender: 'n', icon: 'amulet:frost', implicit: [range('resourceMax', [5, 8], [14, 22])], desc: 'Fasst das Licht eines Mondes, den es nicht mehr gibt.' },
  { id: 'base_amulet_sun', name: 'Sonnenanhänger', kind: 'amulet', gender: 'm', icon: 'amulet:holy', implicit: [range('power', [0.03, 0.05], [0.08, 0.12])], desc: 'Eine Scheibe aus Gold, in der Mitte geschwärzt.' },
  { id: 'base_amulet_soul', name: 'Seelenmedaillon', kind: 'amulet', gender: 'n', icon: 'amulet:soul', implicit: [range('soulGain', [0.04, 0.06], [0.1, 0.15])], desc: 'Zwei Hälften. Die andere trägt jemand, dem du vertraust.' },
  { id: 'base_ring_iron', name: 'Eisenring', kind: 'ring', gender: 'm', icon: 'ring:physical', implicit: [range('armor', [3, 5], [30, 45])], desc: 'Schmucklos und unverwüstlich.' },
  { id: 'base_ring_ruby', name: 'Rubinring', kind: 'ring', gender: 'm', icon: 'ring:fire', implicit: [range('critChance', [0.01, 0.015], [0.03, 0.045])], desc: 'Der Stein pulsiert im Takt deines Herzens.' },
  { id: 'base_ring_sapphire', name: 'Saphirring', kind: 'ring', gender: 'm', icon: 'ring:frost', implicit: [range('cdr', [0.015, 0.025], [0.04, 0.06])], desc: 'Kühlt den Kopf, wenn es darauf ankommt.' },
  { id: 'base_ring_emerald', name: 'Smaragdring', kind: 'ring', gender: 'm', icon: 'ring:nature', implicit: [range('hpRegen', [0.4, 0.7], [3, 4.5])], desc: 'Wunden schließen sich schneller, als sie sollten.' },
  { id: 'base_ring_onyx', name: 'Onyxring', kind: 'ring', gender: 'm', icon: 'ring:shadow', implicit: [range('critDamage', [0.04, 0.06], [0.1, 0.16])], desc: 'Schwarz wie die verfinsterte Sonne.' },
];

/** Technical base shared by all artifact items (the ArtifactDef carries name, icon and effects). */
const artifactBase: ItemBaseDef = { id: 'base_artifact', name: 'Artefakt', kind: 'artifact', gender: 'n', icon: 'relic', implicit: [] };

DB.itemBases.addAll(weaponBases);
DB.itemBases.addAll(armorBases);
DB.itemBases.addAll(jewelryBases);
DB.itemBases.add(artifactBase);
