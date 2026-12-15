/** Creating / selecting the character for a class in the profile. */
import type { AppContext } from '@/app/api';
import { DB } from '@/data/registry';
import type { ClassDef } from '@/data/types';
import type { CharacterSave } from '@/save/schema';

/** A fresh level-1 character with the class's starter loadout. */
export function newCharacter(def: ClassDef): CharacterSave {
  const soulAct = DB.soulActs.all().find((a) => !a.unlockNode) ?? DB.soulActs.all()[0];
  const potions = DB.consumables.all().filter((c) => c.kind === 'potion');
  const potion = potions.find((c) => c.rarity === 'common') ?? potions[0];
  return {
    classId: def.id,
    level: 1,
    xp: 0,
    talents: {},
    bonusTalentPoints: 0,
    equipment: {},
    skills: [def.starterSkills[0], def.starterSkills[1], def.starterSkills[2]],
    ultimate: null,
    soulAct: soulAct?.id ?? '',
    potion: potion?.id ?? '',
    stats: { kills: 0, bossKills: 0, expeditions: 0, deaths: 0, damage: 0, playSeconds: 0 },
    builds: [],
  };
}

/** Make `def` the active class; creates the character on first selection. Returns true when it was created. */
export function selectClass(ctx: AppContext, def: ClassDef): boolean {
  let created = false;
  ctx.profile.update('character', (p) => {
    if (!p.characters[def.id]) {
      p.characters[def.id] = newCharacter(def);
      created = true;
    }
    p.activeClass = def.id;
    p.settings.gameplay.lastClass = def.id;
  });
  return created;
}
