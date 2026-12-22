/** New weapon tiers (class level 20 and 40) are announced once, whichever way the level was reached. */
import '../../../src/data';
import { describe, expect, it } from 'vitest';
import type { ProfileStore } from '../../../src/app/api';
import { MetaApplier, type MetaNotice } from '../../../src/app/session/meta';
import { classXpToNext, ensureCharacter, createProfile } from '../../../src/meta';

function setup(level: number): { applier: MetaApplier; notes: MetaNotice[]; setLevel(l: number): void } {
  const p = createProfile('Lyra', { id: 'p', campaignId: 'c', now: 1000 });
  ensureCharacter(p, 'vernichter');
  p.activeClass = 'vernichter';
  const ch = p.characters.vernichter!;
  ch.level = level;
  const notes: MetaNotice[] = [];
  const store = { profile: p, update: (_w: string, fn: (x: typeof p) => void) => fn(p), flush: async () => undefined } as unknown as ProfileStore;
  const applier = new MetaApplier({ profile: store, sessionId: 's', localPlayer: 0, classId: 'vernichter', isCoop: () => false, notify: (n) => notes.push(n), onCampaignChanged: () => undefined });
  return { applier, notes, setLevel: (l) => void (ch.level = l) };
}
const tiers = (notes: MetaNotice[]): string[] => notes.filter((n) => n.id === 'weapon_tier').map((n) => n.text);

describe('weapon tier notice', () => {
  it('names the new weapons at level 20, once', () => {
    const { applier, notes } = setup(19);
    applier.handle({ t: 'grant', gid: 1, player: 0, source: 'boss', xp: classXpToNext(19) } as never);
    applier.handle({ t: 'grant', gid: 2, player: 0, source: 'boss', xp: 1 } as never);
    expect(tiers(notes)).toEqual(['Neue Waffen freigeschaltet: Zweihänder, Schmetterhammer, ' + tiers(notes)[0]!.split(', ')[2]]);
    expect(tiers(notes)[0]).toContain('ab Stufe 20');
  });

  it('notices levels gained by claiming rewards in a panel, and stays quiet otherwise', () => {
    const { applier, notes, setLevel } = setup(38);
    const tick = { t: 'progress', ev: { p: 'kill', enemy: 'nobody' } } as never;
    applier.handle(tick);
    expect(tiers(notes)).toEqual([]);
    setLevel(41);
    applier.handle(tick);
    applier.handle(tick);
    expect(tiers(notes).length).toBe(1);
    expect(tiers(notes)[0]).toContain('Eklipsenklinge');
  });
});
