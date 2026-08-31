# Changelog

## 0.2.0 - 2026-08-31

- Added evidence collectors (`src/openclaw/openclawCommands.ts`) wrapping the real, verified `openclaw` commands: `--version`, `health --json`, `status --deep --json`, `channels list --json`, `channels status --probe --json`, `channels logs --json`
- Added `parsers.ts`: JSON-with-text-fallback parsing, handles `openclaw` silently dropping `--json` and printing plain text when the gateway is unreachable
- Added evidence file writer, each collected command's output is saved under `.oc-canary/evidence/`
- Added JSON report writer and the `CanaryReport` data model (`src/core/types.ts`)
- `oc-canary check` now runs a full evidence-collection pass against the real `openclaw` CLI and writes `.oc-canary/report.json`. Verdicts (`pass`/`warn`/`fail`) are still placeholders, analyzers and the decision engine are not implemented yet
- Corrected assumptions from the original spec against the real `openclaw` v2026.2.13 CLI: `gateway probe`/`gateway status` and `channels dead-letters` do not exist; `channels status --probe` does not accept `--channel`

## 0.1.0 - 2026-08-31

Initial release.

- CLI skeleton (`oc-canary check`) with all documented options and help text
- Command runner (`src/openclaw/commandRunner.ts`) wrapping `execa`, tested against non-zero exit, missing binary, and timeout scenarios
- Project scaffolding: pnpm, TypeScript (NodeNext), Vitest, Biome
