/**
 * Side sheet of the skill-tree panel: slides in from the right edge over the canvas (never over the whole
 * tree) and hosts the node details, the loadout picker, the saved builds and the filter.
 * Local to this panel — the UI kit's bottom sheet would cover the tree in landscape.
 */
import { iconButton } from '../../core/components';
import { h } from '../../core/dom';

export interface SheetContent {
  /** Identifies what is shown ('node', 'picker', 'builds', 'filter'). */
  key: string;
  wide?: boolean;
  head: Node;
  body: Node;
  foot?: Node | null;
}

export class SideSheet {
  readonly el: HTMLElement;
  private readonly headSlot = h('div.st-sheet__headslot');
  private readonly bodySlot = h('div.st-sheet__body');
  private readonly footSlot = h('div.st-sheet__foot');
  private current: SheetContent | null = null;

  constructor(private readonly onClose: () => void) {
    const close = iconButton({ icon: 'close', label: 'Details schließen', sfx: 'ui_back', variant: 'plain', onClick: () => this.onClose() });
    this.el = h('aside.st-sheet', { aria: { hidden: 'true' } }, h('header.st-sheet__head', this.headSlot, close), this.bodySlot, this.footSlot);
    // taps inside the sheet must not reach the canvas underneath
    this.el.addEventListener('pointerdown', (e) => e.stopPropagation());
  }

  get key(): string | null {
    return this.current?.key ?? null;
  }
  get isOpen(): boolean {
    return this.current !== null;
  }
  /** Width the sheet covers at the right edge of the panel body (for the canvas insets). */
  get coveredWidth(): number {
    return this.current ? this.el.offsetWidth : 0;
  }

  show(content: SheetContent): void {
    const same = this.current && this.current.head === content.head && this.current.body === content.body && (this.current.foot ?? null) === (content.foot ?? null);
    this.current = content;
    this.el.classList.toggle('is-wide', !!content.wide);
    this.el.dataset.sheet = content.key;
    if (!same) {
      this.headSlot.replaceChildren(content.head);
      this.bodySlot.replaceChildren(content.body);
      if (content.foot) this.footSlot.replaceChildren(content.foot);
      else this.footSlot.replaceChildren();
      this.footSlot.hidden = !content.foot;
    }
    this.el.classList.add('is-open');
    this.el.setAttribute('aria-hidden', 'false');
  }

  hide(): void {
    if (!this.current) return;
    this.current = null;
    this.el.classList.remove('is-open');
    this.el.setAttribute('aria-hidden', 'true');
  }
}
