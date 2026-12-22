/**
 * Portal view models on real content + a profile seeded through the meta layer: region cards, expedition
 * availability, difficulty gating, modifier slots / exclusions, reward preview, step validation, setup building
 * and the co-op proposal view.
 */
import { beforeAll, describe, expect, it } from 'vitest';
import { DB } from '@/data/registry';
import { applyHubLevel, difficultyUnlocked, regionUnlocked } from '@/meta';
import type { Profile } from '@/save/schema';
import type { ExpeditionSetup } from '@/sim/api';
import {
  FREE_EXPEDITION,
  difficultyOptions,
  expeditionOptions,
  firstOpenStep,
  initialSelection,
  levelVerdict,
  lootFactor,
  makeSetup,
  modifierOptions,
  modifierPool,
  modifierSlots,
  nextSparkUpgrade,
  proposalView,
  regionCards,
  rewardPreview,
  sanitizeModifiers,
  sameSetup,
  stepError,
  summarize,
  toggleModifier,
} from '@/ui/panels/expedition/portal/model';
import { sparkText } from '@/ui/panels/expedition/portal/summary';
import { seededProfile } from './fixtures';

let rich: Profile;
let fresh: Profile;

beforeAll(async () => {
  rich = await seededProfile('rich');
  fresh = await seededProfile('fresh');
});

const ordered = () => DB.regions.all().slice().sort((a, b) => a.order - b.order);

describe('regions', () => {
  it('lists every region in campaign order with seal states', () => {
    const cards = regionCards(rich.campaign);
    expect(cards.map((c) => c.def.id)).toEqual(ordered().map((r) => r.id));
    expect(cards.length).toBeGreaterThanOrEqual(3);
    expect(cards[0]!.seal).toBe('restored');
    expect(cards[0]!.done).toBe(cards[0]!.total);
    expect(cards[1]!.seal).toBe('broken');
    const locked = cards.find((c) => !c.unlocked)!;
    expect(locked.seal).toBe('locked');
    expect(locked.lockedReason).toMatch(/versiegelt/);
    for (const c of cards) expect(c.unlocked).toBe(regionUnlocked(rich.campaign, c.def.id));
  });

  it('opens a fresh profile on the first region and its first story expedition', () => {
    const sel = initialSelection(fresh.campaign);
    const first = ordered()[0]!;
    expect(sel.regionId).toBe(first.id);
    expect(sel.expeditionId).toBe(first.expeditions[0]!.id);
    expect(sel.difficultyId).toBe(difficultyOptions(fresh.campaign).find((d) => d.unlocked)!.def.id);
    expect(regionCards(fresh.campaign).filter((c) => c.unlocked).length).toBe(1);
  });

  it('opens a played profile on the region whose seal is broken', () => {
    expect(initialSelection(rich.campaign).regionId).toBe(ordered()[1]!.id);
  });
});

describe('expeditions', () => {
  it('chains the three story expeditions and appends the free expedition', () => {
    const second = ordered()[1]!;
    const opts = expeditionOptions(rich.campaign, second.id);
    expect(opts.length).toBe(second.expeditions.length + 1);
    expect(opts[0]!.done).toBe(true);
    expect(opts[1]!.available).toBe(true);
    expect(opts[1]!.done).toBe(false);
    expect(opts[2]!.available).toBe(false);
    expect(opts[2]!.lockedReason).toContain(opts[1]!.name);
    const free = opts[opts.length - 1]!;
    expect(free.id).toBe(FREE_EXPEDITION);
    expect(free.free).toBe(true);
    expect(free.enemyLevel).toBe(second.levels[0]);
    expect(free.enemyLevelMax).toBe(second.levels[1]);
  });

  it('explains why the free expedition is locked on a fresh profile', () => {
    const first = ordered()[0]!;
    const free = expeditionOptions(fresh.campaign, first.id).find((o) => o.free)!;
    expect(free.available).toBe(false);
    expect(free.lockedReason).toBeTruthy();
  });
});

