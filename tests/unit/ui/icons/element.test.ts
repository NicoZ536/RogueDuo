// @vitest-environment happy-dom
import { describe, expect, it } from 'vitest';
import { iconEl, iconSvg } from '../../../../src/ui/icons';

describe('iconEl', () => {
  it('returns a detached <svg> element carrying the same markup as iconSvg', () => {
    const el = iconEl('skull:soul', { size: 20 });
    expect(el.tagName.toLowerCase()).toBe('svg');
    expect(el.parentNode).toBeNull();
    expect(el.getAttribute('width')).toBe('20');
    expect(el.getAttribute('viewBox')).toBe('0 0 24 24');
    expect(el.getAttribute('data-glyph')).toBe('skull');
    expect(el.getAttribute('aria-hidden')).toBe('true');
    expect(el.querySelectorAll('path').length).toBeGreaterThan(0);
    expect(iconSvg('skull:soul', { size: 20 })).toContain(el.querySelector('path')!.getAttribute('d')!);
  });

  it('creates independent elements with distinct gradient ids', () => {
    const host = document.createElement('div');
    for (let i = 0; i < 60; i++) host.appendChild(iconEl('flame:fire', { frame: i % 2 ? 'ability' : 'item' }));
    document.body.appendChild(host);
    const ids = [...host.querySelectorAll('[id]')].map((e) => e.id);
    expect(ids.length).toBe(60);
    expect(new Set(ids).size).toBe(60);
    expect(host.children.length).toBe(60);
    host.remove();
  });

  it('falls back to rune1 and supports innerHTML usage', () => {
    expect(iconEl('missing-glyph').getAttribute('data-glyph')).toBe('rune1');
    const host = document.createElement('span');
    host.innerHTML = iconSvg('gem:epic', { frame: 'item', title: 'Edelstein' });
    const svg = host.firstElementChild!;
    expect(svg.getAttribute('role')).toBe('img');
    expect(svg.getAttribute('aria-label')).toBe('Edelstein');
    expect(svg.querySelector('title')!.textContent).toBe('Edelstein');
  });
});
