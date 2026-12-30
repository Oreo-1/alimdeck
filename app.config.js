// How the app behaves. Change a value and save.
// `pnpm dev` picks changes up by itself; the packaged app needs a new `pnpm build`.
//
// Elsewhere: colours and corners are in src/app.css, window size is in neutralino.config.json,
// and your server's address is in the app under Settings.

export default {
  /** Page shown when the app starts: 'dashboard', 'terminal', 'files' or 'settings'. */
  startPage: 'dashboard',

  dashboard: {
    /** Seconds between updates of CPU, memory, network and uptime. */
    updateSeconds: 1,
    /** Show the server's graphics cards. Turn off if you don't need them. */
    showGpu: true,
    /** Seconds between disk updates. Rounded to a multiple of updateSeconds. */
    diskUpdateSeconds: 30,
    /** How far back the CPU and network lines go. */
    historySeconds: 120,
    /** Memory and disks turn yellow ("High") and red ("Critical") from these percentages. */
    highPercent: 75,
    criticalPercent: 90,
  },

  terminal: {
    fontSize: 14,
    /** The first installed font is used. It has to be a monospace one. */
    fontFamily: "'JetBrains Mono', 'JetBrainsMono Nerd Font', 'Cascadia Code', 'Adwaita Mono', 'DejaVu Sans Mono', monospace",
    /** Lines you can scroll back, per terminal. */
    scrollbackLines: 5000,
    cursorBlink: true,
  },

  apps: {
    /** Preselected "Open in" choice when adding an app: 'tab' or 'browser'. */
    defaultOpenIn: 'tab',
    /** How long an app may take to answer before its tab shows an error. */
    answerTimeoutSeconds: 8,
  },

  connection: {
    /** How long to wait for the server to accept a connection. */
    timeoutSeconds: 10,
    /** Waits before each reconnect attempt. The last one repeats. */
    reconnectSeconds: [2, 5, 10, 30],
  },

  files: {
    /** Largest total size of the files in one message. The Cloudflare tunnel refuses more than about 100. */
    maxUploadMiB: 95,
  },
};
