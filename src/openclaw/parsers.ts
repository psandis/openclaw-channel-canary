import type { CommandResult } from "./commandRunner.js";

export type ParsedCommandOutput<T = unknown> =
  | { kind: "json"; data: T }
  | { kind: "text"; text: string; parseWarning: string };

export function parseJsonOutput<T = unknown>(result: CommandResult): ParsedCommandOutput<T> {
  const stdout = result.stdout.trim();

  if (!stdout) {
    return {
      kind: "text",
      text: result.stderr.trim(),
      parseWarning: "command produced no stdout output",
    };
  }

  try {
    return { kind: "json", data: JSON.parse(stdout) as T };
  } catch {
    return {
      kind: "text",
      text: stdout,
      parseWarning: "stdout was not valid JSON",
    };
  }
}
