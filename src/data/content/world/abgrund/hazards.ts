/**
 * Der Abgrund — environment hazards (REGION_BRIEFS §6.2). "Here the rules of the world apply only by half."
 * Fall damage is a fraction of the victim's max hp so it stays fair at every enemy level.
 * Script rules and every param: docs/regions/abgrund.md → Engine-Anforderungen (d).
 */
import type { HazardDef } from '../../../types';

export const AB_HAZARDS: HazardDef[] = [
  {
    id: 'hz_distortion',
    name: 'Raumverzerrung',
    desc: 'Eine Blase, in der die Zeit anders läuft: Einheiten, Geschosse und Abklingzeiten sind darin 50 % langsamer (violette Kante) oder 30 % schneller (goldene Kante). Gilt für euch wie für eure Gegner.',
    script: 'ab_distortion',
    // HazardInst.phase selects the mode per instance: 0 = slow bubble, 1 = fast bubble. HazardInst.r = bubble radius (3–5 m).
    params: { slowFactor: 0.5, fastFactor: 1.3, radiusMin: 3, radiusMax: 5, blendTime: 0.4, affectsProjectiles: 1, affectsCooldowns: 1, affectsStatusTimers: 0 },
    visual: 'hz_distortion',
    affectsEnemies: true,
  },
  {
    id: 'hz_gravity_shift',
    name: 'Schwerewechsel',
    desc: 'Alle 18 bis 25 Sekunden zeigt ein Pfeil am Boden drei Sekunden lang, wohin „unten“ gleich liegt. Dann zieht es sechs Sekunden lang alles in diese Richtung – auch über die Leerenkante.',
    script: 'ab_gravity_shift',
    params: { intervalMin: 18, intervalMax: 25, firstDelay: 10, warn: 3, duration: 6, pullSpeed: 2.5, directions: 8, towardEdgeBias: 0.6, affectsProjectiles: 0, flyingFactor: 0.5, bossFactor: 0, pylonSuppress: 10 },
    visual: 'hz_gravity_shift',
    affectsEnemies: true,
  },
  {
    id: 'hz_teleport_field',
    name: 'Teleportfeld',
    desc: 'Gepaarte Rissfelder mit gleicher Glyphe: Wer eines betritt, steht im anderen. Danach ist das Paar anderthalb Sekunden für diese Einheit gesperrt. Gegner benutzen die Felder auch.',
    script: 'teleporter',
    // Two instances sharing the same integer HazardInst.phase (glyph index 0..5) form a pair. HazardInst.r = field radius.
    params: { radius: 1.2, lockout: 1.5, exitOffset: 0.4, keepFacing: 1, enemiesUse: 1, enemyUseChance: 0.5, projectiles: 0, glyphs: 6 },
    visual: 'hz_teleport_field',
    affectsEnemies: true,
  },
  {
    id: 'hz_shifting_arena',
    name: 'Wechselnder Boden',
    desc: 'Bodensegmente bekommen eine magentafarbene Kontur, verblassen nach zwei Sekunden und kehren nach sechs bis zehn Sekunden zurück. Wer darauf stehen bleibt, stürzt.',
    script: 'ab_shifting_floor',
    // Each instance is one segment (rect). offTile = Tile.Pit (2); falling uses the hz_void_edge rule.
    params: { warn: 2, offMin: 6, offMax: 10, onMin: 9, onMax: 15, offTile: 2, maxOffPct: 0.3, neverUnderInteractables: 1, returnWarn: 1 },
    dtype: 'shadow',
    visual: 'hz_shifting_arena',
    affectsEnemies: true,
  },
  {
    id: 'hz_void_edge',
    name: 'Leerenkante',
    desc: 'Hier endet der Boden ohne Wand. Laufen kann man nicht hinaus – aber Rückstoß, Sog und Schwerewechsel tragen über die Kante. Ein Sturz kostet 15 % der Lebenspunkte und setzt zurück; die meisten Gegner kommen nicht wieder.',
    script: 'ab_void_edge',
    params: { fallDamagePct: 0.15, respawnDelay: 0.8, respawnInvuln: 1.5, forcedOnly: 1, enemyFallKills: 1, eliteFallDamagePct: 0.35, bossImmune: 1, flyingImmune: 1, edgeGlowWidth: 0.15 },
    dtype: 'shadow',
    visual: 'hz_void_edge',
    affectsEnemies: true,
  },
  {
    id: 'hz_echo_zone',
    name: 'Echozone',
    desc: 'Unter einer Echoglocke wiederholt sich jeder Angriff, der hier ausgelöst wird, anderthalb Sekunden später als Echo mit halbem Schaden – eurer wie der eurer Gegner.',
    script: 'ab_echo_zone',
    params: { echoDelay: 1.5, echoDmgPct: 0.5, affectsPlayers: 1, echoesStatus: 0, echoOfEcho: 0, maxEchoesPerUnitPerSec: 3, radiusMin: 3.5, radiusMax: 5 },
    visual: 'hz_echo_zone',
    affectsEnemies: true,
  },
];
