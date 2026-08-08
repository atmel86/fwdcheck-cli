# fwdcheck-cli

`fwdcheck-cli` is a small TCP forward checker. It connects to a host and port,
measures the time until the connection is established, and exits with a status
that scripts can use.

## Quick start

Run the CLI directly with Node 22:

```sh
node --experimental-strip-types src/cli.ts localhost:5432 --timeout 2
```

Reachable service:

```text
localhost:5432 reachable in 1.8 ms
```

Unreachable service:

```text
localhost:5432 failed: connect ECONNREFUSED 127.0.0.1:5432
```

JSON mode is useful in automation:

```sh
node --experimental-strip-types src/cli.ts 127.0.0.1:6379 --json --attempts 3
```

```json
{
  "target": { "host": "127.0.0.1", "port": 6379 },
  "ok": true,
  "rttMs": 0.742,
  "error": null
}
```

## How it works

The checker creates a TCP connection with `node:net`. The round-trip time is the
wall-clock interval between calling `connect` and receiving the `connect` event.
No payload is sent. A successful handshake is enough to prove that the forward
reaches a listening service.

If the connection fails or exceeds the timeout, `rttMs` is `null` and `error`
contains the socket error or timeout message.

## Options

| Flag | Default | Meaning |
| --- | --- | --- |
| `--timeout`, `-t` | `2` | Connection timeout in seconds |
| `--attempts`, `-a` | `1` | Attempts before giving up, from 1 to 10 |
| `--json` | off | Print the full result as JSON |
| `--help`, `-h` | off | Show usage |

Targets use `host:port`. IPv6 literals use brackets, for example `[::1]:5432`.

## Exit codes

| Code | Meaning |
| --- | --- |
| `0` | At least one attempt connected |
| `1` | Every attempt failed |
| `2` | Invalid arguments or target |

## Development and tests

```sh
npm test
npm run check
```

The implementation uses only Node built-ins and erasable TypeScript syntax. There
are no runtime or development dependencies to install.

## Limitations

The check measures TCP connection setup, not application-level health. A port
that accepts connections but cannot serve requests still reports as reachable.
The tool does not resolve DNS separately; `node:net` handles host resolution.

## License

MIT. See `LICENSE`.
