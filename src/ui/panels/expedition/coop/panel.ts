/**
 * 'coop' panel — Koop-Übersicht. Tabs: Seelenband (both players, link quality, pact), Seelenakte (shared soul
 * energy, equipped soul acts with resonance, switching the own act) and Synergien (codex for the current pair).
 *
 * Params: { tab?: 'bond' | 'acts' | 'synergies' }.
 */
import { DB } from '@/data/registry';
import type { SynergyDef } from '@/data/types';
import { FEATURE, featureLevel, setSoulAct } from '@/meta';
import type { LinkStats } from '@/net/api';
import { badge, button, progressBar, scrollArea, segmented, signalBars, tabs } from '../../../core/components';
import { append, clear, h } from '../../../core/dom';
import { fmtInt, fmtMs, fmtPercent, fmtSeconds } from '../../../core/format';
import { icon } from '../../../core/icon';
import type { Scope } from '../../../core/lifecycle';
import { Panel } from '../../../core/view';
import { ROUTE_TEXT, classIcon } from '../../../screens/shared';
import { BASE_REVIVE_TOKENS } from '../portal/model';
import { compactTabs, emptyState, headerRow, pushLoadout, sessionInfo, statTile, type PlayerInfo, type SessionInfo } from '../shared';
import { linkQualityText, pactView, soulActOptions, synergyCodex, type SoulActOption, type SynergyEntry } from './model';

type CoopTab = 'bond' | 'acts' | 'synergies';
const TABS: { id: CoopTab; label: string; icon: string }[] = [
  { id: 'bond', label: 'Seelenband', icon: 'link' },
  { id: 'acts', label: 'Seelenakte', icon: 'soul' },
  { id: 'synergies', label: 'Synergien', icon: 'duo' },
];

const SYNERGY_GLYPH: Record<SynergyDef['trigger']['kind'], string> = { status_hit: 'crit', zone_ability: 'tornado', status_status: 'link', zone_zone: 'spiral', ability_ability: 'duo' };

export function synergyIcon(def: SynergyDef): string {
  return `${SYNERGY_GLYPH[def.trigger.kind]}:${def.color}`;
}

export class CoopPanel extends Panel {
  override title = 'Koop-Übersicht';
  override layout = 'full' as const;

  private tab: CoopTab = 'bond';
  private link: { connected: boolean; reconnecting: boolean; stats: LinkStats | null } | null = null;
  private renderScope: Scope | null = null;
  private readonly mainEl = h('div.rdx-main.rdx-main--coop');
  private selectedAct: string | null = null;
  private selectedSynergy: string | null = null;
  private synergyFilter: 'pair' | 'all' = 'pair';
  private runKey = '';

  mount(): void {
    this.el.classList.add('rdx-body', 'rdx-coop');
    const wanted = this.param<CoopTab | null>('tab', null);
    if (wanted && TABS.some((t) => t.id === wanted)) this.tab = wanted;
    const game = this.ctx.game;
    const session = game?.session;
    if (game && session) this.link = { connected: session.state.link === 'connected', reconnecting: session.state.link === 'reconnecting', stats: session.state.stats };

    const head = headerRow({ backLabel: 'Koop-Übersicht schließen', onBack: () => this.close() });
    const tabCtl = tabs({
      items: TABS,
      value: this.tab,
      onChange: (id) => {
        this.tab = id as CoopTab;
        this.render();
      },
    });
    compactTabs(tabCtl.el, TABS);
    const pact = pactView(this.ctx.profile.profile);
    const tree = button({ label: 'Koop-Talente', icon: 'talent', size: 'sm', onClick: () => this.ui.openPanel('skilltree', { tree: 'coop' }) });
    tree.dataset.role = 'open-tree';
    if (pact.points.free > 0) tree.appendChild(h('i.rdx-tabdot.is-claim', { title: 'Freie Paktpunkte' }, fmtInt(pact.points.free)));
    head.el.append(tabCtl.el, h('div.rd-grow'), tree);
    this.el.append(head.el, this.mainEl);

    this.sub(this.ctx.profile.on('change', (e) => e.what !== 'settings' && this.render()));
    if (game) {
      this.sub(
        game.on('link', (l) => {
          this.link = l;
          if (this.tab === 'bond') this.render();
        }),
      );
      this.sub(game.on('run', () => this.onRun()));
    }
    this.runKey = this.computeRunKey();
    this.render();
  }

  override onResume(): void {
    this.render();
  }

