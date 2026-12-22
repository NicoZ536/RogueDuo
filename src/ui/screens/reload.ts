/** "App neu laden": the app layer installs the waiting version if there is one; without it the page just reloads. */
let reload: () => void | Promise<void> = () => location.reload();
let running = false;

export function setAppReload(fn: () => void | Promise<void>): void {
  reload = fn;
}

/** Further taps while the new version is still being fetched do nothing. */
export async function reloadApp(): Promise<void> {
  if (running) return;
  running = true;
  try {
    await reload();
  } catch (err) {
    console.warn('[app] reload failed', err);
  } finally {
    running = false;
  }
}

/**
 * Wait until a new version that was just found is completely downloaded. The search ends as soon as the download
 * begins; a reload at that moment would start the old version again.
 */
export async function updateInstalled(maxMs = 20_000): Promise<void> {
  const reg = 'serviceWorker' in navigator ? await navigator.serviceWorker.getRegistration() : undefined;
  const worker = reg?.installing;
  if (!worker) return;
  await new Promise<void>((resolve) => {
    const timer = setTimeout(resolve, maxMs);
    worker.addEventListener('statechange', () => {
      if (worker.state === 'installing') return;
      clearTimeout(timer);
      resolve();
    });
  });
}
