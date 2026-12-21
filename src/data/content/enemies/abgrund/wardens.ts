/**
 * Der Abgrund — seal wardens (finales of ab_exp1 / ab_exp2).
 *
 *  - ab_mb_risswandler: the first bound pair (Hedda & Corvin), fused back to back. Attack param `half` selects the
 *    half that may use an attack (1 = blade half, 2 = weaver half, 0 = either / the whole being).
 *  - ab_mb_spiegelzwilling: the mirror image of the players' own bond. Two instances of this def fight in co-op
 *    (one per player, shared hp pool). Attack param `mirror` restricts an attack to the copied basic-attack kind
 *    (1 = melee, 2 = ranged, 0 = always).
 *
 * Mechanic tunables live in `BossPhaseDef.mechanicParams`. Exact rules: docs/regions/abgrund.md → Engine-Anforderungen (c).
 */
import type { BossDef } from '../../../types';

/** ab_ueber_kreuz is active in both phases of the Spiegelzwilling with identical numbers. */
const UEBER_KREUZ = { crossDamageTakenPct: 0.5, crossReflectPct: 0.5, crossReflectCapPct: 0.08, soloEchoDelay: 1.5, soloEchoDmgPct: 0.5 };

export const AB_MB_RISSWANDLER: BossDef = {
  id: 'ab_mb_risswandler',
  introCutscene: 'cs_ab_mb_risswandler_intro',
  name: 'Der Risswandler',
  title: 'Das erste Paar',
  region: 'abgrund',
  category: 'miniboss',
  desc: 'Zwei Oberkörper, Rücken an Rücken verwachsen – eine Klingenträgerin, ein Rissweber –, darunter kein Leib, nur ein Riss. Wo ein Herz wäre, sitzen zwei Bundringe, ineinander verschmolzen.',
  weakness: 'Nur die zugewandte Hälfte kämpft; die abgewandte nimmt mehr Schaden. Nach der Teilung müssen beide Hälften binnen fünf Sekunden fallen, sonst richtet sich die gefallene wieder auf.',
  lore: 'Hedda und Corvin, gebunden im Jahr 644 nach der Finsternis – das erste Paar. Ihr Band wurde nie gelöst, also hat es sich selbst gelöst: zu einem Wesen, das zwei Sätze beginnt und nur einen beendet.',
  model: 'ab_mb_risswandler',
  scale: 2.2,
  radius: 1.3,
  hp: 3000,
  damage: 24,
  speed: 3.4,
  armor: 30,
  resist: { shadow: 0.2, soul: -0.15 },
  ccResist: 0.8,
  statusImmune: ['fear', 'confuse', 'freeze', 'stun'],
  xp: 300,
  threat: 25,
  ai: { archetype: 'boss', params: { aggroRange: 40, retargetInterval: 8 } },
  attacks: [
    {
      id: 'klingenwirbel', name: 'Klingenwirbel', pattern: 'melee_arc', cooldown: 5, range: [0, 4.2], windup: 0.9, recover: 0.9,
      dmg: 1.2, dtype: 'physical', params: { half: 1, radius: 4.2, angle: 240, knockback: 2 },
      status: { id: 'bleed', chance: 0.5, stacks: 1 },
      anim: 'spin', weight: 3, telegraph: 'cone', vfx: 'slash_shadow_big', audio: 'sfx_ab_risswandler_wirbel',
    },
    {
      id: 'ausfall', name: 'Ausfall', pattern: 'charge', cooldown: 7, range: [4, 10], windup: 0.9, recover: 1.0,
      dmg: 1.3, dtype: 'physical', params: { half: 1, length: 10, width: 1.8, speed: 20, knockback: 3, stunSelfOnWall: 0 },
      anim: 'attack_heavy', weight: 2, telegraph: 'line', vfx: 'slash_shadow', audio: 'sfx_ab_risswandler_ausfall',
    },
    {
      id: 'rissbolzen', name: 'Rissbolzen', pattern: 'burst', cooldown: 4, range: [4, 16], windup: 0.6, recover: 0.6,
      dmg: 0.7, dtype: 'shadow', params: { half: 2, count: 3, interval: 0.3, jitter: 0, retarget: 1 }, proj: 'ab_rissbolzen',
      status: { id: 'voidtouched', chance: 0.5, stacks: 1 },
      anim: 'cast1', weight: 3, telegraph: 'line', vfx: 'cast_shadow', audio: 'sfx_ab_risswandler_bolzen',
    },
    {
      id: 'leerenfeld', name: 'Leerenfeld', pattern: 'ground_aoe', cooldown: 9, range: [0, 18], windup: 0.5, recover: 0.7,
      dmg: 1.1, dtype: 'shadow', params: { half: 2, count: 1, perPlayer: 1, radius: 3, delay: 1, spread: 0, lead: 0.4, duration: 5 }, zone: 'ab_leerenfeld',
      anim: 'cast_ground', weight: 2, telegraph: 'circle', vfx: 'pillar_shadow', audio: 'sfx_ab_risswandler_feld',
    },
    {
      id: 'risssprung', name: 'Risssprung', pattern: 'ab_riftfield_jump', cooldown: 12, range: [6, 40], windup: 0.7, recover: 0.6,
      dmg: 1.0, dtype: 'shadow', params: { half: 0, radius: 3.5, sink: 0.4, knockback: 2 },
      anim: 'burrow', weight: 2, telegraph: 'circle', vfx: 'teleport_void', audio: 'sfx_ab_risswandler_sprung',
    },
    {
      id: 'rissbrut', name: 'Rissbrut', pattern: 'summon', cooldown: 28, range: [0, 40], windup: 1.0, recover: 0.6,
      dmg: 0, dtype: 'shadow', params: { half: 2, count: 3, cap: 6, spawnRadius: 2, atTeleportFields: 1 }, summon: 'ab_splitterling',
      anim: 'summon', weight: 1, telegraph: 'none', vfx: 'ab_rift_open', audio: 'sfx_ab_risswandler_brut',
    },
    {
      id: 'klingensturm', name: 'Klingensturm', pattern: 'sweep', cooldown: 11, range: [0, 6], windup: 1.0, recover: 1.2,
      dmg: 1.2, dtype: 'physical', params: { half: 1, radius: 5.5, width: 1.4, angle: 360, duration: 2.2 },
      status: { id: 'bleed', chance: 0.5, stacks: 1 },
      anim: 'spin', weight: 2, telegraph: 'circle', vfx: 'slash_shadow_big', audio: 'sfx_ab_risswandler_sturm',
    },
    {
      id: 'rissgewitter', name: 'Rissgewitter', pattern: 'mortar', cooldown: 10, range: [0, 20], windup: 0.8, recover: 0.8,
      dmg: 1.0, dtype: 'shadow', params: { half: 2, count: 6, radius: 2, spread: 7, airTime: 1, interval: 0.2, perPlayer: 0 }, proj: 'ab_rissbrocken',
      anim: 'cast2', weight: 2, telegraph: 'circle', vfx: 'explosion_shadow', audio: 'sfx_ab_risswandler_gewitter',
    },
    {
      id: 'bandriss', name: 'Bandriss', pattern: 'ab_bond_line', cooldown: 16, range: [0, 40], windup: 1.0, recover: 0.5,
      dmg: 0.5, dtype: 'soul', params: { half: 0, width: 1.6, duration: 4, tickInterval: 0.4, minLength: 6 },
      status: { id: 'slow', chance: 1, duration: 1 },
      anim: 'channel', weight: 2, telegraph: 'line', vfx: 'ab_bond_beam', audio: 'sfx_ab_risswandler_band',
    },
    {
      id: 'leerennova', name: 'Leerennova', pattern: 'ring', cooldown: 14, range: [0, 12], windup: 0.9, recover: 0.8,
      dmg: 1.0, dtype: 'shadow', params: { half: 2, radius: 10, speed: 7, width: 1.1, count: 2, interval: 0.9, gaps: 2, gapAngle: 50, gapShift: 90, knockback: 0, hitsEnemies: 0 },
      anim: 'cast2', weight: 1, telegraph: 'ring', vfx: 'nova_shadow', audio: 'sfx_ab_risswandler_nova', minDifficulty: 2,
    },
    {
      id: 'rissfaecher', name: 'Rissfächer', pattern: 'spread', cooldown: 8, range: [3, 14], windup: 0.7, recover: 0.6,
      dmg: 0.8, dtype: 'shadow', params: { half: 2, count: 5, angle: 60 }, proj: 'ab_rissbolzen',
      status: { id: 'voidtouched', chance: 0.5, stacks: 1 },
      anim: 'cast1', weight: 1, telegraph: 'cone', vfx: 'cast_shadow', audio: 'sfx_ab_risswandler_faecher', minDifficulty: 3,
    },
    {
      id: 'erinnerung', name: 'Erinnerung an 644', pattern: 'summon', cooldown: 40, range: [0, 40], windup: 1.2, recover: 0.6,
      dmg: 0, dtype: 'soul', params: { half: 0, count: 2, cap: 2, spawnRadius: 5 }, summon: 'ab_nachbild',
      anim: 'summon', weight: 1, telegraph: 'none', vfx: 'spawn_soul', audio: 'sfx_ab_risswandler_erinnerung', ngPlus: true,
    },
    {
      // Fired once by the boss framework when `enrageAfter` elapses (not part of the phase rotation).
      id: 'ungeloest', name: 'Ungelöst', pattern: 'enrage', cooldown: 999, range: [0, 99], windup: 1.5, recover: 0.5,
      dmg: 0, dtype: 'soul', params: { dmgMul: 1.5, speedMul: 1.2, cdMul: 0.6, duration: 0 },
      anim: 'roar', telegraph: 'none', vfx: 'aura_void', audio: 'sfx_ab_risswandler_enrage',
    },
  ],
  phases: [
    {
      name: 'Zwei Stimmen',
      hpBelow: 1,
      attacks: ['klingenwirbel', 'ausfall', 'rissbolzen', 'leerenfeld', 'risssprung', 'rissbrut', 'leerennova', 'rissfaecher'],
      mechanics: ['ab_zwei_stimmen'],
      mechanicParams: { ab_zwei_stimmen: { turnInterval: 8, turnTime: 1.2, backDamageBonus: 0.25 } },
      onEnter: { announce: '„Wer kommt da –“ „– so spät noch an den Rand?“', duration: 1.5 },
      music: 'music_boss_risswandler_p1',
      arenaState: 'ab_riss_ganz',
    },
    {
      name: 'Ein Wesen',
      hpBelow: 0.5,
      attacks: ['klingenwirbel', 'ausfall', 'klingensturm', 'rissbolzen', 'leerenfeld', 'rissgewitter', 'bandriss', 'risssprung', 'leerennova', 'rissfaecher', 'erinnerung'],
      mechanics: ['ab_gemeinsam_loesen'],
      mechanicParams: {
        ab_gemeinsam_loesen: {
          splitHpShare: 0.5, splitWindow: 5, splitReviveHpPct: 0.3, splitReviveCast: 1.5, splitSoloSharePct: 0.5, splitMinDistance: 6,
          weaverRangeMin: 8, weaverRangeMax: 12,
        },
      },
      onEnter: {
        announce: '„Niemand hat uns gelöst –“ „– also halten wir.“',
        script: 'ab_teilung',
        effects: [{ op: 'vfx', fx: 'ab_rift_open', at: 'self', scale: 2.5 }, { op: 'knockback', force: 6, target: 'aoeSelf', radius: 6 }],
        duration: 2.5,
      },
      speedMul: 1.1,
      dmgMul: 1.1,
      music: 'music_boss_risswandler_p2',
      arenaState: 'ab_riss_geteilt',
    },
  ],
  arena: 'arena_risswandler',
  enrageAfter: 240,
  trophy: 'trophy_risswandler',
  voiceProfile:
    'Zwei Stimmen, eine Frau (fest, knapp, Klingenträgerin) und ein Mann (weich, tastend, Rissweber); sie fallen einander ins Wort und beenden denselben Satz. Kein Hall, aber ein halber Takt Versatz zwischen beiden.',
  // Two voices finishing each other's sentence (story package, STORY_BIBLE chapter VI).
  minStage: 1,
  tags: ['warden', 'pair', 'rift'],
  loot: 'loot_miniboss',
  audio: { aggro: 'sfx_ab_risswandler_aggro', hit: 'sfx_ab_hollow_hit', death: 'sfx_ab_risswandler_death' },
};

