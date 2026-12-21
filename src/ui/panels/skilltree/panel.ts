/**
 * Skill-tree panel: tab rail (Klasse / Charakter / Vermächtnis / Pakt), pannable tree canvas, node detail
 * sheet, loadout bar with ability picker, saved builds and a node filter.
 *
 * Params: `classId` (default: the active class), `tree` (tree id to open), `node` (node id to select).
 */
import type { AppContext } from '@/app/api';
import { DB } from '@/data/registry';
import type { TalentTreeDef } from '@/data/types';
import { pointsSpentInTree, respecCost, treePool, treeRanks, type PoolId } from '@/meta';
import type { ClassId } from '@/shared/ids';
import { button, iconButton, scrollArea } from '../../core/components';
import { clear, h } from '../../core/dom';
import { fmtInt } from '../../core/format';
import { icon } from '../../core/icon';
import { Panel } from '../../core/view';
import { editState, equipAbility, inCoop, learn, removeBuild, resetTree, saveBuild, unlearn, useBuild, type LoadoutSlot } from './actions';
import { BuildsSheet } from './builds';
import { TreeCanvas } from './canvas';
import { NodeDetailView } from './detail';
import { FilterSheet } from './filter';
import { layoutTree, type TreeLayout } from './layout';
import { LoadoutBar, PickerView, slotKey } from './loadout';
import { availableAbilityIds, buildsView, currentClassPoints, loadoutSlots, pickDetail, pickOptions } from './loadout_model';
import { EMPTY_FILTER, allTabs, defaultTreeId, filterActive, matchNodes, nodeDetail, nodeVisuals, poolDetailText, poolFreeText, treeGroups, type NodeVisual, type TreeFilter, type TreeGroup, type TreeTab } from './model';
import { abilityPreviews, previewAbilityIds } from './preview';
import { SideSheet } from './sidesheet';
import { POOL_TEXT, pointsWord } from './text';

type SheetKind = 'node' | 'picker' | 'builds' | 'filter';

export class SkilltreePanel extends Panel {
  override title = 'Talente';
  override layout = 'full' as const;

  private classId: ClassId | null = null;
  private groups: TreeGroup[] = [];
  private treeId: string | null = null;
  private shownTree: string | null = null;
  private selected: string | null = null;
  private filter: TreeFilter = EMPTY_FILTER;
  private sheetKind: SheetKind | null = null;
  private pickerSlot: LoadoutSlot | null = null;
  private pickerSel: string | null = null;
  private buildSel: number | 'new' | null = null;
  /** Abilities that became available while the panel is open. */
  private readonly fresh = new Set<string>();
  private known = new Set<string>();
  private readonly layouts = new Map<string, TreeLayout>();
  private railSig = '';

  private canvas!: TreeCanvas;
  private sheet!: SideSheet;
  private detail!: NodeDetailView;
  private picker!: PickerView;
  private builds!: BuildsSheet;
  private filterSheet!: FilterSheet;
  private loadout!: LoadoutBar;

  private readonly rail = h('div.st-rail__list');
  private readonly tabEls = new Map<string, { btn: HTMLButtonElement; count: HTMLElement }>();
  private readonly groupEls = new Map<PoolId, HTMLElement>();
  private readonly subEl = h('div.st-top__sub');
  private readonly poolEl = h('div.st-pool', { role: 'status' });
  private readonly treeInfo = h('div.st-treeinfo');
  private readonly banner = h('div.st-banner', { hidden: true });
  private readonly stage = h('div.st-stage');
  private readonly main = h('div.st-main');
  private readonly empty = h('div.st-empty.st-empty--stage', { hidden: true });
  private resetBtn!: HTMLButtonElement;
  private resetNote = h('div.st-top__static', { hidden: true }, icon('seal:gold', 16), h('span', 'Endgültig'));
  private filterBtn!: HTMLButtonElement;
  private buildsBtn!: HTMLButtonElement;
  private filterChip!: HTMLButtonElement;

  constructor(ctx: AppContext, params?: Record<string, unknown>) {
    super(ctx, params);
  }

  // ── mount ──────────────────────────────────────────────────────────────────

