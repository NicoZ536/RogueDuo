/**
 * Loads the complete content exactly like the app does. A duplicate or broken registration anywhere would
 * otherwise only show up as a blank page in the browser.
 */
import { describe, expect, it } from 'vitest';
import { DB, Registry } from '@/data/registry';

describe('full content load', () => {
  it('registers all content without duplicate ids', async () => {
    const duplicates: string[] = [];
    const original = Registry.prototype.add;
    Registry.prototype.add = function <T extends { id: string }>(this: Registry<T>, def: T): T {
      if (this.has(def.id)) {
        duplicates.push(`${this.category}:${def.id}`);
        return def;
      }
      return original.call(this, def) as T;
    } as typeof original;
    try {
      await import('@/data');
    } finally {
      Registry.prototype.add = original;
    }
    expect(duplicates).toEqual([]);
    expect(DB.classes.size).toBe(6);
  });
});
