// @vitest-environment happy-dom
/** Library tab "Zustände": every status and every interaction of the registry is explained, with the numbers of the data. */
import { afterEach, describe, expect, it } from 'vitest';
import { DB } from '@/data/registry';
import type { StatusDef } from '@/data/types';
import { STATUS_IDS } from '@/shared/ids';
import { registerScreen } from '@/ui/core/registry';
import type { UiRoot } from '@/ui/core/types';
import { createUi } from '@/ui/core/ui';
import { Screen } from '@/ui/core/view';
import '@/ui/panels/codex';
import { stackingText, statusDetail, statusGroups } from '@/ui/panels/codex/library/statusModel';
import { makeCtx } from './fixtures';

const listed = (): StatusDef[] => statusGroups().flatMap((g) => g.rows);

describe('status reference: model', () => {
  it('lists all 32 statuses exactly once', () => {
    expect(STATUS_IDS.length).toBe(32);
    expect(listed().map((s) => s.id).sort()).toEqual([...STATUS_IDS].sort());
  });

  it('gives each one duration, stacks and its numbers from the data', () => {
    const de = (n: number): string => String(Math.round(n * 10) / 10).replace('.', ',');
    for (const def of listed()) {
      const vm = statusDetail(def.id)!;
      const fact = (label: string): string | undefined => vm.facts.find((f) => f.label === label)?.value;
      expect(def.desc.length, def.id).toBeGreaterThan(10);
      expect(fact('Dauer'), def.id).toBe(`${de(def.duration)} s`);
      expect(fact('Stapel'), def.id).toContain(def.maxStacks > 1 ? `bis zu ${def.maxStacks}` : 'stapelt nicht');
      expect(fact('Danach immun'), def.id).toBe(def.immunityAfter ? `${de(def.immunityAfter)} s` : undefined);
      expect(vm.stats.length, def.id).toBe(def.stats?.length ?? 0);
      if (def.tickInterval) expect(fact(def.kind === 'buff' ? 'Heilung' : 'Schaden'), def.id).toContain(`alle ${de(def.tickInterval)} s`);
    }
    expect(stackingText(DB.statuses.get('bleed'))).toContain('eigener Dauer');
    expect(statusDetail('gibt_es_nicht')).toBeNull();
  });

  it('shows every interaction at each status it involves, and every status synergy', () => {
    for (const d of DB.statusInteractions.all()) {
      const at = listed().filter((s) => statusDetail(s.id)!.reactions.some((r) => r.def.id === d.id)).map((s) => s.id);
      expect(at, d.id).toContain(d.has);
      if (d.incomingStatus) expect(at, d.id).toContain(d.incomingStatus);
    }
    // the result knows where it comes from
    expect(statusDetail('freeze')!.reactions.map((r) => r.def.id)).toContain('chill_freeze');
    const fire = statusDetail('poison')!.reactions.find((r) => r.def.id === 'poison_fire')!;
    expect(fire.parts).toBe('Gift + Treffer (Feuer)');
    expect(fire.rules).toBe('ab 2 Stapeln · bewirkt Brennen · verbraucht Gift · höchstens alle 1 s');
    for (const s of DB.synergies.all()) {
      const t = s.trigger;
      const need = t.kind === 'status_hit' ? [t.status] : t.kind === 'status_status' ? [t.a, t.b] : [];
      for (const id of need) expect(statusDetail(id)!.synergies.map((x) => x.id), `${s.id} at ${id}`).toContain(s.id);
    }
  });
});

describe('status reference: tab', () => {
  let ui: UiRoot | null = null;
  let root: HTMLElement;
  afterEach(() => {
    ui?.dispose();
    ui = null;
    root?.remove();
  });

  it('is a library tab that explains every status on tap', async () => {
    const ctx = await makeCtx({ seed: 'mid', scene: 'hub' });
    root = document.createElement('div');
    document.body.appendChild(root);
    registerScreen('game', (c, p) => new (class extends Screen {
      override backTarget = null;
      mount(): void {}
    })(c, p));
    ui = createUi(ctx, root, { transitions: false, backHandling: false, guards: false });
    ui.show('game');
    ui.openPanel('library', { tab: 'zustaende' });
    const el = root.querySelector<HTMLElement>('[data-panel="library"]')!;
    expect(el.querySelector<HTMLElement>('[data-tabview]')!.dataset.tabview).toBe('zustaende');
    expect(root.textContent).toContain('Zustände');
    const seen: string[] = [];
    for (const g of statusGroups()) {
      el.querySelector<HTMLElement>(`.rd-cx-acc__head[data-group="${g.kind}"]:not(.is-open)`)?.click();
      for (const d of g.rows) {
        el.querySelector<HTMLElement>(`[data-row="${d.id}"]`)!.click();
        const detail = el.querySelector<HTMLElement>('.rd-cx-split__detail')!;
        expect(detail.querySelector<HTMLElement>('[data-status]')!.dataset.status).toBe(d.id);
        expect(detail.textContent).toContain(d.name);
        expect(detail.textContent).toContain(d.desc);
        expect(detail.querySelectorAll('[data-reaction]').length).toBe(statusDetail(d.id)!.reactions.length);
        seen.push(d.id);
      }
    }
    expect(seen.length).toBe(32);
  });
});
