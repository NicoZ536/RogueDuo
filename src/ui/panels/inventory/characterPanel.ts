/**
 * Panel 'character': the character sheet of the active class (no class switcher — that lives in the lobby).
 *
 *   openPanel('character')                      // overview
 *   openPanel('character', { tab: 'stats' })    // overview | stats | abilities | bonuses | statistics | cosmetics
 */
import { DB } from '@/data/registry';
import type { ClassId } from '@/shared/ids';
import { badge, button, kv, progressBar, scrollArea, sectionTitle, segmented, tabs } from '../../core/components';
import { clear, h } from '../../core/dom';
import { icon } from '../../core/icon';
import { hasPanel } from '../../core/registry';
import { Panel } from '../../core/view';
import { classIcon } from '../../screens/shared';
import {
  STAT_GROUP_NAMES,
  abilityList,
  bonusVm,
  identityVm,
  runContext,
  sheetFor,
  statGroups,
  statisticsVm,
  type AbilityVm,
  type BarVm,
  type RunContext,
  type StatGroupId,
  type StatRowVm,
} from './characterModel';
import { cosmeticGroups, equipCosmetic, unequipCosmetic, type CosmeticResult, type CosmeticVm } from './cosmetics';
import { emptyState, setEl } from './parts';

export type CharacterTab = 'overview' | 'stats' | 'abilities' | 'bonuses' | 'statistics' | 'cosmetics';
const TABS: { id: CharacterTab; label: string; icon: string }[] = [
  { id: 'overview', label: 'Übersicht', icon: 'user' },
  { id: 'stats', label: 'Werte', icon: 'stats' },
  { id: 'abilities', label: 'Fähigkeiten', icon: 'talent' },
  { id: 'bonuses', label: 'Boni', icon: 'link' },
  { id: 'statistics', label: 'Statistik', icon: 'trophy' },
  { id: 'cosmetics', label: 'Zier', icon: 'crown' },
];
/** Headline numbers on the overview (ids of stat rows). */
const KEY_STATS = ['attack', 'maxHp', 'ehp', 'armor', 'critChance', 'moveSpeed'];

export class CharacterPanel extends Panel {
  override title = 'Charakter';
  override layout = 'full' as const;

  private tab: CharacterTab = this.param<CharacterTab>('tab', 'overview');
  private group: StatGroupId = 'offense';
  private content!: HTMLElement;
  private runSig = '';
  private sessionEl: HTMLElement | null = null;

  mount(): void {
    this.el.classList.add('rd-char');
    if (!TABS.some((t) => t.id === this.tab)) this.tab = 'overview';
    const nav = tabs({
      items: TABS,
      value: this.tab,
      vertical: true,
      onChange: (id) => {
        this.tab = id as CharacterTab;
        this.content.scrollTop = 0;
        this.render();
      },
    });
    this.content = scrollArea(this.scope, { class: 'rd-char__content' });
    this.el.append(scrollArea(this.scope, { class: 'rd-char__nav' }, nav.el), this.content);

    this.sub(
      this.ctx.profile.on('change', ({ what }) => {
        if (what !== 'settings') this.render();
      }),
    );
    const game = this.ctx.game;
    if (game) {
      this.sub(
        game.on('run', () => {
          if (this.runSignature() !== this.runSig) this.render();
        }),
      );
      // live session numbers on the statistics tab
      this.scope.interval(() => {
        if (this.tab === 'statistics' && this.sessionEl) this.fillSession(this.sessionEl);
      }, 1000);
    }
    this.render();
  }

  private get classId(): ClassId | null {
    return this.ctx.profile.profile.activeClass;
  }

  private runSignature(): string {
    const run = runContext(this.ctx.game);
    return run.boons ? `${run.expeditionName}|${JSON.stringify(run.boons)}|${run.modifiers.join(',')}` : '';
  }

