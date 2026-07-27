import assert from 'node:assert/strict';
import { createServer } from 'node:net';
import { test } from 'node:test';
import { checkForward, parseTarget, timeoutToMs } from '../src/check.ts';
import { parseCliArgs } from '../src/cli.ts';

test('parseTarget reads host and port', () => {
  assert.deepEqual(parseTarget('localhost:5432'), { host: 'localhost', port: 5432 });
});

test('parseTarget supports bracketed IPv6', () => {
  assert.deepEqual(parseTarget('[::1]:6379'), { host: '::1', port: 6379 });
});

test('parseTarget rejects invalid ports', () => {
  assert.throws(() => parseTarget('localhost:0'), /port must be 1/);
  assert.throws(() => parseTarget('localhost:70000'), /port must be 1/);
  assert.throws(() => parseTarget('localhost'), /host:port/);
});

test('timeoutToMs converts seconds', () => {
  assert.equal(timeoutToMs(2), 2000);
  assert.throws(() => timeoutToMs(0), /greater than zero/);
});

test('checkForward reports a reachable port', async () => {
  const server = createServer((socket) => socket.end());
  await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', resolve));
  const address = server.address();
  assert.ok(address && typeof address === 'object');
  const result = await checkForward({ host: '127.0.0.1', port: address.port }, { timeoutMs: 1000 });
  await new Promise<void>((resolve, reject) => server.close((error) => error ? reject(error) : resolve()));
  assert.equal(result.ok, true);
  assert.ok(result.rttMs !== null && result.rttMs >= 0);
});

test('checkForward reports a closed port', async () => {
  const server = createServer();
  await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', resolve));
  const address = server.address();
  assert.ok(address && typeof address === 'object');
  const port = address.port;
  await new Promise<void>((resolve, reject) => server.close((error) => error ? reject(error) : resolve()));
  const result = await checkForward({ host: '127.0.0.1', port }, { timeoutMs: 250 });
  assert.equal(result.ok, false);
  assert.equal(result.rttMs, null);
  assert.ok(result.error && result.error.length > 0);
});

test('parseCliArgs applies defaults', () => {
  const options = parseCliArgs(['localhost:5432']);
  assert.equal(options.target, 'localhost:5432');
  assert.equal(options.timeout, 2);
  assert.equal(options.attempts, 1);
  assert.equal(options.json, false);
  assert.equal(options.help, false);
});

test('parseCliArgs accepts json and attempts', () => {
  const options = parseCliArgs(['localhost:5432', '--json', '--attempts', '3']);
  assert.equal(options.json, true);
  assert.equal(options.attempts, 3);
});

test('parseCliArgs rejects invalid attempts', () => {
  assert.throws(() => parseCliArgs(['localhost:5432', '--attempts', '0']), /attempts/);
});
