/**
 * Reverse index "content-declared sfx id -> generic fallback id".
 *
 * The simulation emits `{ t: 'sfx', id }` with ids taken from content (ability casts, enemy attacks, synergies,
 * soul acts). While such an id has no file, the director plays a generic sound of the same class instead, so a
 * partially produced sound set already gives complete feedback.
 */
import { DB } from '../data/registry';
import { castFallbackId, hitSfxId, SFX, statusKindSfxId } from './conventions';

export class SfxFallbacks {
  private map = new Map<string, string>();
  private stamp = -1;

  /** Generic id to use while `id` has no file, or undefined when the id is not known from content. */
  get(id: string): string | undefined {
    const stamp = DB.abilities.size + DB.enemies.size * 1009 + DB.synergies.size * 9176 + DB.soulActs.size * 77003 + DB.statuses.size * 613;
    if (stamp !== this.stamp) this.rebuild(stamp);
    return this.map.get(id);
  }

  private rebuild(stamp: number): void {
    this.stamp = stamp;
    const m = this.map;
    m.clear();
    const put = (id: string | undefined, fallback: string): void => {
      if (id && id !== fallback && !m.has(id)) m.set(id, fallback);
    };
    for (const ab of DB.abilities.all()) {
      put(ab.audio?.cast, castFallbackId(ab));
      put(ab.audio?.impact, ab.dtype ? hitSfxId(ab.dtype, false) : SFX.hit);
    }
    for (const en of DB.enemies.all()) {
      put(en.audio?.aggro, SFX.enemyAggro);
      put(en.audio?.death, SFX.enemyDeath);
      put(en.audio?.hit, SFX.hit);
      for (const atk of en.attacks) put(atk.audio, SFX.enemyAttack);
    }
    for (const sy of DB.synergies.all()) put(sy.audio, SFX.synergy);
    for (const sa of DB.soulActs.all()) put(sa.audio, SFX.soulAct);
    for (const st of DB.statuses.all()) put(st.audio, statusKindSfxId(st.kind));
  }
}
