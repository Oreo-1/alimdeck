import fs from 'node:fs';
import { defineConfig } from 'vite';
import { svelte } from '@sveltejs/vite-plugin-svelte';
import config from './app.config.js';
import { brandHtml, brandNeutralino } from './src/lib/branding.js';
import { checkConfig } from './src/lib/config-check.js';

checkConfig(config);

const neutralinoConfig = new URL('neutralino.config.json', import.meta.url);
const current = fs.readFileSync(neutralinoConfig, 'utf8');
const branded = brandNeutralino(current, config.appName);
if (branded !== current) fs.writeFileSync(neutralinoConfig, branded);

export default defineConfig({
  plugins: [svelte(), { name: 'app-name', transformIndexHtml: (html) => brandHtml(html, config.appName) }],
  // Must match cli.frontendLibrary.devUrl in neutralino.config.json.
  server: { host: '127.0.0.1', port: 5173, strictPort: true },
  // Neutralino packages this folder (cli.resourcesPath); dist/ holds the final app.
  // The size warning is about download times, and this app loads from disk.
  build: { outDir: 'www', emptyOutDir: true, chunkSizeWarningLimit: 1000 },
});
