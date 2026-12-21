/** Vite config for automated end-to-end checks: own dependency cache so it can run next to other dev servers. */
import { defineConfig, mergeConfig } from 'vite';
import base from './vite.config';

export default mergeConfig(base, defineConfig({ cacheDir: 'node_modules/.vite-e2e', server: { port: 5300, strictPort: true } }));
