/**
 * Health of the save storage, published by the profile store for the app shell (src/pwa): it decides whether a
 * page reload would destroy progress and offers the player a way out when the save cannot be read.
 * One page has one profile store, so this is a single module-level state.
 */
import { Emitter } from '../shared/emitter';
import type { Unsubscribe } from '../shared/emitter';

export interface StorageHealth {
  /**
   * null          saves work (or were never possible on this device, which the store reports itself)
   * 'unreachable' a save exists but cannot be read; nothing is written until it can
   * 'readable'    that save can be read again, but the player has already started playing without it: reload
   */
  problem: null | 'unreachable' | 'readable';
  /** Progress exists that only lives in this page's memory; a reload loses it. */
  unsaved: boolean;
}

const state: StorageHealth = { problem: null, unsaved: false };
const emitter = new Emitter<{ change: StorageHealth }>();

export function storageHealth(): Readonly<StorageHealth> {
  return state;
}

export function setStorageHealth(problem: StorageHealth['problem'], unsaved: boolean): void {
  if (state.problem === problem && state.unsaved === unsaved) return;
  state.problem = problem;
  state.unsaved = unsaved;
  emitter.emit('change', state);
}

export function onStorageHealth(fn: (h: Readonly<StorageHealth>) => void): Unsubscribe {
  return emitter.on('change', fn);
}