  mount(): void {
    const profile = this.ctx.profile.profile;
    const wanted = this.param<string | null>('classId', null) as ClassId | null;
    this.classId = wanted && DB.classes.has(wanted) ? wanted : profile.activeClass && DB.classes.has(profile.activeClass) ? profile.activeClass : null;
    this.el.classList.add('st-root');

    this.canvas = new TreeCanvas(this.scope, { onSelect: (id) => this.onCanvasSelect(id) });
    this.sheet = new SideSheet(() => this.closeSheet());
    this.detail = new NodeDetailView(this.scope, {
      learn: () => this.learnSelected(),
      unlearn: () => this.unlearnSelected(),
      explain: (text) => this.ctx.toast(text, 'info'),
      select: (id) => this.selectNode(id),
    });
    this.picker = new PickerView(this.scope, {
      select: (id) => {
        this.pickerSel = id;
        this.fresh.delete(id);
        this.refresh();
      },
      equip: (id) => this.equip(id),
      showTalent: (treeId, nodeId) => this.showNode(treeId, nodeId),
      explain: (text) => this.ctx.toast(text, 'info'),
    });
    this.builds = new BuildsSheet(this.scope, {
      select: (index) => {
        this.buildSel = index;
        this.renderSheet();
      },
      store: (name) => this.storeBuild(name),
      overwrite: (index) => void this.overwriteBuild(index),
      apply: (index) => void this.applyBuild(index),
      remove: (index) => void this.deleteBuild(index),
      explain: (text) => this.ctx.toast(text, 'info'),
    });
    this.filterSheet = new FilterSheet(this.scope, (f) => {
      this.filter = f;
      this.paintTree();
      this.renderSheet();
    });
    this.loadout = new LoadoutBar((slot) => this.openPicker(slot));

    // header: back (top-left), title, pool budget, actions
    const back = iconButton({ icon: 'back', label: 'Talente schließen', sfx: 'ui_back', onClick: () => this.close() });
    this.filterBtn = iconButton({ icon: 'filter', label: 'Talente hervorheben', onClick: () => this.toggleSheet('filter') });
    this.resetBtn = button({ label: 'Zurücksetzen', sub: ' ', size: 'sm', class: 'st-top__reset', onClick: () => void this.reset() });
    this.buildsBtn = button({ label: 'Builds', size: 'sm', icon: 'journal', class: 'st-top__builds', onClick: () => this.toggleSheet('builds') });
    const top = h(
      'header.st-top',
      back,
      h('div.st-top__title', h('div.st-top__name', 'Talente'), this.subEl),
      this.poolEl,
      h('div.st-top__actions', this.filterBtn, this.resetBtn, this.resetNote, this.buildsBtn),
    );

    this.filterChip = h('button.st-filterchip', { type: 'button', hidden: true }) as HTMLButtonElement;
    this.filterChip.addEventListener('click', () => {
      this.filter = EMPTY_FILTER;
      this.paintTree();
      this.renderSheet();
    });
    this.canvas.overlay.append(this.treeInfo, this.banner, this.filterChip);
    this.stage.append(this.canvas.el, this.empty);
    const rail = scrollArea(this.scope, { class: 'st-rail' }, this.rail);
    this.main.append(rail, this.stage, this.loadout.el, this.sheet.el);
    this.el.append(top, this.main);

    if (this.classId) this.known = availableAbilityIds(profile, this.classId);
    this.sub(this.ctx.profile.on('change', () => this.refresh()));
    const game = this.ctx.game as { on?: (event: 'run', fn: () => void) => () => void } | null;
    if (game && typeof game.on === 'function') {
      try {
        const off = game.on('run', () => this.refreshEditState());
        if (typeof off === 'function') this.sub(off);
      } catch {
        // a session without run events: the edit state is re-read on every profile change
      }
    }

    this.groups = treeGroups(profile, this.classId);
    this.treeId = defaultTreeId(this.groups, this.param<string | null>('tree', null));
    this.refresh();
    const node = this.param<string | null>('node', null);
    if (node && this.currentTree()?.nodes.some((n) => n.id === node)) this.selectNode(node);
  }

  override onBack(): boolean {
    if (this.sheet.isOpen) {
      this.closeSheet();
      return true;
    }
    return false;
  }

  // ── state helpers ──────────────────────────────────────────────────────────