  private computeRunKey(): string {
    const run = this.ctx.game?.run;
    if (!run) return '';
    return [run.scene, Math.floor(run.soulEnergy), run.soulEnergyMax, this.ctx.game?.hud.reviveTokens ?? '', run.players.map((p) => (p ? `${p.name}/${p.classId}/${p.level}/${p.connected}/${p.soulAct ?? ''}` : '-')).join('|')].join(';');
  }

  private onRun(): void {
    const key = this.computeRunKey();
    if (key === this.runKey) return;
    this.runKey = key;
    this.render();
  }

  private render(): void {
    if (this.scope.disposed) return;
    this.renderScope?.dispose();
    const scope = (this.renderScope = this.scope.child());
    clear(this.mainEl);
    const info = sessionInfo(this.ctx);
    if (this.tab === 'bond') this.renderBond(scope, info);
    else if (this.tab === 'acts') this.renderActs(scope, info);
    else this.renderSynergies(scope, info);
  }

  // ── Seelenband ─────────────────────────────────────────────────────────────
  private playerCard(p: PlayerInfo | null, placeholder: string): HTMLElement {
    if (!p) return h('div.rdx-pcard.is-empty', icon('user', 34, { frame: 'round', dim: true }), h('div.rdx-pcard__name', 'Kein Partner'), h('div.rd-note', placeholder));
    const def = DB.classes.find(p.classId);
    return h(
      'div.rdx-pcard',
      { class: p.connected ? undefined : 'is-offline', style: { '--rdx-accent': def?.color ?? 'var(--rd-gold)' }, data: { player: p.index } },
      icon(def ? classIcon(def) : 'user', 40, { frame: 'round' }),
      h('div.rdx-pcard__name.rd-ellipsis', p.name),
      h('div.rd-note.rd-ellipsis', p.title ?? (p.local ? 'Du' : 'Dein Partner')),
      h('div.rdx-pcard__class', `${def?.name ?? 'Unbekannte Klasse'} · Stufe ${fmtInt(p.level)}`),
      p.connected ? null : badge('Nicht verbunden', { tone: 'bad' }),
    );
  }

  private renderBond(scope: Scope, info: SessionInfo): void {
    const profile = this.ctx.profile.profile;
    const pact = pactView(profile);
    const game = info.game;

    // link between the two cards
    const linkEl = h('div.rdx-bond');
    if (info.partner && game && game.role !== 'solo') {
      const stats = this.link?.stats ?? null;
      const connected = info.partner.connected && (this.link ? this.link.connected : true);
      const q = connected ? (stats ? stats.quality : 0) : 0;
      append(linkEl, [
        icon('link:soul', 26),
        stats && connected ? signalBars(q).el : null,
        h('div.rdx-bond__text', this.link?.reconnecting ? 'Verbindung wird wiederhergestellt …' : !connected ? 'Getrennt' : stats ? linkQualityText(q) : 'Verbunden'),
        stats && connected ? h('div.rd-note.rd-num', `${fmtMs(stats.rtt)} · ${ROUTE_TEXT[stats.route]}`) : null,
        stats && connected && stats.loss > 0.005 ? h('div.rd-note.rd-num', `Paketverlust ${fmtPercent(stats.loss, 1)}`) : null,
      ]);
    } else {
      linkEl.append(icon('link', 26, { dim: true }), h('div.rdx-bond__text.rd-dim', game ? 'Solo' : 'Keine Sitzung'));
    }

    const soloHint = game ? 'Du bist allein unterwegs. Über „Lobby erstellen“ im Hauptmenü lädst du jemanden ein.' : 'Starte ein Spiel im Hauptmenü, um dein Seelenband zu knüpfen.';
    const duo = h('div.rdx-duo', info.local ? this.playerCard(info.local, '') : h('div.rdx-pcard.is-empty', icon('user', 34, { frame: 'round', dim: true }), h('div.rdx-pcard__name', 'Kein Charakter'), h('div.rd-note', 'Wähle zuerst eine Klasse.')), linkEl, this.playerCard(info.partner, soloHint));

    const base = Math.max(BASE_REVIVE_TOKENS, featureLevel(profile.campaign, FEATURE.PORTAL_SPARKS, BASE_REVIVE_TOKENS));
    const inRun = !!info.run?.expedition && !!game;
    const rules = h(
      'div.rdx-rules',
      h('div.rdx-rules__head', icon('revive:soul', 22), h('span.rd-h2', 'Seelenfunken'), inRun ? badge(`${fmtInt(game!.hud.reviveTokens)} übrig`, { tone: game!.hud.reviveTokens > 0 ? 'soul' : 'bad' }) : badge(`${fmtInt(base)} pro Expedition`, { tone: 'soul' })),
      h(
        'p.rd-text-sm.rd-dim',
        `Fällt einer von euch, bleibt er 30 s kampfunfähig am Boden. Der Partner belebt ihn in 3 s wieder (2 m Reichweite, Schaden unterbricht) – das kostet einen geteilten Seelenfunken. Ohne Funken hilft nur der Seelenakt „Seelenübertragung“. Liegt ihr beide am Boden, ist die Expedition gescheitert.${info.coop ? '' : ' Allein rettet dich einmal pro Expedition der „Letzte Funke“.'}`,
      ),
    );

    const left = h('div.rdx-listcol', duo, scrollArea(scope, { class: 'rd-grow' }, rules));
    const bar = progressBar({ value: pact.progress, max: 1, variant: 'soul', thick: true });
    const side = h(
      'div.rdx-side',
      h('div.rd-eyebrow', 'Pakt der zwei Seelen'),
      h('div.rdx-pact__level', h('span.rdx-pact__n.rd-num', fmtInt(pact.level)), h('span.rd-h2', 'Paktstufe')),
      bar.el,
      h('div.rd-note.rd-num', pact.level >= pact.maxLevel ? 'Höchste Paktstufe erreicht' : `${fmtInt(pact.xp)} / ${fmtInt(pact.xpToNext)} EP bis Stufe ${fmtInt(pact.level + 1)}`),
      h('div.rdx-tiles', statTile('Paktpunkte frei', fmtInt(pact.points.free), pact.points.free > 0 ? 'gold' : undefined), statTile('Vergeben', `${fmtInt(pact.points.spent)} / ${fmtInt(pact.points.total)}`), statTile('Synergien', fmtInt(pact.synergies), 'soul'), statTile('Rettungen', fmtInt(pact.revives))),
      h('p.rd-note.rd-grow', 'Der Pakt gehört euch beiden: Erfahrung, Stufe und Koop-Talente werden geteilt. Allein wächst er mit einem Viertel der Erfahrung.'),
    );
    this.mainEl.append(left, side);
  }

