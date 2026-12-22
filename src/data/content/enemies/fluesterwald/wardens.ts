/**
 * Flüsterwald — seal wardens (BossDef, category 'miniboss'):
 *
 *   fw_mb_dornenkoenigin  thorn / poison caster and summoner, 2 phases; phase II adds thorn rings, a root cage
 *                         and growing bramble patches (arena_hazard_cycle)
 *   fw_mb_hohler_ritter   armoured duelist, 2 phases; mechanic weak_point: his armour halves every hit until a
 *                         dodged lance charge crashes into a wall or pillar
 *
 * Mechanic numbers live on the `mechanic(...)` carriers (pattern === mechanic id, weight 0).
 */
import type { BossDef } from '../../../types';
import { DIFF_ALBTRAUM, DIFF_VERDAMMNIS, REGION, T, atk, mechanic } from './shared';

const KOENIGIN = 'fw_mb_dornenkoenigin';
const RITTER = 'fw_mb_hohler_ritter';
const k = (key: string): string => `${KOENIGIN}_${key}`;
const r = (key: string): string => `${RITTER}_${key}`;

export const FW_MB_DORNENKOENIGIN: BossDef = {
  id: KOENIGIN,
  name: 'Die Dornenkönigin',
  title: 'Tochter des Hüters',
  region: REGION,
  category: 'miniboss',
  desc: 'Urdans erster Schössling: eine Gestalt aus Rosenholz mit einer Krone aus Dornen, die ihr aus der Stirn wächst. Sie steht am Rand des Hains wie eine Tochter vor der Tür eines Kranken.',
  weakness: 'Ihre Dornensalven haben Lücken, die Ranke schwingt in einem weiten Bogen – nah heran und hinter sie. Fällt zuerst die Schösslinge; in der zweiten Hälfte nicht im Gestrüpp stehen bleiben.',
  lore: 'Kein Ungeheuer, eine Tochter. Sie hält niemanden aus Hass fern, sondern weil ihr Vater seit siebenhundert Herbsten nicht schlafen kann. Wenn sie fällt, verwelkt nichts: Sie wird grün und still.',
  model: KOENIGIN,
  scale: 1.5,
  radius: 0.9,
  hp: 2000,
  damage: 17,
  speed: 3,
  armor: 20,
  resist: { nature: 0.2, poison: 0.5, fire: -0.15 },
  statusImmune: ['poison', 'fear', 'confuse'],
  xp: 200,
  threat: 20,
  ai: { archetype: 'boss', params: { style: 1, min: 5, max: 9, turnRate: 200, comboGap: 0.6 } },
  attacks: [
    atk(KOENIGIN, 'salve', 'Dornensalve', 'spread', T(3.5, 2, 13, 0.7, 0.5), 0.9, 'nature', 'shoot', { count: 5, spreadDeg: 50, lockTime: 0.3 }, {
      telegraph: 'cone',
      proj: 'fw_dorn',
      status: { id: 'poison', chance: 0.3 },
      vfx: 'cast_nature',
      weight: 1.4,
    }),
    atk(KOENIGIN, 'peitsche', 'Rankenpeitsche', 'sweep', T(6, 0, 4, 0.8, 0.6), 1.2, 'nature', 'spin', { radius: 4, arc: 200, sweepTime: 0.5, knockback: 6 }, { telegraph: 'cone', vfx: 'slash_nature_big', weight: 1.6 }),
    atk(KOENIGIN, 'giftblueten', 'Giftblüten', 'ground_aoe', T(8, 0, 16, 0.8, 0.5), 1, 'poison', 'cast_ground', { perTarget: 2, radius: 2.2, delay: 1, stagger: 0.35, spread: 3.5, lead: 0.4, zoneDuration: 5, zoneDmg: 0.25, needsLos: 0, firstDelay: 3 }, {
      telegraph: 'circle',
      zone: 'fw_giftwolke',
      status: { id: 'poison', chance: 1 },
      vfx: 'explosion_poison',
    }),
    atk(KOENIGIN, 'schoesslinge', 'Schösslinge', 'summon', T(18, 0, 30, 1.2, 0.6), 0, 'nature', 'summon', { priority: 1, firstDelay: 7, count: 3, countCoop: 4, cap: 6, spawnRadius: 3, spawnDelay: 0.8, needsLos: 0 }, {
      telegraph: 'none',
      summon: 'fw_dornling',
      vfx: 'summon_nature',
    }),
    // ── phase II ──────────────────────────────────────────────────────────────
    atk(KOENIGIN, 'dornenring', 'Dornenkranz', 'ring', T(9, 0, 14, 1, 0.6), 0.9, 'nature', 'cast2', { count: 16, gaps: 2, gapDeg: 55, rings: 2, interval: 0.9, rotateEach: 45, firstDelay: 2 }, {
      telegraph: 'circle',
      proj: 'fw_dorn',
      vfx: 'nova_nature',
    }),
    atk(KOENIGIN, 'kaefig', 'Dornenkäfig', 'mark_target', T(12, 0, 20, 0.8, 0.5), 1.5, 'nature', 'cast1', { delay: 2.6, lockTime: 0.6, radius: 2.6, needsLos: 0, firstDelay: 5 }, {
      telegraph: 'circle',
      status: { id: 'root', chance: 1, duration: 1.5 },
      vfx: 'burst_nature',
    }),
    atk(KOENIGIN, 'giftatem', 'Blütenstaub', 'breath', T(13, 0, 7, 0.9, 0.7), 0.5, 'poison', 'channel', { radius: 7, arc: 60, duration: 2, tick: 0.4, sweepDeg: 50, firstDelay: 6 }, {
      telegraph: 'cone',
      status: { id: 'poison', chance: 0.6 },
      vfx: 'breath_poison',
      minDifficulty: DIFF_ALBTRAUM,
    }),
    atk(KOENIGIN, 'heckensturm', 'Heckensturm', 'wave', T(16, 0, 14, 1.2, 0.8), 1.3, 'nature', 'roar', { radius: 13, speed: 7, gaps: 2, gapDeg: 60, count: 2, interval: 1.4, rotateEach: 90, firstDelay: 9 }, {
      telegraph: 'ring',
      status: { id: 'bleed', chance: 0.5, duration: 4 },
      vfx: 'wave_nature',
      ngPlus: true,
    }),
    atk(KOENIGIN, 'zorn', 'Zorn der Tochter', 'enrage', T(999, 0, 99, 0, 0.5), 0, 'nature', 'roar', { dmgMul: 1.5, speedMul: 1.2, cdMul: 0.7 }, { telegraph: 'none', vfx: 'enrage_burst', weight: 0 }),
    mechanic(KOENIGIN, 'arena_hazard_cycle', 'Wuchernde Hecke', { interval: 10, firstDelay: 4, count: 2, countCoop: 3, radius: 2.3, warn: 1.4, nearPlayers: 1, nearRadius: 1.2, minRadius: 2, maxRadius: 9, zoneDuration: 7, zoneDmg: 0.2 }, {
      dmg: 0.9,
      dtype: 'nature',
      zone: 'fw_dornenfeld',
      status: { id: 'slow', chance: 1, duration: 1.5 },
      vfx: 'burst_nature',
    }),
  ],
  phases: [
    {
      name: 'Die Hecke',
      hpBelow: 1,
      attacks: [k('salve'), k('peitsche'), k('giftblueten'), k('schoesslinge')],
      onEnter: { announce: 'Geht leise. Oder gar nicht.', duration: 0 },
      music: 'music_fw_elite',
      arenaState: 'fw_hecke_ruhig',
    },
    {
      name: 'Vater schläft schlecht',
      hpBelow: 0.5,
      attacks: [k('salve'), k('peitsche'), k('giftblueten'), k('schoesslinge'), k('dornenring'), k('kaefig'), k('giftatem'), k('heckensturm')],
      mechanics: ['arena_hazard_cycle'],
      onEnter: {
        announce: 'Ihr weckt ihn auf.',
        duration: 2.5,
        effects: [
          { op: 'knockback', force: 7, target: 'aoeSelf', radius: 6 },
          { op: 'vfx', fx: 'nova_nature', at: 'self', scale: 2 },
        ],
      },
      speedMul: 1.1,
      dmgMul: 1.15,
      arenaState: 'fw_hecke_wuchernd',
    },
  ],
  arena: 'arena_dornenkoenigin',
  introCutscene: 'cs_fw_mb_dornenkoenigin_intro',
  enrageAfter: 210,
  trophy: 'trophy_dornenkoenigin',
  loot: 'loot_miniboss',
  tags: ['plant', 'altwesen', 'seal_warden'],
  onDeath: [{ op: 'vfx', fx: 'fw_death_bloom', at: 'self', scale: 2 }],
  audio: { aggro: 'sfx_fw_mb_dornenkoenigin_aggro', hit: 'sfx_fw_mb_dornenkoenigin_hit', death: 'sfx_fw_mb_dornenkoenigin_death' },
};

