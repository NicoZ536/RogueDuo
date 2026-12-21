/**
 * Elite affixes (EliteAffixDef) plus the helper content their scripts use (src/sim/ai/affixes.ts):
 * the zones `elite_fire_trail` / `elite_poison_cloud` and the enemy `elite_totem`.
 *
 * Eight base affixes are available from the first difficulty on; four harder ones are gated:
 * spiegelnd and zeitverzerrt from Albtraum (order 2), leerenberuehrt from Verdammnis (order 3),
 * unsterblich only in the Ewige Finsternis (New Game Plus).
 * `excludes` is evaluated symmetrically by rollEliteAffixes.
 */
import { DB } from '../../registry';
import type { EliteAffixDef, EnemyDef, ZoneDef } from '../../types';

export const DIFF_ALBTRAUM = 2;
export const DIFF_VERDAMMNIS = 3;

export const ELITE_AFFIXES: EliteAffixDef[] = [
  {
    id: 'brennend',
    name: 'Brennend',
    desc: 'Hinterlässt eine Glutspur, die kurz nach dem Ablegen zu brennen beginnt. Treffer können euch entzünden.',
    color: '#ff7a3c',
    stats: [{ stat: 'res_fire', op: 'add', value: 0.5 }],
    script: 'elite_brennend',
    excludes: ['vergiftend'],
  },
  {
    id: 'vergiftend',
    name: 'Vergiftend',
    desc: 'Jeder Treffer vergiftet. Wo der Gegner fällt, bleibt eine Giftwolke stehen.',
    color: '#8fd14f',
    stats: [{ stat: 'res_poison', op: 'add', value: 0.5 }],
    script: 'elite_vergiftend',
    excludes: ['brennend'],
  },
  {
    id: 'gepanzert',
    name: 'Gepanzert',
    desc: 'Dicke Platten: deutlich weniger erlittener Schaden, kaum wegzustoßen – dafür träge.',
    color: '#9aa4ad',
    stats: [
      { stat: 'armor', op: 'add', value: 60 },
      { stat: 'damageTaken', op: 'more', value: -0.2 },
      { stat: 'ccResist', op: 'add', value: 0.3 },
    ],
    hpMul: 1.15,
    speedMul: 0.9,
    script: 'elite_gepanzert',
    excludes: ['schnell', 'unsterblich'],
  },
  {
    id: 'schnell',
    name: 'Schnell',
    desc: 'Läuft und schlägt schneller. Ansagen bleiben gleich lang – nur die Pausen dazwischen schrumpfen.',
    color: '#f2e26b',
    stats: [{ stat: 'attackSpeed', op: 'add', value: 0.35 }],
    speedMul: 1.35,
    excludes: ['gepanzert', 'zeitverzerrt'],
  },
  {
    id: 'explosiv',
    name: 'Explosiv',
    desc: 'Zerbirst kurz nach dem Fall in einer angekündigten Explosion. Abstand halten, bis der Kreis erlischt.',
    color: '#ffb347',
    dmgMul: 1.1,
    script: 'elite_explosiv',
    excludes: ['seelengebunden'],
  },
  {
    id: 'vampirisch',
    name: 'Vampirisch',
    desc: 'Heilt sich mit jedem Treffer, den er landet. Wer ausweicht, lässt ihn hungern.',
    color: '#c2263a',
    script: 'elite_vampirisch',
    excludes: ['unsterblich'],
  },
  {
    id: 'beschwoerend',
    name: 'Beschwörend',
    desc: 'Ruft in Abständen schwächere Abbilder seiner selbst herbei – höchstens drei zugleich.',
    color: '#b08ae6',
    hpMul: 0.9,
    script: 'elite_beschwoerend',
    excludes: ['seelengebunden'],
  },
  {
    id: 'seelengebunden',
    name: 'Seelengebunden',
    desc: 'Zwei Elitegegner teilen ein Seelenband: Die Hälfte jedes Treffers trifft auch den anderen, und fällt nur einer, steht er nach vier Sekunden wieder auf. Bringt beide gemeinsam zu Fall.',
    color: '#6fe3e1',
    hpMul: 0.7,
    script: 'elite_seelengebunden',
    excludes: ['explosiv', 'beschwoerend', 'unsterblich'],
  },
  {
    id: 'spiegelnd',
    name: 'Spiegelnd',
    desc: 'Hebt in Abständen einen Spiegelschild, der einen Teil eures Schadens zurückwirft. Der Ring um den Gegner warnt – dann die Waffen ruhen lassen.',
    color: '#cfe8ff',
    script: 'elite_spiegelnd',
    excludes: ['gepanzert'],
    minDifficulty: DIFF_ALBTRAUM,
  },
  {
    id: 'zeitverzerrt',
    name: 'Zeitverzerrt',
    desc: 'Sendet angekündigte Wellen aus: Wer im Kreis steht, wird verlangsamt, der Gegner selbst beschleunigt.',
    color: '#7ad0ff',
    script: 'elite_zeitverzerrt',
    excludes: ['schnell'],
    minDifficulty: DIFF_ALBTRAUM,
  },
  {
    id: 'leerenberuehrt',
    name: 'Leerenberührt',
    desc: 'Unter euren Füßen reißen Leerenflecken auf, und seine Hiebe schwächen eure Widerstände. Bleibt in Bewegung.',
    color: '#c04fd0',
    stats: [{ stat: 'res_shadow', op: 'add', value: 0.3 }],
    script: 'elite_leerenberuehrt',
    minDifficulty: DIFF_VERDAMMNIS,
  },
  {
    id: 'unsterblich',
    name: 'Unsterblich',
    desc: 'Fällt nicht, solange sein Totem steht. Ein Lichtfaden verrät, wo es wurzelt – zerstört es zuerst.',
    color: '#f4d58d',
    script: 'elite_unsterblich',
    excludes: ['gepanzert', 'vampirisch', 'seelengebunden'],
    minDifficulty: DIFF_ALBTRAUM,
    ngPlus: true,
  },
];

