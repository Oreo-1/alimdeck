// How the app behaves. Change a value and save.
// `pnpm dev` picks changes up by itself; the packaged app needs a new `pnpm build`.
//
// Elsewhere: the app's own colours and corners are in src/app.css, window size is in neutralino.config.json,
// and your server's address is in the app under Settings.

export default {
  /**
   * What the app is called: in the window list, as the terminal's name and in the names of the built files.
   * The icon is public/appIcon.png.
   */
  appName: 'Alimdeck',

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
    /** Bold text uses the bright version of its colour. foot has this off. */
    boldInBrightColors: false,
    /** Background of the words found by the search. The current one has the selection's colours. */
    searchMatchColor: '#4d3a00',
    /** Copied from ~/.config/fish/sequences.txt, which sets the colours of foot. Each one is '#rrggbb'. */
    colors: {
      background: '#131317',
      foreground: '#e5e1e7',
      cursor: '#c6c4e0',
      cursorAccent: '#131317', // the letter under the cursor
      selectionBackground: '#c6c4e0',
      selectionForeground: '#131317',

      black: '#353434',
      red: '#ac73ff',
      green: '#44def5',
      yellow: '#ffdcf2',
      blue: '#99aad8',
      magenta: '#b49fea',
      cyan: '#9dceff',
      white: '#e8d3de',

      brightBlack: '#ac9fa9',
      brightRed: '#c093ff',
      brightGreen: '#89ecff',
      brightYellow: '#fff0f6',
      brightBlue: '#b5c1dd',
      brightMagenta: '#c9b5f4',
      brightCyan: '#bae0ff',
      brightWhite: '#ffffff',
    },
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
    /** Newest messages kept on this computer, for a quick start and offline reading. 0 keeps none. */
    offlineMessages: 500,
  },
};
