/**
 * Panels of the game screen that go through the UI core's panel stack: the pause menu ('pause'), the merchant
 * ('shop') and the display options ('hud_options'). The first two read everything from `ctx.game` and re-render on
 * the client's 'run' event.
 */
import type { GameClient } from '@/app/api';
import { HUD_USER_MAX, HUD_USER_MIN, userHudScale } from '@/input/scale';
import { RARITY_NAMES } from '@/shared/ids';
import type { RunState, ShopOffer } from '@/sim/api';
import { button, field, scrollArea, slider, toggle } from '../core/components';
import { h } from '../core/dom';
import { fmtInt, fmtPercent } from '../core/format';
import { icon } from '../core/icon';
import { hasPanel } from '../core/registry';
import { Panel } from '../core/view';
import { PLACE_NAMES, itemIcon, itemLines, itemName, rarityColor } from '../hud/content';
import { dutiesOf } from './duties';
import { shopDiscounts, shopPrice } from './shopPrice';

function other(p: number): number {
  return p === 0 ? 1 : 0;
}

/**
 * Pause menu. Opening it pauses the session (`GameClient.setPaused(true)`; in co-op the game is paused for both
 * players), closing it resumes once the partner's menu is closed, too. Panels opened from here (settings, inventory …) stack on top, so the pause holds.
 */
export class PausePanel extends Panel {
  override title = 'Pause';
  override layout = 'window' as const;
  private client: GameClient | null = null;
  private abandonBtn: HTMLButtonElement | null = null;
  private abandonNote = h('p.rdg-pause__note', { hidden: true });
  private abandonKey = '';

  mount(): void {
    const { ctx } = this;
    const client = (this.client = ctx.game);
    this.el.classList.add('rdg-pause', 'rd-scroll');
    client?.setPaused(true);
    const coop = !!client && client.role !== 'solo';
    const open = (id: string) => (): void => void this.ui.openPanel(id);

    const main = h('div.rdg-pause__col', button({ label: 'Fortsetzen', icon: 'play', variant: 'primary', block: true, left: true, onClick: () => this.close() }), button({ label: 'Einstellungen', icon: 'gear', block: true, left: true, onClick: open('settings') }), button({ label: 'Anzeige und Tipps', icon: 'eye', block: true, left: true, onClick: open('hud_options') }));
    // quick access in one row, so the menu fits a phone with visible browser chrome without scrolling
    const quick = h('div.rdg-pause__quick');
    const link = (id: string, label: string, glyph: string): HTMLButtonElement | null => {
      if (!hasPanel(id)) return null;
      const b = button({ label, icon: glyph, size: 'sm', onClick: open(id) });
      quick.appendChild(b);
      return b;
    };
    const journal = link('quests', 'Journal', 'quest');
    const talents = link('skilltree', 'Talente', 'talent');
    link('character', 'Charakter', 'user');
    link('inventory', 'Inventar', 'backpack');
    link('coop', 'Duo', 'duo');
    if (client?.run.expedition) link('map', 'Karte', 'map');
    const mark = (): void => {
      const classId = client?.run.players[client.localPlayer]?.classId ?? ctx.profile.profile.activeClass;
      if (!classId) return;
      const due = dutiesOf(ctx.profile.profile, classId);
      journal?.classList.toggle('rdg-due', due.rewards > 0);
      talents?.classList.toggle('rdg-due', due.points > 0);
    };
    mark();
    this.sub(ctx.profile.on('change', mark));

    const side = h('div.rdg-pause__col');
    const run = client?.run;
    const info = h('div.rdg-pause__info');
    if (run?.expedition) {
      info.append(h('span.rd-eyebrow', 'Expedition'), h('div.rdg-pause__name', run.expedition.name || 'Expedition'), h('div.rdg-pause__meta', `Raum ${run.expedition.roomIndex + 1} · ${fmtInt(run.expedition.shards)} Seelenscherben`));
    } else {
      info.append(h('span.rd-eyebrow', 'Ort'), h('div.rdg-pause__name', run?.scene === 'training' ? PLACE_NAMES.training : PLACE_NAMES.hub));
    }
    if (coop) info.appendChild(h('div.rdg-pause__meta.rd-soul', 'Das Spiel ist für euch beide pausiert.'));
    side.appendChild(info);
    if (run?.expedition) {
      this.abandonBtn = button({ label: 'Expedition aufgeben', icon: 'door', variant: 'danger', block: true, left: true, onClick: () => void this.abandon() });
      side.append(this.abandonBtn, this.abandonNote);
    }
    side.appendChild(button({ label: 'Sitzung verlassen', icon: 'close', variant: 'ghost', block: true, left: true, onClick: () => void this.leave() }));
    this.el.append(main, side);
    if (quick.childElementCount > 0) this.el.appendChild(quick);
    if (client) {
      this.sub(client.on('run', (r) => this.paintAbandon(r)));
      this.paintAbandon(client.run);
    }
  }

