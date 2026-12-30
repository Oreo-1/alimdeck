import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { GPU_SCRIPT, parseGpus, gpuPercent } from '../src/lib/gpu-parse.js';

/** Runs the real script against made-up /sys files and a made-up nvidia-smi. */
function runScript(files, nvidia) {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'gpu-test-'));
  try {
    for (const [name, text] of Object.entries(files)) {
      fs.mkdirSync(path.dirname(path.join(root, name)), { recursive: true });
      fs.writeFileSync(path.join(root, name), `${text}\n`);
    }
    const fake = nvidia === undefined ? 'command() { [ "$2" != nvidia-smi ]; }' : `limit=; nvidia-smi() { cat <<'EOF'\n${nvidia}\nEOF\n}`;
    const script = `${GPU_SCRIPT.replace('/sys/class/drm', root)}\n${fake}\ngpus`;
    return parseGpus(execFileSync('sh', { input: script, encoding: 'utf8' }).split('\n').filter(Boolean));
  } finally {
    fs.rmSync(root, { recursive: true });
  }
}

test('no GPU', () => assert.deepEqual(runScript({ 'card0/device/vendor': '0x1a03' }), []));

test('AMD', () => {
  const d = 'card1/device';
  const files = { [`${d}/vendor`]: '0x1002', [`${d}/power/runtime_status`]: 'active', [`${d}/gpu_busy_percent`]: 37, [`${d}/mem_info_vram_used`]: 1024, [`${d}/mem_info_vram_total`]: 4096, [`${d}/hwmon/hwmon3/temp1_input`]: 51000, 'card1-HDMI-A-1/device/vendor': '0x1002' };
  const expected = { id: 'card1', name: 'AMD', percent: 37, idleMs: null, memory: { used: 1024, total: 4096 }, temperature: 51, power: null };
  assert.deepEqual(runScript(files), [expected]);
  assert.equal(runScript({ ...files, [`${d}/hwmon/hwmon3/power1_input`]: 23000000 })[0].power, 23);
  assert.equal(runScript({ ...files, [`${d}/hwmon/hwmon3/power1_average`]: 24000000 })[0].power, 24);
  const asleep = runScript({ ...files, [`${d}/power/runtime_status`]: 'suspended' });
  assert.deepEqual([asleep.length, asleep[0].percent, asleep[0].memory], [1, 0, null]);
});

test('Intel, with each driver version', () => {
  for (const file of ['card0/gt/gt0/rc6_residency_ms', 'card0/power/rc6_residency_ms', 'card0/device/tile0/gt0/gtidle/idle_residency_ms']) {
    assert.equal(runScript({ 'card0/device/vendor': '0x8086', [file]: 5000 })[0].idleMs, 5000, file);
  }
  assert.deepEqual(runScript({ 'card0/device/vendor': '0x8086' }), []);
});

test('Intel load comes from idle time', () => {
  const at = (uptime, idleMs) => ({ uptime, gpus: [{ id: 'card0', idleMs, percent: null }] });
  const load = (a, b) => gpuPercent(b.gpus[0], a, b);
  assert.equal(load(at(100, 5000), at(102, 6500)), 25);
  assert.equal(load(at(100, 5000), at(102, 5000)), 100);
  assert.equal(load(at(100, 5000), at(102, 7010)), 0);
  assert.equal(load(null, at(102, 5000)), null);
  assert.equal(load(at(100, 5000), at(102, 10)), null);
  assert.equal(load({ uptime: 100, gpus: [] }, at(102, 10)), null);
});

test('NVIDIA', () => {
  const [a, b, ...rest] = runScript({}, '0, NVIDIA GeForce RTX 3060, 36, 1246, 8188, 46, 10.72\n1, Tesla P4, [N/A], [N/A], [N/A], 40, [N/A]');
  assert.deepEqual(a, { id: 'nvidia0', name: 'RTX 3060', percent: 36, idleMs: null, memory: { used: 1246 * 1024 ** 2, total: 8188 * 1024 ** 2 }, temperature: 46, power: 10.72 });
  assert.deepEqual([b.name, b.percent, b.memory, b.temperature, b.power, rest.length], ['Tesla P4', null, null, 40, null, 0]);
  assert.deepEqual(runScript({}, "NVIDIA-SMI has failed because it couldn't communicate with the NVIDIA driver, check it, a, b, c, d, e"), []);
});
