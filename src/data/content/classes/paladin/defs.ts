/**
 * Projectiles, zones and summons owned by the paladin's abilities and talents.
 *
 * Id conventions the ability scripts rely on:
 *  - script 'projectile' / custom scripts that fire the ability's main projectile use `<abilityId>_proj`;
 *  - script 'zone' / custom scripts that place the ability's main zone use `<abilityId>_zone`;
 *  - numbers in the zone tick effects below are DEFAULTS: when a zone is spawned by an ability, the script
 *    overrides them from the ability's (modified) params — see docs/classes/paladin.md, "Engine-Anforderungen".
 */
import type { ProjectileDef, SummonDef, ZoneDef } from '../../../types';

export const PALADIN_PROJECTILES: ProjectileDef[] = [
  {
    // Lichtlanze: fast, wide, pierces everything, stops at walls. Range = speed * lifetime = 14.4 m.
    id: 'pa_lichtlanze_proj',
    speed: 32,
    radius: 0.5,
    lifetime: 0.45,
    pierce: -1,
    hitsWalls: true,
    visual: 'spear_holy',
    tags: ['holy', 'holy_lance'],
  },
  {
    // Sonnenspeer (mod): heavy spear, detonates at the first enemy, a wall or the end of its path (script).
    id: 'pa_lichtlanze_sonnenspeer',
    speed: 28,
    radius: 0.6,
    lifetime: 0.5,
    pierce: 0,
    hitsWalls: true,
    visual: 'spear_holy_big',
    tags: ['holy', 'holy_lance'],
  },
  {
    // Prismenlanze (mod): small split lances spawned behind the first target. Range 9.1 m.
    id: 'pa_lichtlanze_splitter',
    speed: 26,
    radius: 0.3,
    lifetime: 0.35,
    pierce: 1,
    hitsWalls: true,
    visual: 'spear_holy_small',
    tags: ['holy'],
  },
  // Gewitterlanze (class tree): the same three lances as lightning.
  {
    id: 'pa_gewitterlanze_proj',
    speed: 32,
    radius: 0.5,
    lifetime: 0.45,
    pierce: -1,
    hitsWalls: true,
    visual: 'spear_lightning',
    tags: ['lightning', 'holy_lance'],
  },
  {
    id: 'pa_gewitterlanze_sonnenspeer',
    speed: 28,
    radius: 0.6,
    lifetime: 0.5,
    pierce: 0,
    hitsWalls: true,
    visual: 'spear_lightning_big',
    tags: ['lightning', 'holy_lance'],
  },
  {
    id: 'pa_gewitterlanze_splitter',
    speed: 26,
    radius: 0.3,
    lifetime: 0.35,
    pierce: 1,
    hitsWalls: true,
    visual: 'spear_lightning_small',
    tags: ['lightning'],
  },
  {
    // Schildwurf: bounces between enemies, then flies back to the paladin (steered by the script).
    id: 'pa_schildwurf_proj',
    speed: 20,
    radius: 0.55,
    lifetime: 1.6,
    pierce: -1,
    returns: true,
    hitsWalls: true,
    visual: 'blade_holy_shield',
    tags: ['holy', 'shield'],
  },
  {
    // Schild des Richters (talent): pierces in a straight line and returns, hitting again.
    id: 'pa_schildwurf_richter',
    speed: 22,
    radius: 0.75,
    lifetime: 0.55,
    pierce: -1,
    returns: true,
    hitsWalls: true,
    visual: 'blade_holy_big',
    tags: ['holy', 'shield'],
  },
  {
    // Richthammer (Vergeltungsschlag mod): spinning hammer of light, pierces and returns. Range 12 m.
    id: 'pa_richthammer_proj',
    speed: 20,
    radius: 0.6,
    lifetime: 0.6,
    pierce: -1,
    returns: true,
    hitsWalls: true,
    visual: 'blade_holy_hammer',
    tags: ['holy', 'hammer'],
  },
  {
    // Lichtfunke: small homing spark fired by talent triggers.
    id: 'pa_lichtfunke',
    speed: 15,
    radius: 0.25,
    lifetime: 1.8,
    pierce: 0,
    homing: 8,
    visual: 'bolt_holy_small',
    tags: ['holy'],
  },
];

