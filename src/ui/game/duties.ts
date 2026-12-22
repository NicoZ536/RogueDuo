/** What waits for the player outside of the fight: rewards to collect, talent points to spend. */
import type { ClassId } from '@/shared/ids';
import { poolPoints, questJournal } from '@/meta';
import type { Profile } from '@/save/schema';

export interface Duties {
  /** Quests whose reward can be collected. */
  rewards: number;
  /** Unspent talent points of the class, the soul rank and the pact. */
  points: number;
}

export function dutiesOf(profile: Profile, classId: ClassId): Duties {
  let rewards = 0;
  for (const q of questJournal(profile)) if (q.claimable) rewards++;
  const free = (pool: 'class' | 'character' | 'coop'): number => Math.max(0, poolPoints(profile, pool, classId).free);
  return { rewards, points: free('class') + free('character') + free('coop') };
}
