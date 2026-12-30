import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { TEMPERATURE_SCRIPT, parseTemperature } from '../src/lib/cpu-temperature.js';

/** Runs the real script against made-up /sys files. */
function read(files) {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'cpu-test-'));
  try {
    for (const [name, text] of Object.entries(files)) {
      fs.mkdirSync(path.dirname(path.join(root, name)), { recursive: true });
      fs.writeFileSync(path.join(root, name), `${text}\n`);
    }
    const input = `${TEMPERATURE_SCRIPT.replaceAll('/sys/class', root)}\ncpu_temperature`;
    return parseTemperature(execFileSync('sh', { input, encoding: 'utf8' }).split('\n').filter(Boolean));
  } finally {
    fs.rmSync(root, { recursive: true });
  }
}
const sensor = (n, name, temp) => ({ [`hwmon/hwmon${n}/name`]: name, [`hwmon/hwmon${n}/temp1_input`]: temp });

test('CPU temperature sensors', () => {
  assert.equal(read({ ...sensor(0, 'nvme', 80000), ...sensor(1, 'coretemp', 52000) }), 52);
  assert.equal(read({ ...sensor(0, 'coretemp', 50000), ...sensor(1, 'coretemp', 61000) }), 61, 'two sockets');
  assert.equal(read({ ...sensor(0, 'k10temp', 77000), 'hwmon/hwmon0/temp2_label': 'Tdie', 'hwmon/hwmon0/temp2_input': 50000 }), 50);
  assert.equal(read({ ...sensor(0, 'k10temp', 47500), 'hwmon/hwmon0/temp2_label': 'Tccd1', 'hwmon/hwmon0/temp2_input': 60000 }), 47.5);
  assert.equal(read({ 'thermal/thermal_zone0/type': 'acpitz', 'thermal/thermal_zone0/temp': 27800, 'thermal/thermal_zone1/type': 'cpu-thermal', 'thermal/thermal_zone1/temp': 44000 }), 44);
});

test('no usable sensor, as in a virtual machine', () => {
  assert.equal(read({}), null);
  assert.equal(read(sensor(0, 'acpitz', 27800)), null);
  assert.equal(read(sensor(0, 'coretemp', 0)), null);
});