  private render(): void {
    const el = this.content;
    clear(el);
    this.sessionEl = null;
    this.runSig = this.runSignature();
    const profile = this.ctx.profile.profile;
    const classId = this.classId;
    const id = classId ? identityVm(profile, classId) : null;
    if (!classId || !id) {
      el.appendChild(
        emptyState(
          'user',
          'Noch kein Charakter',
          'Wähle eine Klasse – danach findest du hier Werte, Fähigkeiten und Boni deines Charakters.',
          button({ label: 'Klasse wählen', variant: 'primary', onClick: () => this.ctx.navigate('class_select') }),
        ),
      );
      return;
    }
    this.setTitle(`Charakter · ${id.className}`);
    const run = runContext(this.ctx.game);
    switch (this.tab) {
      case 'overview':
        this.renderOverview(el, classId, run);
        break;
      case 'stats':
        this.renderStats(el, classId, run);
        break;
      case 'abilities':
        this.renderAbilities(el, classId, run);
        break;
      case 'bonuses':
        this.renderBonuses(el, classId, run);
        break;
      case 'statistics':
        this.renderStatistics(el, classId);
        break;
      case 'cosmetics':
        this.renderCosmetics(el);
        break;
    }
  }

  // ── overview ───────────────────────────────────────────────────────────────

  private bar(vm: BarVm, variant: 'gold' | 'soul' | 'pact'): HTMLElement {
    const p = progressBar({ value: vm.progress, max: 1, variant: variant === 'soul' ? 'soul' : 'gold', thick: true });
    p.el.setAttribute('aria-label', `${vm.label} ${vm.level}: ${vm.text}`);
    return h(
      'div.rd-char-bar',
      { class: `rd-char-bar--${variant}` },
      h('div.rd-char-bar__head', h('span.rd-char-bar__label', `${vm.label} `, h('b', String(vm.level))), h('span.rd-char-bar__text', vm.text)),
      p.el,
    );
  }

  private renderOverview(el: HTMLElement, classId: ClassId, run: RunContext): void {
    const profile = this.ctx.profile.profile;
    const id = identityVm(profile, classId);
    if (!id) return;
    const def = DB.classes.find(classId);
    const wrap = h('div.rd-char-over');
    if (run.expeditionName) wrap.appendChild(h('div.rd-char-run', icon('compass', 16), h('span', `Unterwegs: ${run.expeditionName}. Segen und Modifikatoren dieser Expedition sind in allen Werten enthalten.`)));

    const left = h(
      'div',
      h(
        'div.rd-char-id',
        { style: { '--rd-accent': id.classColor } },
        h('div.rd-char-id__sigil', icon(def ? classIcon(def).split(':')[0] as string : 'user', 30)),
        h(
          'div.rd-grow',
          { style: { minWidth: '0' } },
          h('div.rd-char-id__name', id.playerName),
          h('div.rd-char-id__class', id.title ? `${id.title} · ${id.className}` : id.className),
          id.classTitle ? h('div.rd-char-id__sub', id.classTitle) : null,
        ),
      ),
      h('div.rd-char-bars', this.bar(id.level, 'gold'), this.bar(id.soul, 'soul'), this.bar(id.pact, 'pact')),
    );

    const right = h('div');
    const built = sheetFor(profile, classId, run);
    if (built) {
      const rows = statGroups(built.sheet, def).flatMap((g) => g.rows.map((r) => ({ row: r, group: g.name })));
      const keys = h('div.rd-char-keys');
      for (const key of KEY_STATS) {
        const hit = rows.find((r) => r.row.id === key);
        if (!hit) continue;
        keys.appendChild(
          h('button.rd-char-key', { type: 'button', data: { stat: key }, onclick: () => this.statSheet(hit.row, hit.group) }, h('span.rd-char-key__value', hit.row.value), h('span.rd-char-key__label', hit.row.label)),
        );
      }
      right.appendChild(keys);
    } else {
      right.appendChild(h('p.rd-char-hint', 'Für diese Klasse sind noch keine Spielwerte hinterlegt.'));
    }
    if (id.passive) {
      right.appendChild(
        h('div.rd-card.rd-card--accent.rd-char-passive', { style: { '--rd-accent': id.classColor } }, h('div.rd-listrow__title', `Klassenmechanik: ${id.passive.name}`), h('p', id.passive.desc)),
      );
    }
    wrap.append(left, right);
    el.appendChild(wrap);
  }

