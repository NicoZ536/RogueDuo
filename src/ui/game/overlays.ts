/**
 * Forced in-game overlays that are driven purely by RunState: boon choice, event room and the expedition
 * results / failure screen. Each one is built once, rebuilt only when its content key changes and otherwise
 * patches a few classes — nothing in here runs per frame.
 */
import { DB } from '@/data/registry';
import type { BoonDef } from '@/data/types';
import type { ClassId } from '@/shared/ids';
import { RARITY_NAMES } from '@/shared/ids';
import type { PlayerCommand, PlayerHud, RunState, RunSummary } from '@/sim/api';
import { button, setButtonLabel } from '../core/components';
import { h } from '../core/dom';
import { fmtClock, fmtCompact, fmtInt } from '../core/format';
import { dragScroll, watchScrollEdges } from '../core/gestures';
import { icon } from '../core/icon';
import type { Scope } from '../core/lifecycle';
import { abilityName, classColor, classGlyph, className, itemIcon, itemLines, itemName, materialInfo, rarityColor } from '../hud/content';

type Send = (cmd: PlayerCommand) => void;

function other(p: number): number {
  return p === 0 ? 1 : 0;
}

// ── boon choice ──────────────────────────────────────────────────────────────

/** Three boon cards; a tap picks. Stays up (dimmed) until the host clears the choice, so both see the outcome. */
export class BoonChoice {
  readonly el: HTMLElement;
  private readonly cardsEl = h('div.rdg-boons__cards');
  private readonly statusEl = h('p.rdg-boons__status');
  private readonly rerollBtn: HTMLButtonElement;
  private cards: HTMLButtonElement[] = [];
  private key = '';
  private stateKey = '';
  private shown = false;

  constructor(private readonly send: Send) {
    this.rerollBtn = button({ label: 'Neu würfeln', icon: 'dice', size: 'sm', onClick: () => this.send({ c: 'boonReroll' }) });
    this.rerollBtn.hidden = true;
    this.el = h(
      'div.rdg-overlay.rdg-boons',
      { hidden: true, role: 'dialog', aria: { label: 'Segen wählen' } },
      h('div.rdg-boons__head', h('span.rd-eyebrow', 'Gunst der Finsternis'), h('h2.rdg-title', 'Wähle einen Segen')),
      this.cardsEl,
      h('div.rdg-boons__foot', this.statusEl, this.rerollBtn),
    );
  }

  get visible(): boolean {
    return this.shown;
  }

  /** Slow path: RunState (or the owned boons) changed. */
  sync(run: RunState, local: number, hud: PlayerHud, coop: boolean): void {
    const choice = run.boonChoice[local] ?? null;
    const show = choice !== null && choice.options.length > 0;
    if (show !== this.shown) {
      this.shown = show;
      this.el.hidden = !show;
    }
    if (!choice || !show) {
      this.key = '';
      return;
    }
    const key = choice.options.join('|');
    if (key !== this.key) {
      this.key = key;
      this.stateKey = '';
      this.cards = [];
      this.cardsEl.replaceChildren();
      choice.options.forEach((id, i) => {
        const card = this.card(id, hud.boons[id] ?? 0, hud);
        card.addEventListener('click', () => this.send({ c: 'boonPick', option: i }));
        this.cards.push(card);
        this.cardsEl.appendChild(card);
      });
    }
    const partner = coop ? (run.boonChoice[other(local)] ?? null) : null;
    const rerolls = choice.rerolls ?? 0;
    const stateKey = `${choice.picked}|${partner ? partner.picked : 'x'}|${rerolls}`;
    if (stateKey === this.stateKey) return;
    this.stateKey = stateKey;
    const picked = choice.picked >= 0;
    this.rerollBtn.hidden = picked || rerolls <= 0;
    setButtonLabel(this.rerollBtn, rerolls > 1 ? `Neu würfeln (${rerolls})` : 'Neu würfeln');
    for (let i = 0; i < this.cards.length; i++) {
      const c = this.cards[i] as HTMLButtonElement;
      c.classList.toggle('is-picked', choice.picked === i);
      c.classList.toggle('is-lost', picked && choice.picked !== i);
      c.disabled = picked;
    }
    this.el.classList.toggle('is-picked', picked);
    if (!picked) this.statusEl.textContent = partner && partner.picked >= 0 ? 'Dein Partner hat gewählt.' : partner ? 'Dein Partner wählt ebenfalls.' : 'Der Segen gilt bis zum Ende der Expedition.';
    else this.statusEl.textContent = partner && partner.picked < 0 ? 'Warte auf Partner …' : 'Segen empfangen.';
  }

