/**
 * Die vergessene Wüste (vw) — parameters of the boss mechanics referenced by `BossPhaseDef.mechanics`.
 *
 * One table for all numbers of the region's boss mechanics; `vwMechanicParams` turns it into the
 * `BossPhaseDef.mechanicParams` of one phase, which the scripts in src/sim/regions/vergessene_wueste read. The rules
 * are specified in docs/regions/vergessene_wueste.md ("Engine-Anforderungen", part c). `phases` are 1-based.
 */
export interface VwMechanicSpec {
  /** Mechanic script id as used in BossPhaseDef.mechanics. */
  mechanic: string;
  /** BossDef id. */
  boss: string;
  /** 1-based phase indices in which these numbers apply. */
  phases: number[];
  params: Record<string, number>;
  /** Non-numeric references: arena tag prefixes, def ids, attack ids. */
  refs: Record<string, string>;
}

export const VW_BOSS_MECHANICS: VwMechanicSpec[] = [
  // ── Der Grabwächter ────────────────────────────────────────────────────────
  {
    // "Zwei Schlüssel": both key plates loaded at the same time jam the spring.
    mechanic: 'vw_key_plates',
    boss: 'vw_mb_grabwaechter',
    phases: [2],
    params: { hold: 2, firstDelay: 8, rearm: 26, stun: 8, damageTaken: 0.5, soloEcho: 20 },
    refs: { anchorTag: 'key', interactable: 'plate', stunAnim: 'stunned', vfx: 'burst_arcane_jam' },
  },
  {
    // Walls of the antechamber wander.
    mechanic: 'vw_shifting_walls',
    boss: 'vw_mb_grabwaechter',
    phases: [2],
    params: { interval: 20, firstDelay: 6 },
    refs: { hazard: 'hz_shifting_room', anchorTag: 'rail' },
  },
  // ── Die Skarabäenmutter ────────────────────────────────────────────────────
  {
    // Egg sacs hatch one after the other.
    mechanic: 'vw_egg_sacs',
    boss: 'vw_mb_skarabaeenmutter',
    phases: [1],
    params: { interval: 14, firstDelay: 6, hatchTime: 4, count: 3, cap: 12, respawn: 0 },
    refs: { anchorTag: 'egg', prop: 'vw_egg_sac', enemy: 'vw_buchkaefer' },
  },
  {
    mechanic: 'vw_egg_sacs',
    boss: 'vw_mb_skarabaeenmutter',
    phases: [2],
    params: { interval: 24, firstDelay: 10, hatchTime: 4, count: 2, cap: 10, respawn: 1, respawnDelay: 30 },
    refs: { anchorTag: 'egg', prop: 'vw_egg_sac', enemy: 'vw_buchkaefer' },
  },
  {
    // "Beschrieben": swarm on the marked player; the partner strikes or burns it off.
    mechanic: 'vw_inscribed',
    boss: 'vw_mb_skarabaeenmutter',
    phases: [2],
    params: {
      duration: 14,
      rampPerSecond: 0.15,
      hitsToClear: 6,
      fireHitWeight: 3,
      soloDashes: 3,
      soloLaneWindow: 8,
      clearStagger: 2.5,
      expireDmgPctMaxHp: 0.3,
    },
    refs: { attack: 'beschrieben', zone: 'vw_zone_inscribed_swarm', anchorTag: 'torch', prop: 'vw_brazier' },
  },
  // ── Der Sandverschlinger ───────────────────────────────────────────────────
  {
    // Floor segments of the rotunda rotate (syllable plates and shelves ride along from Veteran on).
    mechanic: 'vw_turning_ring',
    boss: 'boss_sandverschlinger',
    phases: [1, 2, 3],
    params: { interval: 20, announce: 3, firstDelay: 12, moveTime: 3, stepDeg: 60, platesRideMinDifficulty: 1 },
    refs: { hazard: 'hz_shifting_room', anchorTag: 'segment' },
  },
  {
    // "Verschlingen": follow-up of `schlund`. Swallowed player fights inside, partner hits the glowing throat.
    mechanic: 'vw_devour',
    boss: 'boss_sandverschlinger',
    phases: [1, 2, 3],
    params: {
      bellyDuration: 6,
      throatHpPct: 0.025,
      soloBellyHpPct: 0.015,
      bellyAdds: 3,
      bellyTickInterval: 1,
      failDmgPctMaxHp: 0.3,
      spitStagger: 3,
      spitDamageTaken: 0.25,
      immunityAfter: 20,
    },
    refs: { attack: 'verschlingen', enemy: 'vw_buchkaefer', arenaTag: 'belly', weakPointVfx: 'aura_soul_throat' },
  },
  {
    // "Der Name": mandatory co-op mechanic — syllable plates ME + REK, then THO + LEN.
    mechanic: 'vw_name_syllables',
    boss: 'boss_sandverschlinger',
    phases: [2, 3],
    params: {
      interval: 40,
      firstDelay: 15,
      glow: 14,
      soloGlow: 22,
      hold: 1,
      stun: 6,
      damageTaken: 0.5,
      wrongLock: 8,
      soloEcho: 20,
      ngBlurred: 1,
    },
    refs: {
      anchorTag: 'syl',
      interactable: 'plate',
      syllables: 'ME,REK,THO,LEN,SAH,REM',
      order: 'ME+REK,THO+LEN',
      wrongAttack: 'vergessen',
      afterAttack: 'sturm',
      music: 'music_boss_sandverschlinger_name',
    },
  },
  {
    // Phase III: the arena becomes a vortex around the maw; memory islands are safe ground.
    mechanic: 'vw_maelstrom',
    boss: 'boss_sandverschlinger',
    phases: [3],
    params: {
      pull: 2.2,
      activeIslands: 3,
      islandRadius: 3.5,
      swapInterval: 20,
      swapAnnounce: 3,
      coreRadius: 3.6,
      coreDmgPctMaxHp: 0.08,
      sandedEvery: 2,
    },
    refs: { anchorTag: 'island', coreTag: 'center', vfx: 'aura_sand_maelstrom' },
  },
];

/** BossPhaseDef.mechanicParams of a phase (1-based): mechanic id → numbers. */
export function vwMechanicParams(boss: string, phase: number): Record<string, Record<string, number>> {
  const out: Record<string, Record<string, number>> = {};
  for (const m of VW_BOSS_MECHANICS) if (m.boss === boss && m.phases.includes(phase)) out[m.mechanic] = m.params;
  return out;
}
