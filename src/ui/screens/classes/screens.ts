/** class_select screen and the 'class_overview' panel. */
import type { ClassDef } from '@/data/types';
import type { ClassId } from '@/shared/ids';
import { topBar } from '../../core/components';
import { Panel, Screen } from '../../core/view';
import { ClassBrowser } from './browser';
import { selectClass } from './character';

/**
 * Params: `mode` 'solo' (confirm starts a solo session, default) | 'profile' (confirm only sets the active class),
 * `classId` preselected class.
 */
export class ClassSelectScreen extends Screen {
  mount(): void {
    const { ctx } = this;
    const mode = this.param<'solo' | 'profile'>('mode', 'solo');
    const p = ctx.profile.profile;
    const selected = this.param<ClassId | null>('classId', p.activeClass ?? p.settings.gameplay.lastClass);
    this.el.classList.add('rd-classscreen');
    const browser = new ClassBrowser(ctx, this.ui, this.scope, {
      selected,
      confirmLabel: mode === 'solo' ? 'Allein aufbrechen' : 'Als aktive Klasse wählen',
      onEmptyBack: () => this.onBack(),
      onConfirm: async (def: ClassDef) => {
        selectClass(ctx, def);
        if (mode === 'solo') {
          await ctx.startSolo(def.id);
        } else {
          ctx.toast(`${def.name} ist jetzt deine aktive Klasse.`, 'good');
          ctx.navigate('main');
        }
      },
    });
    this.el.append(topBar({ title: 'Klasse wählen', sub: mode === 'solo' ? 'Solo-Expedition' : 'Aktive Klasse deines Profils', onBack: () => this.onBack() }), browser.el);
  }
}

/**
 * Panel 'class_overview'. Params:
 *  - `classId`  class shown first (default: active class)
 *  - `pick`     true = picker with a confirm button; `onPick(classId)` is called after the character was selected
 *  - `confirmLabel` label of the confirm button in pick mode
 */
export class ClassOverviewPanel extends Panel {
  override title = 'Klassenübersicht';
  override layout = 'full' as const;

  mount(): void {
    const { ctx } = this;
    const pick = this.param('pick', false);
    const onPick = this.param<((id: ClassId) => void) | null>('onPick', null);
    const p = ctx.profile.profile;
    this.setTitle(pick ? 'Klasse wählen' : 'Klassenübersicht');
    this.el.classList.add('rd-classpanel');
    const browser = new ClassBrowser(ctx, this.ui, this.scope, {
      selected: this.param<ClassId | null>('classId', p.activeClass ?? p.settings.gameplay.lastClass),
      confirmLabel: pick ? this.param('confirmLabel', 'Diese Klasse wählen') : undefined,
      onEmptyBack: () => this.close(),
      onConfirm: (def: ClassDef) => {
        selectClass(ctx, def);
        onPick?.(def.id);
        this.close();
      },
    });
    this.el.appendChild(browser.el);
  }
}
