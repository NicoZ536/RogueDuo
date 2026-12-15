// Vite dev server configuration used ONLY by the networking e2e scripts (tests/e2e/net/lib.mjs → startVite).
// It is deliberately isolated from the project's own dev server so that both can run at the same time:
//   • own dependency cache (otherwise two servers re-optimise each other's deps → "504 Outdated Optimize Dep")
//   • no file watcher / HMR (a file saved elsewhere in the repository must not reload the page mid-test)
//   • no PWA plugin (irrelevant for net-harness.html)
import { defineConfig } from 'vite';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('../../..', import.meta.url));

export default defineConfig({
  root,
  base: './',
  cacheDir: 'node_modules/.vite-net-e2e',
  resolve: { alias: { '@': fileURLToPath(new URL('../../../src', import.meta.url)) } },
  define: { __APP_VERSION__: '"e2e"', __BUILD_ID__: '"e2e"' },
  optimizeDeps: { include: ['jsqr', 'qrcode-generator'] },
  server: { hmr: false, watch: null, strictPort: true },
  logLevel: 'warn',
});