  private card(id: string, stacks: number, hud: PlayerHud): HTMLButtonElement {
    const def: BoonDef | undefined = DB.boons.find(id);
    const rarity = def?.rarity ?? 'common';
    const duo = def?.duoWith ? DB.boons.find(def.duoWith) : undefined;
    const duoActive = !!def?.duoWith && (hud.boons[def.duoWith] ?? 0) > 0;
    return h(
      'button.rdg-boon',
      { type: 'button', data: { rarity, sfx: 'ui_confirm' }, style: { '--rdg-rarity': rarityColor(rarity) } },
      h('span.rdg-boon__top', h('span.rdg-boon__icon', icon(def?.icon ?? 'star', 38, { frame: 'round', rarity })), h('span.rdg-boon__head', h('span.rdg-boon__rarity', RARITY_NAMES[rarity]), h('span.rdg-boon__name', def?.name ?? 'Unbekannter Segen'))),
      h('span.rdg-boon__desc.rd-scroll', def?.desc ?? 'Dieser Segen ist in deiner Spielversion nicht bekannt.'),
      stacks > 0 || def?.duoWith
        ? h(
            'span.rdg-boon__tags',
            stacks > 0 ? h('span.rdg-boon__stacks', `Bereits ${stacks}× aktiv`) : null,
            def?.duoWith ? h('span.rdg-boon__duo', { class: duoActive ? 'is-on' : undefined }, icon('duo:soul', 14), duo ? `Duo mit ${duo.name}` : 'Duo-Segen') : null,
          )
        : null,
    ) as HTMLButtonElement;
  }
}

// ── event room ───────────────────────────────────────────────────────────────

export interface EventDeps {
  send: Send;
  flags(): readonly string[];
  gold(): number;
}

interface EventOption {
  el: HTMLButtonElement;
  votes: [HTMLElement, HTMLElement];
  price: HTMLElement | null;
  hint: HTMLElement;
  hintText: HTMLElement;
  /** Reason on display; undefined until the first sync. */
  reason: string | null | undefined;
}

export class EventRoom {
  readonly el: HTMLElement;
  private readonly titleEl = h('h2.rdg-title');
  private readonly textEl = h('p.rdg-event__text');
  private readonly optionsEl = h('div.rdg-event__options');
  private readonly resultEl = h('div.rdg-event__result', { hidden: true });
  private readonly resultText = h('p.rdg-event__text');
  private options: EventOption[] = [];
  private key = '';
  private shown = false;

  constructor(private readonly d: EventDeps) {
    this.resultEl.append(h('i.rdg-rule'), this.resultText, button({ label: 'Weiter', variant: 'primary', onClick: () => d.send({ c: 'dialogNext' }) }));
    this.el = h(
      'div.rdg-overlay.rdg-event',
      { hidden: true, role: 'dialog', aria: { label: 'Ereignis' } },
      h('div.rd-panel.rd-panel--ornate.rdg-event__box', h('span.rd-eyebrow', 'Ereignis'), this.titleEl, this.textEl, this.optionsEl, this.resultEl),
    );
  }

  get visible(): boolean {
    return this.shown;
  }

