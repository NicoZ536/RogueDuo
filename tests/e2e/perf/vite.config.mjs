// Vite dev server configuration used ONLY by tests/e2e/perf/benchmark.mjs. Isolated from the project's own dev
// server so both can run at the same time (see tests/e2e/net/vite.config.mjs for the reasoning):
//   • own dependency cache   • no file watcher / HMR (a file saved elsewhere must not reload the page mid-benchmark)
//   • no PWA plugin
import { defineConfig } from 'vite';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('../../..', import.meta.url));

export default defineConfig({
  root,
  base: './',
  cacheDir: 'node_modules/.vite-perf-e2e',
  resolve: { alias: { '@': fileURLToPath(new URL('../../../src', import.meta.url)) } },
  define: { __APP_VERSION__: '"e2e"', __BUILD_ID__: '"e2e"' },
  optimizeDeps: { include: ['three'] },
  server: { hmr: false, watch: null, strictPort: true },
  logLevel: 'warn',
});
