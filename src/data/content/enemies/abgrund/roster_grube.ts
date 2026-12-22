/**
 * Der Abgrund — regular enemies appearing from expedition stage 2 ("Die Kettengrube"):
 * Schwerkraftweber (caster), Spaltrufer (summoner), Nachbild (assassin), Kettenschlepper (brute),
 * plus the auxiliary rift object the Spaltrufer opens (never placed by the spawn budget).
 */
import type { EnemyDef } from '../../../types';

export const AB_SCHWERKRAFTWEBER: EnemyDef = {
  id: 'ab_schwerkraftweber',
  name: 'Schwerkraftweber',
  region: 'abgrund',
  category: 'caster',
  desc: 'Eine Robe ohne Füße, um die Trümmer kreisen wie um einen Stein im Bach. Sie hebt noch immer die Lasten vom Spannen der Ketten – nur weiß sie seit siebenhundert Jahren nicht mehr, wo unten ist.',
  weakness: 'Ihr Schwerefeld zieht zur Mitte, ihre Umkehr stößt zur Kante – und trifft auch ihre eigenen Leute. Schwere Treffer unterbrechen ihre Zauber.',
  model: 'ab_schwerkraftweber',
  scale: 1.1,
  radius: 0.5,
  hp: 100,
  damage: 18,
  speed: 3.0,
  armor: 0,
  resist: { arcane: 0.3, physical: -0.1 },
  statusImmune: ['root', 'sanded'],
  xp: 36,
  threat: 3,
  // interruptPct: damage (fraction of max hp) taken during a windup that cancels the cast and staggers for interruptStagger s.
  ai: { archetype: 'caster', params: { aggro: 18, min: 6, max: 10, interruptPct: 0.12, interruptStagger: 1.2 } },
  attacks: [
    {
      id: 'schwerefeld', name: 'Schwerefeld', pattern: 'ab_gravity_well', cooldown: 7, range: [3, 13], windup: 0.9, recover: 0.6,
      dmg: 1.4, dtype: 'arcane', params: { radius: 4, duration: 1.6, pullSpeed: 3, endRadius: 2.2, lead: 0.3, awayFromEdge: 3 },
      anim: 'cast_ground', weight: 3, telegraph: 'circle', vfx: 'ab_gravity_well', audio: 'sfx_ab_schwerkraftweber_feld',
    },
    {
      id: 'umkehr', name: 'Umkehr', pattern: 'ab_reversal', cooldown: 9, range: [0, 5], windup: 0.8, recover: 0.8,
      dmg: 0.7, dtype: 'arcane', params: { radius: 5.5, speed: 11, knockback: 45, hitsEnemies: 1 },
      anim: 'cast2', weight: 2, telegraph: 'ring', vfx: 'nova_arcane', audio: 'sfx_ab_schwerkraftweber_umkehr',
    },
    {
      id: 'truemmerwurf', name: 'Trümmerwurf', pattern: 'burst', cooldown: 3.4, range: [5, 13], windup: 0.6, recover: 0.5,
      dmg: 0.55, dtype: 'physical', params: { count: 3, interval: 0.25, jitter: 4, retarget: 1 }, proj: 'ab_truemmerbrocken',
      anim: 'cast1', weight: 3, telegraph: 'line', vfx: 'cast_arcane', audio: 'sfx_ab_schwerkraftweber_wurf',
    },
    {
      id: 'truemmerschauer',
      name: 'Trümmerschauer',
      pattern: 'mortar',
      cooldown: 11,
      range: [4, 13],
      windup: 0.9,
      recover: 0.7,
      dmg: 0.8,
      dtype: 'physical',
      params: { count: 4, radius: 1.9, airTime: 1.1, stagger: 0.3, spread: 4, lead: 0.3, initialCd: 4 },
      proj: 'ab_truemmerbrocken',
      anim: 'cast2',
      weight: 1,
      telegraph: 'circle',
      vfx: 'shatter_arcane',
      audio: 'sfx_ab_schwerkraftweber_wurf',
      ngPlus: true,
    },
  ],
  minStage: 2,
  flying: true,
  tags: ['hollow', 'gravity'],
  audio: { aggro: 'sfx_ab_schwerkraftweber_aggro', hit: 'sfx_ab_hollow_hit', death: 'sfx_ab_schwerkraftweber_death' },
};

