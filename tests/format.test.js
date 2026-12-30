import test from 'node:test';
import assert from 'node:assert/strict';
import { formatUsage } from '../src/lib/format.js';

test('the unit is only repeated when it differs', () => {
  const GIB = 1024 ** 3;
  assert.equal(formatUsage(1.5 * GIB, 8 * GIB), '1.5 of 8.0 GiB');
  assert.equal(formatUsage(200 * 1024 ** 2, 8 * GIB), '200 MiB of 8.0 GiB');
  assert.equal(formatUsage(0, 500), '0 of 500 B');
  assert.equal(formatUsage(0, GIB), '0 B of 1.0 GiB');
});