  private currentTree(): TalentTreeDef | null {
    return this.treeId ? (DB.talentTrees.find(this.treeId) ?? null) : null;
  }

  private currentTab(): TreeTab | null {
    return allTabs(this.groups).find((t) => t.treeId === this.treeId) ?? null;
  }

  private layoutOf(tree: TalentTreeDef): TreeLayout {
    let l = this.layouts.get(tree.id);
    if (!l) {
      l = layoutTree(tree);
      this.layouts.set(tree.id, l);
    }
    return l;
  }

  // ── rendering ──────────────────────────────────────────────────────────────

  /** Re-read everything that depends on the profile. Cheap: DOM is updated in place. */
  private refresh(): void {
    const profile = this.ctx.profile.profile;
    this.groups = treeGroups(profile, this.classId);
    this.treeId = defaultTreeId(this.groups, this.treeId);
    this.trackNewAbilities();
    this.renderRail();
    this.renderHeader();
    this.paintTree();
    this.loadout.render(this.classId ? loadoutSlots(profile, this.classId, this.fresh) : [], this.sheetKind === 'picker' && this.pickerSlot ? slotKey(this.pickerSlot) : null);
    this.paintEditState();
    this.renderSheet();
  }

  private renderRail(): void {
    const sig = this.groups.map((g) => `${g.pool}:${g.note ?? ''}:${g.tabs.map((t) => t.treeId).join(',')}`).join('|');
    if (sig !== this.railSig) {
      this.railSig = sig;
      clear(this.rail);
      this.tabEls.clear();
      this.groupEls.clear();
      for (const g of this.groups) {
        const free = h('span.st-group__free');
        this.groupEls.set(g.pool, free);
        const box = h('div.st-railgroup', { data: { pool: g.pool } }, h('div.st-railgroup__head', h('span.st-railgroup__title', g.title), free));
        for (const tab of g.tabs) {
          const count = h('span.st-tab__count');
          const btn = h(
            'button.st-tab',
            { type: 'button', role: 'tab', data: { tree: tab.treeId, role: tab.role }, style: { '--st-accent': tab.color } },
            icon(tab.icon, 26, { frame: 'round' }),
            h('span.st-tab__label', tab.label),
            count,
          );
          btn.addEventListener('click', () => this.showTree(tab.treeId));
          this.tabEls.set(tab.treeId, { btn, count });
          box.appendChild(btn);
        }
        if (g.note) box.appendChild(h('p.st-railgroup__note', g.note));
        this.rail.appendChild(box);
      }
    }
    for (const g of this.groups) {
      const free = this.groupEls.get(g.pool);
      if (free) {
        free.textContent = g.tabs.length ? poolFreeText(g.pool, g.points) : '';
        free.classList.toggle('has-points', g.points.free > 0 && g.pool !== 'permanent');
      }
      for (const tab of g.tabs) {
        const els = this.tabEls.get(tab.treeId);
        if (!els) continue;
        const active = tab.treeId === this.treeId;
        els.btn.classList.toggle('is-active', active);
        els.btn.setAttribute('aria-selected', String(active));
        els.count.textContent = tab.spent > 0 ? fmtInt(tab.spent) : '';
        els.btn.setAttribute('aria-label', `${tab.label}: ${fmtInt(tab.spent)} ${g.pool === 'permanent' ? 'Seelenscherben investiert' : 'Punkte vergeben'}`);
      }
    }
  }