  override unmount(): void {
    // resume only if this client is still the running session
    if (this.client && this.ctx.game === this.client) this.client.setPaused(false);
  }

  private paintAbandon(run: RunState): void {
    const client = this.client;
    if (!client || !this.abandonBtn) return;
    if (!run.expedition) {
      // the expedition ended while the menu was open (both agreed / failure)
      this.close();
      return;
    }
    const a = run.abandon;
    // a partner who left can no longer agree: the button works again and ends the run at once
    const duo = client.role !== 'solo' && run.players[other(client.localPlayer)] !== null;
    const me = duo && a ? a[client.localPlayer] === true : false;
    const partner = duo && a ? a[other(client.localPlayer)] === true : false;
    const key = `${me}|${partner}`;
    if (key === this.abandonKey) return;
    this.abandonKey = key;
    this.abandonBtn.disabled = me;
    this.abandonNote.hidden = !me && !partner;
    this.abandonNote.textContent = me ? 'Warte auf die Zustimmung deines Partners …' : partner ? 'Dein Partner möchte die Expedition aufgeben. Stimme zu, um in die Zuflucht zurückzukehren.' : '';
  }

  private async abandon(): Promise<void> {
    const client = this.client;
    if (!client) return;
    const coop = client.role !== 'solo' && client.run.players[other(client.localPlayer)] !== null;
    const ok = await this.ctx.confirm({
      title: 'Expedition aufgeben?',
      text: coop ? 'Ihr kehrt in die Zuflucht zurück, sobald auch dein Partner zustimmt. Bereits erhaltene Beute bleibt euch erhalten.' : 'Du kehrst in die Zuflucht zurück. Bereits erhaltene Beute bleibt dir erhalten.',
      ok: 'Aufgeben',
      cancel: 'Weiterkämpfen',
      danger: true,
    });
    if (ok) client.command({ c: 'abandon' });
  }

  private async leave(): Promise<void> {
    const ok = await this.ctx.confirm({ title: 'Sitzung verlassen?', text: 'Du kehrst ins Hauptmenü zurück. Der Fortschritt der laufenden Expedition geht verloren.', ok: 'Verlassen', cancel: 'Weiterspielen', danger: true });
    if (!ok) return;
    const client = this.client;
    this.client = null; // do not un-pause a session that is being closed
    if (client) client.leave('menu');
    else this.ctx.navigate('main');
  }
}

/** Display options reachable in the middle of a run: size of the HUD, opacity of the controls, coach marks. */
export class HudOptionsPanel extends Panel {
  override title = 'Anzeige und Tipps';
  override layout = 'window' as const;

  mount(): void {
    const { profile } = this.ctx;
    const s = profile.profile.settings;
    this.el.classList.add('rdg-hudopts');
    const size = slider({
      label: 'HUD-Größe',
      min: HUD_USER_MIN,
      max: HUD_USER_MAX,
      step: 0.05,
      value: userHudScale(s.controls),
      format: fmtPercent,
      onInput: (v) => profile.updateSettings((st) => void (st.controls.hudScale = v)),
    });
    const opacity = slider({
      label: 'Deckkraft der Tasten',
      min: 0.3,
      max: 1,
      step: 0.05,
      value: s.controls.buttonOpacity,
      format: fmtPercent,
      onInput: (v) => profile.updateSettings((st) => void (st.controls.buttonOpacity = v)),
    });
    const tips = toggle({ label: 'Tipps anzeigen', value: s.gameplay.hintsOff !== true, onChange: (on) => profile.updateSettings((st) => void (st.gameplay.hintsOff = !on)) });
    this.el.append(
      field({ label: 'HUD-Größe', hint: 'Anzeigen und Tasten gemeinsam.' }, size.el),
      field({ label: 'Deckkraft der Tasten', hint: 'Im Ruhezustand; beim Berühren sind sie voll sichtbar.' }, opacity.el),
      field({ label: 'Tipps', hint: 'Kurze Hinweise direkt an den Tasten.' }, tips.el),
    );
  }
}