  sync(run: RunState): void {
    const ev = run.event;
    const show = ev !== null;
    if (show !== this.shown) {
      this.shown = show;
      this.el.hidden = !show;
    }
    if (!ev) {
      this.key = '';
      return;
    }
    if (ev.id !== this.key) {
      this.key = ev.id;
      const def = DB.events.find(ev.id);
      this.titleEl.textContent = def?.name ?? 'Seltsame Begegnung';
      this.textEl.textContent = def?.text ?? 'Etwas regt sich in der Dunkelheit.';
      this.options = [];
      this.optionsEl.replaceChildren();
      (def?.options ?? []).forEach((o, i) => {
        const price = o.requiresGold ? h('span.rdg-choice__hint', icon('coins:gold', 12), `Kostet ${fmtInt(o.requiresGold)} Gold`) : null;
        const hintText = h('span');
        const hint = h('span.rdg-choice__hint.is-bad', { hidden: true }, icon('lock', 12), hintText);
        const v0 = h('i.rdg-vote');
        const v1 = h('i.rdg-vote');
        const el = h(
          'button.rdg-choice',
          { type: 'button', data: { sfx: 'ui_confirm' } },
          h('span.rdg-choice__index', h('b', String(i + 1))),
          h(
            'span.rdg-choice__body',
            h('span.rdg-choice__text', o.text),
            price,
            hint,
          ),
          h('span.rdg-choice__votes', v0, v1),
        ) as HTMLButtonElement;
        el.addEventListener('click', () => this.d.send({ c: 'eventPick', option: i }));
        this.optionsEl.appendChild(el);
        this.options.push({ el, votes: [v0, v1], price, hint, hintText, reason: undefined });
      });
    }
    this.syncLocks(ev);
    const result = ev.resultText;
    this.optionsEl.hidden = result !== null;
    this.resultEl.hidden = result === null;
    if (result !== null) this.resultText.textContent = result;
    for (let i = 0; i < this.options.length; i++) {
      const o = this.options[i] as EventOption;
      for (let p = 0; p < 2; p++) {
        const pip = o.votes[p] as HTMLElement;
        const info = run.players[p];
        pip.hidden = !info;
        pip.style.setProperty('--rdh-class', classColor(info?.classId));
        pip.classList.toggle('is-on', run.votes[p] === i);
      }
    }
  }

  /** The simulation names the closed options and changes them while the vote runs (gold, partner); own check as fallback. */
  private syncLocks(ev: NonNullable<RunState['event']>): void {
    const options = DB.events.find(ev.id)?.options;
    for (let i = 0; i < this.options.length; i++) {
      const o = this.options[i] as EventOption;
      const reason = ev.locked ? (ev.locked[i] ?? null) : this.ownLock(options?.[i]);
      if (reason === o.reason) continue;
      o.reason = reason;
      o.el.disabled = reason !== null;
      o.hint.hidden = reason === null;
      o.hintText.textContent = reason ?? '';
      o.price?.classList.toggle('is-bad', reason !== null);
    }
  }

  private ownLock(o: { requiresFlag?: string; requiresGold?: number } | undefined): string | null {
    if (o?.requiresFlag && this.d.flags().indexOf(o.requiresFlag) < 0) return 'Nicht verfügbar';
    if (o?.requiresGold && this.d.gold() < o.requiresGold) return 'Nicht genug Gold';
    return null;
  }
}

// ── results / failure ────────────────────────────────────────────────────────

function stat(label: string, value: string, iconId?: string): HTMLElement {
  return h('div.rdg-stat', iconId ? icon(iconId, 18) : null, h('span.rdg-stat__value.rd-num', value), h('span.rdg-stat__label', label));
}

function playerColumn(p: RunSummary['players'][number], best: boolean): HTMLElement {
  return h(
    'div.rdg-res__player',
    { style: { '--rdh-class': classColor(p.classId as ClassId) } },
    h('div.rdg-res__phead', h('span.rdg-res__crest', icon(classGlyph(p.classId), 18)), h('div', h('div.rdg-res__pname.rd-ellipsis', p.name), h('div.rdg-res__pclass', className(p.classId)))),
    h('div.rdg-res__prow', { class: best ? 'is-best' : undefined }, h('span', 'Schaden'), h('b.rd-num', best ? icon('crown:gold', 14, { title: 'Höchster Schaden' }) : null, fmtCompact(p.damage))),
    h('div.rdg-res__prow', h('span', 'Heilung'), h('b.rd-num', fmtCompact(p.healing))),
    h('div.rdg-res__prow', h('span', 'Kampfunfähig'), h('b.rd-num', fmtInt(p.downs))),
    h('div.rdg-res__prow', h('span', 'Wiederbelebt'), h('b.rd-num', fmtInt(p.revives))),
    p.topAbility ? h('div.rdg-res__prow', h('span', 'Stärkste Fähigkeit'), h('b.rd-ellipsis', abilityName(p.topAbility))) : null,
  );
}

