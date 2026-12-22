/** Decisions derived from the story data: which dialogs decide, which flag belongs to which option, what counts. */
import { describe, expect, it } from 'vitest';
import '../../../../src/data/content';
import { choiceOpen, countingOption, decisionOf, decisionsIn, flagCounts, optionOf } from '../../../../src/data/decisions';
import { DB } from '../../../../src/data/registry';

const has = (...flags: string[]) => (f: string): boolean => flags.includes(f);

describe('story decisions', () => {
  it('finds every decision of the bible, and no plain dialog or branch', () => {
    for (const id of ['dlg_dec_wald', 'dlg_dec_glut', 'dlg_dec_krone', 'dlg_dec_herold', 'dlg_dec_eis', 'dlg_dec_name', 'dlg_dec_lied', 'dlg_dec_schwelle', 'dlg_ilm_gestaendnis', 'dlg_ysolde_tauherz']) {
      expect(decisionOf(id)?.options.length, id).toBeGreaterThanOrEqual(2);
    }
    expect(decisionOf('dlg_epilog')).toBeUndefined();
    expect(decisionOf('dlg_boss_nharos_pre')).toBeUndefined();
    expect(decisionsIn(DB.cutscenes.get('cs_boss_nharos_death')).map((d) => d.id)).toEqual(['dlg_dec_schwelle']);
  });
  it('an ending belongs to its option, a key shared by two decisions to none', () => {
    expect(optionOf('ending_eins')?.option).toBe('decision_schwelle_eins');
    expect(optionOf('key_geleit')).toBeUndefined();
    expect(decisionOf('dlg_dec_wald')!.keys).toEqual(['key_geleit']);
    expect(decisionOf('dlg_dec_schwelle')!.keys).toEqual([]);
    // the chorus asks once, but an ending hangs on the answer
    expect(decisionOf('dlg_sb_ab_1')!.keys).toEqual(['story_chor_vertraut']);
    expect(optionOf('story_chor_vertraut')?.option).toBe('decision_chor_antworten');
    expect(optionOf('story_maren_getroffen')).toBeUndefined();
  });
  it('counts the choice on record, without one the first held option of the dialog', () => {
    const d = decisionOf('dlg_dec_schwelle')!;
    const both = has('decision_schwelle_tragen', 'ending_siegel', 'decision_schwelle_eins', 'ending_eins');
    expect(countingOption(d, has())).toBeNull();
    expect(countingOption(d, both)).toBe('decision_schwelle_tragen');
    expect(countingOption(d, both, () => 'decision_schwelle_eins')).toBe('decision_schwelle_eins');
    expect(countingOption(d, both, () => 'decision_schwelle_oeffnen')).toBe('decision_schwelle_tragen'); // never held
    expect([flagCounts('ending_siegel', both), flagCounts('ending_eins', both)]).toEqual([true, false]);
    expect(flagCounts('ngplus_unlocked', has('ngplus_unlocked'))).toBe(true);
  });
  it('every branch on a decision follows exactly one option when the campaign holds all of them', () => {
    let branches = 0;
    for (const def of DB.dialogs.all()) {
      const own = (def.choices ?? []).map((c) => (c.requiresFlag && !c.setFlags ? optionOf(c.requiresFlag) : undefined));
      const first = own[0];
      if (own.length < 2 || !first || own.some((o) => o?.decision !== first.decision)) continue;
      if (new Set(own.map((o) => o!.option)).size !== own.length) continue;
      branches++;
      for (const o of own) {
        const open = def.choices!.filter((_, i) => choiceOpen(def, i, () => true, () => o!.option));
        expect(open.map((c) => optionOf(c.requiresFlag!)!.option), def.id).toEqual([o!.option]);
      }
    }
    expect(branches).toBeGreaterThan(10);
  });
});