  // ── stats ──────────────────────────────────────────────────────────────────

  private statSheet(row: StatRowVm, group: string): void {
    this.ui.sheet({ title: row.label, sub: `${group} · tippe daneben zum Schließen`, icon: 'stats', iconFrame: 'round', body: row.desc, stats: [{ label: 'Aktueller Wert', value: row.value }] });
  }

  private renderStats(el: HTMLElement, classId: ClassId, run: RunContext): void {
    const built = sheetFor(this.ctx.profile.profile, classId, run);
    if (!built) {
      el.appendChild(emptyState('stats', 'Keine Werte', 'Für diese Klasse sind noch keine Spielwerte hinterlegt.'));
      return;
    }
    const groups = statGroups(built.sheet, DB.classes.find(classId));
    const seg = segmented<StatGroupId>({
      label: 'Wertegruppe',
      options: groups.map((g) => ({ value: g.id, label: g.name })),
      value: this.group,
      onChange: (g) => {
        this.group = g;
        fill();
        this.content.scrollTop = 0;
      },
    });
    const list = h('div.rd-char-stats');
    const fill = (): void => {
      clear(list);
      const g = groups.find((x) => x.id === this.group) ?? groups[0];
      if (!g) return;
      for (const row of g.rows) {
        list.appendChild(
          h(
            'button.rd-char-stat',
            { type: 'button', data: { stat: row.id }, onclick: () => this.statSheet(row, STAT_GROUP_NAMES[g.id]) },
            h('span.rd-char-stat__label', row.label),
            h('span.rd-char-stat__value', { class: [row.tone && `is-${row.tone}`, row.raw === 0 && row.id !== 'critDamage' && 'is-zero'] }, row.value),
            icon('info', 14),
          ),
        );
      }
    };
    fill();
    el.append(h('div.rd-char-statbar', seg.el), list);
    if (run.expeditionName) el.appendChild(h('p.rd-char-hint', 'Die Werte enthalten die Segen und Modifikatoren der laufenden Expedition.'));
  }

  // ── abilities ──────────────────────────────────────────────────────────────

  private abilityTile(a: AbilityVm): HTMLElement {
    const meta = a.sheet?.stats.find((s) => s.label === 'Abklingzeit')?.value;
    const el = h(
      'button.rd-char-abil',
      { type: 'button', class: a.sheet ? undefined : 'is-empty', data: { ability: a.key } },
      icon(a.icon, 44, { frame: 'ability', dim: !a.sheet }),
      h('span.rd-char-abil__text', h('span.rd-char-abil__slot', a.slot), h('div.rd-char-abil__name', a.name), meta ? h('div.rd-char-abil__meta', `Abklingzeit ${meta}`) : null),
    );
    el.addEventListener('click', () => {
      if (a.sheet) this.ui.sheet({ ...a.sheet, icon: a.icon, iconFrame: 'ability' });
      else this.ui.sheet({ title: a.slot, sub: 'Nicht belegt', icon: 'lock', iconFrame: 'round', body: a.emptyText || 'Dieser Platz ist noch leer.' });
    });
    return el;
  }

  private renderAbilities(el: HTMLElement, classId: ClassId, run: RunContext): void {
    const profile = this.ctx.profile.profile;
    const built = sheetFor(profile, classId, run);
    const id = identityVm(profile, classId);
    if (!built || !id) {
      el.appendChild(emptyState('talent', 'Keine Fähigkeiten', 'Für diese Klasse sind noch keine Fähigkeiten hinterlegt.'));
      return;
    }
    if (id.passive) {
      el.append(
        sectionTitle('Klassenmechanik'),
        h('div.rd-card.rd-card--accent.rd-char-passive', { style: { '--rd-accent': id.classColor, marginTop: '0' } }, h('div.rd-listrow__title', id.passive.name), h('p', id.passive.desc)),
      );
    }
    el.appendChild(sectionTitle('Ausgerüstete Fähigkeiten'));
    const grid = h('div.rd-char-abils');
    for (const a of abilityList(profile, classId, built.loadout, run)) grid.appendChild(this.abilityTile(a));
    el.append(grid, h('p.rd-char-hint', 'Tippe eine Fähigkeit an: Die Zahlen berücksichtigen deine Talente, Ausrüstung und aktiven Boni.'));
    if (hasPanel('skilltree')) el.appendChild(button({ label: 'Plätze im Talentbaum belegen', icon: 'talent', onClick: () => void this.ui.openPanel('skilltree') }));
  }

