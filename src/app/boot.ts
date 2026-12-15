/** Application bootstrap — replaced by the integration step. */
export async function boot(): Promise<void> {
  const el = document.getElementById('app');
  if (el) el.textContent = 'ROGUE DUO – ECLIPSE';
}
