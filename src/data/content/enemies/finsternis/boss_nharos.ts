/**
 * boss_nharos — Nharos, der Verschlinger. Main boss of the Finsternis and of the campaign (finale of fi_exp3).
 *
 * Five phases, each with its own look and arena state (docs/REGION_BRIEFS.md §7.5):
 *   I  court   — the monster of the legend (the only "classic" boss fight of the finale)
 *   II faces   — the chorus; the floor turns to corruption in places
 *   III chains — six chain anchors quote their carriers (siegelecho_*); anchors are attackable
 *   IV split   — the soul bond is used against the players
 *   V  corona  — no killing: both players hold the door (rune_channel + fi_tuer_halten)
 *
 * There is deliberately NO `enrageAfter`: the last phase is a holding, not a race. Phases I–IV have a soft enrage
 * through the fi_draengen mechanic (attack `draengen`).
 * Announce lines follow his grammar (STORY_BIBLE §3.7): "wir", present tense, very short sentences, no threat.
 */
import type { BossDef } from '../../../types';
import { NHAROS_ATTACKS } from './nharos_attacks';

export const BOSS_NHAROS: BossDef = {
  id: 'boss_nharos',
  name: 'Nharos',
  title: 'Der Verschlinger',
  region: 'finsternis',
  category: 'boss',
  desc: 'Ein Maul aus Gebein und Leere, fünfmal mannshoch, der Schlund karmesinrot. So steht er in der Chronik, und so zeigt er sich – zuerst.',
  weakness: 'Haltet einander: Den Finsternispuls übersteht nur, wer beim Partner oder an einem Kettenanker steht. Am Ende wird nicht geschlagen, sondern gehalten.',
  model: 'boss_nharos',
  scale: 5,
  radius: 3,
  hp: 12000,
  damage: 34,
  speed: 3,
  armor: 40,
  resist: { shadow: 0.2, soul: 0.2, poison: 0.5 },
  ccResist: 1,
  statusImmune: ['stun', 'freeze', 'root', 'fear', 'confuse', 'blind', 'silence'],
  xp: 720,
  threat: 60,
  ai: { archetype: 'boss', params: { aggroRange: 60, preferredRange: 7, turnRate: 1.4, globalCooldown: 1.2, devourMinHpSolo: 0.3 } },
  attacks: NHAROS_ATTACKS,
  phases: [
    {
      name: 'Der Verschlinger',
      hpBelow: 1,
      attacks: ['schlundhieb', 'leerenatem', 'verschlingen', 'gebeinsturz', 'bruellen'],
      mechanics: ['fi_legende', 'fi_draengen'],
      music: 'music_boss_nharos_p1',
      arenaState: 'court',
    },
    {
      name: 'Der Chor',
      hpBelow: 0.8,
      attacks: ['leerenatem', 'chorwelle', 'seelensog', 'tausend_haende', 'aus_der_reihe', 'finsternispuls', 'vielstimmig'],
      mechanics: ['arena_hazard_cycle', 'fi_draengen'],
      onEnter: {
        cutscene: 'cs_boss_nharos_phase2',
        announce: 'Wir sind es.',
        effects: [
          { op: 'knockback', force: 10, target: 'aoeSelf', radius: 12 },
          { op: 'vfx', fx: 'nova_shadow_big', at: 'self' },
        ],
        script: 'fi_nharos_mask_falls',
        duration: 3.5,
      },
      speedMul: 1,
      dmgMul: 1,
      music: 'music_boss_nharos_p2',
      arenaState: 'faces',
    },
    {
      name: 'Sieben Ketten',
      hpBelow: 0.6,
      attacks: [
        'chorwelle',
        'seelensog',
        'tausend_haende',
        'kettenpeitsche',
        'siegelecho_urdan',
        'siegelecho_malgrath',
        'siegelecho_oswin',
        'siegelecho_ylvara',
        'siegelecho_merek',
        'siegelecho_sereth',
        'siegelecho_doppelt',
        'finsternispuls',
      ],
      mechanics: ['fi_kettenanker', 'fi_draengen'],
      onEnter: {
        cutscene: 'cs_boss_nharos_phase3',
        announce: 'Sechs halten uns. Hört sie.',
        effects: [{ op: 'vfx', fx: 'fi_chains_taut', at: 'self' }],
        script: 'fi_nharos_chains_taut',
        duration: 4,
      },
      speedMul: 0.9,
      dmgMul: 1.05,
      music: 'music_boss_nharos_p3',
      arenaState: 'chains',
    },
    {
      name: 'Das zerrissene Band',
      hpBelow: 0.35,
      attacks: ['zwillingshieb', 'seelensog', 'bandriss', 'vertauschung', 'ueberfuellung', 'falsches_echo', 'bandknoten', 'nachhall_der_vierzehn', 'finsternispuls'],
      mechanics: ['soul_tether', 'fi_geliehener_funke', 'fi_draengen'],
      onEnter: {
        cutscene: 'cs_boss_nharos_phase4',
        announce: 'Ihr haltet einander. Wir zeigen euch, was Halten ist.',
        effects: [
          { op: 'cleanse', target: 'allies' },
          { op: 'vfx', fx: 'fi_bond_crimson', at: 'self' },
        ],
        script: 'fi_nharos_take_shapes',
        duration: 4,
      },
      speedMul: 1.15,
      dmgMul: 1.1,
      music: 'music_boss_nharos_p4',
      arenaState: 'split',
    },
    {
      name: 'Die Schwelle',
      hpBelow: 0.12,
      attacks: ['heimruf', 'chorwelle', 'draengende_schemen', 'finsternispuls', 'ringbruch'],
      mechanics: ['rune_channel', 'fi_tuer_halten'],
      onEnter: {
        cutscene: 'cs_boss_nharos_schwelle',
        announce: 'Macht auf.',
        effects: [
          { op: 'cleanse', target: 'allies' },
          { op: 'heal', pctMaxHp: 0.3, target: 'allies', vfx: 'heal_holy' },
        ],
        script: 'fi_nharos_floor_falls',
        duration: 8,
      },
      speedMul: 1,
      dmgMul: 0.9,
      music: 'music_boss_nharos_p5',
      arenaState: 'corona',
    },
  ],
  arena: 'arena_nharos',
  introCutscene: 'cs_boss_nharos_intro',
  deathCutscene: 'cs_boss_nharos_death',
  trophy: 'trophy_nharos',
  lore: 'lore_boss_nharos',
  voiceProfile:
    'Chor aus zwanzig bis vierzig Stimmen aller Alter, unisono gesprochen, nicht gesungen; leicht asynchron. Kein Dämonenbass, keine Verzerrung. Ruhig und klar, sehr kurze Sätze. In Phase I wortlos: nur Brüllen.',
  minStage: 3,
  loot: 'loot_boss',
  tags: ['threshold', 'chorus', 'final_boss'],
  audio: { aggro: 'sfx_nharos_aggro', hit: 'sfx_nharos_hit', death: 'sfx_nharos_death' },
};
