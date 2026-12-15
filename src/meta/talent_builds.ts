/**
 * Saved builds: talents of the class trees plus the skill loadout, for quick switching in the hub.
 * Switching costs 25 gold per talent point that has to be taken back (the respec rate); unchanged points are
 * free, so re-applying the active build costs nothing.
 */
import type { ClassId } from '../shared/ids';
import { ECONOMY } from '../data/content/items/economy';
import { FEATURE } from '../data/content/hub/config';
import type { Profile } from '../save/schema';
import { featureLevel } from './features';
import { fail, ok } from './result';
import type { Result } from './result';
import { RESPEC_GOLD_PER_POINT, classTrees, invalidNode, nodeCost, sanitizeLoadout } from './talents';

export const MAX_BUILD_NAME = 24;

/** Saved-build slots per character (base 2, raised by the Trainingshalle). */
export function buildSlots(profile: Profile): number {
  return Math.max(ECONOMY.buildSlots, featureLevel(profile.campaign, FEATURE.TRAIN_BUILDS, ECONOMY.buildSlots));
}

/** Store the current class talents + loadout as a build. `index` overwrites an existing slot. */
export function storeBuild(profile: Profile, classId: ClassId, name: string, index?: number): Result<{ index: number }> {
  const ch = profile.characters[classId];
  if (!ch) return fail('Für diese Klasse gibt es noch keinen Charakter.');
  const slots = buildSlots(profile);
  const at = index ?? ch.builds.length;
  if (at < 0 || at >= slots || at > ch.builds.length) return fail(`Alle ${slots} Build-Plätze sind belegt.`);
  const clean = name.trim().slice(0, MAX_BUILD_NAME) || `Build ${at + 1}`;
  ch.builds[at] = { name: clean, talents: { ...ch.talents }, skills: [ch.skills[0], ch.skills[1], ch.skills[2]], ultimate: ch.ultimate };
  return ok({ index: at });
}

export function deleteBuild(profile: Profile, classId: ClassId, index: number): Result {
  const ch = profile.characters[classId];
  if (!ch || !ch.builds[index]) return fail('Diesen Build gibt es nicht.');
  ch.builds.splice(index, 1);
  return ok();
}

/** Gold a build switch costs: 25 per talent point that has to be taken back (unchanged points are free). */
export function applyBuildCost(profile: Profile, classId: ClassId, index: number): number {
  const ch = profile.characters[classId];
  const build = ch?.builds[index];
  if (!ch || !build) return 0;
  let removed = 0;
  for (const tree of classTrees(classId)) {
    for (const node of tree.nodes) {
      const cur = ch.talents[node.id] ?? 0;
      const next = Math.min(node.maxRank, build.talents[node.id] ?? 0);
      if (cur > next) removed += (cur - next) * nodeCost(node);
    }
  }
  return removed * RESPEC_GOLD_PER_POINT;
}

/**
 * Switch to a saved build. Unknown nodes are ignored; the build must still be consistent and affordable with
 * the character's current points, otherwise it is refused.
 */
export function applyBuild(profile: Profile, classId: ClassId, index: number): Result<{ gold: number }> {
  const ch = profile.characters[classId];
  const build = ch?.builds[index];
  if (!ch || !build) return fail('Diesen Build gibt es nicht.');
  const trees = classTrees(classId);
  const next: Record<string, number> = {};
  let spent = 0;
  for (const tree of trees) {
    for (const node of tree.nodes) {
      const rank = Math.min(node.maxRank, Math.floor(build.talents[node.id] ?? 0));
      if (rank > 0) {
        next[node.id] = rank;
        spent += rank * nodeCost(node);
      }
    }
    if (invalidNode(tree, next)) return fail('Dieser Build passt nicht mehr zu den aktuellen Talentbäumen.');
    for (const node of tree.nodes) {
      if (next[node.id] && node.requiredLevel && ch.level < node.requiredLevel) return fail('Dieser Build passt nicht mehr zu den aktuellen Talentbäumen.');
    }
  }
  const total = Math.max(0, ch.level - 1 + ch.bonusTalentPoints);
  if (spent > total) return fail(`Dieser Build benötigt ${spent} Talentpunkte, verfügbar sind ${total}.`);
  const gold = applyBuildCost(profile, classId, index);
  if (profile.gold < gold) return fail(`Nicht genug Gold (benötigt: ${gold}).`);
  profile.gold -= gold;
  ch.talents = next;
  ch.skills = [build.skills[0], build.skills[1], build.skills[2]];
  ch.ultimate = build.ultimate;
  sanitizeLoadout(profile, classId);
  return ok({ gold });
}
