import { connect } from 'node:net';

export type Target = { host: string; port: number };
export type CheckOptions = { timeoutMs: number };
export type CheckResult = {
  target: Target;
  ok: boolean;
  rttMs: number | null;
  error: string | null;
};

export function parseTarget(value: string): Target {
  const trimmed = value.trim();
  if (trimmed.length === 0) {
    throw new Error('target is empty');
  }
  let host = '';
  let portText = '';
  if (trimmed.startsWith('[')) {
    const close = trimmed.indexOf(']');
    if (close < 0) {
      throw new Error('missing closing bracket in target');
    }
    host = trimmed.slice(1, close);
    if (trimmed[close + 1] !== ':') {
      throw new Error('target must include a port');
    }
    portText = trimmed.slice(close + 2);
  } else {
    const colon = trimmed.lastIndexOf(':');
    if (colon <= 0) {
      throw new Error('target must be host:port');
    }
    host = trimmed.slice(0, colon);
    portText = trimmed.slice(colon + 1);
  }
  if (host.length === 0) {
    throw new Error('host is empty');
  }
  const port = Number(portText);
  if (!Number.isInteger(port) || port < 1 || port > 65535) {
    throw new Error('port must be 1..65535');
  }
  return { host, port };
}

export function timeoutToMs(seconds: number): number {
  if (!Number.isFinite(seconds) || seconds <= 0) {
    throw new Error('timeout must be greater than zero');
  }
  const ms = Math.round(seconds * 1000);
  if (ms < 1) {
    throw new Error('timeout must be at least 1ms');
  }
  return ms;
}

export function checkForward(target: Target, options: CheckOptions): Promise<CheckResult> {
  const started = process.hrtime.bigint();
  return new Promise((resolve) => {
    let settled = false;
    let timer: ReturnType<typeof setTimeout> | undefined;
    const socket = connect({ host: target.host, port: target.port });
    const finish = (ok: boolean, error: string | null): void => {
      if (settled) {
        return;
      }
      settled = true;
      if (timer !== undefined) {
        clearTimeout(timer);
      }
      socket.destroy();
      const elapsed = Number(process.hrtime.bigint() - started) / 1_000_000;
      resolve({
        target,
        ok,
        rttMs: ok ? Math.round(elapsed * 1000) / 1000 : null,
        error,
      });
    };
    timer = setTimeout(() => {
      finish(false, `timeout after ${options.timeoutMs}ms`);
    }, options.timeoutMs);
    socket.once('connect', () => finish(true, null));
    socket.once('error', (error: Error) => finish(false, error.message));
  });
}
