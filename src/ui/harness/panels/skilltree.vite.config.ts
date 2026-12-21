/**
 * Dev-server config for the skilltree panel harness: the project config plus a separate dependency cache, so the
 * server can run next to other agents' Vite instances.
 *
 *   npx vite --config src/ui/harness/panels/skilltree.vite.config.ts --port 5483 --strictPort
 */
import { defineConfig, mergeConfig } from 'vite';
import base from '../../../../vite.config';

export default mergeConfig(base, defineConfig({ cacheDir: 'node_modules/.vite-panels-skilltree' }));
