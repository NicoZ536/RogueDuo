/**
 * Finsternis (fi) — bodies that only exist inside a boss fight (never part of the roster, of an encounter or of the
 * region's enemy list): the two halves of the Knochenkoloss, the lantern cores in his shoulders, the shadow of the
 * partner in "Falsches Echo" and the chain anchors as something that can be aimed at. They are worth nothing.
 */
import type { StatusId } from '../../../../shared/ids';
import type { EnemyAttackDef, EnemyDef } from '../../../types';
import { FI_MB_KNOCHENKOLOSS } from './wardens';

const HALF_ATTACKS = ['halbfeger', 'knochenlawine', 'verderbnis_spur', 'knochenregen', 'gebeinsturm', 'laternenraub'];
const K = FI_MB_KNOCHENKOLOSS;
const STILL: StatusId[] = ['stun', 'freeze', 'root', 'fear', 'confuse', 'bleed', 'poison', 'blind', 'silence', 'slow', 'chill'];

export const FI_KOLOSS_HALF: EnemyDef = {
  id: 'fi_koloss_haelfte',
  name: 'Hälfte des Kolosses',
  region: 'finsternis',
  category: 'brute',
  desc: K.desc,
  weakness: K.weakness,
  model: 'fi_koloss_haelfte',
  scale: K.scale * 0.62,
  radius: 1.4,
  hp: K.hp / 4,
  damage: K.damage * 0.85,
  speed: K.speed * 1.35,
  armor: K.armor,
  resist: K.resist,
  ccResist: K.ccResist,
  statusImmune: K.statusImmune,
  xp: 0,
  threat: 0,
  ai: { archetype: 'boss', params: { style: 0, stop: 1.2, turnRate: 80, comboGap: 0.9 } },
  attacks: K.attacks.filter((a) => HALF_ATTACKS.includes(a.id)),
  tags: ['bone', 'giant', 'silent'],
  audio: K.audio,
};

/** A lantern core on the ground: takes the blows and hands them on to the colossus. */
export const FI_KOLOSS_CORE: EnemyDef = {
  id: 'fi_laternenkern',
  name: 'Laternenkern',
  region: 'finsternis',
  category: 'turret',
  desc: K.desc,
  weakness: K.weakness,
  model: 'fi_laternenkern',
  scale: 1,
  radius: 1.4,
  hp: 1000,
  damage: 0,
  speed: 0,
  armor: 0,
  ccResist: 1,
  statusImmune: STILL,
  xp: 0,
  threat: 0,
  ai: { archetype: 'turret' },
  attacks: [],
  tags: ['bone'],
};

/** Hit points, strength and class model come from the partner; the fight is his: strike, dash away, strike again. */
const SHADOW_ATTACKS: EnemyAttackDef[] = [
  {
    id: 'schattenhieb',
    name: 'Schattenhieb',
    pattern: 'melee_arc',
    cooldown: 1.6,
    range: [0, 1.6],
    windup: 0.5,
    recover: 0.4,
    dmg: 1,
    dtype: 'shadow',
    params: { radius: 2, angle: 100 },
    anim: 'attack1',
    weight: 4,
    telegraph: 'cone',
    vfx: 'slash_shadow',
    audio: 'sfx_nharos_zwillingshieb',
  },
  {
    id: 'schattenschritt',
    name: 'Schattenschritt',
    pattern: 'charge',
    cooldown: 4,
    range: [3, 10],
    windup: 0.55,
    recover: 0.5,
    dmg: 1.2,
    dtype: 'shadow',
    params: { length: 7, width: 1.2, speed: 16, knockback: 2 },
    anim: 'dash',
    weight: 3,
    telegraph: 'line',
    vfx: 'burst_shadow',
    audio: 'sfx_nharos_zwillingshieb',
  },
];
export const FI_PARTNER_SHADOW: EnemyDef = {
  id: 'fi_partnerschatten',
  name: 'Falsches Echo',
  region: 'finsternis',
  category: 'melee',
  desc: 'Es trägt die Haltung deines Gefährten. Es hat nur nie jemanden gehalten.',
  weakness: 'Besiegt beide Schatten, bevor die Wand fällt.',
  model: 'fi_partnerschatten',
  scale: 1,
  radius: 0.45,
  hp: 100,
  damage: 20,
  speed: 5,
  armor: 0,
  ccResist: 0.5,
  xp: 0,
  threat: 0,
  ai: { archetype: 'assassin', params: { orbit: 4, strikes: 2, retreat: 1, patience: 1.5 } },
  attacks: SHADOW_ATTACKS,
  tags: ['humanoid', 'shadow'],
};

/** What the players aim at when they strike a chain anchor (the prop itself is scenery). */
export const FI_ANCHOR: EnemyDef = {
  id: 'fi_kettenanker',
  name: 'Kettenanker',
  region: 'finsternis',
  category: 'turret',
  desc: 'Eine von sechs Ketten, die ihn halten – und in der noch jemand spricht.',
  weakness: 'Zerschlagt den Anker, und sein Echo verstummt. Danach schützt er euch nicht mehr.',
  model: 'fi_kettenanker',
  scale: 1,
  radius: 1.2,
  hp: 420,
  damage: 0,
  speed: 0,
  armor: 0,
  ccResist: 1,
  statusImmune: STILL,
  xp: 0,
  threat: 0,
  ai: { archetype: 'turret' },
  attacks: [],
  tags: ['chain'],
};

export const FI_HELPERS: EnemyDef[] = [FI_KOLOSS_HALF, FI_KOLOSS_CORE, FI_PARTNER_SHADOW, FI_ANCHOR];
