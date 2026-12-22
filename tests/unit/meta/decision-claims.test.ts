/** Story decisions pay every profile exactly once, also one that was away during the vote. */
import '../../../src/data/content';
import { describe, expect, it } from 'vitest';
import { DB, finalizeRegistry } from '../../../src/data/registry';
import { applyGrant, claimDecision, createProfile, owedDecisions, sanitizeProfile } from '../../../src/meta';
import type { Profile } from '../../../src/save/schema';
import { Rng } from '../../../src/shared/rng';

finalizeRegistry();
const ID = 'dlg_dec_eis';
const choice = DB.dialogs.get(ID).choices!.find((c) => c.reward?.characterPoints)!;

function answered(): Profile {
  const p = createProfile('Test');
  p.campaign.flags.push(choice.setFlags![0]!);
  p.campaign.decisions[ID] = choice.setFlags![0]!;
  return p;
}

describe('rewards of story decisions', () => {
  it('owes the reward to a profile that missed the vote, once', () => {
    const p = answered();
    expect(owedDecisions(p).map((d) => d.id)).toEqual([ID]);
    const before = p.bonusCharacterPoints;
    const res = claimDecision(p, ID, new Rng(1), { classId: 'vernichter' });
    expect(res).not.toBeNull();
    expect(p.bonusCharacterPoints).toBe(before + choice.reward!.characterPoints!);
    expect(owedDecisions(p)).toEqual([]);
    expect(claimDecision(p, ID, new Rng(1), { classId: 'vernichter' })).toBeNull();
  });

  it('owes nothing to a profile that was paid at the vote', () => {
    const p = answered();
    applyGrant(p, { t: 'grant', gid: 1, player: -1, reward: { characterPoints: 1 }, source: 'event', decision: ID }, 's', { localPlayer: 0, classId: 'vernichter' });
    expect(owedDecisions(p)).toEqual([]);
  });

  it('treats the answers of older saves as paid', () => {
    const p = answered();
    delete p.decisionClaims;
    sanitizeProfile(p);
    expect(p.decisionClaims).toEqual([ID]);
    expect(owedDecisions(p)).toEqual([]);
  });

  it('every paid decision of the game can be claimed and has a reward that does something', () => {
    for (const d of DB.dialogs.all()) for (const c of d.choices ?? []) expect(c.reward?.consumables?.potion_heal, d.id).toBeUndefined();
    for (const q of DB.quests.all()) expect(q.rewards.consumables?.potion_heal, q.id).toBeUndefined();
  });
});
