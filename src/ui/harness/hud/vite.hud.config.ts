/**
 * Dev-server config for the HUD harness / e2e run: the project config with its own dependency cache, so it can
 * run next to other Vite instances.
 *
 *   npx vite --config src/ui/harness/hud/vite.hud.config.ts --port 5437 --strictPort
 *
 * HUD_E2E=1 (set by tests/e2e/ui/hud/hud.mjs): no file watching / HMR, so edits by others cannot reload a page
 * mid-test. HUD_E2E=live: files are watched (fresh code on the next page load) but pages never reload by themselves.
 */
import { defineConfig, mergeConfig } from 'vite';
import base from '../../../../vite.config';

const mode = process.env.HUD_E2E;

export default mergeConfig(base, defineConfig({ cacheDir: 'node_modules/.vite-hud-harness', server: mode === '1' ? { hmr: false, watch: null } : mode === 'live' ? { hmr: false } : {} }));
