/** Result type shared by all meta operations: `error` is a German, player-facing sentence. */
export type Result<T extends object = object> = ({ ok: true } & T) | { ok: false; error: string };

export function ok(): { ok: true };
export function ok<T extends object>(data: T): { ok: true } & T;
export function ok<T extends object>(data?: T): { ok: true } & T {
  return { ok: true, ...(data as T) };
}
export function fail(error: string): { ok: false; error: string } {
  return { ok: false, error };
}
