/**
 * Das versunkene Königreich (vr) — region-flavoured run boons (shrines / events of the region), the projectile and
 * zone they use, and the two region expedition modifiers.
 *
 * Boon themes: water + lightning (wet → conduct), bells, court etiquette, the two sluice wheels (co-op).
 * Tag mods only touch base fields every ability has (`cooldown`, `range`, `recover`).
 */
import type { BoonDef, ExpeditionModifierDef, ProjectileDef, ZoneDef } from '../../../types';

export const VR_BOON_PROJECTILES: ProjectileDef[] = [
  { id: 'vr_boon_glass_shard', speed: 18, radius: 0.22, lifetime: 0.8, pierce: 1, visual: 'shard_holy', tags: ['ranged', 'projectile', 'holy'] },
];

export const VR_BOON_ZONES: ZoneDef[] = [
  {
    id: 'vr_boon_tide_pool',
    name: 'Gezeitenlache',
    shape: 'circle',
    radius: 2.5,
    duration: 3,
    tickInterval: 0.5,
    enemyTick: [
      { op: 'status', status: 'wet', target: 'target' },
      { op: 'status', status: 'slow', duration: 1, target: 'target' },
    ],
    tags: ['water'],
    visual: 'pool_water',
  },
];

export const VR_BOONS: BoonDef[] = [
  {
    id: 'boon_vr_gezeitenlauf',
    name: 'Gezeitenlauf',
    desc: 'Euer Ausweichschritt hinterlässt eine Gezeitenlache (3 s), die Gegner durchnässt und verlangsamt. Ausweichen lädt 10 % schneller auf.',
    icon: 'wave:frost',
    rarity: 'uncommon',
    bundle: {
      stats: [{ stat: 'dashCdr', op: 'add', value: 0.1 }],
      triggers: [
        {
          id: 'boon_vr_gezeitenlauf_pool',
          on: 'onDash',
          icd: 1,
          effects: [{ op: 'zone', zone: 'vr_boon_tide_pool', at: 'self', duration: 3, radius: 2.5 }],
        },
      ],
    },
    maxStacks: 1,
    tags: ['water', 'dash', 'control'],
    duoWith: 'boon_vr_leitfaehig',
  },
  {
    id: 'boon_vr_leitfaehig',
    name: 'Leitfähige Klingen',
    desc: 'Treffer gegen durchnässte Gegner lösen einen Blitz aus (50 % Angriffsschaden), der auf bis zu zwei weitere Ziele überspringt – höchstens alle 1,2 s. +10 % Blitzschaden.',
    icon: 'chain_lightning:lightning',
    rarity: 'rare',
    bundle: {
      stats: [{ stat: 'dmg_lightning', op: 'inc', value: 0.1 }],
      triggers: [
        {
          id: 'boon_vr_leitfaehig_arc',
          on: 'onHit',
          cond: { targetStatus: 'wet' },
          icd: 1.2,
          effects: [{ op: 'damage', coeff: 0.5, dtype: 'lightning', target: 'target', chains: 2, tags: ['lightning'], canCrit: false, vfx: 'chain_lightning' }],
        },
      ],
    },
    maxStacks: 2,
    tags: ['lightning', 'water'],
    duoWith: 'boon_vr_gezeitenlauf',
  },
  {
    id: 'boon_vr_sonnenglaslinse',
    name: 'Sonnenglaslinse',
    desc: 'Geschosse fliegen 20 % weiter. Kritische Treffer mit Geschossen splittern: Zwei Glassplitter fliegen auf nahe Gegner (je 35 % Angriffsschaden, heilig) – höchstens einmal pro Sekunde.',
    icon: 'lens:gold',
    rarity: 'rare',
    bundle: {
      abilityMods: [{ ability: 'tag:projectile', param: 'range', op: 'inc', value: 0.2 }],
      triggers: [
        {
          id: 'boon_vr_sonnenglaslinse_splinter',
          on: 'onCrit',
          cond: { abilityTag: 'projectile' },
          icd: 1,
          effects: [{ op: 'projectile', proj: 'vr_boon_glass_shard', count: 2, spreadDeg: 40, coeff: 0.35, dtype: 'holy', aim: 'nearest', tags: ['projectile', 'holy'] }],
        },
      ],
    },
    maxStacks: 1,
    tags: ['projectile', 'holy', 'crit'],
  },
  {
    id: 'boon_vr_muschelpanzer',
    name: 'Muschelpanzer',
    desc: 'Zu Beginn jedes Raums erhaltet ihr einen Schild in Höhe von 12 % eurer maximalen Lebenspunkte (20 s). Bricht er, stößt er Gegner im Umkreis von 4 m zurück und durchnässt sie. +15 Rüstung.',
    icon: 'shield:frost',
    rarity: 'uncommon',
    bundle: {
      stats: [{ stat: 'armor', op: 'add', value: 15 }],
      triggers: [
        {
          id: 'boon_vr_muschelpanzer_shell',
          on: 'onRoomStart',
          effects: [{ op: 'shield', pctMaxHp: 0.12, duration: 20, target: 'self' }],
        },
        {
          id: 'boon_vr_muschelpanzer_break',
          on: 'onShieldBreak',
          icd: 4,
          effects: [
            { op: 'knockback', force: 5, target: 'aoeSelf', radius: 4 },
            { op: 'status', status: 'wet', target: 'aoeSelf', radius: 4 },
            { op: 'vfx', fx: 'burst_water', at: 'self', scale: 1.4 },
          ],
        },
      ],
    },
    maxStacks: 2,
    tags: ['shield', 'water', 'defense'],
  },
  {
    id: 'boon_vr_glockenschlag',
    name: 'Glockenschlag von Tiefenhall',
    desc: 'Jede vierte Fähigkeit läutet die Glocke: 120 % Angriffsschaden an allen Gegnern im Umkreis von 5 m und 0,6 s Betäubung. Flächenfähigkeiten laden 8 % schneller auf.',
    icon: 'bell:gold',
    rarity: 'epic',
    bundle: {
      abilityMods: [{ ability: 'tag:aoe', param: 'cooldown', op: 'inc', value: -0.08 }],
      triggers: [
        {
          id: 'boon_vr_glockenschlag_toll',
          on: 'onCast',
          cond: { everyNth: 4 },
          effects: [
            { op: 'damage', coeff: 1.2, dtype: 'physical', target: 'aoeSelf', radius: 5, tags: ['aoe'], vfx: 'nova_physical_bell' },
            { op: 'status', status: 'stun', duration: 0.6, target: 'aoeSelf', radius: 5 },
          ],
        },
      ],
    },
    maxStacks: 1,
    tags: ['bell', 'aoe', 'control'],
  },
  {
    id: 'boon_vr_zwei_raeder',
    name: 'Zwei Räder',
    desc: 'Trefft ihr mit einer Fähigkeit, während euer Partner höchstens 8 m entfernt ist, erhaltet ihr beide 5 s lang +6 % Schaden (bis zu 3 Stapel). Jede Synergie bringt zusätzlich 5 Seelenenergie.',
    icon: 'handshake:soul',
    rarity: 'rare',
    bundle: {
      triggers: [
        {
          id: 'boon_vr_zwei_raeder_turn',
          on: 'onSkillHit',
          cond: { partnerWithin: 8 },
          icd: 1,
          effects: [
            {
              op: 'buff',
              id: 'boon_vr_zwei_raeder',
              name: 'Zwei Räder',
              stats: [{ stat: 'power', op: 'inc', value: 0.06 }],
              duration: 5,
              maxStacks: 3,
              target: 'allies',
              icon: 'handshake:soul',
            },
          ],
        },
        { id: 'boon_vr_zwei_raeder_soul', on: 'onSynergy', effects: [{ op: 'soulEnergy', amount: 5 }] },
      ],
    },
    maxStacks: 1,
    tags: ['coop', 'soul'],
    needsPartner: true,
  },
  {
    id: 'boon_vr_hofetikette',
    name: 'Hofetikette',
    desc: 'Weicht ihr einem Angriff aus, erhaltet ihr 4 s lang +20 % kritische Trefferchance. Grundangriffe erholen sich 10 % schneller.',
    icon: 'footsteps:gold',
    rarity: 'uncommon',
    bundle: {
      abilityMods: [{ ability: 'slot:basic', param: 'recover', op: 'inc', value: -0.1 }],
      triggers: [
        {
          id: 'boon_vr_hofetikette_knicks',
          on: 'onDodge',
          effects: [
            {
              op: 'buff',
              id: 'boon_vr_hofetikette',
              name: 'Hofetikette',
              stats: [{ stat: 'critChance', op: 'add', value: 0.2 }],
              duration: 4,
              target: 'self',
              icon: 'footsteps:gold',
            },
          ],
        },
      ],
    },
    maxStacks: 1,
    tags: ['crit', 'dodge'],
  },
  {
    id: 'boon_vr_krone_des_guetigen',
    name: 'Krone des Gütigen',
    desc: 'Fallt ihr unter 35 % Lebenspunkte, seid ihr 2 s unverwundbar und beide erhalten einen Schild von 20 % der maximalen Lebenspunkte (einmal alle 60 s). Wird euer Partner kampfunfähig, füllt sich eure ultimative Fähigkeit um 50 %.',
    icon: 'crown:gold',
    rarity: 'legendary',
    bundle: {
      stats: [{ stat: 'ultCharge', op: 'inc', value: 0.1 }],
      triggers: [
        {
          id: 'boon_vr_krone_schutz',
          on: 'onLowHp',
          cond: { hpBelow: 0.35 },
          icd: 60,
          effects: [
            { op: 'status', status: 'invulnerable', duration: 2, target: 'self' },
            { op: 'shield', pctMaxHp: 0.2, duration: 8, target: 'allies' },
            { op: 'vfx', fx: 'shield_holy', at: 'self', scale: 1.5 },
          ],
        },
        { id: 'boon_vr_krone_wacht', on: 'onAllyDowned', effects: [{ op: 'ultCharge', amount: 50, target: 'self' }] },
      ],
    },
    maxStacks: 1,
    tags: ['coop', 'defense', 'ultimate'],
  },
];

