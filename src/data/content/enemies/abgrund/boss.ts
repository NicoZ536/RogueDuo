/**
 * Der Abgrund — main boss: Sereth, die Stimme der Leere (finale of ab_exp3, seal of the Word).
 *
 * Three phases (Der Vers → Stimmen → Das Schweigen). Attack ids follow docs/REGION_BRIEFS.md §6.5.
 * Mandatory co-op mechanic: 'ab_zweistimmig' (two resonance crystals struck by different players within 2 s while
 * 'schlussvers' is cast; solo fallback: Seelenecho). Mechanic tunables live in `BossPhaseDef.mechanicParams`.
 * Exact rules: docs/regions/abgrund.md → Engine-Anforderungen (a) and (c).
 */
import type { BossDef } from '../../../types';

/** Co-op duty during 'schlussvers' — identical in all three phases. */
const ZWEISTIMMIG = { crystalWindow: 2, muteDuration: 6, muteVulnBonus: 0.3, soloEchoHold: 20, crystalWanderMinDifficulty: 2, crystalWanderInterval: 14, ngSoulPerHit: 8 };
/** Quote rotation of phases II and III. */
const ZITATE = { quoteMinGap: 7, quoteAnnounceTime: 1 };

export const BOSS_STIMME_DER_LEERE: BossDef = {
  id: 'boss_stimme_der_leere',
  name: 'Die Stimme der Leere',
  title: 'Sereth, Kantorin der Sieben Ketten',
  region: 'abgrund',
  category: 'boss',
  desc: 'Dreimal mannshoch, schmal, in einem Chorgewand aus hängendem Kristallstaub. Wo ihr Mund wäre, ist ein Riss, aus dem Licht und Stimmen dringen; hinter ihr steht ein Halbkreis aus Kristallpfeifen. Sie berührt den Boden nicht.',
  weakness: 'Beim Schlussvers laden sich zwei Resonanzkristalle: trefft sie binnen zwei Sekunden von verschiedenen Seiten, dann bricht der Vers und sie ist sechs Sekunden stumm. Ihr Widerhall wiederholt immer den letzten Angriff – merkt euch, wo er lag.',
  lore: 'Sereth sang das Lied der Sieben Ketten, als man die Schwelle zügelte, und hat seit siebenhundert Jahren nicht aufgehört. Ihre eigene Stimme ist längst fort; was singt, ist der Chor durch sie. Sie ist die Einzige, die alles weiß, weil sie allen Toten zuhört.',
  model: 'boss_stimme_der_leere',
  scale: 3.2,
  radius: 1.8,
  hp: 8800,
  damage: 30,
  speed: 2.4,
  armor: 40,
  resist: { shadow: 0.15, arcane: 0.1, soul: -0.1 },
  ccResist: 1,
  statusImmune: ['stun', 'freeze', 'root', 'fear', 'confuse', 'slow', 'sanded', 'blind', 'silence'],
  xp: 720,
  threat: 60,
  // hoverRadius: stays within this distance of the arena tag 'boss'; retargetInterval: seconds between main-target swaps.
  ai: { archetype: 'boss', params: { hoverRadius: 6, retargetInterval: 6 } },
  attacks: [
    {
      id: 'silbe', name: 'Silbe', pattern: 'burst', cooldown: 3, range: [0, 40], windup: 0.6, recover: 0.4,
      dmg: 0.55, dtype: 'arcane', params: { count: 4, interval: 0.22, jitter: 3, retarget: 1 }, proj: 'ab_silbe',
      anim: 'cast1', weight: 4, telegraph: 'line', vfx: 'cast_arcane', audio: 'sfx_boss_stimme_silbe',
    },
    {
      id: 'versstrahl', name: 'Versstrahl', pattern: 'beam', cooldown: 18, range: [0, 40], windup: 1.2, recover: 1.0,
      dmg: 0.45, dtype: 'arcane', params: { count: 2, length: 22, width: 1.6, duration: 5, tickInterval: 0.25, rotSpeed: 26 },
      anim: 'channel', weight: 2, telegraph: 'line', vfx: 'beam_arcane_big', audio: 'sfx_boss_stimme_versstrahl',
    },
    {
      id: 'klangring', name: 'Klangring', pattern: 'ring', cooldown: 13, range: [0, 40], windup: 1.0, recover: 0.8,
      dmg: 1.0, dtype: 'arcane', params: { radius: 20, speed: 7, width: 1.2, count: 3, interval: 1.1, gaps: 2, gapAngle: 50, gapShift: 60, knockback: 0, hitsEnemies: 0 },
      anim: 'cast2', weight: 3, telegraph: 'ring', vfx: 'nova_arcane_big', audio: 'sfx_boss_stimme_klangring',
    },
    {
      id: 'widerhall', name: 'Widerhall', pattern: 'ab_widerhall', cooldown: 9, range: [0, 40], windup: 2.0, recover: 0.5,
      dmg: 0.6, dtype: 'arcane', params: { followChance: 0.5, quotesMinDifficulty: 1 },
      anim: 'special1', weight: 2, telegraph: 'none', vfx: 'ab_echo_ghost', audio: 'sfx_boss_stimme_widerhall',
    },
    {
      id: 'zitat_wurzel', name: 'Zitat: Die Wurzel', pattern: 'ab_quote_roots', cooldown: 20, range: [0, 40], windup: 1.1, recover: 0.8,
      dmg: 1.0, dtype: 'nature', params: { quote: 1, count: 3, angle: 22, length: 18, width: 1.6, stagger: 0.3 },
      status: { id: 'root', chance: 1, duration: 1.5 },
      anim: 'cast_ground', weight: 1, telegraph: 'line', vfx: 'pillar_nature', audio: 'sfx_boss_stimme_zitat_wurzel',
    },
    {
      id: 'zitat_glut', name: 'Zitat: Die Glut', pattern: 'ground_aoe', cooldown: 20, range: [0, 40], windup: 0.6, recover: 0.8,
      dmg: 1.3, dtype: 'fire', params: { quote: 2, count: 4, perPlayer: 0, radius: 2.8, delay: 1.1, spread: 6, interval: 0.25, lead: 0.5, duration: 4 }, zone: 'ab_glutfleck',
      status: { id: 'burn', chance: 1, stacks: 1 },
      anim: 'cast_ground', weight: 1, telegraph: 'circle', vfx: 'explosion_fire', audio: 'sfx_boss_stimme_zitat_glut',
    },
    {
      id: 'zitat_flut', name: 'Zitat: Die Flut', pattern: 'wave', cooldown: 20, range: [0, 40], windup: 1.3, recover: 1.0,
      dmg: 0.8, dtype: 'physical', params: { quote: 3, length: 34, width: 12, speed: 9, push: 6 },
      status: { id: 'wet', chance: 1, duration: 6 },
      anim: 'cast2', weight: 1, telegraph: 'rect', vfx: 'burst_water', audio: 'sfx_boss_stimme_zitat_flut',
    },
    {
      id: 'zitat_frost', name: 'Zitat: Die Stille', pattern: 'breath', cooldown: 20, range: [0, 13], windup: 1.0, recover: 0.9,
      dmg: 0.4, dtype: 'frost', params: { quote: 4, radius: 12, angle: 70, duration: 2.2, tickInterval: 0.3, sweep: 40 },
      // Five chill stacks freeze (StatusDef rule): standing in the cone for 1.5 s freezes.
      status: { id: 'chill', chance: 1, stacks: 1 },
      anim: 'special2', weight: 1, telegraph: 'cone', vfx: 'burst_frost', audio: 'sfx_boss_stimme_zitat_frost',
    },
    {
      id: 'zitat_sand', name: 'Zitat: Das Vergessen', pattern: 'pull', cooldown: 20, range: [0, 40], windup: 1.0, recover: 0.8,
      dmg: 1.4, dtype: 'physical', params: { quote: 5, radius: 6, duration: 2.5, pullSpeed: 3.2, endRadius: 3, lead: 0 }, zone: 'ab_sandstrudel',
      status: { id: 'sanded', chance: 1, stacks: 2 },
      anim: 'cast_ground', weight: 1, telegraph: 'circle', vfx: 'burst_sand', audio: 'sfx_boss_stimme_zitat_sand',
    },
    {
      id: 'schweigen', name: 'Schweigen', pattern: 'ground_aoe', cooldown: 15, range: [0, 40], windup: 0.6, recover: 0.8,
      dmg: 0.6, dtype: 'shadow', params: { count: 1, perPlayer: 1, minCount: 2, radius: 5, delay: 1.2, spread: 0, lead: 0.3, duration: 8 }, zone: 'ab_stillezone',
      status: { id: 'silence', chance: 1, duration: 2 },
      anim: 'special3', weight: 2, telegraph: 'circle', vfx: 'nova_shadow', audio: 'sfx_boss_stimme_schweigen',
    },
    {
      id: 'leerensturz', name: 'Leerensturz', pattern: 'ab_leerensturz', cooldown: 22, range: [0, 60], windup: 2.0, recover: 0.6,
      dmg: 0, dtype: 'shadow', params: { segMin: 2, segMax: 3, maxFallenPct: 0.4, background: 1 },
      anim: 'special4', weight: 2, telegraph: 'none', vfx: 'ab_segment_fall', audio: 'sfx_boss_stimme_leerensturz',
    },
    {
      id: 'schwerkraftwechsel', name: 'Schwerkraftwechsel', pattern: 'ab_gravity_flip', cooldown: 12, range: [0, 60], windup: 3.0, recover: 0,
      dmg: 0, dtype: 'arcane', params: { duration: 6, pullSpeed: 2.5, background: 1 },
      anim: 'special4', weight: 3, telegraph: 'none', vfx: 'ab_gravity_arrow', audio: 'sfx_boss_stimme_schwerkraft',
    },
    {
      // Threshold-triggered arena spell (80 / 50 / 20 % hp), never chosen by the normal rotation.
      id: 'schlussvers', name: 'Schlussvers', pattern: 'ab_schlussvers', cooldown: 999, range: [0, 99], windup: 7.0, recover: 1.0,
      dmg: 3.0, dtype: 'soul', params: { t1: 0.8, t2: 0.5, t3: 0.2, maxHpCap: 0.6, failSegments: 1, pulseInterval: 2.2, pulseDmg: 0.6, pulseGaps: 3 },
      anim: 'channel', weight: 0, telegraph: 'none', vfx: 'ab_verse_charge', audio: 'sfx_boss_stimme_schlussvers',
    },
    {
      id: 'kanon', name: 'Kanon', pattern: 'spiral', cooldown: 20, range: [0, 40], windup: 0.9, recover: 0.8,
      dmg: 0.5, dtype: 'arcane', params: { arms: 4, count: 14, interval: 0.18, rotSpeed: 34 }, proj: 'ab_kanonton',
      anim: 'spin', weight: 2, telegraph: 'circle', vfx: 'cast_arcane', audio: 'sfx_boss_stimme_kanon', minDifficulty: 2,
    },
    {
      id: 'zitat_doppel', name: 'Zwei Stimmen zugleich', pattern: 'ab_double_quote', cooldown: 26, range: [0, 40], windup: 1.4, recover: 1.0,
      dmg: 1.0, dtype: 'arcane', params: { quotes: 2, stagger: 0.6 },
      anim: 'special2', weight: 1, telegraph: 'none', vfx: 'cast_arcane_big', audio: 'sfx_boss_stimme_zitat_doppel', minDifficulty: 3,
    },
    {
      id: 'stimmen_der_spieler', name: 'Stimmen der Seelengebundenen', pattern: 'ab_player_quotes', cooldown: 30, range: [0, 40], windup: 1.2, recover: 0.8,
      dmg: 0.6, dtype: 'soul', params: { powerPct: 0.6, both: 1 },
      anim: 'special3', weight: 1, telegraph: 'none', vfx: 'cast_soul', audio: 'sfx_boss_stimme_spielerstimmen', ngPlus: true,
    },
    {
      // Fired once by the boss framework when `enrageAfter` elapses (not part of the phase rotation).
      id: 'endloser_vers', name: 'Endloser Vers', pattern: 'enrage', cooldown: 999, range: [0, 99], windup: 1.5, recover: 0.5,
      dmg: 0, dtype: 'soul', params: { dmgMul: 1.5, speedMul: 1, cdMul: 0.6, duration: 0, segmentInterval: 10 },
      anim: 'roar', telegraph: 'none', vfx: 'aura_arcane', audio: 'sfx_boss_stimme_enrage',
    },
  ],
  phases: [
    {
      name: 'Der Vers',
      hpBelow: 1,
      attacks: ['silbe', 'versstrahl', 'klangring', 'widerhall', 'schlussvers', 'kanon'],
      mechanics: ['ab_zweistimmig'],
      mechanicParams: { ab_zweistimmig: ZWEISTIMMIG },
      onEnter: { announce: 'Ruf: „Wer hört, der hält.“ – Antwort, aus hundert Kehlen: „Wer hält, der schweigt.“', duration: 2 },
      music: 'music_boss_stimme_der_leere_p1',
      arenaState: 'ab_kanzel_vers',
    },
    {
      name: 'Stimmen',
      hpBelow: 0.65,
      attacks: [
        'silbe', 'versstrahl', 'klangring', 'widerhall', 'zitat_wurzel', 'zitat_glut', 'zitat_flut', 'zitat_frost', 'zitat_sand',
        'schlussvers', 'kanon', 'zitat_doppel', 'stimmen_der_spieler',
      ],
      mechanics: ['ab_zweistimmig', 'ab_zitate'],
      mechanicParams: { ab_zweistimmig: ZWEISTIMMIG, ab_zitate: ZITATE },
      onEnter: {
        // Borrowed voice (Malgrath's diction, STORY_BIBLE §3.2 / §3.6), answered by the choir.
        announce: 'Mit Malgraths Stimme: „Neuntausendvierhundertdreizehn. Das wärt ihr gewesen, Rekruten.“ – Der Chor: „Wir haben mitgezählt.“',
        effects: [{ op: 'vfx', fx: 'ab_voices_gather', at: 'self', scale: 2 }],
        duration: 3,
      },
      dmgMul: 1.1,
      music: 'music_boss_stimme_der_leere_p2',
      arenaState: 'ab_kanzel_stimmen',
    },
    {
      name: 'Das Schweigen',
      hpBelow: 0.3,
      attacks: [
        'versstrahl', 'klangring', 'widerhall', 'zitat_wurzel', 'zitat_glut', 'zitat_flut', 'zitat_frost', 'zitat_sand',
        'schweigen', 'leerensturz', 'schwerkraftwechsel', 'schlussvers', 'zitat_doppel', 'stimmen_der_spieler',
      ],
      mechanics: ['ab_zweistimmig', 'ab_zitate', 'ab_kanzel_kippt'],
      mechanicParams: {
        ab_zweistimmig: ZWEISTIMMIG,
        ab_zitate: ZITATE,
        ab_kanzel_kippt: { maxFallenPct: 0.4, tiltInterval: 12, respawnInvuln: 1.5, minInnerSegments: 4 },
      },
      // Narrative rule: no words in phase III. Chains snap, the platform tilts.
      onEnter: {
        script: 'ab_ketten_reissen',
        effects: [{ op: 'vfx', fx: 'ab_chain_snap', at: 'self', scale: 3 }, { op: 'status', status: 'silence', duration: 1.5, target: 'allEnemies' }],
        duration: 3.5,
      },
      speedMul: 1.15,
      dmgMul: 1.2,
      music: 'music_boss_stimme_der_leere_p3',
      arenaState: 'ab_kanzel_schweigen',
    },
  ],
  arena: 'arena_stimme_der_leere',
  introCutscene: 'cs_boss_stimme_der_leere_intro',
  // Verse cue (2–3 lines) plus the NG+ branch; the long conversation is story beat sb_ab_5 before the arena.
  introDialog: 'dlg_boss_stimme_der_leere_pre',
  deathCutscene: 'cs_boss_stimme_der_leere_death',
  enrageAfter: 480,
  trophy: 'trophy_stimme_der_leere',
  voiceProfile:
    'Frau, altersloses Timbre, ausgebildeter Sopran, der nur noch haucht; darunter immer ein Chor aus vielen; Tempo liturgisch. Spricht in geliehenen Stimmen (Verszeilen, Ruf und Antwort, Zitate der Toten). Ihr einziger eigener Satz: tief, heiser, ohne Hall, ganz nah am Mikrofon.',
  minStage: 3,
  flying: true,
  tags: ['traeger', 'voice', 'crystal'],
  loot: 'loot_boss',
  audio: { aggro: 'sfx_boss_stimme_aggro', hit: 'sfx_ab_crystal_hit', death: 'sfx_boss_stimme_death' },
};
