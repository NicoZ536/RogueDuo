/**
 * Der Abgrund — regular enemies available from expedition stage 1 ("Der Rand"):
 * Splitterling (swarmer), Leerenklinge (melee), Kristallhüter (armored), Echoschütze (ranged), Implosionskeim (bomber).
 *
 * Stats are level-1 base values (the sim scales by level / difficulty / player count). Per-enemy `resist` comes
 * on top of the region-wide RegionDef.enemyMods (+30 % shadow, +20 % arcane, −25 % holy).
 * Pattern param vocabulary, custom patterns ('ab_*') and AI params: docs/regions/abgrund.md → Engine-Anforderungen.
 */
import type { EnemyDef } from '../../../types';

export const AB_SPLITTERLING: EnemyDef = {
  id: 'ab_splitterling',
  name: 'Splitterling',
  region: 'abgrund',
  category: 'swarmer',
  desc: 'Eine Scherbe schwarzen Kristalls, die gelernt hat zu krabbeln. Wo eine zerbricht, liegen danach zwei – so zählt der Abgrund.',
  weakness: 'Zerfällt beim Tod einmal in zwei kleinere Scherben: Flächenschaden räumt beide Generationen ab. Anfällig für Heilig und Blitz.',
  model: 'ab_splitterling',
  scale: 0.8,
  radius: 0.35,
  hp: 52,
  damage: 9,
  speed: 5.2,
  armor: 0,
  resist: { poison: 0.5, lightning: -0.2 },
  statusImmune: ['poison', 'bleed'],
  xp: 12,
  threat: 1,
  ai: { archetype: 'chaser', params: { aggro: 14, surround: 1, hopRange: 5 } },
  attacks: [
    {
      id: 'stich', name: 'Stich', pattern: 'melee_arc', cooldown: 1.4, range: [0, 1.4], windup: 0.45, recover: 0.4,
      dmg: 1.0, dtype: 'physical', params: { radius: 1.6, angle: 60, lunge: 0.6 },
      anim: 'attack1', weight: 3, telegraph: 'cone', vfx: 'slash_physical', audio: 'sfx_ab_splitterling_stich',
    },
    {
      id: 'splittersprung', name: 'Splittersprung', pattern: 'leap', cooldown: 6, range: [2.5, 5], windup: 0.5, recover: 0.6,
      dmg: 0.9, dtype: 'physical', params: { radius: 1.2, airTime: 0.35 },
      anim: 'leap', weight: 1, telegraph: 'circle', vfx: 'hit_physical', audio: 'sfx_ab_splitterling_sprung',
    },
  ],
  minStage: 1,
  tags: ['crystal', 'splits'],
  // Splits once into two smaller shards (same def, generation 1 never splits again).
  onDeath: [
    { op: 'script', id: 'ab_split', args: { count: 2, hpPct: 0.4, dmgPct: 0.6, scale: 0.65, scatter: 1.2 } },
    { op: 'vfx', fx: 'ab_split', at: 'self' },
  ],
  audio: { aggro: 'sfx_ab_splitterling_aggro', hit: 'sfx_ab_crystal_hit', death: 'sfx_ab_splitterling_death' },
};

