/** Main menu. */
import { installState, onInstallChange, promptInstall } from '@/pwa/install';
import { button } from '../core/components';
import { clear, h } from '../core/dom';
import { emblemEl } from '../core/emblem';
import { fmtInt } from '../core/format';
import { icon } from '../core/icon';
import { Screen } from '../core/view';
import { hasJoinLink, takeJoinLink } from './joinLink';
import { rejoinText } from './rejoin';
import { classDef, classIcon, localName } from './shared';

export class MainScreen extends Screen {
  override backTarget = null;
  private profileEl = h('button.rd-profile', { type: 'button' });
  private installEl = h('div.rd-main__install');

  mount(): void {
    const { ctx } = this;
    if (hasJoinLink()) {
      // opened through a join link: go straight to the join flow
      const text = takeJoinLink();
      queueMicrotask(() => ctx.navigate('lobby_join', { ticketText: text }));
    }
    this.el.classList.add('rd-main');

    this.profileEl.addEventListener('click', () => ctx.navigate('class_select', { mode: 'profile' }));
    const brand = h(
      'div.rd-main__brand',
      h('div.rd-main__emblem', emblemEl({ size: 132, animated: true })),
      h('div.rd-hero__lockup', h('div.rd-hero__title.rd-hero__title--sm', 'Rogue Duo'), h('div.rd-hero__sub', h('span', 'Eclipse'))),
      this.profileEl,
    );

    // a session this device dropped out of (app closed by the system) may still be waiting for it
    const rejoin = rejoinText();
    const menu = h(
      'nav.rd-main__menu',
      button({ label: 'Allein aufbrechen', sub: 'Solo-Expedition – der Seelenfunke begleitet dich', icon: 'user', variant: 'primary', left: true, block: true, class: 'rd-main__entry', onClick: () => ctx.navigate('class_select', { mode: 'solo' }) }),
      button({ label: 'Lobby erstellen', sub: 'Lade deinen Partner per QR-Code oder Code ein', icon: 'qr:gold', left: true, block: true, class: 'rd-main__entry', onClick: () => ctx.navigate('lobby_host') }),
      rejoin
        ? button({ label: 'Zurück zu deinem Partner', sub: 'Eure letzte Sitzung wartet vielleicht noch auf dich', icon: 'link:soul', left: true, block: true, class: 'rd-main__entry', onClick: () => ctx.navigate('lobby_join', { ticketText: rejoin }) })
        : button({ label: 'Lobby beitreten', sub: 'Scanne den Code deines Partners', icon: 'camera:soul', left: true, block: true, class: 'rd-main__entry', onClick: () => ctx.navigate('lobby_join') }),
      h(
        'div.rd-main__row',
        button({ label: 'Einstellungen', icon: 'gear', size: 'sm', onClick: () => ctx.navigate('settings') }),
        button({ label: 'Spielstand', icon: 'journal', size: 'sm', onClick: () => ctx.navigate('settings', { tab: 'save' }) }),
      ),
    );

    const footer = h(
      'footer.rd-main__footer',
      this.installEl,
      h('div.rd-grow'),
      button({ label: `Version ${ctx.version} · Credits`, variant: 'ghost', size: 'sm', icon: 'info', onClick: () => ctx.navigate('credits') }),
    );

    this.el.append(h('div.rd-main__cols', brand, menu), footer);

    this.renderProfile();
    this.renderInstall();
    this.sub(ctx.profile.on('change', () => this.renderProfile()));
    this.sub(onInstallChange(() => this.renderInstall()));
    ctx.audio.music('music_main_menu', 1.5);
  }

  private renderProfile(): void {
    const p = this.ctx.profile.profile;
    const def = classDef(p.activeClass);
    const char = p.activeClass ? p.characters[p.activeClass] : undefined;
    clear(this.profileEl);
    this.profileEl.setAttribute('aria-label', 'Profil und Klasse');
    this.profileEl.append(
      def ? icon(classIcon(def), 44, { frame: 'round' }) : icon('user:bone', 44, { frame: 'round' }),
      h(
        'div.rd-profile__text',
        h('div.rd-profile__name.rd-ellipsis', localName(this.ctx)),
        h('div.rd-profile__line', h('span.rd-gold', `Seelenrang ${fmtInt(p.soulRank)}`), h('span.rd-profile__dot'), def ? `${def.name} · Stufe ${fmtInt(char?.level ?? 1)}` : 'Noch keine Klasse gewählt'),
      ),
      icon('swap', 18),
    );
  }

  private renderInstall(): void {
    const st = installState();
    clear(this.installEl);
    if (st.standalone) return;
    if (st.canPrompt) {
      this.installEl.appendChild(
        button({
          label: 'App installieren',
          icon: 'home',
          variant: 'ghost',
          size: 'sm',
          onClick: async () => {
            const outcome = await promptInstall();
            if (outcome === 'accepted') this.ctx.toast('Rogue Duo wird installiert.', 'good');
            this.renderInstall();
          },
        }),
      );
    } else if (st.ios) {
      this.installEl.appendChild(button({ label: 'Zum Home-Bildschirm', icon: 'home', variant: 'ghost', size: 'sm', onClick: () => this.showIosHint(st.iosOtherBrowser) }));
    }
  }

  private showIosHint(otherBrowser: boolean): void {
    const steps = h(
      'ol.rd-steps',
      otherBrowser ? h('li', 'Öffne diese Seite in ', h('b', 'Safari'), '.') : null,
      h('li', 'Tippe unten in der Leiste auf ', h('b', 'Teilen'), ' (Quadrat mit Pfeil nach oben).'),
      h('li', 'Wähle ', h('b', '„Zum Home-Bildschirm“'), '.'),
      h('li', 'Starte Rogue Duo über das neue Symbol – im Vollbild und auch offline.'),
    );
    this.ui.modal({ title: 'Als App installieren', icon: 'home:gold', body: steps, actions: [{ label: 'Verstanden', variant: 'primary' }] });
  }
}
