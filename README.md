# OpenClaw Channel Canary

[![npm](https://img.shields.io/npm/v/openclaw-channel-canary?style=flat-square)](https://www.npmjs.com/package/openclaw-channel-canary)

A local-first diagnostic CLI for OpenClaw chat channels.

It answers one question: does an OpenClaw channel (WhatsApp, Telegram, etc.) actually look operational from the delivery-plane perspective, or does it only look healthy at the gateway/config level?

It wraps documented, read-only OpenClaw diagnostic commands, collects evidence, and generates a Markdown + JSON report. It does not replace OpenClaw's own health/status/doctor commands, and it does not modify OpenClaw state.

> Status: early implementation. CLI skeleton, command runner, evidence collectors, analyzers, decision engine, redaction, and JSON report generation are built and tested against a real local `openclaw` CLI (both gateway-reachable and gateway-unreachable states). `oc-canary check` now produces a real pass/warn/fail verdict with evidence redacted by default. Markdown report output is not implemented yet. See [CHANGELOG.md](./CHANGELOG.md) for version history and the Roadmap section below for what's left.

## Requirements

- Node.js (LTS)
- pnpm
- OpenClaw CLI installed and reachable on `PATH`

## Install

```bash
pnpm install
pnpm build
```

Verified: `pnpm install` and `pnpm build` have both been run against this repo and succeed (`tsc` compiles `src/` to `dist/` with no errors).

To make the `oc-canary` binary available globally (standard pnpm syntax; not yet run/verified in this repo):

```bash
pnpm link --global
```

## Usage

Run from source during development (verified, no build/link required):

```bash
npx tsx src/cli.ts --help
npx tsx src/cli.ts check --help
npx tsx src/cli.ts check --channel whatsapp
```

Once built and linked globally, the same commands run as:

```bash
oc-canary check --channel whatsapp
oc-canary check --channel telegram --lines 500
oc-canary check --channel all
oc-canary check --channel slack --profile work
```

Only the `check` subcommand exists today. It collects real evidence from the `openclaw` CLI (version, health, status --deep, channels list, channels status --probe, channel logs), writes each to `.oc-canary/evidence/`, analyzes it, and writes a real verdict to `.oc-canary/report.json`. `report.md` is not generated yet (see Roadmap). Right now, running it looks like:

```bash
$ npx tsx src/cli.ts check --channel whatsapp
Report written to .oc-canary/report.json
Status: fail
```

Exit code follows `--fail-on` (default `fail`): `0` for pass/warn, `1` when the threshold is met.

`report.md` and `--no-logs`/`--no-dead-letters`/`--bundle`/`--redact`/`--fail-on` are accepted as options but not yet acted on.

### Options

| Flag | Description | Default |
|---|---|---|
| `--channel <name\|all>` | Channel to check | `all` |
| `--account <id>` | Channel account id | - |
| `--profile <name>` | OpenClaw profile | - |
| `--lines <number>` | Log lines to collect | `200` |
| `--timeout <ms>` | Per-command timeout | `15000` |
| `--output <dir>` | Output directory | `.oc-canary` |
| `--format <md\|json\|both>` | Output format | `both` |
| `--no-logs` | Skip log collection | - |
| `--no-dead-letters` | Skip dead-letter collection | - |
| `--no-redact` | Do not redact sensitive values (on by default) | redact `true` |
| `--fail-on <warn\|fail>` | Exit non-zero threshold | `fail` |
| `--verbose` | Print command execution details | - |

## Storage

Each run writes to the output directory (default `.oc-canary/`), verified against real output:

```text
.oc-canary/
  report.json
  evidence/
    openclaw-version.txt
    health.json (or .txt if the gateway is unreachable)
    status-deep.json (or .txt if the gateway is unreachable)
    channels-list.json
    channels-status-probe.json (or .txt if the gateway is unreachable)
    channels-logs-<channel>.json
```

`report.md` is not generated yet (see Roadmap). No data leaves the local machine. Sensitive values (API keys, tokens, emails, webhook URLs, phone-number-like targets) are redacted by default (`src/utils/redact.ts`, patterns in `src/core/redactionPatterns.json`) before being written to disk, disable with `--no-redact`.

## Configuration

No config file is required. Behavior is controlled entirely through CLI flags (see Usage above) and the OpenClaw CLI's own profile system via `--profile`.

## Exit Codes

| Code | Meaning |
|---|---|
| `0` | Completed, result below failure threshold |
| `1` | Completed, result meets failure threshold |
| `2` | Invalid CLI usage |
| `3` | OpenClaw CLI not found |
| `4` | Command execution error |
| `5` | Report write error |

## Development

```bash
pnpm install
pnpm test
pnpm lint
pnpm build
```

- Package manager: pnpm
- Tests: Vitest, located in `tests/` (not colocated with source)
- Lint/format: Biome

Verified: `pnpm test` runs `tests/commandRunner.smoke.test.ts`, which spawns real subprocesses (not mocked) to confirm `runCommand()` correctly handles a non-zero exit code, a missing binary, and a timeout, all 3 tests pass. `pnpm build` has been verified to compile cleanly.

## Test & Verify

To confirm the CLI itself behaves as documented, from the project root:

```bash
npx tsx src/cli.ts --version
npx tsx src/cli.ts --help
npx tsx src/cli.ts check --help
npx tsx src/cli.ts check --channel whatsapp
pnpm test
```

All of the above have been run against this codebase and produce the output shown in this README, none of it is illustrative/fabricated.

## Limitations

This tool does not prove user-visible message delivery in v0.1. It reports the highest diagnostic proof level reached (`config-only`, `gateway-health`, or `channel-probe`) and states explicitly when delivery is not confirmed. Real canary-message send/receive testing is planned for v0.2 (Telegram) and v0.3 (WhatsApp, assisted).

The original spec assumed some OpenClaw commands that were later found not to exist, verified against real `openclaw` v2026.2.13:

- `openclaw gateway probe` / `openclaw gateway status` do not exist. `gateway` only starts the gateway process. Gateway reachability is instead read from `openclaw health --json` and `openclaw status --deep --json`.
- `openclaw channels dead-letters list` does not exist, confirmed against both the CLI and its own docs index. Dead-letter/outbound-failure evidence will instead come from keyword scanning of `openclaw channels logs`.
- `openclaw channels status --probe` does not accept a `--channel` filter in this version, despite OpenClaw's own docs claiming it does. It returns probe data for all channels at once; the target channel must be picked out of that combined response.

## Roadmap

### Pipeline stages (per channel check)

1. `openclaw_cli_available`
2. `gateway_reachable` (via `health --json` / `status --deep --json`, not `gateway probe`, see Limitations)
3. `gateway_health_available`
4. `channel_listed`
5. `channel_configured`
6. `channel_enabled`
7. `channel_live_probe` (via `channels status --probe --json`, all channels at once, filtered client-side)
8. `channel_logs_collected`
9. `channel_dead_letters` (derived from log keyword scan, no dedicated command exists)
10. `delivery_proof_level`

Each stage resolves to `pass` / `warn` / `fail` with supporting evidence. Types for this live in [`src/core/types.ts`](./src/core/types.ts) (`StageResult`, `CanaryReport`, `Finding`, `Recommendation`, etc.), verified to compile with `tsc`.

### Remaining implementation steps

- [x] Project init, tsconfig, tooling (pnpm/Vitest/Biome)
- [x] Minimal CLI (`check` command, options, help text)
- [x] Command runner (`src/openclaw/commandRunner.ts`), tested against real subprocess failure modes and the real `openclaw` binary
- [x] Core data model (`src/core/types.ts`)
- [x] Evidence collectors (version, health, status-deep, channels list/status-probe/logs), tested end-to-end against the real `openclaw` binary
- [x] JSON-fallback handling (`parsers.ts`), confirmed against real cases where `openclaw` silently drops `--json` and prints text, or fails with empty stdout
- [x] Evidence file writer (`.oc-canary/evidence/`)
- [x] JSON report writer (`.oc-canary/report.json`)
- [x] Gateway analyzer (`src/analyzers/gatewayAnalyzer.ts`), verified against real reachable and unreachable gateway states
- [x] Channel analyzer (`src/analyzers/channelAnalyzer.ts`): `channel_listed` is fully verified; `channel_live_probe`'s per-channel result interpretation (`works`/`probe failed`/etc.) is unimplemented, no configured channel has been available to verify that schema
- [x] Log analyzer (`src/analyzers/logAnalyzer.ts`), also carries dead-letter detection (stage 9); checks the response's actual `channel` field before trusting keyword matches, see CHANGELOG 0.3.0 for the bug this fixed
- [x] Decision engine (`src/analyzers/decisionEngine.ts`), `oc-canary check` now produces a real `pass`/`warn`/`fail` verdict and a real exit code via `--fail-on`
- [x] Redaction utility (`src/utils/redact.ts`), patterns configurable via `src/core/redactionPatterns.json`, on by default, disable with `--no-redact`
- [ ] Markdown report writer

### v0.1 acceptance criteria

v0.1 is done when `oc-canary check --channel whatsapp`:

1. Runs.
2. Detects a missing OpenClaw CLI.
3. Collects gateway health evidence (`health --json`, `status --deep --json`).
4. Collects channel status/probe evidence.
5. Collects bounded channel logs.
6. Surfaces dead-letter/outbound-failure evidence via log keyword scan.
7. Writes `report.md` and `report.json`.
8. Redacts obvious secrets.
9. Explains where the delivery chain appears to fail.
10. Does not claim user-visible delivery is confirmed.

### Future versions

- **v0.2**: `oc-canary send-test --channel telegram --target <chat-id>` - send a real test phrase and observe inbound/processing/outbound.
- **v0.3**: `oc-canary guide --channel whatsapp` - assisted canary where the user manually sends a generated phrase and the tool watches logs for it, avoiding automated WhatsApp sending.

## License

MIT, see [LICENSE](./LICENSE).
