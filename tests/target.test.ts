import assert from 'node:assert/strict';
import { test } from 'node:test';
import { parseTarget } from '../src/check.ts';

test('parseTarget accepts bracketed IPv6 addresses', () => {
  assert.deepEqual(parseTarget('[2001:db8::1]:5432'), { host: '2001:db8::1', port: 5432 });
});

test('parseTarget rejects missing IPv6 port', () => {
  assert.throws(() => parseTarget('[2001:db8::1]'), /port/);
});
