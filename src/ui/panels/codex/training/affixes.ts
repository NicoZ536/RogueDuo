/** Elite affixes in the training hall (pure): what may be chosen for a summoned enemy, and why something may not. */
import { DB } from '@/data/registry';
import type { EliteAffixDef } from '@/data/types';
import { FEATURE, difficultyUnlocked } from '@/meta';
import type { Profile } from '@/save/schema';
import { featureOpen, featureRequirement } from '../shared/building';
import { difficultyInfo } from '../shared/names';

export interface AffixOptionVm {
  def: EliteAffixDef;
  picked: boolean;
  /** German reason why it cannot be added right now. */
  blocked: string | null;
}

export interface AffixPickerVm {
  open: boolean;
  requirement: string;
  /** As many as the hardest difficulty puts on one elite. */
  max: number;
  options: AffixOptionVm[];
}

const excludes = (a: EliteAffixDef, b: EliteAffixDef): boolean => !!a.excludes?.includes(b.id) || !!b.excludes?.includes(a.id);

export function affixPicker(profile: Profile, picked: readonly string[]): AffixPickerVm {
  const c = profile.campaign;
  const difficulties = DB.difficulties.all();
  const max = Math.max(1, ...difficulties.map((d) => d.eliteAffixes[1]));
  const reached = Math.max(0, ...difficulties.filter((d) => difficultyUnlocked(c, d.id)).map((d) => d.order));
  const on = picked.map((id) => DB.eliteAffixes.find(id)).filter((d): d is EliteAffixDef => !!d);
  const options = DB.eliteAffixes.all().map((def): AffixOptionVm => {
    if (picked.includes(def.id)) return { def, picked: true, blocked: null };
    const rival = on.find((o) => excludes(o, def));
    let blocked: string | null = null;
    if (def.ngPlus && c.ngPlusLevel < 1) blocked = `„${def.name}“ gibt es nur in der Ewigen Finsternis.`;
    else if (def.minDifficulty !== undefined && def.minDifficulty > reached) blocked = `„${def.name}“ gibt es erst ab der Schwierigkeit ${difficultyInfo(def.minDifficulty).name}.`;
    else if (rival) blocked = `„${def.name}“ schließt sich mit „${rival.name}“ aus.`;
    else if (on.length >= max) blocked = `Mehr als ${max} Affixe trägt kein Elitegegner.`;
    return { def, picked: false, blocked };
  });
  return { open: featureOpen(c, FEATURE.TRAIN_ELITES), requirement: featureRequirement(FEATURE.TRAIN_ELITES), max, options };
}
