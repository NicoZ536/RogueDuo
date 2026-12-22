/**
 * Node detail sheet content: description with rank values (current → next), requirements with marks, the
 * refusal reason from meta, exclusive alternatives, the ability before/after preview and the learn / unlearn
 * buttons. The elements are created once and re-rendered in place, so a held "Lernen" button keeps repeating.
 */
import type { TalentKind } from '@/data/types';
import { badge, button, scrollArea } from '../../core/components';
import { clear, h } from '../../core/dom';
import { fmtDesc, fmtInt } from '../../core/format';
import { icon } from '../../core/icon';
import type { Scope } from '../../core/lifecycle';
import { descParts, rankTable, type NodeDetail, type VisualState } from './model';
import type { AbilityPreview } from './preview';
import { KIND_HINTS, KIND_NAMES } from './text';

export interface DetailCallbacks {
  learn(): void;
  unlearn(): void;
  /** Explain why a greyed-out button does nothing. */
  explain(text: string): void;
  select(nodeId: string): void;
}

export interface DetailContext {
  editable: boolean;
  readOnlyHint: string | null;
  /** The shared co-op tree: changes apply to both players. */
  shared: boolean;
  /** Gold for taking one rank back (0 = free) and the gold the player has. */
  unlearnGold: number;
  gold: number;
  /** Why no ability preview can be shown although the node has one (no character yet). */
  previewNote: string | null;
}

const STATE_TEXT: Record<VisualState, string> = {
  maxed: 'Vollständig gelernt',
  allocated: 'Gelernt',
  available: 'Verfügbar',
  locked: 'Gesperrt',
  excluded: 'Ausgeschlossen',
};

/** Small copy of a tree node's frame (same CSS as on the canvas). */
export function nodeBadge(kind: TalentKind, state: VisualState, iconId: string, size = 48): HTMLElement {
  return h('span.st-node.st-node--static', { data: { kind, state }, style: { '--st-node': `${size}px` } }, h('span.st-node__shape', h('span.st-node__face', icon(iconId, Math.round(size * 0.53))), h('span.st-node__mark')));
}

/**
 * Call `step` on tap and, while the button is held, repeatedly until it returns false.
 * Returns a cleanup function.
 */
export function holdRepeat(btn: HTMLElement, step: () => boolean, firstDelay = 450, interval = 170): () => void {
  let timer: ReturnType<typeof setTimeout> | null = null;
  let repeated = false;
  const stop = (): void => {
    if (timer !== null) clearTimeout(timer);
    timer = null;
  };
  const tick = (): void => {
    repeated = true;
    timer = step() ? setTimeout(tick, interval) : null;
  };
  const down = (e: PointerEvent): void => {
    if (e.pointerType === 'mouse' && e.button !== 0) return;
    repeated = false;
    stop();
    timer = setTimeout(tick, firstDelay);
  };
  const click = (e: MouseEvent): void => {
    stop();
    if (repeated) {
      // the hold already did the work: swallow the click that ends it
      repeated = false;
      e.stopImmediatePropagation();
      e.preventDefault();
      return;
    }
    step();
  };
  const menu = (e: Event): void => e.preventDefault();
  btn.addEventListener('pointerdown', down);
  btn.addEventListener('pointerup', stop);
  btn.addEventListener('pointercancel', stop);
  btn.addEventListener('pointerleave', stop);
  btn.addEventListener('click', click);
  btn.addEventListener('contextmenu', menu);
  return () => {
    stop();
    btn.removeEventListener('pointerdown', down);
    btn.removeEventListener('pointerup', stop);
    btn.removeEventListener('pointercancel', stop);
    btn.removeEventListener('pointerleave', stop);
    btn.removeEventListener('click', click);
    btn.removeEventListener('contextmenu', menu);
  };
}

function setOff(btn: HTMLButtonElement, off: boolean): void {
  // aria-disabled instead of disabled: the button stays tappable and explains itself
  btn.classList.toggle('is-off', off);
  btn.setAttribute('aria-disabled', String(off));
}

