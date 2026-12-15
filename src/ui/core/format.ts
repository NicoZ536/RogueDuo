/** Number / time formatters for player-facing text (German locale, non-breaking spaces before units). */
const LOCALE = 'de-DE';
const NBSP = ' ';

const intFmt = new Intl.NumberFormat(LOCALE, { maximumFractionDigits: 0 });
const decFmt: Intl.NumberFormat[] = [];
function dec(digits: number): Intl.NumberFormat {
  return (decFmt[digits] ??= new Intl.NumberFormat(LOCALE, { minimumFractionDigits: 0, maximumFractionDigits: digits }));
}
const dateFmt = new Intl.DateTimeFormat(LOCALE, { day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit' });

/** 12345.6 → "12.346" */
export function fmtInt(n: number): string {
  return intFmt.format(Number.isFinite(n) ? Math.round(n) : 0);
}

/** 1.25 → "1,25" (at most `digits` decimals, trailing zeros dropped). */
export function fmtNum(n: number, digits = 1): string {
  return dec(digits).format(Number.isFinite(n) ? n : 0);
}

/** 1234 → "1.234", 12345 → "12,3 Tsd.", 3400000 → "3,4 Mio." — for gold, damage totals etc. */
export function fmtCompact(n: number): string {
  const a = Math.abs(n);
  if (a < 10000) return fmtInt(n);
  if (a < 1e6) return `${fmtNum(n / 1e3, 1)}${NBSP}Tsd.`;
  if (a < 1e9) return `${fmtNum(n / 1e6, 1)}${NBSP}Mio.`;
  return `${fmtNum(n / 1e9, 1)}${NBSP}Mrd.`;
}

/** Fraction → percent: 0.256 → "26 %", with digits=1 → "25,6 %". */
export function fmtPercent(fraction: number, digits = 0): string {
  return `${fmtNum(fraction * 100, digits)}${NBSP}%`;
}

/** Signed fraction for stat lines: 0.12 → "+12 %", -0.05 → "−5 %". */
export function fmtSignedPercent(fraction: number, digits = 0): string {
  return `${fraction < 0 ? '−' : '+'}${fmtNum(Math.abs(fraction) * 100, digits)}${NBSP}%`;
}

/** 5 → "+5", -3 → "−3". */
export function fmtSigned(n: number, digits = 0): string {
  return `${n < 0 ? '−' : '+'}${fmtNum(Math.abs(n), digits)}`;
}

/** Seconds → "1:05" or "1:02:03" (timers, countdowns). */
export function fmtClock(seconds: number): string {
  const s = Math.max(0, Math.floor(seconds));
  const h = Math.floor(s / 3600);
  const m = Math.floor((s % 3600) / 60);
  const sec = s % 60;
  const ss = sec < 10 ? '0' + sec : String(sec);
  if (h > 0) return `${h}:${m < 10 ? '0' + m : m}:${ss}`;
  return `${m}:${ss}`;
}

/** Seconds → "45 Sek.", "12 Min.", "3 Std. 12 Min." (play time). */
export function fmtDuration(seconds: number): string {
  const s = Math.max(0, Math.round(seconds));
  if (s < 60) return `${s}${NBSP}Sek.`;
  const m = Math.floor(s / 60);
  if (m < 60) return `${m}${NBSP}Min.`;
  const h = Math.floor(m / 60);
  const rest = m % 60;
  return rest ? `${fmtInt(h)}${NBSP}Std. ${rest}${NBSP}Min.` : `${fmtInt(h)}${NBSP}Std.`;
}

/** Ability numbers: 0.5 → "0,5 s", 12 → "12 s". */
export function fmtSeconds(seconds: number): string {
  return `${fmtNum(seconds, seconds < 10 ? 1 : 0)}${NBSP}s`;
}

/** 42.4 → "42 ms" */
export function fmtMs(ms: number): string {
  return `${fmtInt(ms)}${NBSP}ms`;
}

/** 4.5 → "4,5 m" */
export function fmtMeters(m: number): string {
  return `${fmtNum(m, 1)}${NBSP}m`;
}

/** 1536 → "1,5 KB" */
export function fmtBytes(bytes: number): string {
  const a = Math.abs(bytes);
  if (a < 1024) return `${fmtInt(bytes)}${NBSP}B`;
  if (a < 1024 * 1024) return `${fmtNum(bytes / 1024, 1)}${NBSP}KB`;
  if (a < 1024 ** 3) return `${fmtNum(bytes / 1024 ** 2, 1)}${NBSP}MB`;
  return `${fmtNum(bytes / 1024 ** 3, 2)}${NBSP}GB`;
}

/** Unix ms → "15.12.2026, 14:03" */
export function fmtDate(ts: number): string {
  return dateFmt.format(new Date(ts));
}

/** 'ABCDEF' → 'ABC-DEF' (lobby code display form). */
export function fmtLobbyCode(code: string): string {
  const c = code.toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 6);
  return c.length > 3 ? `${c.slice(0, 3)}-${c.slice(3)}` : c;
}

/**
 * Resolve `{param}` placeholders of content descriptions from a params record.
 * `{x}` → number as is; `{x%}` → fraction as percent; `{x:s}` → seconds; `{x:m}` → metres. Unknown keys stay visible.
 */
export function fmtDesc(desc: string, params: Record<string, number> | undefined): string {
  if (!params || desc.indexOf('{') < 0) return desc;
  return desc.replace(/\{([a-zA-Z0-9_]+)(%|:s|:m)?\}/g, (whole, key: string, unit: string | undefined) => {
    const v = params[key];
    if (typeof v !== 'number') return whole;
    if (unit === '%') return fmtPercent(v);
    if (unit === ':s') return fmtSeconds(v);
    if (unit === ':m') return fmtMeters(v);
    return fmtNum(v, 2);
  });
}