export const VR_MODIFIERS: ExpeditionModifierDef[] = [
  {
    id: 'mod_vr_springflut',
    name: 'Springflut',
    desc: 'Die Schleusen stehen offen: Jeder Kampfraum flutet in kurzen Zyklen, das Hochwasser hält länger an und zusätzliche Strömungen ziehen durch die Räume. Gegner sind 10 % schneller.',
    icon: 'wave:frost',
    risk: 0.2,
    enemySpeedMul: 1.1,
    script: 'vr_mod_spring_tide',
    params: { forceFlood: 1, floodPeriodMul: 0.6, highTimeMul: 1.5, extraCurrentLanes: 1 },
  },
  {
    id: 'mod_vr_blanke_leitungen',
    name: 'Blanke Leitungen',
    desc: 'Die Sonnenglas-Leitungen liegen frei: Becken laden sich häufiger auf, und jeder vierte Gegner entlädt sich beim Tod. Gegner verlieren ihre Blitzanfälligkeit.',
    icon: 'bolt:lightning',
    risk: 0.25,
    enemyStats: [{ stat: 'res_lightning', op: 'add', value: 0.25 }],
    script: 'vr_mod_live_wires',
    params: { pulsePeriodMul: 0.6, extraBasins: 1, deathDischargeChance: 0.25, deathDischargeRadius: 2.5, deathDischargeDelay: 0.8, deathDischargeCoeff: 0.8 },
  },
];