export const AB_MB_SPIEGELZWILLING: BossDef = {
  id: 'ab_mb_spiegelzwilling',
  introCutscene: 'cs_ab_mb_spiegelzwilling_intro',
  name: 'Der Spiegelzwilling',
  title: 'Spiegelbild des Bandes',
  region: 'abgrund',
  category: 'miniboss',
  desc: 'Zwei Gestalten aus schwarzem Kristall, die eure Umrisse tragen und eure Schritte kennen. Jede folgt dem, den sie zeigt.',
  weakness: 'Schaden am eigenen Spiegelbild fällt zur Hälfte auf euch zurück: greift über Kreuz an. Ihre Resonanz brecht ihr mit einer eigenen – oder ihr steht hinter einer Spiegelplatte.',
  lore: 'Kein Jemand. Der Spiegel zeigt das Band der Seelengebundenen, wie es wäre, wenn jeder nur hielte und keiner sich halten ließe: zwei, die einander nie ansehen.',
  model: 'ab_mb_spiegelzwilling',
  scale: 1.5,
  radius: 0.6,
  hp: 3200,
  damage: 22,
  speed: 5.0,
  armor: 20,
  resist: { arcane: 0.2, physical: 0.1, lightning: -0.15 },
  ccResist: 0.8,
  statusImmune: ['fear', 'confuse', 'freeze', 'poison', 'bleed'],
  xp: 300,
  threat: 25,
  // shadowDistance: distance each twin keeps to its bound player; mimicDashDelay: delay before copying the player's dash.
  ai: { archetype: 'boss', params: { shadowDistance: 5, mimicDashDelay: 0.5 } },
  attacks: [
    {
      id: 'spiegelhieb', name: 'Spiegelhieb', pattern: 'melee_arc', cooldown: 2.4, range: [0, 2.8], windup: 0.5, recover: 0.6,
      dmg: 1.0, dtype: 'shadow', params: { mirror: 1, radius: 2.8, angle: 120, lunge: 0.8 },
      anim: 'attack1', weight: 4, telegraph: 'cone', vfx: 'slash_arcane', audio: 'sfx_ab_spiegelzwilling_hieb',
    },
    {
      id: 'spiegelschuss', name: 'Spiegelschuss', pattern: 'shot', cooldown: 2.2, range: [3, 14], windup: 0.55, recover: 0.5,
      dmg: 0.9, dtype: 'shadow', params: { mirror: 2, lead: 0.2 }, proj: 'ab_spiegelsplitter',
      anim: 'shoot', weight: 4, telegraph: 'line', vfx: 'cast_arcane', audio: 'sfx_ab_spiegelzwilling_schuss',
    },
    {
      id: 'spiegelschritt', name: 'Spiegelschritt', pattern: 'ab_mirror_dash', cooldown: 5, range: [0, 12], windup: 0.45, recover: 0.4,
      dmg: 0.8, dtype: 'shadow', params: { mirror: 0, length: 5.5, width: 1.2, speed: 22 },
      anim: 'dash', weight: 2, telegraph: 'line', vfx: 'ab_blink', audio: 'sfx_ab_spiegelzwilling_schritt',
    },
    {
      id: 'scherbenregen', name: 'Scherbenregen', pattern: 'mortar', cooldown: 9, range: [0, 20], windup: 0.7, recover: 0.7,
      dmg: 1.0, dtype: 'physical', params: { mirror: 0, count: 5, radius: 1.8, spread: 6, airTime: 1.1, interval: 0.15, perPlayer: 0 }, proj: 'ab_scherbe',
      status: { id: 'bleed', chance: 0.4, stacks: 1 },
      anim: 'cast2', weight: 2, telegraph: 'circle', vfx: 'shatter_arcane', audio: 'sfx_ab_spiegelzwilling_regen',
    },
    {
      id: 'kreuzschnitt', name: 'Kreuzschnitt', pattern: 'ab_cross_cut', cooldown: 12, range: [0, 30], windup: 0.9, recover: 0.8,
      dmg: 1.3, dtype: 'shadow', params: { mirror: 0, width: 2, maxLength: 18, speed: 26 },
      status: { id: 'vulnerable', chance: 1, duration: 3 },
      anim: 'special1', weight: 2, telegraph: 'line', vfx: 'slash_arcane_big', audio: 'sfx_ab_spiegelzwilling_kreuz',
    },
    {
      id: 'spiegelresonanz', name: 'Spiegelresonanz', pattern: 'ab_mirror_resonance', cooldown: 30, range: [0, 60], windup: 3.0, recover: 1.5,
      dmg: 2.4, dtype: 'soul', params: { mirror: 0, maxHpCap: 0.6, firstDelay: 6, resonanceWindow: 2, resonanceStagger: 5, resonanceVulnBonus: 0.3, slabRespawn: 20, coverDepth: 3 },
      anim: 'channel', weight: 1, telegraph: 'ring', vfx: 'ab_mirror_resonance', audio: 'sfx_ab_spiegelzwilling_resonanz',
    },
    {
      id: 'splitterfaecher', name: 'Splitterfächer', pattern: 'spread', cooldown: 6, range: [3, 14], windup: 0.6, recover: 0.6,
      dmg: 0.7, dtype: 'physical', params: { mirror: 0, count: 5, angle: 70 }, proj: 'ab_spiegelsplitter',
      anim: 'attack2', weight: 2, telegraph: 'cone', vfx: 'shatter_arcane', audio: 'sfx_ab_spiegelzwilling_faecher',
    },
    {
      id: 'bruchlinie', name: 'Bruchlinie', pattern: 'wave', cooldown: 10, range: [3, 16], windup: 0.9, recover: 0.8,
      dmg: 1.1, dtype: 'physical', params: { mirror: 0, length: 14, width: 3, speed: 12, push: 2 },
      anim: 'attack_heavy', weight: 2, telegraph: 'rect', vfx: 'ground_crack_arcane', audio: 'sfx_ab_spiegelzwilling_bruch',
    },
    {
      id: 'tauschblick', name: 'Tauschblick', pattern: 'teleport_strike', cooldown: 13, range: [0, 30], windup: 0.65, recover: 0.7,
      dmg: 1.1, dtype: 'shadow', params: { mirror: 0, radius: 2.2, behind: 1, offset: 1.5, swapTargets: 1 },
      anim: 'special2', weight: 1, telegraph: 'circle', vfx: 'teleport_arcane', audio: 'sfx_ab_spiegelzwilling_tausch', minDifficulty: 2,
    },
    {
      id: 'splitterspirale', name: 'Splitterspirale', pattern: 'spiral', cooldown: 16, range: [0, 20], windup: 0.9, recover: 0.8,
      dmg: 0.6, dtype: 'physical', params: { mirror: 0, arms: 3, count: 10, interval: 0.15, rotSpeed: 40 }, proj: 'ab_spiralsplitter',
      anim: 'spin', weight: 1, telegraph: 'circle', vfx: 'shatter_arcane', audio: 'sfx_ab_spiegelzwilling_spirale', minDifficulty: 3,
    },
    {
      id: 'dritter_spiegel', name: 'Dritter Spiegel', pattern: 'summon', cooldown: 45, range: [0, 60], windup: 1.2, recover: 0.6,
      dmg: 0, dtype: 'soul', params: { mirror: 0, count: 2, cap: 2, spawnRadius: 6 }, summon: 'ab_nachbild',
      anim: 'summon', weight: 1, telegraph: 'none', vfx: 'spawn_arcane', audio: 'sfx_ab_spiegelzwilling_dritter', ngPlus: true,
    },
    {
      // Fired once by the boss framework when `enrageAfter` elapses (not part of the phase rotation).
      id: 'zerrbild', name: 'Zerrbild', pattern: 'enrage', cooldown: 999, range: [0, 99], windup: 1.5, recover: 0.5,
      dmg: 0, dtype: 'soul', params: { dmgMul: 1.5, speedMul: 1.15, cdMul: 0.6, duration: 0 },
      anim: 'roar', telegraph: 'none', vfx: 'aura_arcane', audio: 'sfx_ab_spiegelzwilling_enrage',
    },
  ],
  phases: [
    {
      name: 'Spiegelbild',
      hpBelow: 1,
      attacks: ['spiegelhieb', 'spiegelschuss', 'spiegelschritt', 'scherbenregen', 'kreuzschnitt', 'tauschblick'],
      mechanics: ['ab_ueber_kreuz'],
      mechanicParams: { ab_ueber_kreuz: UEBER_KREUZ },
      // No own words (story bible): the twins repeat the players' lines in dlg_mb_spiegelzwilling before the fight.
      onEnter: { announce: 'Zwei Umrisse lösen sich aus dem Glas. Sie stehen, wie ihr steht.', duration: 1.5 },
      music: 'music_boss_spiegelzwilling_p1',
      arenaState: 'ab_spiegel_heil',
    },
    {
      name: 'Bruch',
      hpBelow: 0.5,
      attacks: ['spiegelhieb', 'spiegelschuss', 'spiegelschritt', 'scherbenregen', 'kreuzschnitt', 'spiegelresonanz', 'splitterfaecher', 'bruchlinie', 'tauschblick', 'splitterspirale', 'dritter_spiegel'],
      mechanics: ['ab_ueber_kreuz', 'arena_hazard_cycle'],
      mechanicParams: {
        ab_ueber_kreuz: UEBER_KREUZ,
        // floor panels of the hall: every `interval` s `count` panels fade for `duration` s after `warn` s
        arena_hazard_cycle: { interval: 9, warn: 2, duration: 7, count: 3, maxOccupied: 1, maxOffPct: 0.3, slabSafeRadius: 2 },
      },
      onEnter: {
        announce: 'Der Spiegel reißt. Die Zwillinge heben die Hände – gleichzeitig, wie ihr es tut.',
        effects: [{ op: 'vfx', fx: 'ab_mirror_shatter', at: 'self', scale: 2 }],
        duration: 2,
      },
      speedMul: 1.1,
      dmgMul: 1.15,
      music: 'music_boss_spiegelzwilling_p2',
      arenaState: 'ab_spiegel_bruch',
    },
  ],
  arena: 'arena_spiegelzwilling',
  enrageAfter: 270,
  trophy: 'trophy_spiegelzwilling',
  voiceProfile:
    'Keine eigene Stimme: die Stimmen der beiden Spielfiguren, vertauscht und einen Halbton tiefer, mit gläsernem Nachklang. Spricht nur wiederholte Zeilen.',
  // The twins repeat the players' last lines, swapped (story package, STORY_BIBLE chapter VI).
  minStage: 2,
  tags: ['warden', 'mimic', 'crystal'],
  loot: 'loot_miniboss',
  audio: { aggro: 'sfx_ab_spiegelzwilling_aggro', hit: 'sfx_ab_crystal_hit', death: 'sfx_ab_spiegelzwilling_death' },
};

export const AB_WARDENS: BossDef[] = [AB_MB_RISSWANDLER, AB_MB_SPIEGELZWILLING];
