/** Hit flags: compact description of a damage instance (source category + pipeline switches). */
import type { AbilitySlotKind } from '../../data/types';

export const HF = {
  Melee: 1,
  Ranged: 2,
  Spell: 4,
  Aoe: 8,
  Basic: 16,
  Skill: 32,
  Ultimate: 64,
  /** Damage over time tick: no crit, no dodge, no on-hit triggers, uses dmgDot. */
  Dot: 128,
  NoCrit: 256,
  /** Do not fire onHit / onCrit triggers (procs, reflected damage) — prevents proc loops. */
  Proc: 512,
  NoLifesteal: 1024,
  /** Skip status interactions and synergy checks. */
  NoReact: 2048,
  ForceCrit: 4096,
  /** Cannot be dodged / blocked by 'barrier' (ground effects, synergy bursts). */
  Unavoidable: 8192,
  /** Reflected damage (thorns): never reflects again. */
  Thorns: 16384,
  /** Ignores armor and resistances (true damage). */
  True: 32768,
  /** Zone tick: still reacts with statuses, but never counts as the "ability half" of a zone synergy. */
  Zone: 65536,
} as const;

export function hitFlagsOf(tags: readonly string[], slot?: AbilitySlotKind): number {
  let f = 0;
  for (let i = 0; i < tags.length; i++) {
    const t = tags[i];
    if (t === 'melee') f |= HF.Melee;
    else if (t === 'ranged') f |= HF.Ranged;
    else if (t === 'spell') f |= HF.Spell;
    else if (t === 'aoe') f |= HF.Aoe;
  }
  if (slot === 'basic') f |= HF.Basic;
  else if (slot === 'skill' || slot === 'dash') f |= HF.Skill;
  else if (slot === 'ultimate') f |= HF.Ultimate;
  return f;
}
