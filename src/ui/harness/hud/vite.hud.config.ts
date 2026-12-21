/**
 * Dev-server config for the HUD harness / e2e run: the project config with its own dependency cache, so it can
 * run next to other Vite instances.
 *
 *   npx vite --config src/ui/harness/hud/vite.hud.config.ts --port 5437 --strictPort
 */
import { defineConfig, mergeConfig } from 'vite';
import base from '../../../../vite.config';

export default mergeConfig(base, defineConfig({ cacheDir: 'node_modules/.vite-hud-harness' }));
