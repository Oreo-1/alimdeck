import config from '../../app.config.js';

const UNITS = ['B', 'KiB', 'MiB', 'GiB', 'TiB'];

export function formatBytes(bytes) {
  let value = bytes;
  let unit = 0;
  while (value >= 1024 && unit < UNITS.length - 1) {
    value /= 1024;
    unit++;
  }
  return `${value.toFixed(unit === 0 || value >= 100 ? 0 : 1)} ${UNITS[unit]}`;
}

/** "1.2 of 8.0 GiB", or both units when they differ. */
export function formatUsage(used, total) {
  const [a, b] = [formatBytes(used), formatBytes(total)];
  const unit = b.slice(b.indexOf(' '));
  return `${a.endsWith(unit) ? a.slice(0, -unit.length) : a} of ${b}`;
}

export const formatPercent = (value) => `${Math.round(value)}%`;

export function formatUptime(seconds) {
  const days = Math.floor(seconds / 86400);
  const hours = Math.floor((seconds % 86400) / 3600);
  const minutes = Math.floor((seconds % 3600) / 60);
  return days ? `${days}d ${hours}h` : `${hours}h ${minutes}m`;
}

const time = new Intl.DateTimeFormat(undefined, { hour: '2-digit', minute: '2-digit' });
export const formatTime = (date) => time.format(date);

const day = new Intl.DateTimeFormat(undefined, { weekday: 'short', day: 'numeric', month: 'short', year: 'numeric' });
/** "Today", "Yesterday" or the date. */
export function formatDay(date, now = new Date()) {
  const daysAgo = Math.round((new Date(now).setHours(0, 0, 0, 0) - new Date(date).setHours(0, 0, 0, 0)) / 86_400_000);
  return daysAgo === 0 ? 'Today' : daysAgo === 1 ? 'Yesterday' : day.format(date);
}

/** How worrying a fill level is. */
export function levelOf(percent) {
  const { highPercent, criticalPercent } = config.dashboard;
  return percent < highPercent ? 'normal' : percent < criticalPercent ? 'high' : 'critical';
}
