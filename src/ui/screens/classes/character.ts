/**
 * Creating / selecting the character for a class in the profile.
 *
 * The authoritative implementation (starter gear, inherited bonus points) lives in the meta layer
 * (`setActiveClass` in src/meta/profile.ts). The app wires it in once at start-up:
 *
 *   import { setActiveClass } from '@/meta/profile';
 *   import { setClassSelector } from '@/ui';
 *   setClassSelector((profile, def) => void setActiveClass(profile, def.id));
 *
 * Until then the fallback below creates a bare level-1 character (starter skills, no equipment).
 */
import type { AppContext } from '@/app/api';
import { DB } from '@/data/registry';
import type { ClassDef } from '@/data/types';
import type { CharacterSave, Profile } from '@/save/schema';

/** Mutates the profile so that `def` is the active class and its character exists. */
export type ClassSelector = (profile: Profile, def: ClassDef) => void;

/** Fallback: a fresh level-1 character with the class's starter skills and no equipment. */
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

const fallbackSelector: ClassSelector = (profile, def) => {
  if (!profile.characters[def.id]) profile.characters[def.id] = newCharacter(def);
  profile.activeClass = def.id;
  profile.settings.gameplay.lastClass = def.id;
};

let selector: ClassSelector = fallbackSelector;

/** App hook: how a class becomes the active one (pass null to restore the fallback). */
export function setClassSelector(fn: ClassSelector | null): void {
  selector = fn ?? fallbackSelector;
}

/** Make `def` the active class; creates the character on first selection. Returns true when it was created. */
export function selectClass(ctx: AppContext, def: ClassDef): boolean {
  let created = false;
  ctx.profile.update('character', (p) => {
    created = !p.characters[def.id];
    selector(p, def);
    // whatever the selector does, the menus rely on these two facts
    p.activeClass = def.id;
    p.settings.gameplay.lastClass = def.id;
  });
  return created;
}
