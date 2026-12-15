/** Credits / about. */
import { divider, scrollArea, topBar } from '../core/components';
import { h } from '../core/dom';
import { emblemEl } from '../core/emblem';
import { Screen } from '../core/view';

declare const __BUILD_ID__: string | undefined;

const LICENSES: [string, string, string][] = [
  ['three.js', 'MIT', '3D-Rendering (WebGL 2)'],
  ['Cinzel', 'SIL Open Font License 1.1', 'Überschriften'],
  ['Alegreya Sans', 'SIL Open Font License 1.1', 'Fließtext'],
  ['jsQR', 'Apache-2.0', 'QR-Code-Erkennung'],
  ['qrcode-generator', 'MIT', 'QR-Code-Erzeugung'],
];

export function buildId(): string {
  return typeof __BUILD_ID__ === 'string' ? __BUILD_ID__ : 'dev';
}

export class CreditsScreen extends Screen {
  mount(): void {
    const { ctx } = this;
    this.el.classList.add('rd-credits');
    const body = scrollArea(
      this.scope,
      { class: 'rd-credits__scroll rd-grow' },
      h(
        'div.rd-credits__inner',
        h('div.rd-center', emblemEl({ size: 96, animated: true })),
        h('div.rd-hero__lockup', h('div.rd-hero__title.rd-hero__title--sm', 'Rogue Duo'), h('div.rd-hero__sub', h('span', 'Eclipse'))),
        h('p.rd-text.rd-dim.rd-credits__lead', 'Ein Koop-Action-Roguelite für zwei Seelengebundene. Sieben Siegel, eine verfinsterte Welt – und niemand geht allein.'),
        h('div.rd-credits__meta', h('span.rd-chip', h('span.rd-dim', 'Version'), ' ', ctx.version), h('span.rd-chip', h('span.rd-dim', 'Build'), ' ', buildId())),
        divider(),
        h('h2.rd-h2', 'Technik & Lizenzen'),
        h(
          'div.rd-list',
          ...LICENSES.map(([name, license, use]) => h('div.rd-listrow', h('div.rd-listrow__text', h('div.rd-listrow__title', name), h('div.rd-listrow__sub', use)), h('div.rd-listrow__right', license))),
        ),
        h('p.rd-note', 'Alle Figuren, Umgebungen, Effekte und Symbole entstehen prozedural im Spiel – ohne fremde Modelle oder Texturen.'),
        divider(),
        h('h2.rd-h2', 'Musik, Stimmen & Klang'),
        h(
          'p.rd-text-sm.rd-dim',
          'Musik, Sprachaufnahmen und Soundeffekte werden in der abschließenden Produktionsphase mit Suno und ElevenLabs erstellt. Bis dahin bleibt das Spiel still – oder spielt auf Wunsch kurze Platzhaltertöne (Einstellungen → Audio).',
        ),
        divider(),
        h('h2.rd-h2', 'Deine Daten'),
        h(
          'p.rd-text-sm.rd-dim',
          'Dein Spielstand liegt ausschließlich auf diesem Gerät. Im Koop verbinden sich beide Geräte direkt miteinander; über den Vermittlungsdienst laufen nur verschlüsselte Verbindungsdaten.',
        ),
      ),
    );
    this.el.append(topBar({ title: 'Credits', onBack: () => this.onBack() }), body);
  }
}
