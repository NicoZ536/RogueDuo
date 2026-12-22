/**
 * Flüsterwald — main boss: boss_waldhueter, „Der uralte Waldhüter“ (Urdan), finale of fw_exp3, Siegel der Wurzel.
 * Arena `arena_waldhueter` (tags rune1..rune4, center, boss).
 *
 *   Phase I   „Der Hüter erwacht“      bough swipes, root lines, stomp, grasping roots, seed mortar
 *   Phase II  „Was der Wald festhält“  + autumn storm (shock ring with gaps), saplings, leaf spiral;
 *                                       mechanics: rune_channel (bark shield — both players on two runes, solo one
 *                                       rune held longer), arena_hazard_cycle (grasping roots across the arena)
 *   Phase III „Der Wald darf welken“   he lets go of the roots: corona light breaks from the ground (arena state),
 *                                       + root cross, corona beams; mechanics: + split_soak (the weight of the seal)
 *
 * Higher difficulties: Fäulnisatem (Albtraum), Seelenmal on both players (Verdammnis).
 * Ewige Finsternis (NG+): „Flüstern der Festgehaltenen“ — a pull that chains into the stomp.
 * Enrage after 7 minutes („Welkender Zorn“, parameter carrier of BossDef.enrageAfter).
 */
import type { BossDef, EnemyAttackDef } from '../../../types';
import { DIFF_ALBTRAUM, DIFF_VERDAMMNIS, REGION, T, atk, mechanic } from './shared';

const BOSS = 'boss_waldhueter';
const id = (key: string): string => `${BOSS}_${key}`;

