import { describe, expect, it } from "vitest";
import { runCommand } from "../src/openclaw/commandRunner.js";

describe("runCommand", () => {
  it("returns structured result on non-zero exit", async () => {
    const result = await runCommand("sh", ["-c", "exit 3"], { timeoutMs: 5000 });
    expect(result.exitCode).toBe(3);
    expect(result.timedOut).toBe(false);
  });

  it("returns structured result when binary is missing", async () => {
    const result = await runCommand("this-command-does-not-exist-xyz", [], { timeoutMs: 5000 });
    expect(result.exitCode).toBeNull();
    expect(result.error).toBeDefined();
  });

  it("marks timedOut on timeout", async () => {
    const result = await runCommand("sleep", ["2"], { timeoutMs: 200 });
    expect(result.timedOut).toBe(true);
  });
});