/** Merchant: offers at the local player's own price in run shards; item offers show the piece rolled for them. */
export class ShopPanel extends Panel {
  override title = 'Händler';
  override layout = 'full' as const;
  private list!: HTMLElement;
  private readonly purse = h('span.rdg-shop__purse');
  private key = '';

  mount(): void {
    this.el.classList.add('rdg-shop');
    this.headerActions = [];
    this.list = scrollArea(this.scope, { class: 'rdg-shop__list' });
    this.el.append(h('div.rdg-shop__top', h('p.rdg-shop__lead', 'Bezahlt wird mit Seelenscherben – sie verfallen am Ende der Expedition.'), this.purse), this.list);
    const client = this.ctx.game;
    if (client) {
      this.sub(client.on('run', (r) => this.paint(r)));
      this.paint(client.run);
    } else {
      this.list.appendChild(h('p.rdg-res__empty', 'Kein Händler in der Nähe.'));
    }
  }

  private paint(run: RunState): void {
    const client = this.ctx.game;
    if (!client) return;
    const shop = run.shop;
    if (!shop) {
      this.close();
      return;
    }
    const local = client.localPlayer;
    const shards = run.expedition?.shards ?? 0;
    const discounts = shopDiscounts(this.ctx.profile.profile);
    const key = `${shards}|${discounts}|${shop.offers.map((o) => `${o.name}:${o.price}:${o.sold}`).join(',')}`;
    if (key === this.key) return;
    this.key = key;
    this.purse.replaceChildren(icon('shard:soul', 20), h('b.rd-num', fmtInt(shards)), h('span', 'Seelenscherben'));
    const top = this.list.scrollTop;
    this.list.replaceChildren(...shop.offers.map((o, i) => this.offer(o, i, local, shards, shopPrice(o.price, discounts), client)));
    this.list.scrollTop = top;
  }

  private offer(o: ShopOffer, index: number, local: number, shards: number, price: number, client: GameClient): HTMLElement {
    const sold = (o.sold & (1 << local)) !== 0;
    const item = o.items ? (o.items[local] ?? null) : null;
    const poor = shards < price;
    const rarity = item?.rarity;
    const lines = item ? itemLines(item).slice(0, 4) : [];
    const buy = button({ label: sold ? 'Gekauft' : fmtInt(price), icon: sold ? 'check' : 'shard:soul', variant: sold || poor ? 'secondary' : 'primary', size: 'sm', disabled: sold || poor, onClick: () => client.command({ c: 'shopBuy', offer: index }) });
    buy.setAttribute('aria-label', sold ? `${o.name}: gekauft` : `${o.name} für ${price} Seelenscherben kaufen`);
    return h(
      'article.rdg-offer',
      { class: [sold && 'is-sold', poor && !sold && 'is-poor'], style: rarity ? { '--rdg-rarity': rarityColor(rarity) } : undefined },
      h('div.rdg-offer__icon', item ? icon(itemIcon(item), 40, { frame: 'item', rarity: item.rarity }) : icon(o.icon || 'chest', 40, { frame: 'round' })),
      h(
        'div.rdg-offer__text',
        h('div.rdg-offer__name', { class: rarity ? 'is-item' : undefined }, item ? itemName(item) : o.name),
        h('div.rdg-offer__sub', item ? `${RARITY_NAMES[item.rarity]} · Stufe ${item.ilvl}` : o.desc),
        lines.length ? h('ul.rdg-offer__lines', ...lines.map((l) => h('li', l))) : null,
        item === null && o.kind === 'item' ? h('div.rdg-offer__sub', 'Für deine Klasse ist nichts dabei.') : null,
      ),
      h('div.rdg-offer__buy', poor && !sold ? h('span.rdg-offer__poor', 'Zu teuer') : null, buy),
    );
  }
}
