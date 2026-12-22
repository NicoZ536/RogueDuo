/**
 * Repeat the serverless QR exchange in the middle of a session. Without a signaling service nobody can bring the two
 * devices back together after the connection is gone, so the players show each other two codes again — like at the
 * start, but the running session is resumed. The view closes itself as soon as the partner is back.
 */
import type { AppContext } from '@/app/api';
import type { ManualHandshake, NetSession } from '@/net/api';
import { button } from '../core/components';
import { clear, h, setText } from '../core/dom';
import { Scope } from '../core/lifecycle';
import { qrCard, stepper } from '../screens/lobby/common';
import { ScannerView } from '../screens/lobby/scanner';
import { copyText, pasteText } from '../screens/shared';

export class ReconnectQr {
  readonly el: HTMLElement;
  private readonly body = h('div.rdg-requr__body');
  private readonly scope = new Scope();
  /** Lives as long as one step (camera). */
  private step = new Scope();

  constructor(
    private readonly ctx: AppContext,
    private readonly session: NetSession,
    private readonly handshake: ManualHandshake,
    private readonly role: 'host' | 'client',
    private readonly onClose: () => void,
  ) {
    this.el = h('div.rdg-requr', { role: 'dialog', aria: { label: 'Per QR-Code neu verbinden' } }, this.body);
    this.scope.add(() => this.step.dispose());
    this.scope.add(
      session.on('state', (s) => {
        if (s.link === 'connected' || s.link === 'closed' || s.link === 'failed') this.close();
      }),
    );
    if (role === 'host') void this.offer();
    else this.scan('Schritt 1: Angebot scannen', 'Der Host zeigt auf seinem Gerät einen neuen Code. Scanne ihn.', (text) => this.answer(text));
  }

  close(): void {
    if (this.scope.disposed) return;
    this.scope.dispose();
    this.el.remove();
    this.onClose();
  }

  private view(code: HTMLElement | null, title: string, text: string, step: number, ...actions: HTMLElement[]): HTMLElement {
    this.step.dispose();
    this.step = new Scope();
    clear(this.body);
    const hint = h('p.rd-text-sm', text);
    const steps = this.role === 'host' ? ['Angebot zeigen', 'Antwort scannen'] : ['Angebot scannen', 'Antwort zeigen'];
    this.body.append(
      ...(code ? [h('div.rdg-requr__code', code)] : []),
      h(
        'div.rdg-requr__side',
        stepper(steps, step),
        h('div.rd-h2', title),
        hint,
        h('div.rd-row.rd-wrap', ...actions, button({ label: 'Abbrechen', variant: 'ghost', size: 'sm', onClick: () => this.close() })),
      ),
    );
    return hint;
  }

  // ── host ───────────────────────────────────────────────────────────────────

  private async offer(): Promise<void> {
    this.view(null, 'Code wird erzeugt …', 'Dafür ist kein Internet nötig.', 0);
    try {
      const blob = await this.handshake.createOffer();
      if (!this.scope.disposed) this.showOffer(blob);
    } catch (err) {
      console.warn('[reconnect] offer failed', err);
      if (this.scope.disposed) return;
      this.view(null, 'Das hat nicht geklappt', 'Der Code konnte nicht erzeugt werden.', 0, button({ label: 'Erneut versuchen', variant: 'primary', onClick: () => void this.offer() }));
    }
  }

  private showOffer(blob: string): void {
    this.view(
      qrCard(blob),
      'Schritt 1: Code zeigen',
      'Dein Partner tippt ebenfalls auf „Per QR neu verbinden“ und scannt diesen Code. Hat er die App neu gestartet: „Lobby beitreten“ und dann „Offline-Modus“.',
      0,
      button({
        label: 'Antwort scannen',
        icon: 'camera',
        variant: 'primary',
        onClick: () => this.scan('Schritt 2: Antwort scannen', 'Scanne jetzt den Code auf dem Gerät deines Partners.', (text) => this.accept(text), () => this.showOffer(blob)),
      }),
      this.copyButton(blob),
    );
  }

  private async accept(text: string): Promise<void> {
    await this.handshake.acceptAnswer(text);
    if (!this.scope.disposed) this.view(null, 'Verbinde …', 'Gleich geht es an derselben Stelle weiter.', 2, button({ label: 'Neuer Code', size: 'sm', onClick: () => void this.offer() }));
  }

  // ── client ─────────────────────────────────────────────────────────────────

  private async answer(text: string): Promise<void> {
    const blob = await this.handshake.acceptOffer(text);
    if (this.scope.disposed) return;
    this.view(qrCard(blob), 'Schritt 2: Antwort zeigen', 'Der Host tippt auf „Antwort scannen“ und scannt diesen Code. Danach geht es von selbst weiter.', 1, this.copyButton(blob));
  }

  // ── shared ─────────────────────────────────────────────────────────────────

  private copyButton(blob: string): HTMLElement {
    return button({ label: 'Code kopieren', icon: 'scroll', variant: 'ghost', size: 'sm', onClick: async () => this.ctx.toast((await copyText(blob)) ? 'Code kopiert.' : 'Kopieren nicht möglich.', 'info') });
  }

  private scan(title: string, text: string, take: (text: string) => Promise<void>, back?: () => void): void {
    let hint: HTMLElement | null = null;
    let scanner: ScannerView | null = null;
    const onResult = async (code: string): Promise<void> => {
      scanner?.pause();
      try {
        await take(code);
      } catch (err) {
        console.warn('[reconnect] code rejected', err);
        if (this.scope.disposed || !hint) return;
        setText(hint, 'Das war nicht der richtige Code. Bitte den Code vom Gerät deines Partners scannen.');
        hint.classList.add('rd-bad');
        this.ctx.audio.play('ui_error');
        scanner?.resume();
      }
    };
    const holder = h('div.rdg-requr__scan');
    const paste = button({
      label: 'Code einfügen',
      icon: 'scroll',
      variant: 'ghost',
      size: 'sm',
      onClick: async () => {
        const pasted = await pasteText();
        if (pasted) void onResult(pasted.trim());
        else this.ctx.toast('Die Zwischenablage ist leer oder nicht lesbar.', 'bad');
      },
    });
    hint = this.view(holder, title, text, back ? 1 : 0, ...(back ? [button({ label: 'Zurück zum Code', icon: 'qr', size: 'sm', onClick: back })] : []), paste);
    scanner = new ScannerView(this.step, { onResult: (code) => void onResult(code) });
    holder.append(scanner.el);
    void scanner.start();
  }
}
