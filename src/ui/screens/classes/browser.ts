/**
 * Class browser: class list, animated 3D portrait and a scrolling detail column. Used by the class_select
 * screen, the lobby class picker and the in-game 'class_overview' panel.
 */
import type { AppContext } from '@/app/api';
import { DB } from '@/data/registry';
import type { AbilityDef, ClassDef } from '@/data/types';
import type { ClassId, WeaponFamilyId } from '@/shared/ids';
import { badge, button, pips, scrollArea, sectionTitle } from '../../core/components';
import { clear, h } from '../../core/dom';
import { fmtDesc, fmtInt, fmtMeters, fmtSeconds } from '../../core/format';
import { icon } from '../../core/icon';
import type { Scope } from '../../core/lifecycle';
import type { SheetOptions, UiRoot } from '../../core/types';
import { WEAPON_GLYPHS, WEAPON_NAMES, availableClasses, classIcon } from '../shared';

export interface ClassBrowserOptions {
  selected?: ClassId | null;
  /** Label of the confirm button; omit for a read-only overview. */
  confirmLabel?: string;
  onConfirm?(def: ClassDef): void | Promise<void>;
  /** Called when "back" should leave an empty browser. */
  onEmptyBack?(): void;
}

const COMPLEXITY = ['', 'Einsteigerfreundlich', 'Fortgeschritten', 'Anspruchsvoll'];

/** Tooltip content for an ability (base values from the definition). */
export function abilitySheet(a: AbilityDef, resourceName: string): SheetOptions {
  const stats: { label: string; value: string }[] = [];
  if (a.cooldown > 0) stats.push({ label: 'Abklingzeit', value: fmtSeconds(a.cooldown) });
  if (a.charges && a.charges > 1) stats.push({ label: 'Aufladungen', value: fmtInt(a.charges) });
  if (a.cost > 0) stats.push({ label: 'Kosten', value: `${fmtInt(a.cost)} ${resourceName}` });
  else if (a.cost < 0) stats.push({ label: 'Erzeugt', value: `${fmtInt(-a.cost)} ${resourceName}` });
  if (a.range > 0) stats.push({ label: 'Reichweite', value: fmtMeters(a.range) });
  const kind = a.slot === 'basic' ? 'Grundangriff' : a.slot === 'dash' ? 'Ausweichen' : a.slot === 'ultimate' ? 'Ultimative Fähigkeit' : 'Fähigkeit';
  return { title: a.name, sub: kind, icon: a.icon, iconFrame: 'ability', body: fmtDesc(a.desc, a.params), stats };
}

export class ClassBrowser {
  readonly el: HTMLElement;
  private readonly classes: ClassDef[];
  private readonly listEl = h('div.rd-classes__list');
  private readonly stageEl = h('div.rd-classes__stage');
  private readonly detailEl: HTMLElement;
  private readonly footEl = h('div.rd-classes__foot');
  private readonly tiles = new Map<ClassId, HTMLButtonElement>();
  private current: ClassDef | null = null;
  private weapon: WeaponFamilyId | null = null;
  private portrait: { update(dt: number): void; dispose(): void } | null = null;
  private confirmBtn: HTMLButtonElement | null = null;
  private busy = false;