  // ── bonuses ────────────────────────────────────────────────────────────────

  private renderBonuses(el: HTMLElement, classId: ClassId, run: RunContext): void {
    const vm = bonusVm(this.ctx.profile.profile, classId, run);

    if (vm.boons) {
      el.appendChild(sectionTitle(`Segen dieser Expedition${vm.boons.length ? ` · ${vm.boons.length}` : ''}`));
      if (vm.boons.length === 0) el.appendChild(h('p.rd-char-hint', 'Noch kein Segen gewählt. Schreine, Ereignisse und manche Raumbelohnungen bieten dir Segen an – sie gelten bis zum Ende der Expedition.'));
      else {
        const grid = h('div.rd-char-abils');
        for (const b of vm.boons) {
          grid.appendChild(
            h(
              'button.rd-char-abil',
              {
                type: 'button',
                data: { boon: b.id },
                onclick: () => this.ui.sheet({ title: b.name, sub: 'Segen · gilt für diese Expedition', icon: b.icon, iconFrame: 'talent', rarity: b.rarity, body: b.desc, stats: b.maxStacks > 1 ? [{ label: 'Stapel', value: `${b.stacks} / ${b.maxStacks}` }] : [] }),
              },
              icon(b.icon, 44, { frame: 'talent' }),
              h('span.rd-char-abil__text', h('div.rd-char-abil__name', { class: `rd-rarity-${b.rarity}` }, b.name), b.maxStacks > 1 ? h('div.rd-char-abil__meta', `Stapel ${b.stacks} / ${b.maxStacks}`) : null),
            ),
          );
        }
        el.appendChild(grid);
      }
    }

    el.appendChild(sectionTitle('Set-Boni'));
    if (vm.sets.length === 0) el.appendChild(h('p.rd-char-hint', 'Kein Set-Teil angelegt. Schon zwei Teile desselben Sets wecken seinen ersten Bonus – Set-Teile erkennst du im Lager am grünen Kettensymbol.'));
    else {
      const grid = h('div.rd-char-bonus');
      for (const s of vm.sets) grid.appendChild(setEl(s));
      el.appendChild(grid);
    }

    el.appendChild(sectionTitle('Artefakt-Resonanzen'));
    if (vm.resonances.length === 0) el.appendChild(h('p.rd-char-hint', 'Keine Resonanz in Reichweite. Manche Artefakte verstärken sich gegenseitig, wenn du beide gleichzeitig trägst – der Hinweis steht in der Beschreibung des Artefakts.'));
    else {
      const grid = h('div.rd-char-bonus');
      for (const r of vm.resonances) {
        grid.appendChild(
          h('div.rd-char-res', { class: r.active ? 'is-active' : undefined }, h('div.rd-char-res__head', h('span', `${r.a} + ${r.b}`), r.active ? badge('Aktiv', { tone: 'gold' }) : badge('Ruht')), h('div', r.active ? r.desc : `${r.desc} Trage beide Artefakte, um die Resonanz zu wecken.`)),
        );
      }
      el.appendChild(grid);
    }

    if (vm.elixirs.length) {
      el.appendChild(sectionTitle('Vorbereitete Elixiere'));
      const grid = h('div.rd-char-bonus');
      for (const e of vm.elixirs) grid.appendChild(h('div.rd-char-res.is-active', h('div.rd-char-res__head', h('span', { class: `rd-rarity-${e.rarity}` }, e.name)), h('div', e.desc)));
      el.appendChild(grid);
    }
  }

  // ── statistics ─────────────────────────────────────────────────────────────

