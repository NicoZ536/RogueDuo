/**
 * Dev-server config for the expedition panel harness: the project config with its own dependency cache, so it
 * can run next to other Vite instances.
 *
 *   npx vite --config src/ui/harness/panels/expedition.vite.config.ts --port 5471 --strictPort
 */
import { defineConfig, mergeConfig } from 'vite';
import base from '../../../../vite.config';

export default mergeConfig(base, defineConfig({ cacheDir: 'node_modules/.vite-panels-expedition', server: { hmr: { overlay: false } } }));
