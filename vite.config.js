import { defineConfig } from 'vite';
import { svelte } from '@sveltejs/vite-plugin-svelte';
import config from './app.config.js';
import { checkConfig } from './src/lib/config-check.js';

checkConfig(config);

export default defineConfig({
  plugins: [svelte()],
  // Must match cli.frontendLibrary.devUrl in neutralino.config.json.
  server: { host: '127.0.0.1', port: 5173, strictPort: true },
  // Neutralino packages this folder (cli.resourcesPath); dist/ holds the final app.
  // The size warning is about download times, and this app loads from disk.
  build: { outDir: 'www', emptyOutDir: true, chunkSizeWarningLimit: 1000 },
});