export const AB_LEERENKLINGE: EnemyDef = {
  id: 'ab_leerenklinge',
  name: 'Leerenklinge',
  region: 'abgrund',
  category: 'melee',
  desc: 'Eine Rüstung der Kronwache, an den Kanten zu Kristall geworden; innen ist niemand mehr. Sie hasst euch nicht – sie wiederholt den letzten Ausfallschritt, den ihr Träger je getan hat.',
  weakness: 'Blinzelt drei Meter heran und schlägt dann: verlangsamt verfehlt der Schritt sein Ziel. Anfällig für Heilig.',
  model: 'ab_leerenklinge',
  scale: 1.05,
  radius: 0.5,
  hp: 135,
  damage: 16,
  speed: 3.8,
  armor: 20,
  resist: { shadow: 0.2, physical: 0.1, holy: -0.15 },
  statusImmune: ['bleed', 'poison'],
  xp: 24,
  threat: 2,
  ai: { archetype: 'chaser', params: { aggro: 16, blinkSlowFactor: 0.5 } },
  attacks: [
    {
      id: 'blinzelhieb', name: 'Blinzelhieb', pattern: 'ab_blink_slash', cooldown: 4.5, range: [2.5, 6.5], windup: 0.6, recover: 0.7,
      dmg: 1.2, dtype: 'shadow', params: { blink: 3, vanish: 0.15, standoff: 1.4, radius: 2.6, angle: 100 },
      status: { id: 'voidtouched', chance: 1, stacks: 1 },
      anim: 'special1', weight: 2, telegraph: 'cone', vfx: 'ab_blink', audio: 'sfx_ab_leerenklinge_blinzeln',
    },
    {
      id: 'doppelhieb', name: 'Doppelhieb', pattern: 'melee_arc', cooldown: 2.6, range: [0, 2.2], windup: 0.5, recover: 0.8,
      dmg: 0.8, dtype: 'physical', params: { radius: 2.4, angle: 110, hits: 2, hitInterval: 0.4, lunge: 0.5 },
      anim: 'attack2', weight: 3, telegraph: 'cone', vfx: 'slash_shadow', audio: 'sfx_ab_leerenklinge_hieb',
    },
    {
      id: 'leerenschnitt', name: 'Leerenschnitt', pattern: 'shot', cooldown: 7, range: [4, 9], windup: 0.7, recover: 0.7,
      dmg: 1.0, dtype: 'shadow', params: { lead: 0 }, proj: 'ab_leerenschnitt',
      status: { id: 'voidtouched', chance: 0.5, stacks: 1 },
      anim: 'attack_heavy', weight: 1, telegraph: 'line', vfx: 'slash_shadow', audio: 'sfx_ab_leerenklinge_schnitt', minDifficulty: 2,
    },
    {
      id: 'kreuzriss',
      name: 'Kreuzriss',
      pattern: 'cross',
      cooldown: 10,
      range: [0, 8],
      windup: 0.8,
      recover: 0.8,
      dmg: 1.1,
      dtype: 'shadow',
      params: { length: 8, width: 1.2, delay: 0.9, initialCd: 3 },
      status: { id: 'voidtouched', chance: 1, duration: 6 },
      anim: 'attack_heavy',
      weight: 1,
      telegraph: 'line',
      vfx: 'slash_shadow',
      audio: 'sfx_ab_leerenklinge_schnitt',
      ngPlus: true,
    },
  ],
  minStage: 1,
  tags: ['hollow', 'crystal'],
  audio: { aggro: 'sfx_ab_leerenklinge_aggro', hit: 'sfx_ab_armor_hit', death: 'sfx_ab_leerenklinge_death' },
};

