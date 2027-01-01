// Checks app.config.js. Run by vite.config.js, so a mistake stops the build with a clear message.

const seconds = (max) => [(v) => Number.isInteger(v) && v >= 1 && v <= max, `a whole number from 1 to ${max}`];
const percent = [(v) => Number.isFinite(v) && v >= 0 && v <= 100, 'a number from 0 to 100'];
const onOff = [(v) => typeof v === 'boolean', 'true or false'];
const oneOf = (...values) => [(v) => values.includes(v), `one of: ${values.map((v) => `'${v}'`).join(', ')}`];

const TERMINAL_COLORS = [
  'background', 'foreground', 'cursor', 'cursorAccent', 'selectionBackground', 'selectionForeground',
  'black', 'red', 'green', 'yellow', 'blue', 'magenta', 'cyan', 'white',
  'brightBlack', 'brightRed', 'brightGreen', 'brightYellow', 'brightBlue', 'brightMagenta', 'brightCyan', 'brightWhite',
];
const color = [(v) => /^#[0-9a-f]{6}$/i.test(v), "a colour such as '#1a2b3c'"];

const RULES = {
  appName: [(v) => typeof v === 'string' && v.trim() !== '' && v.length <= 40 && !/\p{C}/u.test(v), 'a name of up to 40 characters'],
  startPage: oneOf('dashboard', 'terminal', 'files', 'settings'),
  'dashboard.updateSeconds': seconds(3600),
  'dashboard.showGpu': onOff,
  'dashboard.diskUpdateSeconds': seconds(86400),
  'dashboard.historySeconds': seconds(86400),
  'dashboard.highPercent': percent,
  'dashboard.criticalPercent': percent,
  'terminal.fontSize': [(v) => Number.isFinite(v) && v >= 6 && v <= 60, 'a number from 6 to 60'],
  'terminal.fontFamily': [(v) => typeof v === 'string' && v.trim() !== '', 'the name of a font'],
  'terminal.scrollbackLines': [(v) => Number.isInteger(v) && v >= 0 && v <= 100_000, 'a whole number from 0 to 100000'],
  'terminal.cursorBlink': onOff,
  'terminal.boldInBrightColors': onOff,
  'terminal.searchMatchColor': color,
  ...Object.fromEntries(TERMINAL_COLORS.map((name) => [`terminal.colors.${name}`, color])),
  'apps.defaultOpenIn': oneOf('tab', 'browser'),
  'apps.answerTimeoutSeconds': seconds(300),
  'connection.timeoutSeconds': seconds(300),
  'connection.reconnectSeconds': [
    (v) => Array.isArray(v) && v.length > 0 && v.every(seconds(3600)[0]),
    'a list of whole numbers from 1 to 3600, such as [2, 5, 10]',
  ],
  'files.maxUploadMiB': [(v) => Number.isFinite(v) && v > 0, 'a number above 0'],
  'files.offlineMessages': [(v) => Number.isInteger(v) && v >= 0 && v <= 5000, 'a whole number from 0 to 5000'],
};

/** Throws an Error listing every wrong value. */
export function checkConfig(config) {
  const problems = [];
  for (const [path, [isValid, expected]] of Object.entries(RULES)) {
    const value = path.split('.').reduce((object, key) => object?.[key], config);
    if (!isValid(value)) problems.push(`${path} must be ${expected} (now: ${JSON.stringify(value)})`);
  }
  if (config?.dashboard?.highPercent > config?.dashboard?.criticalPercent) {
    problems.push('dashboard.highPercent must not be above dashboard.criticalPercent');
  }
  if (problems.length) throw new Error(`Problem in app.config.js:\n${problems.map((p) => `  - ${p}`).join('\n')}`);
}
