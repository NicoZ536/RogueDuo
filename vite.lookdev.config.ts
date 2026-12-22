import { defineConfig, mergeConfig } from 'vite';
import base from './vite.config';

// Look-dev server (direction A): own cache dir and port so parallel worktrees do not collide.
export default mergeConfig(base, defineConfig({ cacheDir: '.vite-lookdev', server: { port: 5411, strictPort: true } }));