export const AB_SPALTRUFER: EnemyDef = {
  id: 'ab_spaltrufer',
  name: 'Spaltrufer',
  region: 'abgrund',
  category: 'summoner',
  desc: 'Eine gekrümmte Gestalt, die mit beiden Händen die Luft aufreißt wie einen Vorhang. Sie ruft niemanden herbei – sie öffnet immer wieder dieselbe Tür, durch die damals keiner mehr kam.',
  weakness: 'Zerstört zuerst den Riss: er gebiert alle fünf Sekunden zwei Splitterlinge. Mehr als zwei Risse hält der Rufer nicht offen; kommt man ihm nahe, versetzt er sich.',
  model: 'ab_spaltrufer',
  scale: 1.1,
  radius: 0.55,
  hp: 150,
  damage: 14,
  speed: 3.0,
  armor: 10,
  resist: { shadow: 0.2 },
  statusImmune: ['bleed'],
  xp: 48,
  threat: 4,
  spawnLimit: { perWave: 1 },
  ai: { archetype: 'summoner', params: { aggro: 20, min: 8, max: 12, hideBehindAllies: 1, stayNearRift: 6 } },
  attacks: [
    {
      id: 'riss_oeffnen', name: 'Riss öffnen', pattern: 'summon', cooldown: 12, range: [0, 22], windup: 1.2, recover: 0.8,
      dmg: 0, dtype: 'shadow', params: { count: 1, cap: 2, spawnRadius: 4, interruptible: 1 }, summon: 'ab_spaltriss',
      anim: 'summon', weight: 3, telegraph: 'circle', vfx: 'ab_rift_open', audio: 'sfx_ab_spaltrufer_riss',
    },
    {
      id: 'versetzen', name: 'Versetzen', pattern: 'ab_rift_step', cooldown: 7, range: [0, 4.5], windup: 0.5, recover: 0.4,
      dmg: 0.9, dtype: 'shadow', params: { blink: 8, radius: 1.8, delay: 0.6, priority: 1 }, zone: 'ab_rissnarbe',
      status: { id: 'voidtouched', chance: 1, stacks: 1 },
      anim: 'special1', weight: 4, telegraph: 'circle', vfx: 'teleport_void', audio: 'sfx_ab_spaltrufer_versetzen',
    },
    {
      id: 'rissgeschoss', name: 'Rissgeschoss', pattern: 'shot', cooldown: 3.4, range: [4, 14], windup: 0.65, recover: 0.5,
      dmg: 1.0, dtype: 'shadow', params: { lead: 0 }, proj: 'ab_rissgeschoss',
      status: { id: 'voidtouched', chance: 0.5, stacks: 1 },
      anim: 'cast1', weight: 2, telegraph: 'line', vfx: 'cast_shadow', audio: 'sfx_ab_spaltrufer_geschoss',
    },
  ],
  minStage: 2,
  tags: ['hollow', 'rift'],
  audio: { aggro: 'sfx_ab_spaltrufer_aggro', hit: 'sfx_ab_hollow_hit', death: 'sfx_ab_spaltrufer_death' },
};

/**
 * Auxiliary: the rift a Spaltrufer opens. A stationary, destructible spawner — not part of the region roster,
 * never chosen by the spawn budget (tag 'aux'), grants no meaningful xp.
 */
export const AB_SPALTRISS: EnemyDef = {
  id: 'ab_spaltriss',
  name: 'Spaltriss',
  region: 'abgrund',
  category: 'turret',
  desc: 'Eine Naht in der Luft, die jemand von innen aufhält. Dahinter klirrt es.',
  weakness: 'Steht still und wehrt sich nicht: zuerst zerstören. Schließt sich von selbst, zehn Sekunden nachdem sein Rufer gefallen ist.',
  model: 'ab_spaltriss',
  scale: 1,
  radius: 0.7,
  hp: 90,
  damage: 0,
  speed: 0,
  armor: 0,
  resist: { shadow: 0.3 },
  statusImmune: ['burn', 'poison', 'bleed', 'chill', 'freeze', 'shock', 'stun', 'root', 'slow', 'curse', 'weaken', 'soulrot', 'confuse', 'silence', 'blind', 'fear', 'wet', 'sanded', 'voidtouched'],
  xp: 4,
  threat: 0,
  ai: { archetype: 'turret', params: { orphanLifetime: 10, firstSpawnDelay: 2.5 } },
  attacks: [
    {
      id: 'splitter_gebaeren', name: 'Splitter gebären', pattern: 'summon', cooldown: 5, range: [0, 40], windup: 0.8, recover: 0.2,
      dmg: 0, dtype: 'shadow', params: { count: 2, cap: 6, spawnRadius: 1.5 }, summon: 'ab_splitterling',
      anim: 'special1', telegraph: 'none', vfx: 'spawn_void', audio: 'sfx_ab_spaltriss_geburt',
    },
  ],
  minStage: 2,
  tags: ['aux', 'rift', 'structure'],
  onDeath: [{ op: 'vfx', fx: 'ab_rift_close', at: 'self' }],
  audio: { hit: 'sfx_ab_rift_hit', death: 'sfx_ab_spaltriss_death' },
};

