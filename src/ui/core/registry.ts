/**
 * Global screen / panel registries. Modules register at import time (before or after createUi()); the UI root
 * looks factories up when a screen is shown or a panel is opened. Re-registering an id replaces the factory.
 */
import type { PanelId, ScreenId } from '@/app/api';
import type { PanelFactory, ScreenFactory } from './types';

const screens = new Map<string, ScreenFactory>();
const panels = new Map<string, PanelFactory>();

export function registerScreen(id: ScreenId, factory: ScreenFactory): void {
  screens.set(id, factory);
}

export function registerPanel(id: PanelId | string, factory: PanelFactory): void {
  panels.set(id, factory);
}

export function screenFactory(id: string): ScreenFactory | undefined {
  return screens.get(id);
}

export function panelFactory(id: string): PanelFactory | undefined {
  return panels.get(id);
}

export function hasScreen(id: string): boolean {
  return screens.has(id);
}

export function hasPanel(id: string): boolean {
  return panels.has(id);
}

export function registeredPanels(): string[] {
  return Array.from(panels.keys());
}
