/**
 * Dev-server config for the codex panel harness: the project config with its own dependency cache, so it can
 * run next to other Vite instances.
 *
 *   npx vite --config src/ui/harness/panels/codex.vite.config.ts --port 5461 --strictPort
 */
import { defineConfig, mergeConfig } from 'vite';
import base from '../../../../vite.config';

export default mergeConfig(base, defineConfig({ cacheDir: 'node_modules/.vite-panels-codex', server: { hmr: { overlay: false } } }));
