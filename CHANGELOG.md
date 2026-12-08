# Changelog

## 0.4.1 - 2026-12-08

- Updated all dependencies to their latest versions: chalk 6.0.0 to 6.0.1, commander 15.0.0 to 15.1.0, execa 10.0.1 to 10.2.1, fs-extra 11.4.0 to 11.4.1, zod 4.5.4 to 4.6.7, @biomejs/biome 2.5.11 to 2.6.10, @types/node 26.4.0 to 26.6.11, tsx 4.23.13 to 4.23.15, vitest 4.1.11 to 5.1.2
- Added `vite` as a direct dev dependency so Vitest no longer resolves an old vulnerable version; `pnpm audit` reports no known vulnerabilities (was 10)
- Added `biome.json` (2 spaces, line width 100, recommended rules) that checks `src` and `tests` only. Before this, `pnpm lint` used the Biome defaults and also checked `dist` and `.oc-canary`, so it always failed. Formatting and import order of the sources were fixed by Biome; no behavior changed

## 0.4.0 - 2026-08-31

- Added the redaction utility (`src/utils/redact.ts`), configurable via a JSON data file (`src/core/redactionPatterns.json`) rather than hardcoded patterns: API keys, Bearer tokens, Slack tokens, emails, webhook URLs, and E.164-style phone numbers (a GDPR-relevant concern, WhatsApp/Telegram targets are personal phone numbers)
- Evidence files are now redacted by default before being written to `.oc-canary/evidence/`; `EvidenceFile.redacted` reflects whether a redaction actually occurred
- If redaction would corrupt JSON structure (e.g. a match inside an unquoted numeric value), falls back to saving redacted text instead of writing broken JSON
- Fixed `--redact`: it was declared as a plain flag with a hardcoded default and had no way to actually be turned off. Replaced with `--no-redact`, matching the existing `--no-logs`/`--no-dead-letters` pattern
- Added 8 new tests for the redaction utility (25 total)

## 0.3.0 - 2026-08-31

- Added the analyzers and decision engine: `gatewayAnalyzer.ts`, `channelAnalyzer.ts`, `logAnalyzer.ts`, `decisionEngine.ts`. `oc-canary check` now produces a real pass/warn/fail verdict instead of a placeholder
- Verified real JSON schemas for `health --json` and `status --deep --json` against a running local gateway (`gateway.reachable`, `gateway.misconfigured`, `health.ok`), used to build the gateway analyzer
- Found and fixed a false-positive bug: `channels logs --channel <name>` silently returns logs scoped to `"all"` instead of erroring when the requested channel isn't configured, the log analyzer was misattributing unrelated noise (e.g. Ollama model-discovery errors) as channel delivery failures. Fixed by checking the response's actual `channel` field before trusting keyword matches
- Log-scanning keywords moved to a data file (`src/core/logKeywords.json`) instead of being hardcoded in source
- `--fail-on` now actually controls the process exit code, per the spec's exit code table
- Added 11 new tests for the analyzers and decision engine (17 total), including a regression test for the log scope-mismatch bug
- Dead-letter detection remains log-keyword-derived only, no dedicated command exists; per-channel live-probe result interpretation (`works`/`probe failed`/etc.) remains unimplemented, no configured channel has been available to verify that schema against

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