  private renderHeader(): void {
    const profile = this.ctx.profile.profile;
    const def = this.classId ? DB.classes.find(this.classId) : undefined;
    const ch = this.classId ? profile.characters[this.classId] : undefined;
    this.subEl.textContent = def && ch ? `${def.name} · Stufe ${ch.level}` : def ? `${def.name} · noch kein Charakter` : 'Noch keine Klasse gewählt';

    const tab = this.currentTab();
    clear(this.poolEl);
    this.poolEl.hidden = !tab;
    if (tab) {
      const group = this.groups.find((g) => g.pool === tab.pool) as TreeGroup;
      const text = POOL_TEXT[tab.pool];
      this.poolEl.dataset.pool = tab.pool;
      this.poolEl.classList.toggle('has-points', group.points.free > 0);
      this.poolEl.append(icon(text.icon, 26, { frame: 'round' }), h('div.st-pool__text', h('div.st-pool__free', h('b', poolFreeText(tab.pool, group.points)), h('span', ` ${text.unit}`)), h('div.st-pool__detail', poolDetailText(tab.pool, group.points))));
      this.poolEl.setAttribute('aria-label', `${text.unit}: ${poolFreeText(tab.pool, group.points)}, ${poolDetailText(tab.pool, group.points)}`);
    }

    const permanent = tab?.pool === 'permanent';
    this.resetBtn.hidden = !tab || permanent;
    this.resetNote.hidden = !permanent;
    if (tab && !permanent) {
      const cost = respecCost(profile, tab.treeId);
      const sub = this.resetBtn.querySelector('.rd-btn__sub');
      if (sub) sub.textContent = cost.points === 0 ? 'nichts vergeben' : cost.free ? 'kostenlos' : `${fmtInt(cost.gold)} Gold`;
    }
    this.buildsBtn.hidden = !(this.classId && ch);
    this.filterBtn.hidden = !tab;
    this.filterBtn.classList.toggle('is-on', filterActive(this.filter));
  }

  /** Canvas content for the current tree; rebuilds the node DOM only when the tree changed. */
  private paintTree(): void {
    const profile = this.ctx.profile.profile;
    const tree = this.currentTree();
    const tab = this.currentTab();
    this.canvas.el.hidden = !tree || !tab;
    this.empty.hidden = !!(tree && tab);
    if (!tree || !tab) {
      this.shownTree = null;
      clear(this.empty);
      this.empty.append(icon('talent:gold', 40), h('div.rd-h2', 'Noch keine Talentbäume'), h('p', 'Die Spielinhalte dieser Version enthalten noch keine Talentbäume. Sobald sie verfügbar sind, kannst du hier deine Punkte verteilen.'));
      return;
    }
    const visuals = nodeVisuals(profile, tree.id);
    if (this.shownTree !== tree.id) {
      this.shownTree = tree.id;
      this.canvas.setTree(tree, this.layoutOf(tree), tab.pool, tab.color, focusNode(visuals));
    }
    const matches = matchNodes(tree, this.filter);
    const ranks = treeRanks(profile, tree) ?? {};
    const spent = pointsSpentInTree(tree, ranks);
    this.canvas.update(visuals, this.selected, matches, spent);

    clear(this.treeInfo);
    this.treeInfo.style.setProperty('--st-accent', tab.color);
    const unit = tab.pool === 'permanent' ? 'Seelenscherben investiert' : `${pointsWord(spent)} in diesem Baum`;
    this.treeInfo.append(h('div.st-treeinfo__name', tree.name), h('div.st-treeinfo__meta', `${fmtInt(spent)} ${unit}${tab.pool === 'coop' ? ' · mit Partner geteilt' : ''}`));

    const active = filterActive(this.filter);
    this.filterChip.hidden = !active;
    if (active) {
      const n = matches?.size ?? 0;
      clear(this.filterChip);
      this.filterChip.append(icon('filter', 14), h('span', n === 1 ? '1 Treffer' : `${n} Treffer`), icon('close', 14));
      this.filterChip.setAttribute('aria-label', `Filter aktiv (${n} Treffer) – antippen zum Löschen`);
    }
    this.filterBtn.classList.toggle('is-on', active);
  }

  private paintEditState(): void {
    const edit = editState(this.ctx);
    clear(this.banner);
    this.banner.hidden = edit.editable;
    if (!edit.editable) this.banner.append(icon('lock', 16), h('span', `Nur Ansicht – ${edit.hint ?? ''}`));
    this.el.classList.toggle('is-readonly', !edit.editable);
  }

  /** The session changed scene / phase: editing may have become (un)available. */
  private refreshEditState(): void {
    this.paintEditState();
    if (this.sheetKind !== null) this.renderSheet();
  }

