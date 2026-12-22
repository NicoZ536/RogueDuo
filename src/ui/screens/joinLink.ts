/**
 * Join links: https://…/?j=<code>.<secret>. The parameter is captured once at module load and removed from the
 * address bar, so a reload or the back button does not try to re-join an expired lobby.
 *
 * A copy stays in sessionStorage until the join succeeded, failed for good or was given up: right after a deployment
 * the app reloads itself for the new version, and the link the player came with must survive that.
 */
const KEY = 'rde-join-link';
/** A lobby is open for 15 minutes (NetConfig.lobbyTtl): an older copy leads nowhere. */
const MAX_AGE_MS = 15 * 60_000;

let pending: string | null = null;

/** Keep a join link (or "<code>.<secret>") across a reload of this page. */
export function keepJoinLink(text: string): void {
  try {
    sessionStorage.setItem(KEY, JSON.stringify({ text, at: Date.now() }));
  } catch {
    // storage blocked: the link is only lost if the page reloads now
  }
}

/** The join is over (connected, refused for good, given up): a later reload must not repeat it. */
export function dropJoinLink(): void {
  try {
    sessionStorage.removeItem(KEY);
  } catch {
    // nothing was stored either
  }
}

function kept(): string | null {
  try {
    const v = JSON.parse(sessionStorage.getItem(KEY) ?? 'null') as { text?: unknown; at?: unknown } | null;
    if (v && typeof v.text === 'string' && typeof v.at === 'number' && Math.abs(Date.now() - v.at) < MAX_AGE_MS) return v.text;
  } catch {
    // blocked or damaged
  }
  return null;
}

/** Runs at module load; exported for tests. */
export function captureJoinLink(): void {
  if (typeof location === 'undefined') return;
  const m = /(?:^|[?&#])j=([^&#\s]+)/.exec(location.search + location.hash);
  if (!m) {
    pending = kept();
    return;
  }
  pending = location.href;
  keepJoinLink(pending);
  try {
    const url = new URL(location.href);
    url.searchParams.delete('j');
    if (/(^|[#&])j=/.test(url.hash)) url.hash = '';
    history.replaceState(history.state, '', url.pathname + url.search + url.hash);
  } catch {
    // keep the URL as is
  }
}
captureJoinLink();

/** True when the app was opened through a join link that has not been consumed yet. */
export function hasJoinLink(): boolean {
  return pending !== null;
}

/** Returns the full join link text once (for NetFactory.parseTicket) and forgets it. */
export function takeJoinLink(): string | null {
  const p = pending;
  pending = null;
  return p;
}

/** Test / harness hook. */
export function setJoinLink(text: string | null): void {
  pending = text;
}