  constructor(
    private readonly ctx: AppContext,
    private readonly ui: UiRoot,
    private readonly scope: Scope,
    private readonly opts: ClassBrowserOptions = {},
  ) {
    this.classes = availableClasses();
    this.detailEl = scrollArea(scope, { class: 'rd-classes__detail' });
    this.el = h('div.rd-classes');

    if (this.classes.length === 0) {
      this.el.classList.add('rd-classes--empty');
      this.el.append(
        h(
          'div.rd-lobby__busy',
          icon('scroll:gold', 44),
          h('div.rd-h2', 'Noch keine Klassen verfügbar'),
          h('p.rd-text-sm.rd-dim', 'Die Spielinhalte dieser Version enthalten noch keine spielbaren Klassen.'),
          opts.onEmptyBack ? button({ label: 'Zurück', onClick: opts.onEmptyBack }) : null,
        ),
      );
      return;
    }

    const profile = ctx.profile.profile;
    for (const def of this.classes) {
      const level = profile.characters[def.id]?.level;
      const tile = h(
        'button.rd-classtile',
        { type: 'button', style: { '--rd-accent': def.color }, data: { class: def.id } },
        icon(classIcon(def), 34, { frame: 'round' }),
        h('span.rd-classtile__text', h('span.rd-classtile__name', def.name), h('span.rd-classtile__role', level ? `Stufe ${fmtInt(level)}` : (def.role.split(' · ')[0] ?? def.role))),
      );
      tile.addEventListener('click', () => this.select(def.id));
      this.tiles.set(def.id, tile);
      this.listEl.appendChild(tile);
    }
    this.el.append(scrollArea(scope, { class: 'rd-classes__listwrap' }, this.listEl), this.stageEl, h('div.rd-classes__info', this.detailEl, this.footEl));

    if (opts.confirmLabel) {
      this.confirmBtn = button({ label: opts.confirmLabel, variant: 'primary', block: true, onClick: () => void this.confirm() });
      this.footEl.appendChild(this.confirmBtn);
    }
    scope.add(() => this.disposePortrait());
    scope.raf((dt) => this.portrait?.update(dt));

    const initial = this.classes.find((c) => c.id === opts.selected) ?? this.classes[0]!;
    this.select(initial.id);
  }

  get selected(): ClassDef | null {
    return this.current;
  }

  select(id: ClassId): void {
    const def = this.classes.find((c) => c.id === id);
    if (!def || def === this.current) return;
    this.current = def;
    this.weapon = def.weapons[0] ?? null;
    for (const [cid, tile] of this.tiles) tile.classList.toggle('is-active', cid === id);
    this.el.style.setProperty('--rd-accent', def.color);
    this.renderStage(def);
    this.renderDetail(def);
  }

  private disposePortrait(): void {
    const p = this.portrait;
    this.portrait = null;
    try {
      p?.dispose();
    } catch (err) {
      console.warn('[classes] portrait dispose failed', err);
    }
  }

  private renderStage(def: ClassDef): void {
    this.disposePortrait();
    clear(this.stageEl);
    const canvas = h('canvas.rd-classes__canvas');
    const figure = h('div.rd-classes__figure', canvas);
    this.stageEl.append(figure, h('div.rd-classes__name', def.name), h('div.rd-classes__title', def.title));
    // size the square portrait from the laid-out stage (falls back to a sane default before layout)
    const box = this.stageEl.getBoundingClientRect();
    const size = Math.round(Math.max(120, Math.min(box.width || 220, (box.height || 300) - 64, 360)));
    canvas.style.width = canvas.style.height = `${size}px`;
    try {
      this.portrait = this.ctx.renderer.createPortrait('class', def.id, canvas, { size, animated: true, weapon: this.weapon ?? undefined, yaw: 0.35 });
    } catch (err) {
      console.warn('[classes] portrait unavailable', err);
      canvas.remove();
      figure.appendChild(icon(classIcon(def), Math.min(size, 140), { frame: 'round' }));
    }
  }

