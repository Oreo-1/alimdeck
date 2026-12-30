import { init, events } from '@neutralinojs/lib';

/** Connection to the Neutralino window. Stays false in a plain browser (`pnpm dev:web`). */
export const shell = $state({ connected: false, version: null });

/** Resolves once native calls work, or at once in a plain browser. */
export function startShell() {
  // Neutralino injects its NL_* globals before the page loads.
  if (!window.NL_PORT) return Promise.resolve();

  events.on('serverOffline', () => (shell.connected = false));
  return new Promise((resolve) => {
    events.on('ready', () => {
      shell.connected = true;
      shell.version = window.NL_VERSION;
      resolve();
    });
    init();
  });
}
