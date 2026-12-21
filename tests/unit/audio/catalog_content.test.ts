/** Catalogue generation on the real, registered game content (integration check of the asset plan). */
import { beforeAll, describe, expect, it } from 'vitest';
import '@/data/content';
import { collectAudioCatalog } from '@/audio/catalog';
import { abilityCastId, categoryOf, enemyDeathId } from '@/audio/conventions';
import { DB, finalizeRegistry } from '@/data/registry';

beforeAll(() => finalizeRegistry());

describe('audio catalogue (real content)', () => {
  it('produces unique, convention-conform ids with briefs for everything registered', () => {
    const cat = collectAudioCatalog();
    const ids = cat.map((e) => e.id);
    expect(new Set(ids).size).toBe(ids.length);
    const by = new Map(cat.map((e) => [e.id, e]));
    for (const e of cat) {
      expect(e.id, e.id).toMatch(/^(music|ambient|sfx|ui|voice)_[a-z0-9_]+$/);
      expect(e.category, e.id).toBe(categoryOf(e.id));
      expect(e.brief.length, e.id).toBeGreaterThan(10);
      // a fallback always points to a catalogued event
      if (e.fallback) expect(by.has(e.fallback), `${e.id} -> ${e.fallback}`).toBe(true);
    }
    for (const ab of DB.abilities.all()) expect(by.has(abilityCastId(ab)), ab.id).toBe(true);
    for (const en of DB.enemies.all()) expect(by.has(enemyDeathId(en)), en.id).toBe(true);
    for (const r of DB.regions.all()) {
      expect(by.has(r.music.explore), r.id).toBe(true);
      expect(by.has(r.ambience), r.id).toBe(true);
    }
    for (const d of DB.dialogs.all()) {
      for (const l of d.lines) {
        if (!l.voice) continue;
        const v = by.get(l.voice);
        expect(v?.category, l.voice).toBe('voice');
        expect(v?.text, l.voice).toBeTruthy();
        expect(v?.voiceProfile, l.voice).toBeTruthy();
      }
    }
  });
});
