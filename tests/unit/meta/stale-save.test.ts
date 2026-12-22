/** The game updates itself, so a save can name content that no longer exists. It must still load and play. */
import '../../../src/data/content';
import { describe, expect, it } from 'vitest';
import { DB, finalizeRegistry } from '../../../src/data/registry';
import { buildLoadout, createProfile, setActiveClass, validateTalents } from '../../../src/meta';
import { stepSec, mkSim } from '../sim/helpers';

finalizeRegistry();

describe('save from an older version', () => {
  it('with removed skills, talents, soul act, items, potion and cosmetics is repaired and plays', () => {
    const p = createProfile('Alt');
    setActiveClass(p, 'vernichter');
    const ch = p.characters.vernichter!;
    ch.level = 14;
    ch.skills = ['weg_1', ch.skills[1], ch.skills[1]];
    ch.ultimate = 'weg_ult';
    ch.soulAct = 'weg_akt';
    ch.potion = 'weg_trank';
    ch.talents = { weg_knoten: 2 };
    p.cosmetics.equipped = { title: 'weg_titel', aura: 'weg_aura' };
    const slot = Object.keys(ch.equipment)[0] as keyof typeof ch.equipment;
    const worn = ch.equipment[slot];
    if (worn) worn.base = 'weg_waffe';
    validateTalents(p);
    expect(ch.talents).toEqual({});
    expect(new Set(ch.skills).size).toBe(3);
    for (const id of ch.skills) expect(DB.abilities.has(id), id).toBe(true);
    if (ch.ultimate !== null) expect(DB.abilities.has(ch.ultimate)).toBe(true);
    const sim = mkSim([buildLoadout(p, 'vernichter')]);
    stepSec(sim, 1);
    const a = sim.world.players[0]!.actor;
    expect(a.alive).toBe(true);
    expect(a.maxHp).toBeGreaterThan(50);
    expect(sim.hud(0).slots.length).toBeGreaterThan(3);
  });
});