/**
 * Expedition results (success) and the failure screen: outcome banner, run statistics, both players' numbers,
 * loot in rarity colours, rewards, finished quests and new lore. 'Bereit' toggles `{ c: 'ready' }`.
 */
export class ResultsOverlay {
  readonly el: HTMLElement;
  private readonly body = h('div.rdg-res__body.rd-scroll');
  private readonly banner = h('div.rdg-res__banner');
  private readonly readyBtn: HTMLButtonElement;
  private readonly partnerEl = h('span.rdg-res__partner');
  private summary: RunSummary | null = null;
  /** Content of the built summary: on a guest every 'run' message brings a new but equal object. */
  private summaryKey = '';
  private shown = false;
  private readyKey = '';

  constructor(
    private readonly send: Send,
    scope: Scope,
  ) {
    this.readyBtn = button({ label: 'Bereit', variant: 'primary', onClick: () => this.toggleReady() });
    this.el = h('div.rdg-overlay.rdg-res', { hidden: true, role: 'dialog', aria: { label: 'Expeditionsergebnis' } }, this.banner, this.body, h('div.rdg-res__foot', this.partnerEl, this.readyBtn));
    scope.add(watchScrollEdges(this.body));
    scope.add(dragScroll(this.body));
  }

  private ready = false;

  get visible(): boolean {
    return this.shown;
  }

  private toggleReady(): void {
    this.send({ c: 'ready', ready: !this.ready });
  }

  sync(run: RunState, local: number, coop: boolean): void {
    const show = (run.phase === 'results' || run.phase === 'failed') && run.summary !== null;
    if (show !== this.shown) {
      this.shown = show;
      this.el.hidden = !show;
    }
    if (!show || !run.summary) {
      this.summary = null;
      this.summaryKey = '';
      return;
    }
    if (run.summary !== this.summary) {
      this.summary = run.summary;
      const content = JSON.stringify(run.summary);
      if (content !== this.summaryKey) {
        this.summaryKey = content;
        this.build(run.summary, run, local);
        this.readyKey = '';
      }
    }
    const me = run.ready[local] === true;
    const partner = coop && run.players[other(local)] ? (run.ready[other(local)] === true ? 1 : 0) : -1;
    const key = `${me}|${partner}`;
    if (key === this.readyKey) return;
    this.readyKey = key;
    this.ready = me;
    this.readyBtn.classList.toggle('is-on', me);
    setButtonLabel(this.readyBtn, me ? (partner === 0 ? 'Warte auf Partner …' : 'Bereit') : 'Bereit – zurück in die Zuflucht');
    this.partnerEl.hidden = partner < 0;
    this.partnerEl.classList.toggle('is-ready', partner === 1);
    this.partnerEl.textContent = partner === 1 ? `${run.players[other(local)]?.name ?? 'Partner'} ist bereit` : `${run.players[other(local)]?.name ?? 'Partner'} sieht sich noch um`;
  }

