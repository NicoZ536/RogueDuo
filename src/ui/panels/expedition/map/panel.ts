/**
 * 'map' panel — the current expedition as a layered node graph with legend, active modifiers and run facts.
 * Outside of an expedition it explains where the map comes from.
 */
import { DB } from '@/data/registry';
import type { RunState } from '@/sim/api';
import { ROOM_TYPE_NAMES } from '@/shared/ids';
import { clear, h, setText } from '../../../core/dom';
import { fmtClock, fmtInt, fmtNum, fmtSignedPercent } from '../../../core/format';
import { dragScroll } from '../../../core/gestures';
import { icon } from '../../../core/icon';
import type { Scope } from '../../../core/lifecycle';
import { Panel } from '../../../core/view';
import { scrollArea } from '../../../core/components';
import { emptyState, headerRow, sessionInfo, statTile } from '../shared';
import { NODE_SIZE, NODE_STATE_TEXT, ROOM_DESCRIPTIONS, ROOM_ICONS, activeModifiers, layoutMap, legendTypes, mapKey, type MapLayout, type MapNodeView } from './model';

const SVG_NS = 'http://www.w3.org/2000/svg';

export class MapPanel extends Panel {
  override title = 'Karte';
  override layout = 'full' as const;

  private key = '';
  private renderScope: Scope | null = null;
  private timeEl: HTMLElement | null = null;
  private shardsEl: HTMLElement | null = null;
  private keysEl: HTMLElement | null = null;
  private lastCurrent = -1;

  mount(): void {
    this.el.classList.add('rdx-body', 'rdx-mappanel');
    const game = this.ctx.game;
    if (game) {
      this.sub(game.on('run', (run) => this.onRun(run)));
      this.scope.interval(() => this.tick(), 500);
    }
    this.render();
  }

  private onRun(run: RunState): void {
    const key = mapKey(run);
    if (key !== this.key) this.render();
    else this.tick();
  }

  private tick(): void {
    const ex = this.ctx.game?.run.expedition;
    if (!ex) return;
    if (this.timeEl) setText(this.timeEl, fmtClock(ex.time));
    if (this.shardsEl) setText(this.shardsEl, fmtInt(ex.shards));
    if (this.keysEl) setText(this.keysEl, fmtInt(ex.keys));
  }

  private render(): void {
    if (this.scope.disposed) return;
    this.renderScope?.dispose();
    const scope = (this.renderScope = this.scope.child());
    clear(this.el);
    this.timeEl = this.shardsEl = this.keysEl = null;
    const info = sessionInfo(this.ctx);
    const run = info.run;
    this.key = run ? mapKey(run) : 'nogame';
    const head = headerRow({ backLabel: 'Karte schließen', onBack: () => this.close() });
    this.el.appendChild(head.el);

    const ex = run?.expedition;
    if (!run || !ex) {
      head.el.appendChild(h('div.rdx-head__title', 'Karte der Expedition'));
      const where = !run ? 'Es läuft gerade keine Sitzung.' : run.scene === 'hub' ? 'Ihr seid in der Letzten Zuflucht.' : run.scene === 'training' ? 'Ihr seid in der Trainingshalle.' : 'Hier gibt es keine Karte.';
      this.el.appendChild(
        emptyState({
          icon: 'map:gold',
          title: 'Noch kein Weg verzeichnet',
          text: `${where} Sobald ihr durch das Expeditionsportal aufbrecht, erscheint hier eure Karte: jeder Raum, jede Abzweigung und was euch dort erwartet.`,
        }),
      );
      return;
    }

    // ── header: where, how long, what you carry ───────────────────────────────
    const region = DB.regions.find(ex.setup.regionId);
    const diff = DB.difficulties.find(ex.setup.difficulty);
    const sub = [region?.name, diff?.name, `Raum ${fmtInt(ex.roomIndex + 1)} · ${ROOM_TYPE_NAMES[ex.roomType]}`].filter(Boolean).join(' · ');
    this.setTitle(`Karte · ${ex.name}`);
    const time = statTile('Zeit', fmtClock(ex.time));
    const shards = statTile('Scherben', fmtInt(ex.shards), 'soul');
    const keys = statTile('Schlüssel', fmtInt(ex.keys));
    this.timeEl = time.querySelector('.rdx-stat__value');
    this.shardsEl = shards.querySelector('.rdx-stat__value');
    this.keysEl = keys.querySelector('.rdx-stat__value');
    head.el.append(h('div.rdx-head__text', h('div.rdx-head__title.rd-ellipsis', ex.name), h('div.rd-note.rd-ellipsis', sub)), h('div.rd-grow'), h('div.rdx-tiles.rdx-tiles--row', time, shards, keys, statTile('Belohnung', `×${fmtNum(ex.rewardMul, 2)}`, 'gold')));

    // ── map ───────────────────────────────────────────────────────────────────
    const layout = layoutMap(ex.map, run.phase === 'choice' ? run.votes : null);
    const canvas = this.buildCanvas(layout, run);
    const scroller = h('div.rd-scroll.rdx-map__scroll', { aria: { label: 'Karte der Expedition' } }, canvas);
    scope.add(dragScroll(scroller, { axis: 'x' }));
    const objective = run.objective ? h('div.rdx-map__objective', icon('quest:gold', 16), h('span.rd-ellipsis', run.objective)) : null;
    const mapCol = h('div.rdx-map', scroller, objective);

    // ── side: modifiers and legend ────────────────────────────────────────────
    const mods = activeModifiers(run);
    const modList = h('div.rd-list');
    for (const m of mods) {
      const row = h('button.rd-listrow.rdx-modrow', { type: 'button', data: { id: m.id } }, icon(m.icon, 32, { frame: 'round' }), h('div.rd-listrow__text', h('div.rd-listrow__title', m.name), h('div.rd-listrow__sub', `Risiko ${fmtSignedPercent(m.risk)}`)));
      row.addEventListener('click', () => this.ui.sheet({ title: m.name, sub: `Modifikator · Risiko ${fmtSignedPercent(m.risk)}`, icon: m.icon, iconFrame: 'round', body: m.desc }));
      modList.appendChild(row);
    }
    if (mods.length === 0) modList.appendChild(h('p.rd-note', 'Keine Modifikatoren aktiv. Diese Expedition läuft unter gewöhnlichen Bedingungen.'));
    const legend = h('div.rdx-legend');
    for (const type of legendTypes(ex.map)) legend.appendChild(h('div.rdx-legend__item', icon(ROOM_ICONS[type], 22, { frame: 'round' }), h('span', ROOM_TYPE_NAMES[type])));
    legend.append(
      h('div.rdx-legend__item', h('i.rdx-legend__dot.is-current'), h('span', 'Euer Standort')),
      h('div.rdx-legend__item', h('i.rdx-legend__dot.is-choice'), h('span', 'Wählbar')),
      h('div.rdx-legend__item', h('i.rdx-legend__dot.is-visited'), h('span', 'Besucht')),
    );
    const side = h('div.rdx-side.rdx-map__side', scrollArea(scope, { class: 'rd-grow' }, h('div.rd-section', `Modifikatoren (${fmtInt(mods.length)})`), modList, h('div.rd-section', 'Legende'), legend));

    this.el.appendChild(h('div.rdx-main.rdx-main--map', mapCol, side));

    // keep the current room in view (centred) when it changes
    const cur = layout.current;
    if (cur) {
      const centre = (): void => {
        scroller.scrollLeft = Math.max(0, cur.x - scroller.clientWidth / 2);
      };
      if (cur.node.id !== this.lastCurrent) {
        this.lastCurrent = cur.node.id;
        centre();
        requestAnimationFrame(centre);
      } else centre();
    }
  }