  // ── Seelenakte ─────────────────────────────────────────────────────────────
  private renderActs(scope: Scope, info: SessionInfo): void {
    const profile = this.ctx.profile.profile;
    const options = soulActOptions(profile, info.local?.soulAct);
    if (options.length === 0) {
      this.mainEl.appendChild(emptyState({ icon: 'soul:soul', title: 'Keine Seelenakte', text: 'Diese Spielversion enthält noch keine Seelenakte.' }));
      return;
    }
    const run = info.run;
    const max = run?.soulEnergyMax ?? 100;
    const energy = h(
      'div.rdx-energy',
      h('div.rdx-energy__head', icon('eclipse:soul', 22), h('span.rd-h2.rd-soul', 'Seelenenergie'), run ? h('span.rd-num.rd-soul', `${fmtInt(run.soulEnergy)} / ${fmtInt(max)}`) : h('span.rd-note', `0–${fmtInt(max)}`)),
      run ? progressBar({ value: run.soulEnergy, max, variant: 'soul' }).el : null,
    );
    const partnerAct = info.partner?.soulAct;
    const list = h('div.rd-list', { role: 'listbox', aria: { label: 'Seelenakte' } });
    const side = h('div.rdx-side.rdx-side--wide');
    const rows = new Map<string, HTMLElement>();
    const select = (opt: SoulActOption): void => {
      this.selectedAct = opt.def.id;
      for (const [id, row] of rows) row.classList.toggle('is-active', id === opt.def.id);
      this.renderActDetail(scope, side, opt, info);
    };
    for (const opt of options) {
      const d = opt.def;
      const marks: (HTMLElement | SVGSVGElement)[] = [];
      if (opt.equipped) marks.push(badge('Du', { tone: 'gold' }));
      if (partnerAct === d.id && info.partner) marks.push(badge(info.partner.name, { tone: 'soul' }));
      if (!opt.unlocked) marks.push(icon('lock', 18));
      const row = h(
        'button.rd-listrow.rdx-act',
        { type: 'button', class: !opt.unlocked ? 'is-locked' : undefined, data: { id: d.id } },
        icon(d.icon, 34, { frame: 'ability', dim: !opt.unlocked }),
        h('div.rd-listrow__text', h('div.rd-listrow__title', d.name), h('div.rd-listrow__sub', `${fmtInt(d.cost)} Seelenenergie · ${fmtSeconds(d.cooldown)} Abklingzeit`)),
        h('div.rd-listrow__right', ...marks),
      );
      row.addEventListener('click', () => select(opt));
      rows.set(d.id, row);
      list.appendChild(row);
    }
    if (info.partner && !partnerAct) list.appendChild(h('p.rd-note.rdx-list__note', `Der Seelenakt von ${info.partner.name} wurde von der Sitzung noch nicht übermittelt.`));
    this.mainEl.append(h('div.rdx-listcol.rdx-listcol--half', energy, scrollArea(scope, { class: 'rd-grow' }, list)), side);
    select(options.find((o) => o.def.id === this.selectedAct) ?? options.find((o) => o.equipped) ?? options[0]!);
  }

