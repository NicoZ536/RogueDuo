/**
 * Dev-server config for the UI harness: the project config plus a separate dependency cache, so the harness
 * server can run next to another agent's / developer's Vite instance without fighting over node_modules/.vite.
 *
 *   npx vite --config src/ui/harness/vite.harness.config.ts --port 5397 --strictPort --bypass-lock
 */
import { defineConfig, mergeConfig } from 'vite';
import base from '../../../vite.config';

export default mergeConfig(base, defineConfig({ cacheDir: 'node_modules/.vite-ui-harness' }));