export function previewCard(p: AbilityPreview): HTMLElement {
  const card = h('div.st-preview', { data: { ability: p.ability.id, mode: p.mode } });
  card.appendChild(
    h(
      'div.st-preview__head',
      icon(p.ability.icon, 36, { frame: 'ability' }),
      h('div.st-preview__title', h('div.st-preview__name', p.ability.name), h('div.st-preview__sub', p.mode === 'grant' ? 'Wird freigeschaltet' : p.ability.slot === 'ultimate' ? 'Ultimative Fähigkeit' : p.ability.slot === 'dash' ? 'Ausweichen' : p.ability.slot === 'basic' ? 'Grundangriff' : 'Fähigkeit')),
      p.mode === 'grant' ? badge('Neu', { tone: 'gold' }) : null,
    ),
  );
  if (p.rows.length > 0) {
    const table = h('div.st-preview__table', { class: p.mode === 'grant' ? 'is-single' : undefined });
    if (p.mode === 'change') table.append(h('span.st-preview__col'), h('span.st-preview__col', p.columns[0]), h('span.st-preview__col.is-after', p.columns[1]));
    for (const r of p.rows) {
      const tone = r.better === true ? 'is-better' : r.better === false ? 'is-worse' : r.changed ? 'is-changed' : '';
      table.appendChild(h('span.st-preview__label', r.label));
      if (p.mode === 'change') table.appendChild(h('span.st-preview__before', r.before ?? '–'));
      table.appendChild(h('span.st-preview__after', { class: tone || undefined, data: { key: r.key } }, r.after));
    }
    card.appendChild(table);
  }
  const notes: string[] = [...p.notes];
  if (p.mode === 'change') {
    if (p.newBehaviour) notes.push('Neues Verhalten – wie in der Talentbeschreibung oben.');
    if (p.otherChanges > 0) notes.push(p.otherChanges === 1 ? 'Ein weiterer Wert ändert sich wie oben beschrieben.' : `${p.otherChanges} weitere Werte ändern sich wie oben beschrieben.`);
    if (p.numbersUnchanged && !p.newBehaviour && p.notes.length === 0) notes.push('Die Zahlenwerte bleiben gleich – das Talent ändert, wie die Fähigkeit wirkt.');
  }
  for (const n of notes) card.appendChild(h('div.st-preview__note', n));
  if (p.after.desc) card.appendChild(h('div.st-preview__desc', fmtDesc(p.after.desc, p.after.params)));
  return card;
}

export class NodeDetailView {
  readonly head = h('div.st-detail__head');
  readonly body: HTMLElement;
  readonly foot: HTMLElement;
  private readonly why = h('div.st-detail__why');
  private readonly learnBtn: HTMLButtonElement;
  private readonly unlearnBtn: HTMLButtonElement;
  private learnReason: string | null = null;
  private unlearnReason: string | null = null;
  private nodeKey = '';

  constructor(
    scope: Scope,
    private readonly cb: DetailCallbacks,
  ) {
    this.body = scrollArea(scope, { class: 'st-detail' });
    this.learnBtn = button({ label: 'Lernen', variant: 'primary', class: 'st-detail__learn' });
    this.unlearnBtn = button({ label: 'Verlernen', sub: ' ', class: 'st-detail__unlearn' });
    scope.add(
      holdRepeat(this.learnBtn, () => {
        if (this.learnReason !== null) {
          this.cb.explain(this.learnReason);
          return false;
        }
        this.cb.learn();
        return this.learnReason === null; // render() ran synchronously through the profile change
      }),
    );
    this.unlearnBtn.addEventListener('click', () => {
      if (this.unlearnReason !== null) this.cb.explain(this.unlearnReason);
      else this.cb.unlearn();
    });
    this.foot = h('div.st-detail__foot', this.why, h('div.st-detail__buttons', this.unlearnBtn, this.learnBtn));
  }

