import test from 'node:test';
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import net from 'node:net';
import { createReader, parseDisks, rates, REMOTE_SCRIPT } from '../src/lib/stats-parse.js';

const sample = ({ uptime = 100, cpu = '100 0 50 800 50 0 0 0 0 0', eth = [1000, 500], disk = '' } = {}) => `@begin
@uptime
${uptime} 900.0
@cpu
cpu  ${cpu}
cpu0 1 2 3 4 5 6 7 8 0 0
cpu1 1 2 3 4 5 6 7 8 0 0
@memory
MemTotal:       1000 kB
MemAvailable:    400 kB
@route
Iface\tDestination\tGateway \tFlags\tRefCnt\tUse\tMetric\tMask\t\tMTU\tWindow\tIRTT
eth0\t00000000\t0101A8C0\t0003\t0\t0\t100\t00000000\t0\t0\t0
eth0\t0001A8C0\t00000000\t0001\t0\t0\t100\t00FFFFFF\t0\t0\t0
@net
Inter-|   Receive                                                |  Transmit
 face |bytes    packets errs drop fifo frame compressed multicast|bytes    packets errs drop fifo colls carrier compressed
    lo: 99999 1 0 0 0 0 0 0 99999 1 0 0 0 0 0 0
  eth0:${eth[0]} 1 0 0 0 0 0 0 ${eth[1]} 1 0 0 0 0 0 0
docker0: 77777 1 0 0 0 0 0 0 77777 1 0 0 0 0 0 0
${disk}@end
`;
const HEAD = 'Filesystem Type 1024-blocks Used Available Capacity Mounted on';
const disks = (text) => parseDisks([HEAD, ...text.trim().split('\n')]);

test('reads a sample, ignoring login banners before it', () => {
  const [s] = createReader()(`Welcome!\n${sample()}`);
  assert.equal(s.uptime, 100);
  assert.deepEqual(s.cpu, { total: 1000, idle: 850, cores: 2 });
  assert.deepEqual(s.memory, { total: 1000 * 1024, used: 600 * 1024 });
  assert.deepEqual(s.network, { name: 'eth0', down: 1000, up: 500 });
  assert.equal(s.disks, null);
  assert.equal(s.ports, null); // unknown, so apps don't show as offline
});

test('the real script sees ports open and close', async (t) => {
  const listen = (host) => new Promise((resolve, reject) => {
    const server = net.createServer().on('error', reject).listen(0, host, () => resolve(server));
  });
  const servers = await Promise.all(['127.0.0.1', '::1'].map(listen));
  t.after(() => servers.forEach((server) => server.close()));
  const ports = servers.map((server) => server.address().port);

  const child = spawn('sh', { stdio: ['pipe', 'pipe', 'inherit'] });
  t.after(() => child.kill());
  child.stdin.end(REMOTE_SCRIPT.replace(/sleep \d+/, 'sleep 0.1')); // whatever app.config.js says
  const read = createReader();
  let isClosed = false;
  for await (const chunk of child.stdout) {
    const sample = read(chunk.toString()).at(-1);
    if (!sample) continue;
    if (isClosed && !sample.ports?.some((port) => ports.includes(port))) return;
    if (!isClosed) {
      for (const port of ports) assert.ok(sample.ports.includes(port), `${port}`);
      await Promise.all(servers.map((server) => new Promise((resolve) => server.close(resolve))));
      isClosed = true;
    }
  }
  assert.fail('the script ended');
});

test('any chunk size gives the same samples', () => {
  const text = sample() + sample({ uptime: 102 });
  for (const size of [1, 7, 64, 5000]) {
    const read = createReader();
    const out = [];
    for (let i = 0; i < text.length; i += size) out.push(...read(text.slice(i, i + size)));
    assert.deepEqual(out.map((s) => s.uptime), [100, 102], `chunk size ${size}`);
  }
});

test('broken and non-Linux output is skipped', () => {
  assert.deepEqual(createReader()('@begin\n@uptime\n@cpu\n@end\n'), []);
  assert.deepEqual(createReader()('garbage\n@end\n'), []);
});

test('rates between samples', () => {
  const read = createReader();
  const [a, b] = read(sample() + sample({ uptime: 102, cpu: '150 0 100 875 75 0 0 0 0 0', eth: [3000, 700] }));
  assert.deepEqual(rates(a, b), { cpu: 50, down: 1000, up: 100 });
  assert.deepEqual(rates(null, a), { cpu: null, down: null, up: null });
});

test('restarted server or reset counters give no rate, not a wrong one', () => {
  const read = createReader();
  const [a, reboot, reset] = read(sample() + sample({ uptime: 5 }) + sample({ uptime: 102, eth: [10, 10] }));
  assert.deepEqual(rates(a, reboot), { cpu: null, down: null, up: null });
  assert.equal(rates(a, reset).down, null);
});

test('without a default route, physical interfaces are added up', () => {
  const [s] = createReader()(sample().replace(/^eth0\t.*\n/gm, ''));
  assert.deepEqual(s.network, { name: 'eth0', down: 1000, up: 500 });
});

test('Debian with Docker, snap and a separate data disk', () => {
  const list = disks(`
udev devtmpfs 4000 0 4000 0% /dev
tmpfs tmpfs 800 2 798 1% /run
/dev/sda2 ext4 1000 300 600 34% /
/dev/sda1 vfat 100 95 5 95% /boot/efi
/dev/sdb1 ext4 5000 4500 250 95% /mnt/My Data
/dev/loop3 squashfs 64 64 0 100% /snap/core/1
overlay overlay 1000 300 600 34% /var/lib/docker/overlay2/x/merged`);
  assert.deepEqual(list.map((d) => d.name), ['/', '/mnt/My Data', '/boot/efi']);
  assert.equal(Math.round(list[0].percent), 33);
  assert.equal(list[0].total, 1000 * 1024);
  assert.equal(list[0].free, 600 * 1024); // not 700: the rest is reserved for root
});

test('Proxmox: ZFS datasets become one pool', () => {
  const list = disks(`
rpool/ROOT/pve-1 zfs 900 300 600 34% /
rpool zfs 601 1 600 1% /rpool
rpool/data zfs 699 99 600 15% /rpool/data
tank zfs 1000 900 100 90% /tank`);
  assert.deepEqual(list.map((d) => [d.name, d.used / 1024, d.total / 1024]), [['rpool (ZFS pool)', 400, 1000], ['tank (ZFS pool)', 900, 1000]]);
});

test('btrfs subvolumes and bind mounts are merged', () => {
  const list = disks(`
/dev/nvme0n1p2 btrfs 1000 500 500 50% /home
/dev/nvme0n1p2 btrfs 1000 500 500 50% /
/dev/nvme0n1p2 btrfs 1000 500 500 50% /var/log`);
  assert.deepEqual(list.map((d) => d.name), ['/']);
});

test('a root on an unusual filesystem is still shown', () => {
  assert.deepEqual(disks('overlay overlay 1000 300 700 30% /').map((d) => d.name), ['/']);
});