export const AB_NACHBILD: EnemyDef = {
  id: 'ab_nachbild',
  name: 'Nachbild',
  region: 'abgrund',
  category: 'assassin',
  desc: 'Eine magentafarbene Silhouette, die aussieht wie der Mensch neben euch. Sie steht immer dort, wo er vor zwei Atemzügen stand, und schlägt von da.',
  weakness: 'Nimmt die Spur des Partners: bleibt eng beieinander, dann fehlt ihm der Winkel. Trefft ihr es beide binnen einer Sekunde, zerreißt es – allein genügen zwei verschiedene Angriffe.',
  model: 'ab_nachbild',
  scale: 1,
  radius: 0.45,
  hp: 110,
  damage: 24,
  speed: 4.6,
  armor: 0,
  resist: { physical: 0.3, holy: -0.15, soul: -0.25 },
  statusImmune: ['bleed', 'poison', 'blind'],
  xp: 36,
  threat: 3,
  spawnLimit: { alive: 2, aliveSolo: 1 },
  // trailDelay: how old the copied position is. tearWindow: both players (solo: two different abilities) must hit within it.
  ai: { archetype: 'assassin', params: { aggro: 30, trailDelay: 2, tearWindow: 1, tearDamagePct: 1, fadeAfterStrike: 1.2, mimicPartner: 1 } },
  attacks: [
    {
      id: 'spurschlag', name: 'Spurschlag', pattern: 'ab_trail_strike', cooldown: 3.6, range: [0, 30], windup: 0.6, recover: 0.7,
      dmg: 1.2, dtype: 'shadow', params: { count: 1, trailDelay: 2, radius: 2.2 },
      anim: 'special1', weight: 3, telegraph: 'circle', vfx: 'ab_trail_step', audio: 'sfx_ab_nachbild_schlag',
    },
    {
      id: 'silhouettenstich', name: 'Silhouettenstich', pattern: 'thrust', cooldown: 2.8, range: [0, 3], windup: 0.45, recover: 0.6,
      dmg: 0.9, dtype: 'shadow', params: { length: 3.4, width: 1, lunge: 1, knockback: 0 },
      status: { id: 'voidtouched', chance: 0.6, stacks: 1 },
      anim: 'attack1', weight: 2, telegraph: 'line', vfx: 'slash_shadow', audio: 'sfx_ab_nachbild_stich',
    },
    {
      id: 'zwillingsspur', name: 'Zwillingsspur', pattern: 'ab_trail_strike', cooldown: 10, range: [0, 30], windup: 0.75, recover: 0.9,
      dmg: 1.0, dtype: 'shadow', params: { count: 2, trailDelay: 2, radius: 2.2 },
      anim: 'special2', weight: 1, telegraph: 'circle', vfx: 'ab_trail_step', audio: 'sfx_ab_nachbild_zwilling', minDifficulty: 3,
    },
  ],
  minStage: 2,
  tags: ['echo', 'mimic'],
  onDeath: [{ op: 'vfx', fx: 'ab_tear', at: 'self' }],
  audio: { aggro: 'sfx_ab_nachbild_aggro', hit: 'sfx_ab_echo_hit', death: 'sfx_ab_nachbild_death' },
};

