/** "App neu laden": the app layer installs the waiting version if there is one; without it the page just reloads. */
let reload: () => void | Promise<void> = () => location.reload();

export function setAppReload(fn: () => void | Promise<void>): void {
  reload = fn;
}

export function reloadApp(): void {
  void reload();
}
