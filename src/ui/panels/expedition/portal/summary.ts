/**
 * Last step of the portal flow ("Aufbruch"): the complete setup, recommended level against both players,
 * supplies, reward preview and the start / co-op confirmation controls.
 */
import { DB } from '@/data/registry';
import { FEATURE, hasFeature } from '@/meta';
import type { CampaignState, Profile } from '@/save/schema';
import type { ExpeditionSetup } from '@/sim/api';
import { badge, button, scrollArea, spinner, textInput } from '../../../core/components';
import { append, h } from '../../../core/dom';
import { fmtInt, fmtSignedPercent } from '../../../core/format';
import { icon } from '../../../core/icon';
import type { Scope } from '../../../core/lifecycle';
import { classIcon } from '../../../screens/shared';
import { regionAccent, roman, statTile, type PlayerInfo, type SessionInfo } from '../shared';
import { VERDICT_TEXT, elixirInfo, levelVerdict, nextSparkUpgrade, summarize, type LevelVerdict, type ProposalView } from './model';
import { mul } from './steps';

export interface SummaryHost {
  readonly campaign: CampaignState;
  readonly profile: Profile;
  readonly scope: Scope;
  readonly list: HTMLElement;
  readonly side: HTMLElement;
  readonly info: SessionInfo;
  readonly proposal: ProposalView;
  /** Setup shown: the pending proposal, else the local selection. */
  readonly setup: Pick<ExpeditionSetup, 'regionId' | 'expeditionId' | 'difficulty' | 'modifiers'> & { seed?: number };
  /** Custom seed entered by the player (null = random). */
  readonly customSeed: number | null;
  setCustomSeed(seed: number | null): void;
  depart(): void;
  confirm(): void;
  withdraw(): void;
  unready(): void;
  openUpgrade(): void;
}

const VERDICT_TONE: Record<LevelVerdict, 'good' | 'gold' | 'bad'> = { over: 'good', ok: 'good', risky: 'gold', under: 'bad' };

function playerRow(p: PlayerInfo, recommended: [number, number]): HTMLElement {
  const def = DB.classes.find(p.classId);
  const verdict = levelVerdict(p.level, recommended);
  return h(
    'div.rdx-prow',
    { data: { player: p.index } },
    icon(def ? classIcon(def) : 'user', 30, { frame: 'round' }),
    h('div.rd-grow', h('div.rdx-prow__name.rd-ellipsis', p.name, p.local ? h('span.rd-note', ' (du)') : null), h('div.rd-note.rd-ellipsis', def?.name ?? 'Unbekannte Klasse'), h('div.rd-note.rd-num', `Stufe ${fmtInt(p.level)}`)),
    badge(VERDICT_TEXT[verdict], { tone: VERDICT_TONE[verdict] }),
  );
}

function readyRow(name: string, ready: boolean, connected: boolean): HTMLElement {
  return h(
    'div.rdx-ready',
    { class: ready ? 'is-ready' : undefined },
    ready ? icon('check:soul', 18) : connected ? spinner() : icon('wifi', 18),
    h('span.rd-grow.rd-ellipsis', name),
    h('span.rd-note', !connected ? 'Nicht verbunden' : ready ? 'Bereit' : 'Überlegt noch …'),
  );
}

/** What the run starts with; alone the spark is not for the partner but lifts the player up by itself. */
export function sparkText(sparks: number, coop: boolean): string {
  if (sparks <= 0) return 'Kein Seelenfunke für diese Expedition.';
  const n = `${fmtInt(sparks)} ${sparks === 1 ? 'Seelenfunke' : 'Seelenfunken'} für diese Expedition.`;
  return coop ? n : `${n} Allein richtet dich ein Funke nach einem Sturz von selbst wieder auf.`;
}

