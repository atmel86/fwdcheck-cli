#!/usr/bin/env node
import { parseArgs } from 'node:util';
import { pathToFileURL } from 'node:url';
import { checkForward, parseTarget, timeoutToMs, type CheckResult, type Target } from './check.ts';

export type CliOptions = {
  target: string;
  timeout: number;
  attempts: number;
  json: boolean;
  help: boolean;
};

const usage = `Usage: fwdcheck <host:port> [options]

Options:
  -t, --timeout <seconds>  Connection timeout in seconds (default: 2)
  -a, --attempts <count>   Attempts before giving up (default: 1)
      --json               Print the result as JSON
  -h, --help               Show this help

Examples:
  fwdcheck localhost:5432 --timeout 2
  fwdcheck 127.0.0.1:6379 --attempts 3 --json
`;

export function parseCliArgs(argv: string[]): CliOptions {
  const parsed = parseArgs({
    args: argv,
    allowPositionals: true,
    options: {
      timeout: { type: 'string', short: 't', default: '2' },
      attempts: { type: 'string', short: 'a', default: '1' },
      json: { type: 'boolean', default: false },
      help: { type: 'boolean', short: 'h', default: false },
    },
  });
  const help = parsed.values.help === true;
  const target = parsed.positionals[0] ?? '';
  if (!help && target.length === 0) {
    throw new Error('target is required');
  }
  if (parsed.positionals.length > 1) {
    throw new Error('only one target is allowed');
  }
  const timeout = Number(parsed.values.timeout);
  if (!Number.isFinite(timeout) || timeout <= 0) {
    throw new Error('timeout must be greater than zero');
  }
  const attempts = Number(parsed.values.attempts);
  if (!Number.isInteger(attempts) || attempts < 1 || attempts > 10) {
    throw new Error('attempts must be an integer from 1 to 10');
  }
  return { target, timeout, attempts, json: parsed.values.json === true, help };
}

export async function main(argv: string[] = process.argv.slice(2)): Promise<number> {
  let options: CliOptions;
  try {
    options = parseCliArgs(argv);
  } catch (error) {
    console.error(error instanceof Error ? error.message : String(error));
    console.error('Try fwdcheck --help');
    return 2;
  }
  if (options.help) {
    console.log(usage);
    return 0;
  }
  let target: Target;
  try {
    target = parseTarget(options.target);
  } catch (error) {
    console.error(error instanceof Error ? error.message : String(error));
    return 2;
  }
  const timeoutMs = timeoutToMs(options.timeout);
  let result: CheckResult | null = null;
  for (let attempt = 1; attempt <= options.attempts; attempt += 1) {
    result = await checkForward(target, { timeoutMs });
    if (result.ok) {
      break;
    }
  }
  if (options.json) {
    console.log(JSON.stringify(result, null, 2));
  } else if (result?.ok) {
    const rtt = result.rttMs === null ? 'n/a' : result.rttMs.toFixed(1);
    console.log(`${target.host}:${target.port} reachable in ${rtt} ms`);
  } else {
    console.error(`${target.host}:${target.port} failed: ${result?.error ?? 'unknown error'}`);
  }
  return result?.ok ? 0 : 1;
}

const isEntryPoint = process.argv[1] !== undefined && import.meta.url === pathToFileURL(process.argv[1]).href;
if (isEntryPoint) {
  const code = await main();
  process.exitCode = code;
}