  private renderSheet(): void {
    const profile = this.ctx.profile.profile;
    const edit = editState(this.ctx);
    const tree = this.currentTree();
    if (this.sheetKind === 'node') {
      const d = tree && this.selected ? nodeDetail(profile, tree.id, this.selected) : null;
      if (!d) {
        this.closeSheet();
        return;
      }
      const previews = abilityPreviews(profile, this.classId, d.tree.id, d.visual.node.id);
      const hasPreview = previewAbilityIds(d.visual.node).length > 0;
      this.detail.render(d, previews, {
        editable: edit.editable,
        readOnlyHint: edit.hint,
        shared: d.pool === 'coop' && inCoop(this.ctx),
        previewNote: hasPreview && previews.length === 0 ? 'Die Vorschau der Fähigkeit steht zur Verfügung, sobald du einen Charakter dieser Klasse hast.' : null,
      });
      this.sheet.show({ key: 'node', head: this.detail.head, body: this.detail.body, foot: this.detail.foot });
    } else if (this.sheetKind === 'picker') {
      const slot = this.pickerSlot;
      const slots = this.classId ? loadoutSlots(profile, this.classId, this.fresh) : [];
      const view = slot ? slots.find((s) => slotKey(s.slot) === slotKey(slot)) : undefined;
      if (!slot || !view || !this.classId) {
        this.closeSheet();
        return;
      }
      const options = pickOptions(profile, this.classId, slot, this.fresh);
      if (this.pickerSel && !options.some((o) => o.id === this.pickerSel)) this.pickerSel = null;
      const lock = edit.editable ? null : 'Die Fähigkeitenleiste lässt sich nur in der Zuflucht oder in der Trainingshalle ändern.';
      this.picker.render(view, options, this.pickerSel, this.pickerSel ? pickDetail(profile, this.classId, slot, this.pickerSel) : null, lock);
      this.sheet.show({ key: 'picker', wide: true, head: this.picker.head, body: this.picker.body });
    } else if (this.sheetKind === 'builds') {
      if (!this.classId) {
        this.closeSheet();
        return;
      }
      const view = buildsView(profile, this.classId);
      if (typeof this.buildSel === 'number' && !view.builds[this.buildSel]) this.buildSel = null;
      if (this.buildSel === 'new' && !view.canStore) this.buildSel = null;
      if (this.buildSel === null) this.buildSel = view.builds.length > 0 ? 0 : view.canStore ? 'new' : null;
      this.builds.render(view, {
        selected: this.buildSel,
        currentPoints: currentClassPoints(profile, this.classId),
        gold: profile.gold,
        lockHint: edit.editable ? null : 'Builds lassen sich nur in der Zuflucht oder in der Trainingshalle wechseln.',
      });
      this.sheet.show({ key: 'builds', wide: true, head: this.builds.head, body: this.builds.body });
    } else if (this.sheetKind === 'filter') {
      if (!tree) {
        this.closeSheet();
        return;
      }
      const matches = matchNodes(tree, this.filter);
      this.filterSheet.render(tree, this.filter, matches ? matches.size : null);
      this.sheet.show({ key: 'filter', head: this.filterSheet.head, body: this.filterSheet.body, foot: this.filterSheet.foot });
    } else {
      this.sheet.hide();
    }
    this.syncInsets();
  }

  /** Tell the canvas how much of it the open sheet covers. */
  private syncInsets(): void {
    // the tree title in the top-left corner: home / reveal keep nodes below it
    const top = this.treeInfo.offsetHeight > 0 ? this.treeInfo.offsetTop + this.treeInfo.offsetHeight : 0;
    let right = 0;
    if (this.sheet.isOpen) {
      const stage = this.stage.getBoundingClientRect();
      const main = this.main.getBoundingClientRect();
      right = Math.max(0, this.sheet.coveredWidth - (main.right - stage.right));
      // a wide sheet may cover the whole canvas: no point in squeezing the tree into nothing
      if (right > stage.width - 120) right = 0;
    }
    this.canvas.setInsets({ right, top });
  }

  // ── interaction ────────────────────────────────────────────────────────────

  private openSheet(kind: SheetKind): void {
    this.sheetKind = kind;
    if (kind !== 'node') this.selected = null;
    if (kind !== 'picker') this.pickerSlot = null;
    this.refresh();
  }

  private closeSheet(): void {
    if (this.sheetKind === null && !this.sheet.isOpen) return;
    this.sheetKind = null;
    this.selected = null;
    this.pickerSlot = null;
    this.sheet.hide();
    this.refresh(); // re-syncs the canvas insets
  }