describe('difficulties and modifiers', () => {
  it('orders difficulties and gates them like the meta layer', () => {
    const opts = difficultyOptions(rich.campaign);
    expect(opts.map((o) => o.def.order)).toEqual(opts.map((o) => o.def.order).slice().sort((a, b) => a - b));
    for (const o of opts) expect(o.unlocked).toBe(difficultyUnlocked(rich.campaign, o.def.id));
    const ng = opts.find((o) => o.def.ngPlus);
    if (ng) {
      expect(ng.unlocked).toBe(false);
      expect(ng.lockedReason).toMatch(/Finale/);
    }
  });

  it('respects the slot count, exclusions and the reward rule 1 + Σ risk', () => {
    const diff = difficultyOptions(rich.campaign).find((o) => o.unlocked)!.def;
    const slots = modifierSlots(rich.campaign, diff);
    expect(slots).toBeGreaterThanOrEqual(diff.modifierSlots);
    const pool = modifierOptions(rich.campaign, diff, 'fluesterwald', []);
    expect(pool.length).toBeGreaterThan(slots);
    let sel: string[] = [];
    for (const opt of pool) {
      const res = toggleModifier(rich.campaign, diff, 'fluesterwald', sel, opt.def.id);
      if (res.ok) sel = res.selected;
      if (sel.length === slots) break;
    }
    expect(sel.length).toBe(slots);
    const extra = modifierOptions(rich.campaign, diff, 'fluesterwald', sel).find((o) => !o.selected)!;
    expect(extra.selectable).toBe(false);
    const refused = toggleModifier(rich.campaign, diff, 'fluesterwald', sel, extra.def.id);
    expect(refused.ok).toBe(false);
    if (!refused.ok) expect(refused.error).toMatch(/Plätze|kombinierbar/);
    // removing works and the reward follows the sum of the risks
    const risk = sel.reduce((s, id) => s + DB.modifiers.get(id).risk, 0);
    const preview = rewardPreview(diff, sel);
    expect(preview.rewardMul - rewardPreview(diff, []).rewardMul).toBeCloseTo(risk, 6);
    expect(preview.xp).toBeCloseTo(diff.xpMul * preview.rewardMul, 6);
    expect(preview.loot).toBeCloseTo(lootFactor(diff) * (1 + risk), 6);
    const off = toggleModifier(rich.campaign, diff, 'fluesterwald', sel, sel[0]!);
    expect(off.ok && off.selected.length).toBe(slots - 1);
  });

  it('never offers a modifier that conflicts with a chosen one', () => {
    const withEx = DB.modifiers.all().find((m) => m.excludes?.length && DB.modifiers.has(m.excludes[0]!));
    if (!withEx) return;
    const diff = DB.difficulties.all().slice().sort((a, b) => b.modifierSlots - a.modifierSlots)[0]!;
    const other = modifierOptions(rich.campaign, diff, 'fluesterwald', [withEx.id]).find((o) => o.def.id === withEx.excludes![0]);
    expect(other?.selectable).toBe(false);
    expect(other?.blocked).toMatch(/kombinierbar/);
  });

  it('drops selections that do not fit a new difficulty', () => {
    const diffs = DB.difficulties.all().slice().sort((a, b) => a.modifierSlots - b.modifierSlots);
    const big = diffs[diffs.length - 1]!;
    const small = diffs[0]!;
    const ids = modifierPool(small, 'fluesterwald').filter((m) => !m.excludes?.length).slice(0, modifierSlots(rich.campaign, big)).map((m) => m.id);
    const kept = sanitizeModifiers(rich.campaign, small, 'fluesterwald', ids);
    expect(kept.length).toBeLessThanOrEqual(modifierSlots(rich.campaign, small));
    expect(ids.slice(0, kept.length)).toEqual(kept);
  });

  it('offers regional modifiers only in their region, except those that bring their danger along', () => {
    const diff = difficultyOptions(rich.campaign).find((o) => o.unlocked)!.def;
    const regional = (region: string): string[] => modifierPool(diff, region).map((m) => m.id).filter((id) => /^mod_(fw|al|vr|fk|vw|ab|fi)_/.test(id));
    expect(regional('fluesterwald')).toEqual(['mod_fi_tiefe_sonne']);
    expect(regional('aschelande').sort()).toEqual(['mod_al_die_zehntausend', 'mod_al_glutregen', 'mod_fi_tiefe_sonne']);
    expect(regional('frostkrone').sort()).toEqual(['mod_fi_tiefe_sonne', 'mod_fk_duennes_eis', 'mod_fk_ewiger_winter']);
    expect(regional('finsternis').sort()).toEqual(['mod_fi_hungrige_schwelle', 'mod_fi_tiefe_sonne']);
    // a changed region throws the choice out, and neither the step nor the reward preview lets it through
    expect(sanitizeModifiers(rich.campaign, diff, 'aschelande', ['mod_al_glutregen'])).toEqual(['mod_al_glutregen']);
    expect(sanitizeModifiers(rich.campaign, diff, 'fluesterwald', ['mod_al_glutregen'])).toEqual([]);
    expect(toggleModifier(rich.campaign, diff, 'fluesterwald', [], 'mod_al_glutregen').ok).toBe(false);
    const sel = { ...initialSelection(rich.campaign), regionId: 'fluesterwald' as const, modifiers: ['mod_al_glutregen'] };
    expect(stepError(rich.campaign, sel, 'modifiers')).toBe('„Glutregen“ wirkt in diesem Gebiet nicht.');
    const s = summarize(rich.campaign, { regionId: 'fluesterwald', expeditionId: 'fw_exp1', difficulty: diff.id, modifiers: ['mod_al_glutregen'] }, { coop: true });
    expect([s.modifiers.length, s.reward.rewardMul]).toEqual([0, 1]);
  });

  it('portal upgrades add modifier slots when the portal ladder grants them', () => {
    const p = structuredClone(fresh);
    const diff = DB.difficulties.all().find((d) => !d.ngPlus)!;
    const before = modifierSlots(p.campaign, diff);
    const portal = DB.hubBuildings.find('portal');
    if (!portal) return;
    applyHubLevel(p, 'portal', Math.max(...portal.levels.map((l) => l.level)));
    expect(modifierSlots(p.campaign, diff)).toBeGreaterThanOrEqual(before);
  });
});