export const AB_KETTENSCHLEPPER: EnemyDef = {
  id: 'ab_kettenschlepper',
  name: 'Kettenschlepper',
  region: 'abgrund',
  category: 'brute',
  desc: 'Ein Riese mit Schultern aus Ankerstahl, der ein Stück Kette hinter sich herzieht. Er hat es beim Spannen der Sieben Ketten getragen und trägt es weiter – niemand hat ihm gesagt, dass die Arbeit getan ist.',
  weakness: 'Langsam; nach dem Kettenschwung zwei Sekunden offen. Unter 30 % Leben kann man ihn über die Leerenkante stoßen. Anfällig für Blitz.',
  model: 'ab_kettenschlepper',
  scale: 1.9,
  radius: 1.1,
  hp: 500,
  damage: 30,
  speed: 2.7,
  armor: 40,
  resist: { physical: 0.2, fire: 0.2, lightning: -0.2 },
  ccResist: 0.5,
  statusImmune: ['fear', 'confuse', 'freeze'],
  xp: 72,
  threat: 6,
  spawnLimit: { perWave: 1 },
  // edgePushHpBelow: below this hp fraction knockback may carry him across hz_void_edge (instant death, full loot).
  ai: { archetype: 'charger', params: { aggro: 18, knockbackResist: 0.7, edgePushHpBelow: 0.3, edgeStagger: 1.5 } },
  attacks: [
    {
      id: 'kettenschwung', name: 'Kettenschwung', pattern: 'melee_arc', cooldown: 6, range: [0, 5.5], windup: 1.0, recover: 2.0,
      dmg: 1.3, dtype: 'physical', params: { radius: 6, angle: 200, knockback: 27 },
      anim: 'spin', weight: 3, telegraph: 'cone', vfx: 'slash_physical_big', audio: 'sfx_ab_kettenschlepper_schwung',
    },
    {
      id: 'kettenwurf', name: 'Kettenwurf', pattern: 'pull', cooldown: 9, range: [5, 12], windup: 0.8, recover: 0.6,
      dmg: 0.8, dtype: 'physical', params: { length: 12, width: 1.2, pullTo: 2.5 },
      anim: 'attack2', weight: 2, telegraph: 'line', vfx: 'chain_physical', audio: 'sfx_ab_kettenschlepper_wurf',
      // Combo: the slam follows at once (with its full 0.9 s windup, so the pulled player can still dash out).
      chain: 'aufschlag',
    },
    {
      id: 'aufschlag', name: 'Aufschlag', pattern: 'ab_fading_slam', cooldown: 8, range: [0, 3.6], windup: 0.9, recover: 1.1,
      dmg: 1.5, dtype: 'physical', params: { radius: 3.5, knockback: 22.5, fadeRadius: 3.5, fadeWarn: 2, fadeDuration: 7 },
      anim: 'attack_heavy', weight: 2, telegraph: 'circle', vfx: 'ground_crack_void', audio: 'sfx_ab_kettenschlepper_aufschlag',
    },
    {
      id: 'kettenansturm', name: 'Kettenansturm', pattern: 'charge', cooldown: 11, range: [6, 12], windup: 0.9, recover: 1.2,
      dmg: 1.2, dtype: 'physical', params: { length: 11, width: 2.2, speed: 13, knockback: 36, stunSelfOnWall: 1.5 },
      anim: 'special1', weight: 2, telegraph: 'line', vfx: 'burst_physical', audio: 'sfx_ab_kettenschlepper_ansturm',
    },
  ],
  minStage: 2,
  tags: ['hollow', 'chain', 'giant'],
  audio: { aggro: 'sfx_ab_kettenschlepper_aggro', hit: 'sfx_ab_armor_hit', death: 'sfx_ab_kettenschlepper_death' },
};

/** Body of a resonance crystal in Sereth's second verse (mechanic ab_zweistimmig). Never acts, never spawns by itself. */
export const AB_RESONANZKRISTALL: EnemyDef = {
  id: 'ab_resonanzkristall',
  name: 'Resonanzkristall',
  region: 'abgrund',
  category: 'turret',
  desc: 'Er hält den Ton, den Sereth braucht. Zwei davon halten ihn für immer.',
  weakness: 'Beide müssen fast zugleich verstummen.',
  model: 'ab_resonanzkristall',
  scale: 1,
  radius: 0.8,
  hp: 100, // replaced by the mechanic (crystalHpPct)
  damage: 0,
  speed: 0,
  armor: 0,
  ccResist: 1,
  statusImmune: ['chill', 'freeze', 'burn', 'bleed', 'poison', 'fear', 'confuse', 'root', 'stun', 'slow'],
  xp: 0,
  threat: 0,
  ai: { archetype: 'turret', params: {} },
  attacks: [],
  tags: ['crystal', 'helper', 'aux'],
};

export const AB_ROSTER_GRUBE: EnemyDef[] = [AB_SCHWERKRAFTWEBER, AB_SPALTRUFER, AB_NACHBILD, AB_KETTENSCHLEPPER];
/** Auxiliary enemy defs (summon-only, not in RegionDef.enemies). */
export const AB_AUX_ENEMIES: EnemyDef[] = [AB_SPALTRISS, AB_RESONANZKRISTALL];