export const AB_KRISTALLHUETER: EnemyDef = {
  id: 'ab_kristallhueter',
  name: 'Kristallhüter',
  region: 'abgrund',
  category: 'armored',
  desc: 'Ein Golem aus Facetten, der mitten im Weg steht, als sei dort noch ein Tor. Seine Vorderseite zeigt euch, was ihr auf ihn werft – und gibt es zurück.',
  weakness: 'Wirft Geschosse von vorn zurück und dreht sich nur langsam: von der Seite oder von hinten angreifen, am besten im Nahkampf. Anfällig für Blitz.',
  model: 'ab_kristallhueter',
  scale: 1.35,
  radius: 0.8,
  hp: 260,
  damage: 16,
  speed: 2.6,
  armor: 90,
  resist: { poison: 0.5, frost: 0.2, lightning: -0.2 },
  ccResist: 0.3,
  statusImmune: ['poison', 'bleed', 'fear'],
  xp: 48,
  threat: 4,
  spawnLimit: { perWave: 2 },
  // reflectArc: frontal arc (deg) in which player projectiles are reflected; turnRate in deg/s.
  ai: { archetype: 'guardian', params: { aggro: 14, protectRadius: 6, turnRate: 80, blockArc: 120, blockReduce: 0.3, reflectArc: 120, reflectDmgPct: 0.6, reflectSpeedMul: 1 } },
  attacks: [
    {
      id: 'faustschlag', name: 'Faustschlag', pattern: 'slam', cooldown: 3.6, range: [0, 2.8], windup: 0.8, recover: 0.9,
      dmg: 1.3, dtype: 'physical', params: { radius: 2.5, offset: 1.2, knockback: 18 },
      anim: 'attack_heavy', weight: 3, telegraph: 'circle', vfx: 'ground_crack_physical', audio: 'sfx_ab_kristallhueter_schlag',
    },
    {
      id: 'splitterstoss', name: 'Splitterstoß', pattern: 'thrust', cooldown: 6, range: [2.5, 7], windup: 0.75, recover: 0.8,
      dmg: 1.1, dtype: 'physical', params: { length: 7.5, width: 1.4, lunge: 0, knockback: 0 },
      status: { id: 'bleed', chance: 0.4, stacks: 1 },
      anim: 'attack1', weight: 2, telegraph: 'line', vfx: 'pillar_physical', audio: 'sfx_ab_kristallhueter_splitter',
    },
    {
      id: 'schutzfacette', name: 'Schutzfacette', pattern: 'shield_allies', cooldown: 14, range: [0, 12], windup: 0.9, recover: 0.6,
      dmg: 0, dtype: 'arcane', params: { radius: 7, shieldPct: 0.15, duration: 5, minAllies: 2 },
      anim: 'cast1', weight: 1, telegraph: 'none', vfx: 'shield_arcane', audio: 'sfx_ab_kristallhueter_facette',
    },
    {
      id: 'klirren',
      name: 'Klirren',
      pattern: 'wave',
      cooldown: 12,
      range: [0, 7],
      windup: 1.1,
      recover: 0.9,
      dmg: 1,
      dtype: 'arcane',
      params: { radius: 8, speed: 6, gaps: 3, gapDeg: 45, gapShift: 60, initialCd: 4 },
      anim: 'attack_heavy',
      weight: 1,
      telegraph: 'ring',
      vfx: 'nova_arcane',
      audio: 'sfx_ab_kristallhueter_schlag',
      ngPlus: true,
    },
  ],
  minStage: 1,
  tags: ['crystal', 'construct', 'reflects_front'],
  audio: { aggro: 'sfx_ab_kristallhueter_aggro', hit: 'sfx_ab_crystal_hit', death: 'sfx_ab_kristallhueter_death' },
};

export const AB_ECHOSCHUETZE: EnemyDef = {
  id: 'ab_echoschuetze',
  name: 'Echoschütze',
  region: 'abgrund',
  category: 'ranged',
  desc: 'Ein hagerer Wachtposten mit Kristallbogen, der zwei Schatten wirft. Er schießt, wie er es auf der Palastmauer gelernt hat – und der zweite Schatten wiederholt jeden Schuss eine Sekunde später.',
  weakness: 'Jeder Bolzen kehrt nach einer Sekunde auf derselben Bahn wieder: nach dem Ausweichen nicht zurück in die Linie treten. Im Nahkampf wehrlos.',
  model: 'ab_echoschuetze',
  scale: 1.05,
  radius: 0.45,
  hp: 90,
  damage: 16,
  speed: 3.6,
  armor: 0,
  resist: { arcane: 0.2, physical: -0.1 },
  statusImmune: ['bleed'],
  xp: 24,
  threat: 2,
  ai: { archetype: 'kiter', params: { aggro: 18, min: 7, max: 10.5 } },
  attacks: [
    {
      id: 'echobolzen', name: 'Echobolzen', pattern: 'ab_echo_shot', cooldown: 2.8, range: [4, 14], windup: 0.6, recover: 0.5,
      dmg: 1.0, dtype: 'arcane', params: { count: 1, angle: 0, length: 16, width: 0.6, echoDelay: 1, echoDmgPct: 1 }, proj: 'ab_echobolzen',
      anim: 'shoot', weight: 3, telegraph: 'line', vfx: 'ab_echo_ghost', audio: 'sfx_ab_echoschuetze_schuss',
    },
    {
      id: 'dreifachschuss', name: 'Dreifachschuss', pattern: 'ab_echo_shot', cooldown: 9, range: [5, 13], windup: 0.8, recover: 0.7,
      dmg: 0.8, dtype: 'arcane', params: { count: 3, angle: 28, length: 16, width: 0.6, echoDelay: 1, echoDmgPct: 1 }, proj: 'ab_echobolzen',
      anim: 'shoot', weight: 1, telegraph: 'line', vfx: 'ab_echo_ghost', audio: 'sfx_ab_echoschuetze_dreifach', minDifficulty: 3,
    },
    {
      id: 'bogenhieb', name: 'Bogenhieb', pattern: 'melee_arc', cooldown: 5, range: [0, 1.8], windup: 0.45, recover: 0.6,
      dmg: 0.6, dtype: 'physical', params: { radius: 2, angle: 120, knockback: 22.5 },
      anim: 'attack1', weight: 2, telegraph: 'cone', vfx: 'slash_physical', audio: 'sfx_ab_echoschuetze_hieb',
    },
  ],
  minStage: 1,
  tags: ['hollow', 'echo'],
  audio: { aggro: 'sfx_ab_echoschuetze_aggro', hit: 'sfx_ab_hollow_hit', death: 'sfx_ab_echoschuetze_death' },
};

