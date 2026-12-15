import { describe, expect, it } from 'vitest';
import {
  ELEMENT_COLORS,
  PROJECTILE_ARCHETYPES,
  VFX_ARCHETYPES,
  VisualRegistry,
  ZONE_ARCHETYPES,
  elementColor,
  getLightProfile,
  baseLightProfile,
  deriveLightProfile,
  parseProjectileId,
  parseVfxId,
  parseVisualId,
  parseZoneId,
  projectileVisuals,
  vfxHandlers,
  zoneVisuals,
} from '../../../src/render/index';
import '../../../src/render/entities/defaults';

describe('visual id grammar', () => {
  it('parses the documented examples', () => {
    expect(parseVfxId('explosion_fire')).toMatchObject({ archetype: 'explosion', element: 'fire', matched: true, variant: '' });
    expect(parseProjectileId('bolt_arcane')).toMatchObject({ archetype: 'bolt', element: 'arcane', color: ELEMENT_COLORS.arcane });
    expect(parseZoneId('cloud_poison')).toMatchObject({ archetype: 'cloud', element: 'poison' });
    const nova = parseVfxId('nova_holy_big');
    expect(nova).toMatchObject({ archetype: 'nova', element: 'holy', variant: 'big' });
    expect(nova.size).toBeGreaterThan(1);
  });

  it('handles multi-token archetypes, prefixes and extended elements', () => {
    expect(parseVfxId('ground_crack_fire')).toMatchObject({ archetype: 'ground_crack', element: 'fire' });
    expect(parseVfxId('ground_crack')).toMatchObject({ archetype: 'ground_crack', hasElement: false, element: 'physical' });
    expect(parseVfxId('vn_slash_blood_huge')).toMatchObject({ archetype: 'slash', element: 'blood', variant: 'huge' });
    expect(parseProjectileId('orb_void')).toMatchObject({ archetype: 'orb', element: 'void' });
    expect(parseZoneId('pool_lava').color).toBe(ELEMENT_COLORS.lava);
    expect(parseVfxId('hit_small').size).toBeLessThan(1);
  });

  it('falls back to a neutral default for unknown or broken ids', () => {
    expect(parseProjectileId('totally_unknown')).toMatchObject({ archetype: 'bolt', matched: false, element: 'physical' });
    expect(parseZoneId('')).toMatchObject({ archetype: 'circle', matched: false });
    expect(parseVfxId('💥💥')).toMatchObject({ archetype: 'burst', matched: false });
    expect(parseVisualId(undefined as unknown as string, VFX_ARCHETYPES, 'burst').archetype).toBe('burst');
    expect(elementColor('fire')).toBe(ELEMENT_COLORS.fire);
    expect(elementColor('nonsense')).toBe(ELEMENT_COLORS.physical);
    expect(elementColor(undefined)).toBe(ELEMENT_COLORS.physical);
  });

  it('knows every archetype of the contract', () => {
    for (const a of PROJECTILE_ARCHETYPES) expect(parseProjectileId(a + '_fire')).toMatchObject({ archetype: a, element: 'fire' });
    for (const a of ZONE_ARCHETYPES) expect(parseZoneId(a + '_frost')).toMatchObject({ archetype: a, element: 'frost' });
    for (const a of VFX_ARCHETYPES) expect(parseVfxId(a + '_soul')).toMatchObject({ archetype: a, element: 'soul' });
  });
});

describe('visual registries', () => {
  it('resolve exact id → archetype_element → archetype → default', () => {
    const reg = new VisualRegistry<string>('test', PROJECTILE_ARCHETYPES, 'bolt', 'default');
    expect(reg.resolve('bolt_fire')).toBe('default');
    reg.register('bolt', 'bolt');
    expect(reg.resolve('bolt_fire')).toBe('bolt');
    expect(reg.resolve('zz_bolt_fire_big')).toBe('bolt');
    reg.register('bolt_fire', 'bolt_fire');
    expect(reg.resolve('zz_bolt_fire_big')).toBe('bolt_fire');
    expect(reg.resolve('bolt_frost')).toBe('bolt');
    reg.register('zz_bolt_fire_big', 'exact');
    expect(reg.resolve('zz_bolt_fire_big')).toBe('exact');
    expect(reg.resolve('orb_fire')).toBe('default');
    expect(reg.resolve(undefined as unknown as string)).toBe('bolt'); // unknown → default archetype handler
    reg.setDefault('other');
    expect(reg.resolve('orb_fire')).toBe('other');
  });

  it('always hand out a usable built-in visual / handler', () => {
    for (const id of ['bolt_fire', 'unknown', '', 'lob_nature_big']) {
      const v = projectileVisuals.resolve(id)(id, projectileVisuals.parse(id));
      expect(typeof v.update).toBe('function');
      expect(typeof v.spawn).toBe('function');
    }
    for (const id of ['cloud_poison', 'whatever']) expect(typeof zoneVisuals.resolve(id)(id, zoneVisuals.parse(id)).update).toBe('function');
    for (const id of ['explosion_fire', 'nope']) expect(typeof vfxHandlers.resolve(id)).toBe('function');
  });
});

describe('light profiles', () => {
  it('resolve scene / theme / variant with fallbacks and never throw', () => {
    const base = baseLightProfile();
    expect(getLightProfile('no_such_scene')).toBe(base);
    const fw = getLightProfile('fluesterwald');
    expect(fw).not.toBe(base);
    expect(getLightProfile('fluesterwald', 'unknown_theme')).toBe(fw);
    expect(getLightProfile('fluesterwald', undefined, 'eclipse')).not.toBe(fw);
    expect(getLightProfile('fluesterwald', 'unknown_theme', 'no_variant')).toBe(fw);
    const themed = deriveLightProfile('fluesterwald/test_theme', 'fluesterwald', { fog: { density: 0.5 } });
    expect(getLightProfile('fluesterwald', 'test_theme')).toBe(themed);
    expect(themed.fog.density).toBe(0.5);
    expect(themed.fog.color).toBe(fw.fog.color);
    expect(themed.key).toEqual(fw.key);
    for (const scene of ['fluesterwald', 'aschelande', 'versunkenes_reich', 'frostkrone', 'vergessene_wueste', 'abgrund', 'finsternis', 'hub', 'training', 'benchmark', 'portrait']) {
      const p = getLightProfile(scene);
      expect(p.key.intensity).toBeGreaterThan(0);
      expect(p.grading.exposure).toBeGreaterThan(0);
      expect(p.bloom.threshold).toBeGreaterThan(0);
    }
  });
});