  private renderDetail(def: ClassDef): void {
    const d = this.detailEl;
    clear(d);
    d.scrollTop = 0;
    const res = def.resource;
    const complexity = Math.max(1, Math.min(3, Math.round(def.complexity)));

    d.append(
      h(
        'div.rd-row.rd-wrap',
        badge(def.role, { tone: 'gold' }),
        h('span.rd-chip', h('i.rd-dot', { style: { background: res.color } }), res.name),
        h('span.rd-row.rd-classes__complexity', h('span.rd-note', 'Komplexität'), pips(complexity, 3, `Komplexität ${complexity} von 3`), h('span.rd-note', COMPLEXITY[complexity] ?? '')),
      ),
      h('p.rd-text-sm.rd-classes__desc', def.desc),
    );

    // weapons: tapping one shows it on the portrait and explains its basic attack
    d.appendChild(sectionTitle('Waffenfamilien'));
    const weapons = h('div.rd-classes__weapons');
    for (const w of def.weapons) {
      const b = h('button.rd-chip.rd-chipbtn', { type: 'button', class: w === this.weapon ? 'is-active' : undefined }, icon(WEAPON_GLYPHS[w] ?? 'sword', 26, { frame: 'round' }), WEAPON_NAMES[w] ?? w);
      b.addEventListener('click', () => {
        this.weapon = w;
        for (const c of Array.from(weapons.children)) c.classList.toggle('is-active', c === b);
        this.renderStage(def);
        const basic = DB.abilities.find(def.basicAttacks[w]);
        if (basic) this.ui.sheet({ ...abilitySheet(basic, res.name), sub: `Grundangriff · ${WEAPON_NAMES[w] ?? w}` });
      });
      weapons.appendChild(b);
    }
    d.appendChild(weapons);

    // starter skills (+ dash) with tooltips
    const skillIds = [...def.starterSkills, def.dash];
    const skills = skillIds.map((id) => DB.abilities.find(id)).filter((a): a is AbilityDef => a !== undefined);
    if (skills.length) {
      d.appendChild(sectionTitle('Startfähigkeiten'));
      const row = h('div.rd-classes__skills');
      for (const a of skills) {
        const b = h('button.rd-skill', { type: 'button', aria: { label: a.name } }, icon(a.icon, 44, { frame: 'ability' }), h('span.rd-skill__name', a.name));
        b.addEventListener('click', () => this.ui.sheet(abilitySheet(a, res.name)));
        row.appendChild(b);
      }
      d.appendChild(row);
    }

    d.appendChild(sectionTitle('Klassenmechanik'));
    d.appendChild(h('div.rd-card.rd-card--accent', { style: { '--rd-accent': def.color } }, h('div.rd-listrow__title', def.passive.name), h('div.rd-text-sm.rd-dim', def.passive.desc)));

    d.appendChild(sectionTitle('Spezialisierungen'));
    const specs = h('div.rd-classes__specs');
    for (const spec of def.specs) {
      const ult = DB.abilities.find(spec.ultimate);
      const c = h(
        'button.rd-card.rd-card--accent.rd-spec',
        { type: 'button', style: { '--rd-accent': spec.color } },
        icon(spec.icon, 36, { frame: 'talent' }),
        h('span.rd-spec__text', h('span.rd-spec__name', { style: { color: spec.color } }, spec.name), h('span.rd-spec__desc', spec.desc)),
      );
      c.addEventListener('click', () =>
        this.ui.sheet({
          title: spec.name,
          sub: `Spezialisierung · ${def.name}`,
          icon: spec.icon,
          iconFrame: 'talent',
          body: ult ? `${spec.desc}\n\nUltimative Fähigkeit – ${ult.name}: ${fmtDesc(ult.desc, ult.params)}` : spec.desc,
        }),
      );
      specs.appendChild(c);
    }
    d.appendChild(specs);

    d.appendChild(sectionTitle('Geschichte'));
    d.appendChild(h('p.rd-text-sm.rd-dim.rd-italic.rd-classes__lore', def.lore));
  }

  private async confirm(): Promise<void> {
    if (this.busy || !this.current || !this.opts.onConfirm) return;
    this.busy = true;
    if (this.confirmBtn) this.confirmBtn.disabled = true;
    try {
      await this.opts.onConfirm(this.current);
    } catch (err) {
      console.error('[classes] confirm failed', err);
      this.ctx.toast('Das hat nicht geklappt. Bitte versuche es erneut.', 'bad');
    } finally {
      this.busy = false;
      if (this.confirmBtn && !this.scope.disposed) this.confirmBtn.disabled = false;
    }
  }
}