  private renderActDetail(scope: Scope, side: HTMLElement, opt: SoulActOption, info: SessionInfo): void {
    clear(side);
    const d = opt.def;
    const partnerHas = info.partner?.soulAct === d.id;
    side.append(
      h('div.rdx-detail__head', icon(d.icon, 44, { frame: 'ability', dim: !opt.unlocked }), h('div.rd-grow', h('div.rd-eyebrow', 'Seelenakt'), h('div.rd-h2.rdx-side__title', d.name)), opt.equipped ? badge('Ausgerüstet', { tone: 'gold' }) : partnerHas ? badge(`${info.partner!.name}`, { tone: 'soul' }) : null),
      scrollArea(
        scope,
        { class: 'rd-grow rdx-side__scroll' },
        h('p.rd-text-sm', d.desc),
        h('div.rdx-resonance', h('div.rd-eyebrow.rd-soul', 'Resonanz – beide lösen aus'), h('p.rd-text-sm', d.resonanceDesc)),
        h('div.rdx-chiprow', h('span.rd-chip', icon('eclipse:soul', 20), `${fmtInt(d.cost)} Seelenenergie`), h('span.rd-chip', icon('hourglass', 20), `${fmtSeconds(d.cooldown)} Abklingzeit`)),
        h('div.rd-section', 'Geteilte Seelenenergie'),
        h('p.rd-note', 'Ihr teilt euch eine Seelenenergie. Sie füllt sich durch besiegte Gegner, Synergien und wenn ihr Seite an Seite kämpft. Löst ihr eure Seelenakte innerhalb von 2 s aus, entsteht eine Resonanz.'),
      ),
    );
    if (opt.equipped) return;
    if (!opt.unlocked) {
      side.appendChild(h('div.rdx-locknote', icon('lock', 18), h('span', opt.unlockTalent ? `Wird im Koop-Baum mit „${opt.unlockTalent}“ freigeschaltet.` : 'Wird im Koop-Baum freigeschaltet.')));
      return;
    }
    if (!info.local) return;
    if (!info.inHub) {
      side.appendChild(h('p.rd-note.rdx-blocked', 'Seelenakte wechselt ihr in der Letzten Zuflucht.'));
      return;
    }
    const classId = info.local.classId;
    const b = button({
      label: 'Ausrüsten',
      variant: 'primary',
      block: true,
      onClick: () => {
        let res!: ReturnType<typeof setSoulAct>;
        this.ctx.profile.update('character', (p) => {
          res = setSoulAct(p, classId, d.id);
        });
        if (!res.ok) {
          this.ctx.toast(res.error, 'bad');
          return;
        }
        pushLoadout(this.ctx);
        this.ctx.toast(`Seelenakt ausgerüstet: ${d.name}.`, 'good');
      },
    });
    b.dataset.role = 'equip-act';
    side.appendChild(b);
  }

