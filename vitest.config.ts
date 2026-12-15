import { defineConfig } from 'vitest/config';
import { fileURLToPath } from 'node:url';

export default defineConfig({
  resolve: { alias: { '@': fileURLToPath(new URL('./src', import.meta.url)) } },
  define: { __APP_VERSION__: '"test"', __BUILD_ID__: '"test"' },
  test: {
    include: ['tests/unit/**/*.test.ts', 'tests/integration/**/*.test.ts', 'tests/multiplayer/**/*.test.ts', 'tests/performance/**/*.test.ts'],
    environment: 'node',
    testTimeout: 20000,
  },
});
