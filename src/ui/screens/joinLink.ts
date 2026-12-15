/**
 * Join links: https://…/?j=<code>.<secret>. The parameter is captured once at module load and removed from the
 * address bar, so a reload or the back button does not try to re-join an expired lobby.
 */
let pending: string | null = null;

function capture(): void {
  if (typeof location === 'undefined') return;
  const m = /(?:^|[?&#])j=([^&#\s]+)/.exec(location.search + location.hash);
  if (!m) return;
  pending = location.href;
  try {
    const url = new URL(location.href);
    url.searchParams.delete('j');
    if (/(^|[#&])j=/.test(url.hash)) url.hash = '';
    history.replaceState(history.state, '', url.pathname + url.search + url.hash);
  } catch {
    // keep the URL as is
  }
}
capture();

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