  private fillSession(el: HTMLElement): void {
    const classId = this.classId;
    if (!classId) return;
    const vm = statisticsVm(this.ctx.profile.profile, classId, this.ctx.game);
    clear(el);
    for (const r of vm.session ?? []) el.appendChild(kv(r.label, r.value));
  }

  private renderStatistics(el: HTMLElement, classId: ClassId): void {
    const profile = this.ctx.profile.profile;
    const vm = statisticsVm(profile, classId, this.ctx.game);
    const className = DB.classes.find(classId)?.name ?? 'Charakter';
    const cols = h('div.rd-char-statcols');
    const col = (title: string, rows: { label: string; value: string }[]): HTMLElement => {
      const body = h('div');
      for (const r of rows) body.appendChild(kv(r.label, r.value));
      cols.appendChild(h('div', sectionTitle(title), body));
      return body;
    };
    col(`${className} – Lebenswerk`, vm.character);
    col('Gemeinsame Kampagne', vm.account);
    if (vm.session) this.sessionEl = col('Diese Sitzung', vm.session);
    el.appendChild(cols);
    if (vm.character.every((r) => r.value === '0' || r.value.startsWith('0'))) el.appendChild(h('p.rd-char-hint', 'Noch ist hier wenig los. Brich zu deiner ersten Expedition auf – jede Tat wird hier festgehalten.'));
  }

  // ── cosmetics ──────────────────────────────────────────────────────────────

  private toggleCosmetic(c: CosmeticVm): void {
    let res!: CosmeticResult;
    this.ctx.profile.update('character', (p) => {
      res = c.equipped ? unequipCosmetic(p, c.def.kind) : equipCosmetic(p, c.def.id);
    });
    if (!res.ok) {
      this.ctx.toast(res.error, 'bad');
      return;
    }
    const classId = this.classId;
    if (classId && this.ctx.game) this.ctx.game.updateLoadout(this.ctx.profile.buildLoadout(classId));
  }

  private renderCosmetics(el: HTMLElement): void {
    const groups = cosmeticGroups(this.ctx.profile.profile);
    if (groups.length === 0) {
      el.appendChild(emptyState('crown', 'Noch keine Zier', 'Titel, Auren und Banner verdienst du dir durch Erfolge, Bosse und die Geschichte der Kampagne.'));
      return;
    }
    for (const g of groups) {
      el.appendChild(sectionTitle(`${g.name} · ${g.owned} / ${g.items.length}`));
      const grid = h('div.rd-char-cos');
      for (const c of g.items) {
        const swatch = /^#[0-9a-f]{6}$/i.test(c.def.value) ? c.def.value : undefined;
        const body = [
          h('span.rd-char-cosm__swatch', { style: swatch && c.owned ? { '--rd-swatch': swatch } : undefined }, icon(c.owned ? g.icon : 'lock', 20)),
          h('span.rd-char-cosm__text', h('div.rd-char-cosm__name', c.def.name), h('div.rd-char-cosm__desc', c.owned ? c.def.desc : `Freischalten: ${c.def.unlockDesc}`)),
        ];
        if (c.owned) {
          grid.appendChild(
            h(
              'button.rd-char-cosm',
              { type: 'button', class: c.equipped ? 'is-equipped' : undefined, data: { cosmetic: c.def.id }, aria: { pressed: c.equipped, label: `${c.def.name}: ${c.equipped ? 'angelegt, tippen zum Ablegen' : 'tippen zum Anlegen'}` }, onclick: () => this.toggleCosmetic(c) },
              ...body,
              c.equipped ? h('span.rd-char-cosm__state', icon('check', 20)) : null,
            ),
          );
        } else {
          grid.appendChild(h('div.rd-char-cosm.is-locked', { data: { cosmetic: c.def.id } }, ...body));
        }
      }
      el.appendChild(grid);
    }
    el.appendChild(h('p.rd-char-hint', 'Tippe eine freigeschaltete Zier an, um sie anzulegen oder wieder abzulegen. Pro Art kann eine getragen werden.'));
  }
}
