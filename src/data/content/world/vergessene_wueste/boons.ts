/**
 * Die vergessene Wüste (vw) — region-flavoured boons (run blessings), the zone one of them drops, and the two
 * region expedition modifiers.
 */
import type { BoonDef, ExpeditionModifierDef, ZoneDef } from '../../../types';

/** Player-owned zones used by the boons below. */
export const VW_BOON_ZONES: ZoneDef[] = [
  {
    id: 'vw_zone_boon_treibsand',
    name: 'Treibsandtritt',
    shape: 'circle',
    radius: 2.5,
    duration: 4,
    tickInterval: 0.5,
    enemyTick: [
      { op: 'status', status: 'slow', duration: 1, target: 'target' },
      { op: 'status', status: 'sanded', stacks: 1, target: 'target' },
    ],
    tags: ['sand'],
    visual: 'pool_sand',
  },
];

export const VW_BOONS: BoonDef[] = [
  {
    id: 'boon_vw_sonnenglas',
    name: 'Sonnenglas-Linse',
    desc: 'Eure Geschosse durchschlagen ein weiteres Ziel. Kritische Geschosstreffer setzen das Ziel in Brand.',
    icon: 'lens:fire',
    rarity: 'rare',
    bundle: {
      abilityMods: [{ ability: 'tag:projectile', param: 'pierce', op: 'add', value: 1 }],
      triggers: [
        {
          id: 'boon_vw_sonnenglas_burn',
          on: 'onCrit',
          cond: { abilityTag: 'projectile' },
          icd: 0.5,
          effects: [{ op: 'status', status: 'burn', duration: 4, target: 'target' }],
        },
      ],
    },
    tags: ['projectile', 'fire'],
  },
  {
    id: 'boon_vw_geliehene_stunde',
    name: 'Geliehene Stunde',
    desc: '+8 % Abklingzeitverringerung. Ein Dash verkürzt alle laufenden Abklingzeiten um 1,5 Sekunden (höchstens alle 8 Sekunden).',
    icon: 'hourglass:arcane',
    rarity: 'epic',
    bundle: {
      stats: [{ stat: 'cdr', op: 'add', value: 0.08 }],
      triggers: [
        {
          id: 'boon_vw_geliehene_stunde_dash',
          on: 'onDash',
          icd: 8,
          effects: [
            { op: 'cooldown', seconds: 1.5 },
            { op: 'vfx', fx: 'cast_arcane_hourglass', at: 'self' },
          ],
        },
      ],
    },
    tags: ['cooldown', 'dash'],
  },
  {
    id: 'boon_vw_treibsandtritt',
    name: 'Treibsandtritt',
    desc: 'Euer Dash hinterlässt vier Sekunden lang Treibsand (Radius 2,5 m), der Gegner verlangsamt und mit Sand verkrustet (höchstens alle 5 Sekunden).',
    icon: 'footsteps:gold',
    rarity: 'uncommon',
    bundle: {
      triggers: [
        {
          id: 'boon_vw_treibsandtritt_dash',
          on: 'onDash',
          icd: 5,
          effects: [{ op: 'zone', zone: 'vw_zone_boon_treibsand', at: 'self', duration: 4, radius: 2.5 }],
        },
      ],
    },
    maxStacks: 1,
    tags: ['dash', 'control', 'zone'],
  },
  {
    id: 'boon_vw_skarabaeenpanzer',
    name: 'Skarabäenpanzer',
    desc: '+40 Rüstung. Fallt ihr durch einen Treffer unter 60 % Leben, erhaltet ihr fünf Sekunden lang einen Schild in Höhe von 10 % eurer maximalen Lebenspunkte (höchstens alle 12 Sekunden).',
    icon: 'scale:#3fd0c0',
    rarity: 'uncommon',
    bundle: {
      stats: [{ stat: 'armor', op: 'add', value: 40 }],
      triggers: [
        {
          id: 'boon_vw_skarabaeenpanzer_shield',
          on: 'onDamaged',
          cond: { hpBelow: 0.6 },
          icd: 12,
          effects: [{ op: 'shield', pctMaxHp: 0.1, duration: 5, target: 'self' }],
        },
      ],
    },
    maxStacks: 2,
    tags: ['defense', 'shield'],
  },
  {
    id: 'boon_vw_scherbenlauf',
    name: 'Scherbenlauf',
    desc: 'Euer Dash lädt 10 % schneller nach und schleudert Glasscherben um euch: 60 % Waffenschaden im Umkreis von 2,5 m, Getroffene bluten.',
    icon: 'shard:physical',
    rarity: 'rare',
    bundle: {
      abilityMods: [{ ability: 'slot:dash', param: 'cooldown', op: 'inc', value: -0.1 }],
      triggers: [
        {
          id: 'boon_vw_scherbenlauf_dash',
          on: 'onDash',
          icd: 2,
          effects: [
            { op: 'damage', coeff: 0.6, dtype: 'physical', target: 'aoeSelf', radius: 2.5, tags: ['aoe'], vfx: 'shatter_physical_glass' },
            { op: 'status', status: 'bleed', duration: 4, target: 'aoeSelf', radius: 2.5 },
          ],
        },
      ],
    },
    tags: ['dash', 'bleed', 'aoe'],
  },
  {
    id: 'boon_vw_zwei_kerben',
    name: 'Zwei Kerben',
    desc: 'Tötet ihr einen Gegner, während euer Partner höchstens 8 m entfernt ist, erhaltet ihr 2 Seelenenergie und ihr beide sechs Sekunden lang +4 % Schaden (bis zu fünffach stapelbar).',
    icon: 'duo:soul',
    rarity: 'rare',
    bundle: {
      triggers: [
        {
          id: 'boon_vw_zwei_kerben_kill',
          on: 'onKill',
          cond: { partnerWithin: 8 },
          effects: [
            { op: 'soulEnergy', amount: 2 },
            {
              op: 'buff',
              id: 'boon_vw_zwei_kerben_buff',
              name: 'Zwei Kerben',
              stats: [{ stat: 'power', op: 'add', value: 0.04 }],
              duration: 6,
              maxStacks: 5,
              target: 'allies',
              icon: 'duo:soul',
            },
          ],
        },
      ],
    },
    tags: ['coop', 'soul'],
    needsPartner: true,
    duoWith: 'boon_vw_gleichschritt',
  },
  {
    id: 'boon_vw_gleichschritt',
    name: 'Gleichschritt',
    desc: 'Bewegungsfähigkeiten laden 12 % schneller nach. Dasht ihr, während euer Partner höchstens 10 m entfernt ist, erhält er drei Sekunden lang Eile (höchstens alle 6 Sekunden).',
    icon: 'footsteps:soul',
    rarity: 'rare',
    bundle: {
      abilityMods: [{ ability: 'tag:movement', param: 'cooldown', op: 'inc', value: -0.12 }],
      triggers: [
        {
          id: 'boon_vw_gleichschritt_dash',
          on: 'onDash',
          cond: { partnerWithin: 10 },
          icd: 6,
          effects: [{ op: 'status', status: 'haste', duration: 3, target: 'partner' }],
        },
      ],
    },
    tags: ['coop', 'dash', 'movement'],
    duoWith: 'boon_vw_zwei_kerben',
  },
  {
    id: 'boon_vw_namenlos',
    name: 'Namenlos',
    desc: 'Fallt ihr unter 30 % Leben, vergisst euch die Welt: drei Sekunden Tarnung, bis zu drei Schwächungen werden entfernt (einmal alle 45 Sekunden). Treffer aus der Tarnung verursachen 30 % mehr Schaden.',
    icon: 'mask:arcane',
    rarity: 'epic',
    bundle: {
      triggers: [
        {
          id: 'boon_vw_namenlos_fade',
          on: 'onLowHp',
          cond: { hpBelow: 0.3 },
          icd: 45,
          effects: [
            { op: 'status', status: 'stealth', duration: 3, target: 'self' },
            { op: 'cleanse', target: 'self', count: 3 },
            { op: 'vfx', fx: 'cast_arcane_forget', at: 'self' },
          ],
        },
        {
          id: 'boon_vw_namenlos_strike',
          on: 'onHit',
          cond: { selfStatus: 'stealth' },
          icd: 1,
          effects: [{ op: 'damage', coeff: 0.3, dtype: 'arcane', target: 'target', canCrit: false, vfx: 'hit_arcane' }],
        },
      ],
    },
    maxStacks: 1,
    tags: ['defense', 'stealth'],
  },
];

export const VW_MODIFIERS: ExpeditionModifierDef[] = [
  {
    id: 'mod_vw_ewiger_sturm',
    name: 'Ewiger Sturm',
    desc: 'In jedem Kampfraum ziehen Sandstürme auf, und sie folgen schneller aufeinander. Windschatten ist das Einzige, was zählt.',
    icon: 'tornado:gold',
    risk: 0.2,
    script: 'vw_mod_sandstorm',
    params: { interval: 16, waveDuration: 8, announce: 4, firstDelay: 8 },
  },
  {
    id: 'mod_vw_verwehte_namen',
    name: 'Verwehte Namen',
    desc: 'Zu Beginn jedes Kampfraums ist einer eurer Segen zwanzig Sekunden lang gestrichen. Gegner widerstehen Kontrolleffekten um 20 % besser.',
    icon: 'scroll:arcane',
    risk: 0.25,
    enemyStats: [{ stat: 'ccResist', op: 'add', value: 0.2 }],
    script: 'vw_mod_strike_boons',
    params: { count: 1, duration: 20 },
  },
];