describe('steps and setup', () => {
  it('validates each step with a German reason', () => {
    const c = rich.campaign;
    expect(stepError(c, { regionId: null, expeditionId: null, difficultyId: null, modifiers: [] }, 'region')).toBe('Wählt zuerst ein Gebiet.');
    const locked = regionCards(c).find((r) => !r.unlocked)!;
    expect(stepError(c, { regionId: locked.def.id, expeditionId: null, difficultyId: null, modifiers: [] }, 'region')).toMatch(/versiegelt/);
    const sel = initialSelection(c);
    expect(firstOpenStep(c, sel)).toBeNull();
    expect(firstOpenStep(c, { ...sel, expeditionId: null })).toBe('expedition');
    expect(firstOpenStep(c, { ...sel, modifiers: ['does_not_exist'] })).toBe('modifiers');
  });

  it('builds the ExpeditionSetup the session expects', () => {
    const sel = initialSelection(rich.campaign);
    const setup = makeSetup(sel, 0x8000_0001);
    expect(setup.regionId).toBe(sel.regionId);
    expect(setup.expeditionId).toBe(sel.expeditionId);
    expect(setup.difficulty).toBe(sel.difficultyId);
    expect(setup.seed).toBe(0x8000_0001);
    expect(setup.ngPlus).toBe(false);
    expect(sameSetup(setup, { ...setup, seed: 5 })).toBe(true);
    expect(() => makeSetup({ ...sel, regionId: null }, 1)).toThrow();
  });

  it('summarises the recommended level including the difficulty bonus', () => {
    const sel = initialSelection(rich.campaign);
    const diff = difficultyOptions(rich.campaign).filter((d) => d.unlocked).at(-1)!.def;
    const s = summarize(rich.campaign, { regionId: sel.regionId!, expeditionId: sel.expeditionId!, difficulty: diff.id, modifiers: [] }, { coop: true });
    const story = DB.regions.get(sel.regionId!).expeditions.find((e) => e.id === sel.expeditionId)!;
    expect(s.recommended[0]).toBe(Math.max(1, story.enemyLevel + diff.enemyLevelBonus));
    expect(s.reviveTokens).toBeGreaterThanOrEqual(2);
    expect(levelVerdict(s.recommended[0] - 5, s.recommended)).toBe('under');
    expect(levelVerdict(s.recommended[0], s.recommended)).toBe('ok');
    expect(levelVerdict(s.recommended[1] + 3, s.recommended)).toBe('over');
  });
});

