/**
 * Collection of the trophy hall: which unique items (set pieces included) and artifacts this player has ever owned
 * (Profile.collection). Entries stay when the item is salvaged, sold or lost. addItem() records everything that
 * enters the stash or the mailbox, identifying an artifact records it, and loading a save sweeps what is already
 * owned (syncCollection), so older saves start with their belongings.
 */
import type { ItemInstance } from '../data/types';
import type { Profile } from '../save/schema';

/** Collection entry of an item: unique id or artifact id; null for ordinary and for unidentified items. */
export function collectionId(item: ItemInstance): string | null {
  if (item.artifact) return item.identified === false ? null : item.artifact;
  return item.unique ?? null;
}

/** Remember an owned item. Returns true when it is a new entry. */
export function recordItem(profile: Profile, item: ItemInstance): boolean {
  const id = collectionId(item);
  if (id === null) return false;
  if (!profile.collection) profile.collection = [];
  if (profile.collection.includes(id)) return false;
  profile.collection.push(id);
  return true;
}

/** Record everything the profile owns right now: stash, mailbox and the equipment of all characters. */
export function syncCollection(profile: Profile): void {
  for (const it of profile.inventory) recordItem(profile, it);
  if (profile.mailbox) for (const it of profile.mailbox) if (it) recordItem(profile, it);
  for (const ch of Object.values(profile.characters)) {
    if (!ch?.equipment) continue;
    for (const it of Object.values(ch.equipment)) if (it) recordItem(profile, it);
  }
}