  render(d: NodeDetail, previews: readonly AbilityPreview[], c: DetailContext): void {
    const v = d.visual;
    const node = v.node;
    const sameNode = this.nodeKey === `${d.tree.id}/${node.id}`;
    const scroll = sameNode ? this.body.scrollTop : 0;
    this.nodeKey = `${d.tree.id}/${node.id}`;

    // head
    clear(this.head);
    this.head.append(
      nodeBadge(node.kind, v.state, node.icon),
      h(
        'div.st-detail__title',
        h('div.st-detail__name', node.name),
        h('div.st-detail__meta', h('span.st-kind', { data: { kind: node.kind }, title: KIND_HINTS[node.kind] }, KIND_NAMES[node.kind]), h('span.st-detail__rank', d.rankText)),
      ),
    );

    // body
    clear(this.body);
    const state = h('div.st-detail__state', { data: { state: v.state } }, STATE_TEXT[v.state]);
    this.body.appendChild(h('div.st-detail__line', state, h('span.st-detail__hint', KIND_HINTS[node.kind])));

    const desc = h('p.st-detail__desc');
    let hasNext = false;
    const parts = descParts(node, v.rank);
    for (let i = 0; i < parts.length; i++) {
      const part = parts[i] as (typeof parts)[number];
      if (part.kind === 'text') desc.appendChild(document.createTextNode(part.text));
      else if (part.kind === 'value') desc.appendChild(h('b.st-val', part.text));
      else if (part.kind === 'from') desc.append(h('span.st-val.is-from', part.text), h('span.st-val__arrow', ' → '));
      else {
        hasNext = hasNext || v.rank > 0;
        desc.appendChild(h('b.st-val.is-to', part.text));
      }
    }
    this.body.appendChild(desc);
    if (hasNext) this.body.appendChild(h('div.st-detail__legend', h('span.st-val.is-from', 'aktuell'), h('span.st-val__arrow', ' → '), h('b.st-val.is-to', `Rang ${v.rank + 1}`)));

    const table = rankTable(node);
    if (table.length > 0) {
      const box = h('div.st-ranks', h('span.st-ranks__label', 'Je Rang'));
      for (const line of table) {
        const row = h('span.st-ranks__row');
        line.values.forEach((val, i) => {
          if (i > 0) row.appendChild(document.createTextNode(' / '));
          row.appendChild(h('span', { class: i + 1 === v.rank ? 'is-current' : i === v.rank ? 'is-next' : undefined }, val));
        });
        box.appendChild(row);
      }
      this.body.appendChild(box);
    }

    if (d.requirements.length > 0) {
      this.body.appendChild(h('div.st-detail__section', 'Voraussetzungen'));
      const list = h('ul.st-reqs');
      for (const r of d.requirements) list.appendChild(h('li.st-req', { class: r.met ? 'is-met' : 'is-unmet', data: { kind: r.kind } }, icon(r.met ? 'check' : 'close', 14), h('span', r.text)));
      this.body.appendChild(list);
    }

    if (d.alternatives.length > 0) {
      this.body.appendChild(h('div.st-detail__section', 'Entweder – oder'));
      const list = h('div.st-alts');
      for (const alt of d.alternatives) {
        const b = h(
          'button.st-alt',
          { type: 'button', data: { node: alt.node.id, state: alt.state } },
          nodeBadge(alt.node.kind, alt.state, alt.node.icon, 36),
          h('span.st-alt__text', h('span.st-alt__name', alt.node.name), h('span.st-alt__state', alt.rank > 0 ? 'Gewählt' : STATE_TEXT[alt.state])),
        );
        b.addEventListener('click', () => this.cb.select(alt.node.id));
        list.appendChild(b);
      }
      this.body.appendChild(list);
    }

    if (previews.length > 0) {
      this.body.appendChild(h('div.st-detail__section', previews[0]?.mode === 'grant' && previews.length === 1 ? 'Neue Fähigkeit' : 'Auswirkung auf die Fähigkeit'));
      for (const p of previews) this.body.appendChild(previewCard(p));
    } else if (c.previewNote) {
      this.body.appendChild(h('div.st-detail__note', c.previewNote));
    }

    if (c.shared) this.body.appendChild(h('div.st-detail__note.is-soul', icon('duo:soul', 16), h('span', 'Der Pakt gehört euch beiden: Diese Entscheidung gilt auch für deinen Partner.')));
    if (d.pool === 'permanent') this.body.appendChild(h('div.st-detail__note', icon('seal:gold', 16), h('span', 'Vermächtnis-Freischaltungen sind endgültig und werden mit Seelenscherben bezahlt.')));
    this.body.scrollTop = scroll;

    // foot
    const maxed = v.rank >= node.maxRank;
    this.learnReason = !c.editable ? c.readOnlyHint : d.learn.ok ? null : (d.learn.reason ?? 'Dieses Talent kann gerade nicht gelernt werden.');
    const poor = c.unlearnGold > c.gold ? `Verlernen kostet ${fmtInt(c.unlearnGold)} Gold, du hast ${fmtInt(c.gold)}.` : null;
    this.unlearnReason = !c.editable ? c.readOnlyHint : d.refund.ok ? poor : (d.refund.reason ?? 'Dieses Talent kann nicht verlernt werden.');
    const price = this.unlearnBtn.querySelector('.rd-btn__sub');
    if (price) price.textContent = d.pool === 'permanent' ? 'endgültig' : c.unlearnGold > 0 ? `${fmtInt(c.unlearnGold)} Gold` : 'kostenlos';
    setOff(this.learnBtn, this.learnReason !== null);
    setOff(this.unlearnBtn, this.unlearnReason !== null);
    this.unlearnBtn.hidden = v.rank === 0; // nothing to take back yet
    clear(this.why);
    const reason = !c.editable ? c.readOnlyHint : maxed ? null : this.learnReason;
    if (maxed && c.editable) this.why.append(icon('check', 14), h('span', d.refund.ok || !d.refund.reason ? 'Maximaler Rang erreicht.' : `Maximaler Rang erreicht. ${d.refund.reason}`));
    else if (reason) this.why.append(icon('lock', 14), h('span', reason));
    this.why.dataset.tone = maxed && c.editable ? 'good' : 'bad';
    this.why.hidden = !this.why.firstChild;
  }
}