export const FW_MB_HOHLER_RITTER: BossDef = {
  id: RITTER,
  name: 'Der Hohle Ritter',
  title: 'Aldwin von der Kronwache',
  region: REGION,
  category: 'miniboss',
  desc: 'Eine Plattenrüstung der Kronwache, bis zum Helm mit Laub gefüllt. Er salutiert, bevor er die Lanze senkt, und verliest stockend einen Wachbefehl, den seit siebenhundert Jahren niemand aufgehoben hat.',
  weakness: 'Die Rüstung schluckt die Hälfte jedes Treffers. Weicht dem Lanzensturm vor einer Säule oder Mauer aus: Prallt er auf, taumelt er, und die Rüstung klafft – dann zählt jeder Hieb.',
  lore: 'Ritter Aldwin wurde abgestellt, niemanden in den Hain zu lassen. Er hasst niemanden; er wiederholt seine Wache. Er hat gewartet, dass ihn jemand ablöst. Wenn er fällt, rollt der Helm ins Laub und bleibt liegen.',
  model: RITTER,
  scale: 1.3,
  radius: 0.75,
  hp: 2300,
  damage: 22,
  speed: 3.4,
  armor: 40,
  resist: { physical: 0.1, shadow: 0.2, holy: -0.2 },
  statusImmune: ['fear', 'bleed', 'poison'],
  xp: 200,
  threat: 20,
  ai: { archetype: 'boss', params: { style: 0, stop: 0.5, orbit: 0.35, turnRate: 200, comboGap: 0.7 } },
  attacks: [
    atk(RITTER, 'hieb', 'Wachhieb', 'melee_arc', T(2.6, 0, 2.2, 0.6, 0.5), 1, 'physical', 'attack1', { radius: 2.6, arc: 120, hits: 2, hitDelay: 0.5, lunge: 0.8 }, { telegraph: 'cone', vfx: 'slash_physical', weight: 1.4 }),
    atk(RITTER, 'ausfall', 'Ausfall', 'thrust', T(5, 1.5, 5, 0.65, 0.6), 1.3, 'physical', 'attack2', { length: 5.5, width: 1.3, lunge: 2.5, knockback: 5 }, { telegraph: 'line', vfx: 'thrust_physical' }),
    // timed (priority): the weak_point mechanic lives off this charge, so it also comes when a player sticks to him,
    // and it runs far enough to end at a pillar or the wall when it is dodged
    atk(RITTER, 'lanzensturm', 'Lanzensturm', 'charge', T(10, 0, 16, 1.1, 0.8), 1.7, 'physical', 'special1', { priority: 1, length: 20, width: 2, speed: 18, knockback: 10, wallStun: 3.5, lockTime: 0.45, firstDelay: 5 }, {
      telegraph: 'line',
      vfx: 'charge_dust',
      weight: 1.8,
    }),
    atk(RITTER, 'schildstoss', 'Schildstoß', 'push', T(8, 0, 3, 0.6, 0.5), 0.6, 'physical', 'block', { radius: 3, angle: 140, force: 15 }, { telegraph: 'cone', vfx: 'nova_physical', weight: 0.8 }),
    // ── phase II ──────────────────────────────────────────────────────────────
    // double charge: the second run starts right after the first (chain); both can crash
    atk(RITTER, 'sturm_a', 'Doppelter Lanzensturm', 'charge', T(12, 0, 16, 1.1, 0.25), 1.6, 'physical', 'special1', { priority: 1, length: 20, width: 2, speed: 19, knockback: 10, wallStun: 3.5, lockTime: 0.45, firstDelay: 3 }, {
      telegraph: 'line',
      vfx: 'charge_dust',
      weight: 1.8,
      chain: r('sturm_b'),
    }),
    atk(RITTER, 'sturm_b', 'Kehrtwende', 'charge', T(0.5, 0, 99, 0.75, 0.9), 1.6, 'physical', 'special2', { length: 20, width: 2, speed: 19, knockback: 10, wallStun: 3.5, lockTime: 0.4 }, {
      telegraph: 'line',
      vfx: 'charge_dust',
      weight: 0,
    }),
    atk(RITTER, 'laubsturm', 'Laubsturm', 'wave', T(12, 0, 9, 1, 0.7), 1.1, 'nature', 'spin', { radius: 10, speed: 7, firstDelay: 6 }, { telegraph: 'ring', vfx: 'wave_nature' }),
    atk(RITTER, 'klingenkreuz', 'Klingenkreuz', 'cross', T(11, 0, 12, 0.8, 0.6), 1.3, 'physical', 'attack_heavy', { arms: 4, length: 8, width: 1.5, delay: 0.9, firstDelay: 5 }, {
      telegraph: 'line',
      vfx: 'line_physical',
      minDifficulty: DIFF_ALBTRAUM,
    }),
    atk(RITTER, 'wachbefehl', 'Der Wachbefehl', 'line', T(15, 0, 16, 1, 0.7), 1.2, 'shadow', 'roar', { arms: 2, length: 12, width: 1.6, delay: 0.9, waves: 3, waveInterval: 0.7, rotateEach: 60, firstDelay: 8 }, {
      telegraph: 'line',
      status: { id: 'weaken', chance: 1, duration: 4 },
      vfx: 'line_shadow',
      minDifficulty: DIFF_VERDAMMNIS,
      ngPlus: true,
    }),
    atk(RITTER, 'letzte_wache', 'Letzte Wache', 'enrage', T(999, 0, 99, 0, 0.5), 0, 'physical', 'roar', { dmgMul: 1.5, speedMul: 1.25, cdMul: 0.7 }, { telegraph: 'none', vfx: 'enrage_burst', weight: 0 }),
    mechanic(RITTER, 'weak_point', 'Kronwachenrüstung', { guard: 0.5, vuln: 0.9 }, { vfx: 'weak_point_open' }),
  ],
  phases: [
    {
      name: 'Wachbefehl',
      hpBelow: 1,
      attacks: [r('hieb'), r('ausfall'), r('lanzensturm'), r('schildstoss')],
      mechanics: ['weak_point'],
      onEnter: { announce: 'Im Namen der Krone: Niemand betritt den Hain.', duration: 0 },
      music: 'music_fw_elite',
      arenaState: 'fw_hainweg_wache',
    },
    {
      name: 'Bis zur Ablösung',
      hpBelow: 0.45,
      attacks: [r('hieb'), r('ausfall'), r('schildstoss'), r('sturm_a'), r('sturm_b'), r('laubsturm'), r('klingenkreuz'), r('wachbefehl')],
      mechanics: ['weak_point'],
      onEnter: {
        announce: 'Niemand … hat mich abgelöst.',
        duration: 2.5,
        effects: [
          { op: 'knockback', force: 8, target: 'aoeSelf', radius: 6 },
          { op: 'vfx', fx: 'fw_leaf_burst', at: 'self', scale: 2 },
        ],
      },
      speedMul: 1.15,
      dmgMul: 1.15,
      arenaState: 'fw_hainweg_laubsturm',
    },
  ],
  arena: 'arena_hohler_ritter',
  introCutscene: 'cs_fw_mb_hohler_ritter_intro',
  enrageAfter: 210,
  trophy: 'trophy_hohler_ritter',
  loot: 'loot_miniboss',
  tags: ['hollow', 'armored', 'seal_warden'],
  onDeath: [{ op: 'vfx', fx: 'fw_death_helmet', at: 'self', scale: 1.3 }],
  audio: { aggro: 'sfx_fw_mb_hohler_ritter_aggro', hit: 'sfx_fw_mb_hohler_ritter_hit', death: 'sfx_fw_mb_hohler_ritter_death' },
};

export const FW_WARDENS: BossDef[] = [FW_MB_DORNENKOENIGIN, FW_MB_HOHLER_RITTER];
