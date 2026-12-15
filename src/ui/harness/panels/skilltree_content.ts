/**
 * HARNESS / TESTS ONLY — makes sure every class that has talent content on disk is available in the registry.
 *
 * `@/data` registers what the lead's content manifest lists. Class folders that are not in the manifest yet
 * (their index files collide with shared summon ids until the lead integrates them) are added here piece by
 * piece: class def, abilities and the six talent trees — only ids that are still missing, so this stays a no-op
 * once the manifest includes them.
 */
import '@/data';
import { DB, type Registry } from '@/data/registry';
import type { AbilityDef, ClassDef, TalentTreeDef } from '@/data/types';

function addMissing<T extends { id: string }>(reg: Registry<T>, defs: readonly T[]): void {
  for (const d of defs) if (!reg.has(d.id)) reg.add(d);
}

interface ClassPieces {
  cls: ClassDef;
  abilities: AbilityDef[];
  trees: TalentTreeDef[];
}

async function druidin(): Promise<ClassPieces> {
  const [c, a, t1, t2, t3, t4, t5, t6] = await Promise.all([
    import('@/data/content/classes/druidin/class'),
    import('@/data/content/classes/druidin/abilities'),
    import('@/data/content/classes/druidin/trees_class'),
    import('@/data/content/classes/druidin/trees_natur'),
    import('@/data/content/classes/druidin/trees_bestien'),
    import('@/data/content/classes/druidin/trees_heilung'),
    import('@/data/content/classes/druidin/trees_mods'),
    import('@/data/content/classes/druidin/trees_passives'),
  ]);
  return { cls: c.DRUIDIN_CLASS, abilities: a.DRUIDIN_ABILITIES, trees: [t1.DRUIDIN_CLASS_TREE, t2.DRUIDIN_NATUR_TREE, t3.DRUIDIN_BESTIEN_TREE, t4.DRUIDIN_HEILUNG_TREE, t5.DRUIDIN_MODS_TREE, t6.DRUIDIN_PASSIVES_TREE] };
}

async function nekromant(): Promise<ClassPieces> {
  const [c, a, t1, t2, t3, t4, t5, t6] = await Promise.all([
    import('@/data/content/classes/nekromant/class'),
    import('@/data/content/classes/nekromant/abilities'),
    import('@/data/content/classes/nekromant/trees_class'),
    import('@/data/content/classes/nekromant/trees_skelette'),
    import('@/data/content/classes/nekromant/trees_seelen'),
    import('@/data/content/classes/nekromant/trees_flueche'),
    import('@/data/content/classes/nekromant/trees_mods'),
    import('@/data/content/classes/nekromant/trees_passives'),
  ]);
  return { cls: c.NEKROMANT, abilities: a.NE_ABILITIES, trees: [t1.NE_TREE_CLASS, t2.NE_TREE_SKELETTE, t3.NE_TREE_SEELEN, t4.NE_TREE_FLUECHE, t5.NE_TREE_MODS, t6.NE_TREE_PASSIVES] };
}

async function paladin(): Promise<ClassPieces> {
  const [c, a, t1, t2, t3, t4, t5, t6] = await Promise.all([
    import('@/data/content/classes/paladin/class'),
    import('@/data/content/classes/paladin/abilities'),
    import('@/data/content/classes/paladin/trees_class'),
    import('@/data/content/classes/paladin/trees_licht'),
    import('@/data/content/classes/paladin/trees_schutz'),
    import('@/data/content/classes/paladin/trees_vergeltung'),
    import('@/data/content/classes/paladin/trees_mods'),
    import('@/data/content/classes/paladin/trees_passives'),
  ]);
  return { cls: c.PALADIN_CLASS, abilities: a.PALADIN_ABILITIES, trees: [t1.PALADIN_CLASS_TREE, t2.PALADIN_LICHT_TREE, t3.PALADIN_SCHUTZ_TREE, t4.PALADIN_VERGELTUNG_TREE, t5.PALADIN_MODS_TREE, t6.PALADIN_PASSIVES_TREE] };
}

async function schatten(): Promise<ClassPieces> {
  const [c, a, t1, t2, t3, t4, t5, t6] = await Promise.all([
    import('@/data/content/classes/schatten/class'),
    import('@/data/content/classes/schatten/abilities'),
    import('@/data/content/classes/schatten/trees_class'),
    import('@/data/content/classes/schatten/trees_assassine'),
    import('@/data/content/classes/schatten/trees_trickster'),
    import('@/data/content/classes/schatten/trees_giftmeister'),
    import('@/data/content/classes/schatten/trees_mods'),
    import('@/data/content/classes/schatten/trees_passives'),
  ]);
  return { cls: c.SCHATTEN_CLASS, abilities: a.SCHATTEN_ABILITIES, trees: [t1.SCHATTEN_CLASS_TREE, t2.SCHATTEN_ASSASSINE_TREE, t3.SCHATTEN_TRICKSTER_TREE, t4.SCHATTEN_GIFTMEISTER_TREE, t5.SCHATTEN_MODS_TREE, t6.SCHATTEN_PASSIVES_TREE] };
}

/** Returns the ids of the classes that could not be loaded (another agent's file may be mid-edit). */
export async function registerExtraClassContent(): Promise<string[]> {
  const failed: string[] = [];
  const loaders: [string, () => Promise<ClassPieces>][] = [['druidin', druidin], ['nekromant', nekromant], ['paladin', paladin], ['schatten', schatten]];
  for (const [id, load] of loaders) {
    try {
      const p = await load();
      addMissing(DB.abilities, p.abilities);
      addMissing(DB.talentTrees, p.trees);
      addMissing(DB.classes, [p.cls]);
    } catch (err) {
      console.warn(`[harness] class content "${id}" could not be loaded`, err);
      failed.push(id);
    }
  }
  return failed;
}
