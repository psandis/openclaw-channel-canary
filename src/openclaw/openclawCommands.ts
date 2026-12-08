import { runCommand } from "./commandRunner.js";
import { type ParsedCommandOutput, parseJsonOutput } from "./parsers.js";

export type CollectedEvidence = ParsedCommandOutput & {
  command: string;
  args: string[];
  exitCode: number | null;
  timedOut: boolean;
  error?: string;
};

async function collect(
  command: string,
  args: string[],
  timeoutMs: number,
): Promise<CollectedEvidence> {
  const result = await runCommand(command, args, { timeoutMs });
  const parsed = parseJsonOutput(result);
  return {
    ...parsed,
    command: result.command,
    args: result.args,
    exitCode: result.exitCode,
    timedOut: result.timedOut,
    error: result.error,
  };
}

export function collectOpenClawVersion(timeoutMs: number) {
  return collect("openclaw", ["--version"], timeoutMs);
}

export function collectHealth(timeoutMs: number) {
  return collect("openclaw", ["health", "--json"], timeoutMs);
}

export function collectStatusDeep(timeoutMs: number) {
  return collect("openclaw", ["status", "--deep", "--json"], timeoutMs);
}

export function collectChannelsList(timeoutMs: number) {
  return collect("openclaw", ["channels", "list", "--json"], timeoutMs);
}

export function collectChannelsStatusProbe(timeoutMs: number) {
  return collect("openclaw", ["channels", "status", "--probe", "--json"], timeoutMs);
}

export function collectChannelLogs(channel: string, lines: number, timeoutMs: number) {
  return collect(
    "openclaw",
    ["channels", "logs", "--channel", channel, "--lines", String(lines), "--json"],
    timeoutMs,
  );
}