const ATTACKS: EnemyAttackDef[] = [
  // ── all phases ─────────────────────────────────────────────────────────────
  atk(BOSS, 'asthieb', 'Asthieb', 'melee_arc', T(3, 0, 3.2, 0.8, 0.7), 1, 'physical', 'attack1', { radius: 4, arc: 130, knockback: 7 }, { telegraph: 'cone', vfx: 'slash_nature_big', weight: 1.5 }),
  atk(BOSS, 'wurzelstoss', 'Wurzelstoß', 'thrust', T(6, 2, 10, 0.9, 0.6), 1.2, 'nature', 'attack2', { length: 11, width: 1.8 }, {
    telegraph: 'line',
    status: { id: 'root', chance: 1, duration: 1 },
    vfx: 'thrust_nature',
  }),
  atk(BOSS, 'stampfen', 'Stampfen', 'slam', T(8, 0, 4.5, 1, 0.8), 1.4, 'physical', 'attack_heavy', { radius: 5, knockback: 9, shake: 0.6 }, { telegraph: 'circle', vfx: 'slam_nature', weight: 1.2 }),
  atk(BOSS, 'wurzelgriff', 'Wurzelgriff', 'ground_aoe', T(9, 0, 30, 0.9, 0.6), 1, 'nature', 'cast_ground', { perTarget: 2, radius: 2.2, delay: 1, stagger: 0.4, spread: 3.5, lead: 0.4, needsLos: 0, firstDelay: 4 }, {
    telegraph: 'circle',
    status: { id: 'root', chance: 1, duration: 1.2 },
    vfx: 'burst_nature',
  }),
  atk(BOSS, 'samenregen', 'Samenregen', 'mortar', T(11, 4, 30, 1, 0.7), 1.1, 'poison', 'cast2', { count: 5, countCoop: 7, radius: 2, airTime: 1.1, stagger: 0.25, spread: 5, lead: 0.4, zoneDuration: 4, zoneDmg: 0.2, needsLos: 0, firstDelay: 7 }, {
    telegraph: 'circle',
    proj: 'fw_samenkapsel',
    zone: 'fw_giftwolke',
    status: { id: 'poison', chance: 0.5 },
    vfx: 'explosion_poison',
  }),
  // ── phase II+ ──────────────────────────────────────────────────────────────
  atk(BOSS, 'herbststurm', 'Herbststurm', 'wave', T(14, 0, 18, 1.3, 0.8), 1.3, 'nature', 'roar', { radius: 16, speed: 7, gaps: 2, gapDeg: 55, count: 1, count_p3: 2, interval: 1.6, rotateEach: 90, firstDelay: 5 }, {
    telegraph: 'ring',
    status: { id: 'slow', chance: 1, duration: 2 },
    vfx: 'wave_nature',
  }),
  atk(BOSS, 'schoesslinge', 'Schösslinge', 'summon', T(28, 0, 40, 1.2, 0.7), 0, 'nature', 'summon', { priority: 1, firstDelay: 9, count: 3, countCoop: 5, cap: 6, spawnRadius: 5, spawnDelay: 0.9, needsLos: 0 }, {
    telegraph: 'none',
    summon: 'fw_dornling',
    vfx: 'summon_nature',
  }),
  atk(BOSS, 'blaettersturm', 'Blättersturm', 'spiral', T(16, 0, 20, 1.1, 0.7), 0.7, 'nature', 'spin', { arms: 3, count: 14, interval: 0.16, turnDeg: 13, firstDelay: 12 }, {
    telegraph: 'circle',
    proj: 'fw_blattklinge',
    status: { id: 'bleed', chance: 0.3, duration: 3 },
    vfx: 'nova_nature',
  }),
  // ── phase III ──────────────────────────────────────────────────────────────
  atk(BOSS, 'wurzelkreuz', 'Wurzelkreuz', 'cross', T(12, 0, 30, 1, 0.7), 1.3, 'nature', 'cast_ground', { atSelf: 1, arms: 4, length: 15, width: 2, delay: 1, waves: 2, waveInterval: 1.1, rotateEach: 45, firstDelay: 4, needsLos: 0 }, {
    telegraph: 'line',
    status: { id: 'root', chance: 1, duration: 1 },
    vfx: 'line_nature',
  }),
  atk(BOSS, 'koronalicht', 'Koronalicht', 'beam', T(18, 0, 30, 1.4, 0.9), 0.55, 'holy', 'channel', { count: 2, length: 17, width: 1.6, duration: 3.6, tick: 0.3, sweepDeg: 150, blockedByTall: 0, firstDelay: 10, needsLos: 0 }, {
    telegraph: 'line',
    status: { id: 'burn', chance: 0.4, duration: 2 },
    vfx: 'beam_holy',
  }),
  // ── higher difficulties ────────────────────────────────────────────────────
  atk(BOSS, 'faeulnisatem', 'Fäulnisatem', 'breath', T(15, 0, 9, 1, 0.8), 0.5, 'poison', 'special1', { radius: 9, arc: 65, duration: 2.4, tick: 0.4, sweepDeg: 50, zoneInterval: 2, zoneDuration: 4, zoneDmg: 0.2, firstDelay: 8 }, {
    telegraph: 'cone',
    zone: 'fw_giftwolke',
    status: { id: 'poison', chance: 0.7 },
    vfx: 'breath_poison',
    minDifficulty: DIFF_ALBTRAUM,
  }),
  atk(BOSS, 'seelenmal', 'Mal der Wurzel', 'mark_target', T(20, 0, 40, 1, 0.6), 1.8, 'soul', 'cast1', { allPlayers: 1, delay: 3, lockTime: 0.7, radius: 2.8, needsLos: 0, firstDelay: 14 }, {
    telegraph: 'circle',
    status: { id: 'soulrot', chance: 1, duration: 5 },
    vfx: 'explosion_soul',
    minDifficulty: DIFF_VERDAMMNIS,
  }),
  // ── Ewige Finsternis ───────────────────────────────────────────────────────
  atk(BOSS, 'fluestern', 'Flüstern der Festgehaltenen', 'pull', T(22, 0, 14, 1.2, 0.2), 0.4, 'soul', 'roar', { radius: 13, duration: 2.6, pullSpeed: 3.6, endRadius: 4.5, tick: 0.5, firstDelay: 11 }, {
    telegraph: 'circle',
    vfx: 'vortex_soul',
    ngPlus: true,
    chain: id('stampfen'),
  }),
  // ── enrage (BossDef.enrageAfter) ───────────────────────────────────────────
  atk(BOSS, 'welkender_zorn', 'Welkender Zorn', 'enrage', T(999, 0, 99, 0, 0.5), 0, 'nature', 'roar', { dmgMul: 1.5, speedMul: 1.3, cdMul: 0.65 }, { telegraph: 'none', vfx: 'enrage_burst', weight: 0 }),
  // ── mechanic carriers ──────────────────────────────────────────────────────
  mechanic(BOSS, 'rune_channel', 'Rindenpanzer', { runes: 2, hold: 3, soloHold: 5, radius: 1.8, firstDelay: 8, interval: 34, shieldTime: 24, stun: 6, vuln: 0.35, failPct: 0.3, failHeal: 0.03, decay: 0.5, ngRounds: 2, ngShieldTime: 34 }, {
    dtype: 'nature',
    vfx: 'rune_shield',
    audio: 'sfx_boss_waldhueter_rindenpanzer',
  }),
  mechanic(BOSS, 'arena_hazard_cycle', 'Greifwurzeln', { interval: 9, interval_p3: 6.5, firstDelay: 5, count: 3, countCoop: 4, count_p3: 4, radius: 2.2, warn: 1.4, nearPlayers: 1, nearRadius: 1.4, minRadius: 3, maxRadius: 12 }, {
    dmg: 0.9,
    dtype: 'nature',
    status: { id: 'root', chance: 1, duration: 1 },
    vfx: 'burst_nature',
  }),
  mechanic(BOSS, 'split_soak', 'Das Gewicht des Siegels', { interval: 22, firstDelay: 10, radius: 3, sharedMul: 1, soloMul: 0.5 }, {
    windup: 4,
    dmg: 5,
    dtype: 'soul',
    status: { id: 'weaken', chance: 1, duration: 5 },
    vfx: 'explosion_soul',
    audio: 'sfx_boss_waldhueter_gewicht',
  }),
];

