/**
 * Aschelande — environment hazards (REGION_BRIEFS §2.2). Script rules and param meanings:
 * docs/regions/aschelande.md, "Engine-Anforderungen (d)".
 *
 * Damage params (`dmg`, `enterDmg`, `fallDmg`) are multipliers of the hazard base damage (= damage stat 10 of a
 * threat-1 enemy, scaled with the expedition's enemy level and difficulty like every enemy damage value).
 * `enemyPctMaxHp` is what enemies lose per hit instead (fraction of their max hp; bosses take 1/10).
 */
import type { HazardDef } from '../../../types';

export const AL_HAZARDS: HazardDef[] = [
  {
    id: 'hz_lava',
    name: 'Lava',
    desc: 'Flüssiges Gestein. Wer hineintritt, verbrennt sofort und danach jede halbe Sekunde – auch Gegner, sofern sie nicht feuerfest sind.',
    script: 'periodic_zone',
    params: { enterDmg: 0.9, dmg: 0.45, tick: 0.5, statusDuration: 3, statusChance: 1, enemyPctMaxHp: 0.06, tileBound: 1, respectFireproof: 1 },
    dtype: 'fire',
    status: 'burn',
    visual: 'pool_lava',
    affectsEnemies: true,
  },
  {
    id: 'hz_geyser',
    name: 'Glutgeysir',
    desc: 'Ein Riss im Boden, der alle paar Sekunden ausbricht. Der Kreis kündigt den Ausbruch an; er schleudert hoch, was darauf steht – Freund wie Feind.',
    script: 'eruption',
    params: { period: 3.5, warn: 1.2, active: 0.4, radius: 2.2, dmg: 1.6, statusDuration: 0.6, statusChance: 1, knockup: 0.5, enemyPctMaxHp: 0.08 },
    dtype: 'fire',
    status: 'stun',
    visual: 'hz_geyser',
    affectsEnemies: true,
  },
  {
    id: 'hz_collapsing_bridge',
    name: 'Brechende Brücke',
    desc: 'Basaltplatten über der Lava. Sie reißen kurz nach dem Betreten und stürzen ein; erst nach einer Weile erkaltet neuer Stein. Wer nicht gemeinsam geht, steht getrennt.',
    script: 'collapse',
    params: { delay: 1.5, respawn: 8, respawnWarn: 1, segment: 2, fallDmg: 0.9, statusDuration: 3, resetToSafe: 1, resetInvuln: 1, heavyInstant: 1 },
    dtype: 'fire',
    status: 'burn',
    visual: 'hz_collapsing_bridge',
    affectsEnemies: true,
  },
  {
    id: 'hz_fire_field',
    name: 'Feuerfeld',
    desc: 'Brennende Asche, die sich langsam von Glutnestern ausbreitet. Feuerangriffe entzünden sie neu, Frost und Nässe löschen sie.',
    script: 'al_fire_spread',
    params: {
      dmg: 0.45,
      tick: 1,
      statusChance: 0.35,
      statusDuration: 3,
      startRadius: 1,
      maxRadius: 5,
      spreadInterval: 4,
      igniteByFire: 1,
      quenchByFrost: 1,
      quenchByWet: 1,
      quenchRadius: 2,
      regrow: 10,
      enemyPctMaxHp: 0.015,
      respectFireproof: 1,
      revealStealth: 1,
    },
    dtype: 'fire',
    status: 'burn',
    visual: 'field_fire',
    affectsEnemies: true,
  },
  {
    id: 'hz_ember_rain',
    name: 'Glutregen',
    desc: 'Mit dem Aschewind fallen glühende Brocken. Kleine Kreise am Boden zeigen, wo der nächste einschlägt.',
    script: 'random_strike',
    params: { interval: 1.6, count: 1, countCoop: 2, radius: 1, warn: 1, dmg: 0.8, nearPlayers: 0.6, nearRadius: 6, statusChance: 0.2, statusDuration: 2, weatherBound: 1 },
    dtype: 'fire',
    status: 'burn',
    visual: 'hz_ember_rain',
    affectsEnemies: false,
  },
];
