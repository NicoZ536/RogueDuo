/**
 * Dev-server config for the skill-tree panel harness: the project config plus a separate dependency cache, so the
 * server can run next to other agents' Vite instances. File watching / HMR are off: other agents edit shared
 * modules all the time, and a full reload in the middle of a screenshot run would break the scene (restart the
 * server after changing the panel).
 *
 *   npx vite --config src/ui/harness/panels/skilltree.vite.config.ts --port 5483 --strictPort
 */
import { defineConfig, mergeConfig } from 'vite';
import base from '../../../../vite.config';

export default mergeConfig(base, defineConfig({ cacheDir: 'node_modules/.vite-panels-skilltree', server: { watch: null, hmr: false } }));
