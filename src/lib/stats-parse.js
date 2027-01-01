// Reads server stats out of plain Linux files. Pure functions, tested in tests/.
import config from '../../app.config.js';
import { TEMPERATURE_SCRIPT, parseTemperature } from './cpu-temperature.js';
import { GPU_SCRIPT, parseGpus } from './gpu-parse.js';

const { updateSeconds, diskUpdateSeconds, showGpu } = config.dashboard;
const DISK_EVERY = Math.max(1, Math.round(diskUpdateSeconds / updateSeconds)); // samples

/** Runs on the server through `sh`. Nothing is written there. */
export const REMOTE_SCRIPT = `
LC_ALL=C; export LC_ALL
${TEMPERATURE_SCRIPT}
${showGpu ? GPU_SCRIPT : ''}
n=0
while :; do
  echo "@begin"
  echo "@uptime"; cat /proc/uptime
  ${showGpu ? 'echo "@gpu"; gpus' : ''}
  echo "@cpu"; grep "^cpu" /proc/stat
  echo "@temperature"; cpu_temperature
  echo "@memory"; grep -E "^(MemTotal|MemAvailable):" /proc/meminfo
  echo "@route"; cat /proc/net/route
  echo "@net"; cat /proc/net/dev
  echo "@ports"; grep -hoE ":[0-9A-F]{4} [0-9A-F]+:0000 0A " /proc/net/tcp /proc/net/tcp6 2>/dev/null
  if [ $n -eq 0 ]; then echo "@disk"; df -PkTl 2>/dev/null; n=${DISK_EVERY}; fi
  n=$((n - 1))
  echo "@end" || exit
  sleep ${updateSeconds}
done
`;

const MAX_PENDING = 1_000_000;

/** Collects output chunks and returns every complete sample. */
export function createReader() {
  let pending = '';
  return (chunk) => {
    pending += chunk;
    const samples = [];
    for (;;) {
      const end = pending.indexOf('@end\n');
      if (end === -1) break;
      const block = pending.slice(0, end);
      pending = pending.slice(end + 5);
      const begin = block.lastIndexOf('@begin\n');
      const sample = begin === -1 ? null : parseSample(block.slice(begin));
      if (sample) samples.push(sample);
    }
    if (pending.length > MAX_PENDING) pending = '';
    return samples;
  };
}

function parseSample(block) {
  const sections = {};
  let current;
  for (const line of block.split('\n')) {
    if (line.startsWith('@')) sections[line.slice(1)] = current = [];
    else if (line.trim()) current?.push(line);
  }

  const uptime = parseFloat(sections.uptime?.[0]);
  const cpu = parseCpu(sections.cpu ?? []);
  const memory = parseMemory(sections.memory ?? []);
  if (!Number.isFinite(uptime) || !cpu || !memory) return null;

  return {
    uptime,
    cpu,
    temperature: parseTemperature(sections.temperature ?? []),
    memory,
    network: parseNetwork(sections.net ?? [], sections.route ?? []),
    ports: parsePorts(sections.ports ?? []),
    gpus: parseGpus(sections.gpu ?? []),
    disks: sections.disk ? parseDisks(sections.disk) : null, // null: not in this sample
  };
}

function parseCpu(lines) {
  const totals = lines.find((l) => /^cpu\s/.test(l));
  if (!totals) return null;
  // user nice system idle iowait irq softirq steal (guest time is already part of user)
  const times = totals.trim().split(/\s+/).slice(1, 9).map(Number);
  const total = times.reduce((a, b) => a + b, 0);
  return { total, idle: times[3] + (times[4] ?? 0), cores: lines.filter((l) => /^cpu\d/.test(l)).length };
}

function parseMemory(lines) {
  const read = (name) => Number(lines.find((l) => l.startsWith(name))?.match(/\d+/)?.[0]) * 1024;
  const total = read('MemTotal');
  const available = read('MemAvailable');
  return total > 0 && available >= 0 ? { total, used: total - available } : null;
}

const VIRTUAL_INTERFACE = /^(lo|docker|br-|veth|virbr|tap|fwbr|fwpr|fwln|cni|flannel)/;