  private toggleSheet(kind: SheetKind): void {
    if (this.sheetKind === kind) this.closeSheet();
    else this.openSheet(kind);
  }

  private showTree(treeId: string): void {
    if (this.treeId === treeId) return;
    this.treeId = treeId;
    this.selected = null;
    if (this.sheetKind === 'node') this.sheetKind = null;
    this.refresh();
  }

  private onCanvasSelect(id: string | null): void {
    if (id) this.selectNode(id);
    else if (this.sheetKind === 'node') this.closeSheet();
  }

  private selectNode(id: string): void {
    this.selected = id;
    this.sheetKind = 'node';
    this.pickerSlot = null;
    this.refresh();
    this.canvas.reveal(id);
  }

  /** Jump to a node in any tree (from the picker's "Talent zeigen"). */
  private showNode(treeId: string, nodeId: string): void {
    if (!allTabs(this.groups).some((t) => t.treeId === treeId)) {
      this.ctx.toast('Dieser Talentbaum ist für den aktuellen Charakter nicht verfügbar.', 'info');
      return;
    }
    this.treeId = treeId;
    this.selectNode(nodeId);
    this.canvas.reveal(nodeId, true);
  }

  private learnSelected(): void {
    if (this.treeId && this.selected) learn(this.ctx, this.treeId, this.selected);
  }

  private unlearnSelected(): void {
    if (this.treeId && this.selected) unlearn(this.ctx, this.treeId, this.selected);
  }

  private async reset(): Promise<void> {
    const tree = this.currentTree();
    if (!tree) return;
    const profile = this.ctx.profile.profile;
    const edit = editState(this.ctx);
    const cost = respecCost(profile, tree.id);
    // nothing to confirm when meta will refuse anyway: let it explain why
    if (!edit.editable || cost.points === 0 || profile.gold < cost.gold) {
      resetTree(this.ctx, tree.id);
      return;
    }
    const pool = treePool(tree);
    const freed = `${fmtInt(cost.points)} ${pool === 'coop' ? (cost.points === 1 ? 'Paktpunkt wird' : 'Paktpunkte werden') : cost.points === 1 ? 'Punkt wird' : 'Punkte werden'} wieder frei.`;
    const price = cost.free ? 'Die erste Rücksetzung dieses Baums ist kostenlos.' : `Kosten: ${fmtInt(cost.gold)} Gold (du besitzt ${fmtInt(profile.gold)}).`;
    const extra = pool === 'coop' ? ' Der Pakt ist geteilt – das gilt auch für deinen Partner.' : pool === 'class' ? ' Fähigkeiten, die nur durch diese Talente verfügbar sind, verlassen die Leiste.' : '';
    const ok = await this.ctx.confirm({ title: `„${tree.name}“ zurücksetzen?`, text: `${freed} ${price}${extra}`, ok: cost.free ? 'Kostenlos zurücksetzen' : `Für ${fmtInt(cost.gold)} Gold zurücksetzen`, cancel: 'Abbrechen', danger: true });
    if (!ok || this.scope.disposed) return;
    if (resetTree(this.ctx, tree.id).ok && this.sheetKind === 'node') this.closeSheet();
  }

  private openPicker(slot: LoadoutSlot): void {
    if (!this.classId) return;
    if (this.sheetKind === 'picker' && this.pickerSlot && slotKey(this.pickerSlot) === slotKey(slot)) {
      this.closeSheet();
      return;
    }
    const profile = this.ctx.profile.profile;
    const ch = profile.characters[this.classId];
    this.pickerSlot = slot;
    this.selected = null;
    this.sheetKind = 'picker';
    // start on something new if there is any, else on what is equipped
    const options = pickOptions(profile, this.classId, slot, this.fresh);
    const current = slot.kind === 'skill' ? ch?.skills[slot.index] : slot.kind === 'ultimate' ? ch?.ultimate : ch?.soulAct;
    this.pickerSel = options.find((o) => o.isNew && !o.current)?.id ?? options.find((o) => o.id === current)?.id ?? options[0]?.id ?? null;
    if (this.pickerSel) this.fresh.delete(this.pickerSel);
    this.refresh();
  }