  private build(s: RunSummary, run: RunState, local: number): void {
    this.el.classList.toggle('is-failed', !s.success);
    const region = DB.regions.find(s.regionId)?.name ?? '';
    const diff = DB.difficulties.find(s.difficulty)?.name ?? '';
    const boss = s.bossKilled ? (DB.enemies.find(s.bossKilled)?.name ?? null) : null;
    this.banner.replaceChildren(
      h('span.rdg-res__sigil', icon(s.success ? 'eclipse:gold' : 'skull:blood', 34)),
      h(
        'div.rdg-res__headline',
        h('span.rd-eyebrow', [run.expedition?.name || region, diff].filter(Boolean).join(' · ')),
        h('h2.rdg-res__title', s.success ? 'Expedition erfolgreich' : 'Expedition gescheitert'),
        h('p.rdg-res__sub', s.success ? (boss ? `${boss} ist gefallen. Das Licht kehrt ein Stück zurück.` : 'Ihr kehrt mit Beute in die Zuflucht zurück.') : 'Die Finsternis hat euch verschlungen. Was ihr gefunden habt, bleibt euch erhalten.'),
      ),
      h('div.rdg-res__stats', stat('Zeit', fmtClock(s.duration), 'hourglass'), stat('Räume', fmtInt(s.rooms), 'door'), stat('Besiegt', fmtInt(s.kills), 'skull'), stat('Elite', fmtInt(s.elites), 'crown'), stat('Synergien', fmtInt(s.synergies), 'duo:soul')),
    );

    const top = s.players.reduce((best, p, i) => (p.damage > (s.players[best]?.damage ?? -1) ? i : best), 0);
    const players = h('div.rdg-res__players');
    s.players.forEach((p, i) => players.appendChild(playerColumn(p, s.players.length > 1 && i === top)));

    const rewards = h('div.rdg-res__rewards');
    if (s.gold > 0) rewards.appendChild(h('span.rdg-reward', icon('coins:gold', 18), h('b.rd-num', fmtInt(s.gold)), ' Gold'));
    if (s.xp > 0) rewards.appendChild(h('span.rdg-reward', icon('star:gold', 18), h('b.rd-num', fmtInt(s.xp)), ' Erfahrung'));
    if (s.soulShards > 0) rewards.appendChild(h('span.rdg-reward', icon('shard:soul', 18), h('b.rd-num', fmtInt(s.soulShards)), ' Seelensplitter'));
    for (const id of Object.keys(s.materials)) {
      const m = materialInfo(id);
      rewards.appendChild(h('span.rdg-reward', { style: { color: rarityColor(m.rarity) } }, icon(`${m.icon.split(':')[0]}:${m.rarity}`, 18), h('b.rd-num', fmtInt(s.materials[id] as number)), ` ${m.name}`));
    }
    if (s.rewardMul > 1.001) rewards.appendChild(h('span.rdg-reward.rdg-reward--mul', `Belohnungen ×${s.rewardMul.toLocaleString('de-DE', { maximumFractionDigits: 2 })}`));

    const mine = s.loot.filter((l) => l.player === local || l.player < 0);
    const loot = h('div.rdg-res__loot');
    for (const l of mine) {
      const lines = itemLines(l.item);
      loot.appendChild(
        h(
          'div.rdg-lootrow',
          { style: { '--rdg-rarity': rarityColor(l.item.rarity) } },
          icon(itemIcon(l.item), 30, { frame: 'item', rarity: l.item.rarity }),
          h('div.rdg-lootrow__text', h('div.rdg-lootrow__name.rd-ellipsis', itemName(l.item)), h('div.rdg-lootrow__sub.rd-ellipsis', [RARITY_NAMES[l.item.rarity], lines[0]].filter(Boolean).join(' · '))),
        ),
      );
    }
    const partnerLoot = s.loot.length - mine.length;

    const col = (title: string, ...children: (Node | null)[]): HTMLElement => h('section.rdg-res__section', h('h3.rdg-res__h', title), ...children);
    // the summary lists every campaign flag of the run; only quests have a name for players
    const quests = s.quests.flatMap((id) => DB.quests.find(id)?.name ?? []);
    const lore = s.newLore.map((id) => DB.lore.find(id)?.title ?? id);
    this.body.replaceChildren(
      h(
        'div.rdg-res__cols',
        h('div.rdg-res__col', col('Seelengebundene', players), rewards.childElementCount > 0 ? col('Belohnungen', rewards) : null),
        h(
          'div.rdg-res__col',
          col(`Deine Beute${mine.length ? ` (${mine.length})` : ''}`, mine.length ? loot : h('p.rdg-res__empty', 'Diesmal keine Ausrüstung.'), partnerLoot > 0 ? h('p.rdg-res__note', `Dein Partner erhielt ${partnerLoot} weitere${partnerLoot === 1 ? 's Stück' : ' Stücke'}.`) : null),
          quests.length ? col('Abgeschlossene Aufträge', h('ul.rdg-res__list', ...quests.map((q) => h('li', icon('check:gold', 14), q)))) : null,
          lore.length ? col('Neues Wissen', h('ul.rdg-res__list', ...lore.map((q) => h('li', icon('journal', 14), q)))) : null,
        ),
      ),
    );
    this.body.scrollTop = 0;
  }
}
