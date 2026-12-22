/** Main menu. */
import { installState, onInstallChange, promptInstall } from '@/pwa/install';
import { button, iconButton } from '../core/components';
import { clear, h } from '../core/dom';
import { emblemEl } from '../core/emblem';
import { fmtInt } from '../core/format';
import { icon } from '../core/icon';
import { Screen } from '../core/view';
import { declineDeviceTest, runDeviceTest, shouldOfferDeviceTest } from './deviceTest';
import { hasJoinLink, takeJoinLink } from './joinLink';
import { rejoinText } from './rejoin';
import { backupInput, exportBackup, hasProgress } from './settings/backup';
import { classDef, classIcon, localName } from './shared';

/** "Neu anfangen" holds until the app is started again; the first chosen class ends the offer anyway. */
let importDeclined = false;

/** One quiet line of text to tap; the framed buttons beside it stay the menu. */
function offerButton(label: string, glyph: string, question: string, onClick: () => void): HTMLButtonElement {
  return h('button.rd-main__offerbtn', { type: 'button', onclick: onClick, aria: { label: question + label } }, icon(glyph, 18), h('span.rd-ellipsis', question ? h('span.rd-dim', question) : null, h('span.rd-main__offerlink', label)));
}

export class MainScreen extends Screen {
  override backTarget = null;
  private profileEl = h('button.rd-profile', { type: 'button' });
  private installEl = h('div.rd-main__install');
  private offerEl = h('div.rd-main__offer');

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
      this.offerEl,
      button({ label: 'Credits', variant: 'ghost', size: 'sm', icon: 'info', onClick: () => ctx.navigate('credits') }),
    );

    this.el.append(h('div.rd-main__cols', brand, menu), footer);

    this.renderProfile();
    this.renderInstall();
    this.renderOffer();
    this.sub(
      ctx.profile.on('change', () => {
        this.renderProfile();
        this.renderOffer();
      }),
    );
    this.sub(
      onInstallChange(() => {
        this.renderInstall();
        this.renderOffer();
      }),
    );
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

  /** At most one short offer beside the menu; it never stands in the way of playing and can be waved off for good. */
  private renderOffer(): void {
    const { ctx } = this;
    const p = ctx.profile.profile;
    clear(this.offerEl);
    const st = installState();
    if (st.standalone && st.ios && !hasProgress(p) && !importDeclined) {
      // the home-screen app has a storage of its own: whoever played in the browser starts from nothing here
      const file = backupInput(ctx, { gone: () => this.scope.disposed, report: (text, ok) => ok || ctx.toast(text, 'bad') });
      this.offerEl.append(
        offerButton('Spielstand importieren', 'journal', 'Schon im Browser gespielt? ', () => file.click()),
        iconButton({
          icon: 'close',
          label: 'Neu anfangen',
          size: 16,
          variant: 'plain',
          onClick: () => {
            importDeclined = true;
            this.renderOffer();
          },
        }),
        file,
      );
      return;
    }
    if (!shouldOfferDeviceTest(p.settings)) return;
    const start = offerButton('Grafik an dein Gerät anpassen', 'stats', '', async () => {
      start.disabled = true;
      await runDeviceTest(ctx, () => this.scope.disposed);
      start.disabled = false;
    });
    this.offerEl.append(start, iconButton({ icon: 'close', label: 'Nicht anpassen', size: 16, variant: 'plain', onClick: () => declineDeviceTest(ctx) }));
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
    const save = hasProgress(this.ctx.profile.profile);
    const steps = h(
      'ol.rd-steps',
      save
        ? h(
            'li',
            h('b', 'Sichere zuerst deinen Spielstand'),
            ' – die App auf dem Home-Bildschirm hat einen eigenen Speicher und beginnt leer.',
            button({ label: 'Sicherung exportieren', icon: 'scroll', size: 'sm', class: 'rd-steps__action', onClick: () => void exportBackup(this.ctx) }),
          )
        : null,
      otherBrowser ? h('li', 'Öffne diese Seite in ', h('b', 'Safari'), '.') : null,
      h('li', 'Tippe in Safari auf ', h('b', 'Teilen'), ' (Quadrat mit Pfeil nach oben) und wähle ', h('b', '„Zum Home-Bildschirm“'), '.'),
      save
        ? h('li', 'Starte Rogue Duo über das neue Symbol, tippe auf ', h('b', '„Spielstand importieren“'), ' und wähle die gesicherte Datei.')
        : h('li', 'Starte Rogue Duo über das neue Symbol – im Vollbild und auch offline.'),
    );
    this.ui.modal({ title: 'Als App installieren', icon: save ? undefined : 'home:gold', body: steps, actions: [{ label: 'Verstanden', variant: 'primary' }] });
  }
}