export function renderSummaryStep(host: SummaryHost): void {
  const { info, proposal } = host;
  const s = summarize(host.campaign, host.setup, { coop: info.coop, sparks: info.run?.startSparks });
  const region = s.region;
  const exp = s.expedition;
  const diff = s.difficulty;
  const accent = region ? regionAccent(region) : 'var(--rd-gold)';

  // ── left: what, how hard, who ──────────────────────────────────────────────
  const title = h(
    'div.rdx-sum__title',
    { style: { '--rdx-accent': accent } },
    h('span.rdx-region__disc.rdx-region__disc--sm', icon(region?.icon ?? 'portal', 22)),
    h(
      'div.rd-grow',
      h('div.rd-eyebrow.rd-ellipsis', [region?.name ?? 'Unbekanntes Gebiet', exp ? (exp.free ? exp.kind : `Etappe ${roman(exp.index)} · ${exp.kind}`) : null].filter(Boolean).join(' · ')),
      h('div.rd-h1.rdx-sum__name', exp?.name ?? 'Expedition'),
    ),
    diff ? h('span.rd-badge.rdx-diffbadge', { style: { '--rd-badge': diff.color } }, diff.name) : null,
  );

  const mods = h('div.rdx-chiprow');
  for (const m of s.modifiers) mods.appendChild(h('span.rd-chip', icon(m.icon, 22, { frame: 'round' }), m.name, ' ', h('span.rd-gold', fmtSignedPercent(m.risk))));
  if (s.modifiers.length === 0) mods.appendChild(h('span.rd-note', 'Keine freiwilligen Modifikatoren gewählt.'));

  const rec = s.recommended[0] === s.recommended[1] ? `Stufe ${fmtInt(s.recommended[0])}` : `Stufe ${fmtInt(s.recommended[0])}–${fmtInt(s.recommended[1])}`;
  const players = h('div.rdx-prows');
  if (info.local) players.appendChild(playerRow(info.local, s.recommended));
  if (info.partner) players.appendChild(playerRow(info.partner, s.recommended));
  if (!info.local) players.appendChild(h('p.rd-note', 'Noch kein Charakter gewählt – ohne Charakter kann keine Expedition beginnen.'));

  const elixirs = elixirInfo(host.profile);
  const supplies = h('div.rdx-chiprow');
  for (const e of elixirs.active) supplies.appendChild(h('span.rd-chip', icon(e.icon, 22, { frame: 'round' }), e.name));
  if (elixirs.active.length === 0) {
    supplies.appendChild(h('span.rd-note', elixirs.slots > 0 ? `Kein Elixier vorbereitet (${fmtInt(elixirs.slots)} ${elixirs.slots === 1 ? 'Platz' : 'Plätze'} frei – die Alchemistin braut sie).` : 'Elixiere stehen bereit, sobald das Alchemielabor sie anbietet.'));
  }
  const sparkUp = nextSparkUpgrade(host.campaign);
  const portalNote = h(
    'p.rd-note.rdx-portalnote',
    icon('revive:soul', 16),
    h('span', sparkText(s.reviveTokens, info.coop), sparkUp ? ` Portal-Stufe ${fmtInt(sparkUp.level)} gewährt ${sparkUp.more === 1 ? 'einen weiteren' : `${fmtInt(sparkUp.more)} weitere`}.` : ''),
  );

  const scroll = scrollArea(
    host.scope,
    { class: 'rd-grow rdx-sum__scroll' },
    h('div.rd-section', 'Modifikatoren'),
    mods,
    s.forcedModifiers > 0 ? h('p.rd-note.rdx-forced', icon('warning', 16), `Dazu kommen ${fmtInt(s.forcedModifiers)} zufällige Pflicht-Modifikator${s.forcedModifiers === 1 ? '' : 'en'} dieser Schwierigkeit.`) : null,
    h('div.rd-section', `Stufenvergleich · empfohlen ${rec}`),
    players,
    h('div.rd-section', 'Vorbereitung'),
    supplies,
    portalNote,
  );

  if (hasFeature(host.campaign, FEATURE.PORTAL_SEED)) {
    const locked = proposal.mode !== 'none';
    scroll.appendChild(h('div.rd-section', 'Expeditions-Seed'));
    if (locked) scroll.appendChild(h('p.rd-note.rd-num', host.setup.seed !== undefined ? `Seed ${fmtSeed(host.setup.seed)}` : 'Zufälliger Seed'));
    else {
      const input = textInput({
        label: 'Expeditions-Seed',
        value: host.customSeed === null ? '' : String(host.customSeed),
        placeholder: 'Leer = zufällig',
        maxLength: 10,
        onCommit: (v) => {
          const n = Number(v.replace(/[^0-9]/g, ''));
          host.setCustomSeed(v && Number.isFinite(n) && n > 0 ? Math.min(n, 0x7fffffff) : null);
        },
      });
      input.inputMode = 'numeric';
      scroll.appendChild(h('div.rdx-seed', input, h('span.rd-note', 'Gleicher Seed, gleiche Karte – zum Wiederholen oder Vergleichen.')));
    }
  }
  host.list.append(title, scroll);

  // ── right: rewards and the start controls ──────────────────────────────────
  const side = host.side;
  side.style.setProperty('--rdx-accent', accent);
  // with a pending co-op proposal the ready states need the room: the reward tiles shrink to one row
  const compact = proposal.mode === 'mine' || proposal.mode === 'theirs';
  const tiles = h('div.rdx-tiles', { class: compact ? 'rdx-tiles--compact' : undefined }, statTile(compact ? 'Risiko' : 'Belohnung', mul(s.reward.rewardMul), 'gold'), statTile('Beute', mul(s.reward.loot)), statTile('EP', mul(s.reward.xp)), statTile('Gold', mul(s.reward.gold)));
  if (compact) side.append(tiles);
  else side.append(h('div.rd-eyebrow', 'Belohnungen'), tiles);

  const status = h('div.rd-grow.rdx-startstate');
  side.appendChild(status);
  const partnerName = info.partner?.name ?? 'Partner';
  const act = (label: string, role: string, run: () => void, variant: 'primary' | 'secondary' | 'ghost' = 'primary', sub?: string): HTMLButtonElement => {
    const b = button({ label, sub, variant, block: true, onClick: run });
    b.dataset.role = role;
    return b;
  };

  if (!info.game) {
    status.appendChild(h('p.rd-text-sm.rd-dim', 'Expeditionen beginnen am Portal der Letzten Zuflucht. Startet dafür ein Spiel im Hauptmenü.'));
    return;
  }
  if (!info.inHub) {
    status.appendChild(h('p.rd-text-sm.rd-dim', 'Ihr seid bereits unterwegs. Eine neue Expedition wählt ihr nach der Rückkehr in die Zuflucht.'));
    return;
  }
  if (proposal.mode === 'departing') {
    status.append(h('div.rdx-departing', spinner(true), h('div.rd-h2', 'Das Portal öffnet sich …')));
    return;
  }
  if (proposal.mode === 'mine') {
    status.append(
      h('div.rd-eyebrow', 'Euer Aufbruch'),
      readyRow(info.local?.name ?? 'Du', true, true),
      readyRow(partnerName, proposal.partnerReady, !!info.partner?.connected),
      h('p.rd-note', proposal.partnerReady ? 'Beide bereit – das Portal öffnet sich …' : `Warte auf ${partnerName}. Die Expedition beginnt, sobald beide bereit sind.`),
    );
    side.appendChild(act('Vorschlag zurückziehen', 'withdraw', host.withdraw, 'ghost'));
    return;
  }
  if (proposal.mode === 'theirs') {
    append(status, [
      h('div.rd-eyebrow', `Vorschlag von ${partnerName}`),
      readyRow(partnerName, true, !!info.partner?.connected),
      readyRow(info.local?.name ?? 'Du', proposal.localReady, true),
      proposal.localReady ? h('p.rd-note', 'Beide bereit – das Portal öffnet sich …') : null,
    ]);
    if (!proposal.localReady) side.append(act('Bestätigen', 'confirm', host.confirm), act('Ablehnen', 'decline', host.withdraw, 'ghost'));
    else side.append(act('Doch nicht bereit', 'unready', host.unready, 'secondary'), act('Ablehnen', 'decline', host.withdraw, 'ghost'));
    return;
  }
  if (!info.local) {
    status.appendChild(h('p.rd-text-sm.rd-dim', 'Wählt zuerst einen Charakter.'));
    return;
  }
  if (info.game.role !== 'solo' && info.partner && !info.partner.connected) {
    status.appendChild(h('p.rd-note', `${partnerName} ist gerade nicht verbunden. Ihr könnt warten oder allein aufbrechen.`));
  } else if (info.coop) {
    status.appendChild(h('p.rd-note', `${partnerName} sieht deinen Vorschlag und muss ihn bestätigen.`));
  }
  side.appendChild(info.coop ? act('Aufbruch vorschlagen', 'depart', host.depart) : act('Aufbrechen', 'depart', host.depart));
}

export function fmtSeed(seed: number): string {
  return String(seed >>> 0);
}
