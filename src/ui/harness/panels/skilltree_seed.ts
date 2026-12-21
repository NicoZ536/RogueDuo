/**
 * HARNESS / TESTS ONLY — seeds a rich profile for the skill-tree panel through the real '@/meta' functions:
 * the inventory harness profile (several characters, 60+ items, materials, quests, lore, hub levels) plus
 * soul rank / pact XP, character / co-op points, spent points in every tree type, an exclusive choice and two
 * saved builds.
 */
import { DB } from '@/data/registry';
import { addXp, allocate, applyReward, poolPoints, storeBuild, treeView, treesOfPool } from '@/meta';
import type { Profile } from '@/save/schema';
import type { ClassId } from '@/shared/ids';
import { Rng } from '@/shared/rng';
import { seedInventoryProfile } from './inventorySeed';

/** Allocate up to `n` ranks in a tree, always picking the first currently available node. */
export function spendInTree(p: Profile, treeId: string, n: number, skip: (nodeId: string) => boolean = () => false): number {
  let done = 0;
  for (let i = 0; i < n; i++) {
    const next = treeView(p, treeId).find((v) => v.state === 'available' && !skip(v.node.id));
    if (!next || !allocate(p, treeId, next.node.id).ok) break;
    done++;
  }
  return done;
}

/** Allocate the first member of the first exclusive group that can be chosen in the tree (or null). */
export function chooseExclusive(p: Profile, treeId: string): string | null {
  for (const v of treeView(p, treeId)) {
    if (!v.node.exclusiveGroup || v.state !== 'available') continue;
    if (allocate(p, treeId, v.node.id).ok) return v.node.id;
  }
  return null;
}

export interface SkilltreeSeed {
  main: ClassId | null;
}

/** First registered class whose class tree and all spec trees exist (some classes only ship a mods tree yet). */
export function completeClassId(): ClassId | undefined {
  return DB.classes.all().find((c) => DB.talentTrees.has(c.classTree) && c.specs.every((s) => DB.talentTrees.has(s.tree)))?.id;
}

export function seedSkilltreeProfile(p: Profile, opts: { classId?: ClassId; light?: boolean } = {}): SkilltreeSeed {
  const wanted = opts.classId ?? completeClassId();
  const main = seedInventoryProfile(p, wanted ? { classId: wanted } : {});
  if (!main) return { main };
  const rng = new Rng(20261221);
  // soul rank, pact level, bonus points, enough shards for a few legacy unlocks
  addXp(p, 60000, { classId: main, coop: true });
  applyReward(p, { soulShards: 900, talentPoints: 9, characterPoints: 3, coopPoints: 2, gold: 4000 }, rng, { classId: main, coop: true });

  if (opts.light) return { main };

  // class trees: deeper investment in the class tree + first spec, exclusive choice in the spec where possible
  const cls = DB.classes.get(main);
  const spec = cls.specs[0]?.tree;
  if (DB.talentTrees.has(cls.classTree)) spendInTree(p, cls.classTree, 6);
  // an older, lighter variant: only the class tree
  storeBuild(p, main, 'Nur Klassenbaum');
  if (spec && DB.talentTrees.has(spec)) {
    spendInTree(p, spec, 5, (id) => !!DB.talentTrees.find(spec)?.nodes.find((n) => n.id === id)?.exclusiveGroup);
    chooseExclusive(p, spec) ?? chooseExclusive(p, cls.classTree);
  }
  if (DB.talentTrees.has(cls.modsTree)) spendInTree(p, cls.modsTree, 2);

  // account-wide trees
  for (const tree of treesOfPool('character')) spendInTree(p, tree.id, Math.min(6, poolPoints(p, 'character').free));
  for (const tree of treesOfPool('permanent')) spendInTree(p, tree.id, 2);
  for (const tree of treesOfPool('coop')) {
    spendInTree(p, tree.id, 3);
    chooseExclusive(p, tree.id);
  }

  // the current build
  storeBuild(p, main, 'Hauptbuild');
  return { main };
}
