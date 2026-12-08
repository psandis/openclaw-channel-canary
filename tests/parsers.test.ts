import { describe, expect, it } from "vitest";
import type { CommandResult } from "../src/openclaw/commandRunner.js";
import { parseJsonOutput } from "../src/openclaw/parsers.js";

function makeResult(overrides: Partial<CommandResult>): CommandResult {
  return {
    command: "openclaw",
    args: [],
    exitCode: 0,
    stdout: "",
    stderr: "",
    durationMs: 1,
    timedOut: false,
    ...overrides,
  };
}

describe("parseJsonOutput", () => {
  it('parses valid JSON stdout (real "channels list --json" output)', () => {
    const result = makeResult({
      stdout:
        '{\n  "chat": {},\n  "auth": [],\n  "usage": {\n    "updatedAt": 1788185004515,\n    "providers": []\n  }\n}',
    });
    const parsed = parseJsonOutput(result);
    expect(parsed.kind).toBe("json");
    if (parsed.kind === "json") {
      expect(parsed.data).toEqual({
        chat: {},
        auth: [],
        usage: { updatedAt: 1788185004515, providers: [] },
      });
    }
  });

  it('falls back to text when stdout is plain text despite --json (real "channels status --probe --json" output on unreachable gateway)', () => {
    const result = makeResult({
      exitCode: 0,
      stdout:
        "Gateway not reachable; showing config-only status.\nConfig: /Users/petrisandholm/.openclaw/openclaw.json\nMode: local",
    });
    const parsed = parseJsonOutput(result);
    expect(parsed.kind).toBe("text");
    if (parsed.kind === "text") {
      expect(parsed.parseWarning).toBe("stdout was not valid JSON");
      expect(parsed.text).toContain("Gateway not reachable");
    }
  });

  it('falls back to text when stdout is empty and error is on stderr (real "health --json" output on unreachable gateway)', () => {
    const result = makeResult({
      exitCode: 1,
      stdout: "",
      stderr: "[openclaw] Failed to start CLI: Error: gateway closed (1006 abnormal closure)",
    });
    const parsed = parseJsonOutput(result);
    expect(parsed.kind).toBe("text");
    if (parsed.kind === "text") {
      expect(parsed.parseWarning).toBe("command produced no stdout output");
      expect(parsed.text).toContain("gateway closed");
    }
  });
});