  // ── Synergien ──────────────────────────────────────────────────────────────
  private renderSynergies(scope: Scope, info: SessionInfo): void {
    const classes = [info.local?.classId ?? null, info.partner?.classId ?? null] as const;
    const codex = synergyCodex(classes);
    if (codex.length === 0) {
      this.mainEl.appendChild(emptyState({ icon: 'duo:soul', title: 'Der Kodex ist leer', text: 'Diese Spielversion enthält noch keine Synergien.' }));
      return;
    }
    const possible = codex.filter((e) => e.availability !== 'none');
    if (possible.length === 0) this.synergyFilter = 'all';
    const shown = this.synergyFilter === 'pair' ? possible : codex;
    const pairLabel = info.partner ? 'Euer Duo' : 'Deine Klasse';
    const filter = segmented<'pair' | 'all'>({
      label: 'Synergien filtern',
      options: [
        { value: 'pair', label: `${pairLabel} (${fmtInt(possible.length)})` },
        { value: 'all', label: `Alle (${fmtInt(codex.length)})` },
      ],
      value: this.synergyFilter,
      onChange: (v) => {
        if (v === 'pair' && possible.length === 0) {
          this.ctx.toast('Mit dieser Kombination ist noch keine Synergie bekannt.', 'info');
          filter.set('all');
          return;
        }
        this.synergyFilter = v;
        this.render();
      },
    });
    const list = h('div.rd-list', { role: 'listbox', aria: { label: 'Synergie-Kodex' } });
    const side = h('div.rdx-side.rdx-side--wide');
    const rows = new Map<string, HTMLElement>();
    const select = (entry: SynergyEntry): void => {
      this.selectedSynergy = entry.def.id;
      for (const [id, row] of rows) row.classList.toggle('is-active', id === entry.def.id);
      this.renderSynergyDetail(scope, side, entry, info);
    };
    for (const entry of shown) {
      const d = entry.def;
      const right = entry.availability === 'duo' ? badge('Möglich', { tone: 'soul', icon: 'check' }) : entry.availability === 'solo' ? badge('Solo', { tone: 'gold' }) : null;
      const row = h(
        'button.rd-listrow.rdx-syn',
        { type: 'button', class: `is-${entry.availability}`, style: { '--rdx-accent': d.color }, data: { id: d.id, availability: entry.availability } },
        icon(synergyIcon(d), 34, { frame: 'round', dim: entry.availability === 'none' }),
        h('div.rd-listrow__text', h('div.rd-listrow__title', d.name), h('div.rd-listrow__sub', `${entry.halves[0].label} + ${entry.halves[1].label}`)),
        right ? h('div.rd-listrow__right', right) : null,
      );
      row.addEventListener('click', () => select(entry));
      rows.set(d.id, row);
      list.appendChild(row);
    }
    const total = this.ctx.profile.profile.campaign.stats.synergies;
    this.mainEl.append(h('div.rdx-listcol.rdx-listcol--half', h('div.rdx-synhead', filter.el, h('span.rd-note.rd-num', `${fmtInt(total)} ausgelöst`)), scrollArea(scope, { class: 'rd-grow' }, list)), side);
    const initial = shown.find((e) => e.def.id === this.selectedSynergy) ?? shown[0];
    if (initial) select(initial);
  }

  private renderSynergyDetail(scope: Scope, side: HTMLElement, entry: SynergyEntry, info: SessionInfo): void {
    clear(side);
    const d = entry.def;
    side.style.setProperty('--rdx-accent', d.color);
    const who = (player: number): string => (player === 0 ? (info.local?.name ?? 'Du') : (info.partner?.name ?? 'Partner'));
    const roles = h('div.rdx-roles');
    for (const r of entry.roles) {
      roles.appendChild(h('div.rdx-role', h('span.rdx-role__who', who(r.player)), h('span.rdx-role__half', r.half.label), r.sources.length ? h('span.rd-note', r.sources.join(', ')) : null));
    }
    const state =
      entry.availability === 'duo'
        ? badge('Mit eurem Duo möglich', { tone: 'soul', icon: 'check' })
        : entry.availability === 'solo'
          ? badge('Als Elementarreaktion möglich', { tone: 'gold' })
          : badge(info.partner ? 'Nicht mit diesem Duo' : 'Nicht allein', {});
    side.append(
      h('div.rdx-detail__head', icon(synergyIcon(d), 44, { frame: 'talent' }), h('div.rd-grow', h('div.rd-eyebrow', entry.kind), h('div.rd-h2.rdx-side__title', { style: { color: d.color } }, d.name))),
      scrollArea(
        scope,
        { class: 'rd-grow rdx-side__scroll' },
        h('div.rdx-chiprow', state),
        h('p.rd-text-sm', d.desc),
        entry.roles.length ? h('div.rd-section', entry.availability === 'solo' ? 'So löst du sie aus' : 'So löst ihr sie aus') : null,
        entry.roles.length ? roles : null,
        h('div.rd-section', 'Auslöser'),
        h('p.rd-text-sm.rd-dim', d.hint),
        h(
          'div.rdx-chiprow',
          h('span.rd-chip', icon('eclipse:soul', 20), `+${fmtInt(d.soulEnergy)} Seelenenergie`),
          h('span.rd-chip', icon('hourglass', 20), `${fmtSeconds(d.icd)} Abklingzeit`),
          h('span.rd-chip', icon(d.requiresTwoPlayers ? 'users' : 'user', 20), d.requiresTwoPlayers ? 'Nur zu zweit' : `Auch allein (${fmtPercent(d.soloPower ?? 1)} Stärke)`),
        ),
      ),
    );
  }
}
