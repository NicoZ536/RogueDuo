/**
 * Dev-server config for the codex panel harness: the project config with its own dependency cache, so it can
 * run next to other Vite instances. Only the codex folders are watched: edits of other agents elsewhere in the
 * tree would otherwise reload the page in the middle of a screenshot run (restart the server to pick them up).
 *
 *   npx vite --config src/ui/harness/panels/codex.vite.config.ts --port 5461 --strictPort
 */
import { defineConfig, mergeConfig } from 'vite';
import base from '../../../../vite.config';

const watched = /[\\/](src[\\/]ui[\\/]panels[\\/]codex|src[\\/]ui[\\/]harness[\\/]panels[\\/]codex)/;

export default mergeConfig(
  base,
  defineConfig({
    cacheDir: 'node_modules/.vite-panels-codex',
    server: {
      hmr: { overlay: false },
      // directories stay watched (so the watcher can descend into the codex folders); files outside them do not
      watch: { ignored: (path: string) => path.includes('node_modules') || (/[\\/]src[\\/].*\.[a-z]+$/i.test(path) && !watched.test(path)) },
    },
  }),
);