  private equip(id: string): void {
    if (!this.classId || !this.pickerSlot) return;
    if (equipAbility(this.ctx, this.classId, this.pickerSlot, id).ok) this.fresh.delete(id);
  }

  private storeBuild(name: string): void {
    if (!this.classId) return;
    const res = saveBuild(this.ctx, this.classId, name);
    if (res.ok) {
      this.buildSel = res.index;
      this.renderSheet();
    }
  }

  private async overwriteBuild(index: number): Promise<void> {
    if (!this.classId) return;
    const build = this.ctx.profile.profile.characters[this.classId]?.builds[index];
    if (!build) return;
    const ok = await this.ctx.confirm({ title: 'Build überschreiben?', text: `„${build.name}“ wird durch deine aktuellen Talente und deine Fähigkeitenleiste ersetzt.`, ok: 'Überschreiben', cancel: 'Abbrechen' });
    if (ok && !this.scope.disposed) saveBuild(this.ctx, this.classId, build.name, index);
  }

  private async applyBuild(index: number): Promise<void> {
    if (!this.classId) return;
    const profile = this.ctx.profile.profile;
    const view = buildsView(profile, this.classId).builds[index];
    if (!view) return;
    const price = view.cost > 0 ? `Der Wechsel kostet ${fmtInt(view.cost)} Gold (25 Gold je zurückgenommenem Punkt; du besitzt ${fmtInt(profile.gold)}).` : 'Der Wechsel ist kostenlos, weil kein Punkt zurückgenommen wird.';
    const ok = await this.ctx.confirm({ title: `„${view.name}“ anwenden?`, text: `Deine Klassentalente und die Fähigkeitenleiste werden durch den Build ersetzt. ${price}`, ok: view.cost > 0 ? `Für ${fmtInt(view.cost)} Gold anwenden` : 'Anwenden', cancel: 'Abbrechen' });
    if (ok && !this.scope.disposed) useBuild(this.ctx, this.classId, index);
  }

  private async deleteBuild(index: number): Promise<void> {
    if (!this.classId) return;
    const build = this.ctx.profile.profile.characters[this.classId]?.builds[index];
    if (!build) return;
    const ok = await this.ctx.confirm({ title: 'Build löschen?', text: `„${build.name}“ wird entfernt. Deine aktuellen Talente bleiben unverändert.`, ok: 'Löschen', cancel: 'Abbrechen', danger: true });
    if (ok && !this.scope.disposed) removeBuild(this.ctx, this.classId, index);
  }

  /** Abilities that became available since the last look are marked in the loadout bar and announced. */
  private trackNewAbilities(): void {
    if (!this.classId) return;
    const profile = this.ctx.profile.profile;
    const ch = profile.characters[this.classId];
    const now = availableAbilityIds(profile, this.classId);
    for (const id of now) {
      if (this.known.has(id)) continue;
      this.fresh.add(id);
      const def = DB.abilities.find(id);
      if (!def) continue;
      const slotted = ch?.ultimate === id || !!ch?.skills.includes(id);
      const slot: LoadoutSlot = def.slot === 'ultimate' ? { kind: 'ultimate' } : { kind: 'skill', index: 0 };
      const text = slotted ? `${def.name} freigeschaltet und ausgerüstet.` : `Neue Fähigkeit: ${def.name}`;
      if (slotted) this.ui.toast(text, 'loot');
      else this.ui.toast(text, 'loot', { action: { label: 'Ausrüsten', run: () => this.openPicker(slot) } });
    }
    for (const id of Array.from(this.fresh)) if (!now.has(id)) this.fresh.delete(id);
    this.known = now;
  }
}

/** Node the canvas centres on when a tree is opened: the deepest progress, else the entry of the tree. */
function focusNode(visuals: readonly NodeVisual[]): string | null {
  let deepest: NodeVisual | null = null;
  for (const v of visuals) if (v.rank > 0 && (!deepest || v.node.pos.y > deepest.node.pos.y)) deepest = v;
  if (deepest) return deepest.node.id;
  let entry: NodeVisual | null = null;
  for (const v of visuals) {
    if (!entry || v.node.pos.y < entry.node.pos.y || (v.node.pos.y === entry.node.pos.y && v.canLearn && !entry.canLearn)) entry = v;
  }
  return entry?.node.id ?? null;
}
