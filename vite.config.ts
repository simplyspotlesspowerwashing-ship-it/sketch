import { defineConfig } from 'vite';

// Preact via the automatic JSX runtime; no plugin needed.
// The game builds into dist/mayor/play/; scripts/build-site.mjs then builds the Bad Town hub around it
// (home page, game pages, site-wide files from public/). In dev the game runs at / with public/ as usual.
export default defineConfig(({ command }) => ({
  base: './',
  oxc: { jsx: { runtime: 'automatic', importSource: 'preact' } },
  publicDir: command === 'build' ? false : 'public',
  build: { outDir: 'dist/mayor/play', emptyOutDir: true },
}));