export const AB_IMPLOSIONSKEIM: EnemyDef = {
  id: 'ab_implosionskeim',
  name: 'Implosionskeim',
  region: 'abgrund',
  category: 'bomber',
  desc: 'Ein schwebender Kristallsamen, der schneller pulsiert, je näher er kommt. Er will nichts zerstören; er will nur, dass alles ein wenig enger beisammen ist.',
  weakness: 'Zieht erst eine Sekunde heran und zerspringt dann: früh und aus der Ferne töten – dann bleibt nur der Zug, kein Knall. Keime in der Nähe zünden einander.',
  model: 'ab_implosionskeim',
  scale: 0.9,
  radius: 0.4,
  hp: 70,
  damage: 24,
  speed: 3.4,
  armor: 0,
  resist: { poison: 0.5, arcane: 0.2, lightning: -0.2 },
  statusImmune: ['poison', 'bleed', 'root'],
  xp: 24,
  threat: 2,
  spawnLimit: { alive: 5 },
  // Starts the implosion within its attack range; `rush` = speed factor within `rushRange`.
  ai: { archetype: 'bomber', params: { aggro: 16, rushRange: 8, rush: 1.35 } },
  attacks: [
    {
      id: 'implosion', name: 'Implosion', pattern: 'ab_implosion', cooldown: 99, range: [0, 3], windup: 1.1, recover: 0,
      dmg: 2.0, dtype: 'arcane', params: { pullRadius: 4, pullDuration: 1, pullSpeed: 3.5, radius: 3, chainRadius: 5, chainDelay: 0.4, hitsEnemies: 1, enemyDmgPct: 0.5 },
      anim: 'special1', telegraph: 'circle', vfx: 'ab_implosion_pull', audio: 'sfx_ab_implosionskeim_knall',
    },
  ],
  minStage: 1,
  flying: true,
  tags: ['crystal', 'explosive'],
  // Killed before the detonation: only a short pull, no explosion.
  onDeath: [{ op: 'script', id: 'ab_implosion_fizzle', args: { pullRadius: 4, pullDuration: 0.6, pullSpeed: 3.5 } }],
  audio: { aggro: 'sfx_ab_implosionskeim_aggro', hit: 'sfx_ab_crystal_hit', death: 'sfx_ab_implosionskeim_death' },
};

export const AB_ROSTER_RAND: EnemyDef[] = [AB_SPLITTERLING, AB_LEERENKLINGE, AB_KRISTALLHUETER, AB_ECHOSCHUETZE, AB_IMPLOSIONSKEIM];