/** Weihe: the paladin's heal circle. Tag 'heal_circle' is the zone half of the Lichtlanze synergy. */
const WEIHE: ZoneDef = {
  id: 'pa_weihe_zone',
  name: 'Weihe',
  shape: 'circle',
  radius: 4,
  duration: 8,
  tickInterval: 1,
  allyTick: [{ op: 'heal', pctMaxHp: 0.025, target: 'target', vfx: 'heal_holy_small' }],
  enemyTick: [{ op: 'damage', coeff: 0.3, dtype: 'holy', target: 'target', tags: ['holy', 'aoe', 'dot'], canCrit: false }],
  tags: ['heal_circle', 'holy'],
  visual: 'circle_holy',
};

export const PALADIN_ZONES: ZoneDef[] = [
  WEIHE,
  // talent forms: same zone, other look (their extra effects run in the ability script)
  { ...WEIHE, id: 'pa_weihe_sonnenfeuer_zone', name: 'Sonnenfeuer', visual: 'circle_holy_fire' },
  { ...WEIHE, id: 'pa_weihe_zuflucht_zone', name: 'Zuflucht', visual: 'circle_holy_sanctuary' },
  {
    // Geweihter Boden: small short-lived heal circle left behind by talents and ability variants.
    id: 'pa_geweihter_boden',
    name: 'Geweihter Boden',
    shape: 'circle',
    radius: 2.5,
    duration: 4,
    tickInterval: 1,
    allyTick: [{ op: 'heal', pctMaxHp: 0.012, target: 'target', vfx: 'heal_holy_small' }],
    enemyTick: [{ op: 'damage', coeff: 0.18, dtype: 'holy', target: 'target', tags: ['holy', 'aoe', 'dot'], canCrit: false }],
    tags: ['heal_circle', 'holy'],
    visual: 'circle_holy_small',
  },
  {
    // Göttlicher Schutz: stationary dome. The buff is refreshed every tick and drops 0.5 s after leaving.
    // Shattering hostile projectiles at the rim: guard step of the class script.
    id: 'pa_goettlicher_schutz_zone',
    name: 'Göttlicher Schutz',
    shape: 'circle',
    radius: 6,
    duration: 6,
    tickInterval: 0.25,
    allyTick: [
      {
        op: 'buff',
        id: 'pa_goettlicher_schutz',
        name: 'Göttlicher Schutz',
        stats: [{ stat: 'damageTaken', op: 'more', value: -0.6 }],
        duration: 0.5,
        target: 'target',
        icon: 'barrier:holy',
      },
      { op: 'status', status: 'unstoppable', duration: 0.5, target: 'target' },
    ],
    tags: ['sanctuary', 'shield', 'holy'],
    visual: 'aura_holy_dome',
  },
];

export const PALADIN_SUMMONS: SummonDef[] = [
  {
    // Lichtwächter: taunting guardian of light. Behaviour (three forms): src/sim/scripts/paladin/guardian.ts.
    id: 'summon_lichtwaechter',
    name: 'Lichtwächter',
    model: 'summon_lichtwaechter',
    scale: 1.15,
    radius: 0.6,
    hpPct: 0.7,
    damageCoeff: 0.55,
    speed: 4.6,
    duration: 14,
    cap: 1,
    ai: 'tank',
    attack: { range: 2.2, cooldown: 1.5, windup: 0.4, dtype: 'holy', radius: 2 },
    tags: ['holy', 'guardian', 'shield'],
    taunt: true,
    onDeath: [
      { op: 'damage', coeff: 0.8, dtype: 'holy', target: 'aoeSelf', radius: 3, tags: ['holy', 'aoe'], vfx: 'nova_holy' },
      { op: 'shield', pctMaxHp: 0.05, duration: 4, target: 'allies' },
    ],
  },
];