describe('Seelenfunken of the departure screen', () => {
  it('counts portal levels, the session talents and the modifier; alone one less, in words that fit', () => {
    const p = structuredClone(fresh);
    applyHubLevel(p, 'portal', 3);
    const setup = { regionId: 'fluesterwald' as const, expeditionId: 'fw_exp1', difficulty: 'wanderer', modifiers: [] as string[] };
    expect(summarize(p.campaign, setup, { coop: true }).reviveTokens).toBe(3);
    expect(summarize(p.campaign, setup, { coop: false }).reviveTokens).toBe(2);
    // the running session knows the talents of both players
    expect(summarize(p.campaign, { ...setup, modifiers: ['mod_schwindende_funken'] }, { coop: true, sparks: { coop: 5, solo: 4 } }).reviveTokens).toBe(4);
    expect(nextSparkUpgrade(p.campaign)).toEqual({ level: 5, more: 1 });
    expect(sparkText(3, true)).toBe('3 Seelenfunken für diese Expedition.');
    expect(sparkText(1, false)).toBe('1 Seelenfunke für diese Expedition. Allein richtet dich ein Funke nach einem Sturz von selbst wieder auf.');
    expect(sparkText(0, false)).toBe('Kein Seelenfunke für diese Expedition.');
  });
});

describe('proposal view', () => {
  const setup: ExpeditionSetup = { regionId: 'aschelande', expeditionId: 'free', difficulty: 'wanderer', modifiers: [], seed: 3, ngPlus: false };

  it('reads the ready flags of the session proposal', () => {
    const v = proposalView({ serverProposal: { setup, by: 1, ready: [false, true] }, ownPending: null, localIndex: 0, coop: true, ready: null });
    expect(v).toEqual({ mode: 'theirs', setup, localReady: false, partnerReady: true });
    const mine = proposalView({ serverProposal: { setup, by: 1, ready: [false, true] }, ownPending: null, localIndex: 1, coop: true, ready: null });
    expect(mine.mode).toBe('mine');
    expect(mine.partnerReady).toBe(false);
  });

  it('falls back to RunState.ready and to the own pending request', () => {
    expect(proposalView({ serverProposal: { setup, by: 0 }, ownPending: null, localIndex: 0, coop: true, ready: [true, true] }).partnerReady).toBe(true);
    expect(proposalView({ serverProposal: null, ownPending: setup, localIndex: 0, coop: false, ready: null }).mode).toBe('departing');
    expect(proposalView({ serverProposal: null, ownPending: setup, localIndex: 0, coop: true, ready: null }).mode).toBe('mine');
    expect(proposalView({ serverProposal: null, ownPending: null, localIndex: 0, coop: true, ready: [true, true] }).mode).toBe('none');
  });
});