  private buildCanvas(layout: MapLayout, run: RunState): HTMLElement {
    const canvas = h('div.rdx-map__canvas', { style: { width: `${layout.width}px`, height: `${layout.height}px` } });
    const svg = document.createElementNS(SVG_NS, 'svg');
    svg.setAttribute('class', 'rdx-map__edges');
    svg.setAttribute('width', String(layout.width));
    svg.setAttribute('height', String(layout.height));
    svg.setAttribute('viewBox', `0 0 ${layout.width} ${layout.height}`);
    svg.setAttribute('aria-hidden', 'true');
    // draw quiet edges first so walked / choice paths lie on top
    const order = { missed: 0, open: 1, walked: 2, choice: 3 } as const;
    for (const e of layout.edges.slice().sort((a, b) => order[a.state] - order[b.state])) {
      const line = document.createElementNS(SVG_NS, 'line');
      line.setAttribute('x1', String(e.x1));
      line.setAttribute('y1', String(e.y1));
      line.setAttribute('x2', String(e.x2));
      line.setAttribute('y2', String(e.y2));
      line.setAttribute('class', `rdx-edge rdx-edge--${e.state}${e.dashed ? ' rdx-edge--dashed' : ''}`);
      svg.appendChild(line);
    }
    canvas.appendChild(svg);

    for (const n of layout.nodes) {
      const b = h(
        'button.rdx-node',
        {
          type: 'button',
          class: [`is-${n.state}`, n.concealed && 'is-concealed', (n.node.type === 'boss' || n.node.type === 'miniboss') && !n.concealed && 'is-finale'],
          style: { left: `${n.x - NODE_SIZE / 2}px`, top: `${n.y - NODE_SIZE / 2}px` },
          data: { node: n.node.id, state: n.state },
          aria: { label: `${n.name}, ${NODE_STATE_TEXT[n.state]}` },
        },
        icon(n.icon, 24, { dim: n.state === 'missed' }),
        n.hint && !n.concealed && n.state !== 'visited' ? h('i.rdx-node__hint', { class: `is-${n.node.hint}` }) : null,
        n.state === 'visited' ? h('i.rdx-node__check', icon('check', 10)) : null,
      );
      for (const player of n.voters) b.appendChild(h('i.rdx-node__vote', { class: `is-p${player + 1}` }, String(player + 1)));
      b.addEventListener('click', () => this.showNode(n, run));
      canvas.appendChild(b);
    }
    return canvas;
  }

  private showNode(n: MapNodeView, run: RunState): void {
    const lines = [n.desc];
    if (n.hint && !n.concealed) lines.push(n.hint);
    if (n.voters.length) lines.push(`Stimmen: ${n.voters.map((p) => run.players[p]?.name ?? `Spieler ${p + 1}`).join(', ')}`);
    this.ui.sheet({
      title: n.name,
      sub: `Ebene ${fmtInt(n.node.layer + 1)} · ${NODE_STATE_TEXT[n.state]}`,
      icon: n.icon,
      iconFrame: 'round',
      body: lines.join('\n\n'),
    });
  }
}

export { ROOM_DESCRIPTIONS };