function parseNetwork(lines, routeLines) {
  const interfaces = [];
  for (const line of lines) {
    const match = line.match(/^\s*([^:\s]+):\s*(.+)$/);
    if (!match) continue;
    const numbers = match[2].trim().split(/\s+/).map(Number);
    interfaces.push({ name: match[1], down: numbers[0], up: numbers[8] });
  }

  // Counting every interface would count container traffic twice, so use the default route's.
  const route = routeLines
    .map((l) => l.trim().split(/\s+/))
    .filter((f) => f[1] === '00000000' && f[7] === '00000000')
    .sort((a, b) => Number(a[6]) - Number(b[6]))[0];
  const main = interfaces.find((i) => i.name === route?.[0]);
  if (main) return main;

  const physical = interfaces.filter((i) => !VIRTUAL_INTERFACE.test(i.name));
  if (!physical.length) return null;
  return {
    name: physical.map((i) => i.name).join('+'),
    down: physical.reduce((sum, i) => sum + i.down, 0),
    up: physical.reduce((sum, i) => sum + i.up, 0),
  };
}

/** Ports that accept connections, from lines such as ":1F90 00000000:0000 0A" (0A: listening). null when it can't be known. */
function parsePorts(lines) {
  const ports = new Set(lines.map((l) => parseInt(l.slice(1, 5), 16)).filter(Number.isInteger));
  return ports.size ? [...ports] : null; // the SSH server listens too, so an empty list means it couldn't be read
}

const isBoot = (mount) => /^\/(boot|efi)(\/|$)/.test(mount);

export function parseDisks(lines) {
  const groups = new Map();
  for (const line of lines) {
    const match = line.match(/^(.+?)\s+(\S+)\s+(\d+)\s+(\d+)\s+(\d+)\s+(?:\d+%|-)\s+(\/.*)$/);
    if (!match) continue;
    const [, device, type] = match;
    const [size, used, available] = match.slice(3, 6).map((n) => Number(n) * 1024);
    const mount = match[6];

    const zfs = type === 'zfs';
    const real = zfs || (device.startsWith('/dev/') && !device.startsWith('/dev/loop'));
    if (!size || (!real && mount !== '/')) continue;

    // The same device can be mounted many times, and ZFS datasets share their pool's space.
    const key = zfs ? device.split('/')[0] : device;
    const group = groups.get(key);
    if (!group) {
      groups.set(key, { id: key, name: zfs ? key : mount, zfs, mounts: [mount], size, used, available });
    } else {
      group.mounts.push(mount);
      if (zfs) {
        group.used += used;
        group.available = Math.max(group.available, available);
      } else if (mount.length < group.name.length) {
        group.name = mount;
      }
    }
  }

  return [...groups.values()]
    .map(({ id, name, zfs, mounts, size, used, available }) => ({
      id,
      name: zfs ? `${name} (ZFS pool)` : name,
      boot: mounts.every(isBoot),
      used,
      total: zfs ? used + available : size,
      // Same as df: space reserved for root counts as neither used nor free.
      free: available,
      percent: used + available > 0 ? (used / (used + available)) * 100 : 0,
    }))
    .sort((a, b) => a.boot - b.boot || a.name.localeCompare(b.name));
}

/** CPU percent and bytes per second between two samples. null when it can't be known. */
export function rates(previous, sample) {
  const seconds = sample.uptime - (previous?.uptime ?? Infinity);
  if (!(seconds > 0)) return { cpu: null, down: null, up: null };

  const total = sample.cpu.total - previous.cpu.total;
  const idle = sample.cpu.idle - previous.cpu.idle;
  const cpu = total > 0 ? Math.min(100, Math.max(0, (1 - idle / total) * 100)) : null;

  const [a, b] = [previous.network, sample.network];
  const known = a && b && a.name === b.name && b.down >= a.down && b.up >= a.up;
  return { cpu, down: known ? (b.down - a.down) / seconds : null, up: known ? (b.up - a.up) / seconds : null };
}