export const BOSS_WALDHUETER: BossDef = {
  id: BOSS,
  name: 'Der uralte Waldhüter',
  title: 'Urdan, Träger des Siegels der Wurzel',
  region: REGION,
  category: 'boss',
  desc: 'Ein Altwesen, hoch wie ein Kirchturm: ein Leib aus Stamm und Moos, ein Geweih aus Ästen, und Wurzeln, die in einen Spalt im Boden hinabreichen. Seit siebenhundert Herbsten hält er dort etwas zu.',
  weakness: 'Hebt er den Rindenpanzer, prallt alles ab: Stellt euch gemeinsam auf die leuchtenden Runen, bis er bricht – dann taumelt er. Der Herbststurm hat Lücken oder lässt sich mit einem Dash durchqueren; Feuer frisst sich in altes Holz.',
  lore: 'Urdan gab die Zustimmung des Landes, weil man ihm sagte, die Schwelle solle geheilt werden. Seither hält er den Riss mit seinen Wurzeln zu, und in seinem Wald kann nichts sterben; es fault und wächst nach. In den Blättern flüstern die Festgehaltenen. Er hört sie am lautesten.',
  model: BOSS,
  scale: 2.6,
  radius: 1.5,
  hp: 6800,
  damage: 26,
  speed: 2.6,
  armor: 35,
  resist: { nature: 0.3, poison: 0.3, fire: -0.2 },
  statusImmune: ['fear', 'confuse', 'freeze', 'poison'],
  xp: 400,
  threat: 40,
  ai: { archetype: 'boss', params: { style: 0, stop: 0.8, turnRate: 120, comboGap: 0.8 } },
  attacks: ATTACKS,
  phases: [
    {
      name: 'Der Hüter erwacht',
      hpBelow: 1,
      attacks: [id('asthieb'), id('wurzelstoss'), id('stampfen'), id('wurzelgriff'), id('samenregen')],
      onEnter: { announce: 'Ihr riecht nach der Schwelle, Zweiherz.', duration: 0 },
      music: 'music_boss_waldhueter',
      arenaState: 'fw_herzbaum_ruhe',
    },
    {
      name: 'Was der Wald festhält',
      hpBelow: 0.7,
      attacks: [id('asthieb'), id('wurzelstoss'), id('stampfen'), id('wurzelgriff'), id('samenregen'), id('herbststurm'), id('schoesslinge'), id('blaettersturm'), id('faeulnisatem'), id('seelenmal'), id('fluestern')],
      mechanics: ['rune_channel', 'arena_hazard_cycle'],
      onEnter: {
        announce: 'Der Wald lässt nichts gehen. Er darf es nicht.',
        duration: 3,
        effects: [
          { op: 'knockback', force: 8, target: 'aoeSelf', radius: 8 },
          { op: 'vfx', fx: 'nova_nature', at: 'self', scale: 3 },
        ],
      },
      speedMul: 1.1,
      music: 'music_boss_waldhueter_p2',
      arenaState: 'fw_herzbaum_wurzeln',
    },
    {
      name: 'Der Wald darf welken',
      hpBelow: 0.35,
      attacks: [
        id('asthieb'),
        id('wurzelstoss'),
        id('stampfen'),
        id('wurzelgriff'),
        id('samenregen'),
        id('herbststurm'),
        id('blaettersturm'),
        id('wurzelkreuz'),
        id('koronalicht'),
        id('faeulnisatem'),
        id('seelenmal'),
        id('fluestern'),
      ],
      mechanics: ['rune_channel', 'arena_hazard_cycle', 'split_soak'],
      mechanicParams: { rune_channel: { interval: 28, firstDelay: 12 } },
      onEnter: {
        announce: 'Dies alte Holz lässt los, Zweiherz.',
        duration: 3.5,
        effects: [
          { op: 'knockback', force: 9, target: 'aoeSelf', radius: 9 },
          { op: 'vfx', fx: 'fw_corona_break', at: 'self', scale: 3 },
        ],
      },
      // exhaustion, not fury: he hits harder but no longer hurries
      speedMul: 0.95,
      dmgMul: 1.15,
      music: 'music_boss_waldhueter_p3',
      arenaState: 'fw_herzbaum_korona',
    },
  ],
  arena: 'arena_waldhueter',
  introCutscene: 'cs_boss_waldhueter_intro',
  deathCutscene: 'cs_boss_waldhueter_death',
  enrageAfter: 420,
  trophy: 'trophy_waldhueter',
  voiceProfile: 'Uralt, geschlechtslos-tief, hölzernes Knarren unter der Stimme, sehr langsam, lange Pausen, keine Akzentfärbung; zwei Lagen (Bass und geflüsterte Oktave).',
  loot: 'loot_boss',
  tags: ['plant', 'altwesen', 'seal_bearer'],
  onDeath: [{ op: 'vfx', fx: 'fw_death_autumn', at: 'self', scale: 3 }],
  audio: { aggro: 'sfx_boss_waldhueter_aggro', hit: 'sfx_boss_waldhueter_hit', death: 'sfx_boss_waldhueter_death' },
};