export const ELITE_ZONES: ZoneDef[] = [
  // tick damage is set by the affix script (25 % of the elite's damage); the def only adds the burn roll
  {
    id: 'elite_fire_trail',
    name: 'Glutspur',
    shape: 'circle',
    radius: 1.1,
    duration: 3.5,
    tickInterval: 0.5,
    enemyTick: [
      { op: 'damage', coeff: 0.25, dtype: 'fire', target: 'target', tags: ['aoe', 'fire'], canCrit: false },
      { op: 'status', status: 'burn', target: 'target', chance: 0.3 },
    ],
    tags: ['fire', 'fire_field'],
    visual: 'field_fire',
  },
  {
    id: 'elite_poison_cloud',
    name: 'Giftwolke',
    shape: 'circle',
    radius: 2.8,
    duration: 6,
    tickInterval: 1,
    enemyTick: [
      { op: 'damage', coeff: 0.3, dtype: 'poison', target: 'target', tags: ['aoe', 'poison'], canCrit: false },
      { op: 'status', status: 'poison', target: 'target' },
    ],
    tags: ['poison', 'poison_cloud'],
    visual: 'cloud_poison',
  },
];

/** The totem of the 'unsterblich' affix: stationary, harmless, its hp are set by the script (12 % of the elite's). */
export const ELITE_TOTEM: EnemyDef = {
  id: 'elite_totem',
  name: 'Seelentotem',
  region: 'any',
  category: 'turret',
  desc: 'Ein Pfahl aus Knochen und Wurzelwerk, in dem etwas Geliehenes pocht. Solange er steht, kann sein Herr nicht fallen.',
  weakness: 'Wehrt sich nicht. Folgt dem Lichtfaden und zerschlagt es zuerst.',
  model: 'elite_totem',
  scale: 1,
  radius: 0.5,
  hp: 60,
  damage: 0,
  speed: 0,
  armor: 0,
  ccResist: 1,
  statusImmune: ['fear', 'confuse', 'stun', 'freeze', 'root'],
  xp: 0,
  threat: 0,
  ai: { archetype: 'turret' },
  attacks: [],
  tags: ['totem', 'construct'],
  audio: { death: 'sfx_elite_totem_death' },
};

DB.eliteAffixes.addAll(ELITE_AFFIXES);
DB.zones.addAll(ELITE_ZONES);
DB.enemies.add(ELITE_TOTEM);
