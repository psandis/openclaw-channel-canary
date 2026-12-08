import { describe, expect, it } from "vitest";
import { analyzeChannel } from "../src/analyzers/channelAnalyzer.js";
import { decideChannelStatus } from "../src/analyzers/decisionEngine.js";
import { analyzeGateway } from "../src/analyzers/gatewayAnalyzer.js";
import { analyzeChannelLogs } from "../src/analyzers/logAnalyzer.js";
import type { StageResult } from "../src/core/types.js";
import type { CollectedEvidence } from "../src/openclaw/openclawCommands.js";

function json(data: unknown): CollectedEvidence {
  return { kind: "json", data, command: "openclaw", args: [], exitCode: 0, timedOut: false };
}

function text(value: string, exitCode: number | null = 0): CollectedEvidence {
  return {
    kind: "text",
    text: value,
    parseWarning: "stdout was not valid JSON",
    command: "openclaw",
    args: [],
    exitCode,
    timedOut: false,
  };
}

describe("analyzeGateway", () => {
  // Fixtures captured from a real local `openclaw gateway` run (2026.2.13).
  it("reports pass when the real gateway is reachable", () => {
    const health = json({ ok: true, channels: {} });
    const statusDeep = json({ gateway: { reachable: true, misconfigured: false } });
    const result = analyzeGateway(health, statusDeep);
    expect(result.status).toBe("pass");
    expect(result.reachable).toBe(true);
  });

  it("reports fail on the real unreachable-gateway fixture (empty stdout, error on stderr)", () => {
    const health = text("", 1);
    const statusDeep = text("", 1);
    const result = analyzeGateway(health, statusDeep);
    expect(result.status).toBe("fail");
    expect(result.reachable).toBe(false);
  });

  it("flags gateway.misconfigured as a warning finding without failing overall", () => {
    const health = json({ ok: true });
    const statusDeep = json({ gateway: { reachable: true, misconfigured: true } });
    const result = analyzeGateway(health, statusDeep);
    expect(result.status).toBe("pass");
    expect(result.findings.some((f) => f.code === "gateway-misconfigured")).toBe(true);
  });
});

describe("analyzeChannel", () => {
  it("marks channel_listed pass when the channel appears in the real channels-list shape", () => {
    const channelsList = json({ chat: { whatsapp: {} }, auth: [], usage: {} });
    const channelsStatusProbe = json({ channelOrder: ["whatsapp"], channels: {} });
    const result = analyzeChannel("whatsapp", channelsList, channelsStatusProbe);
    const listed = result.stages.find((s) => s.id === "channel_listed");
    expect(listed?.status).toBe("pass");
  });

  it("marks channel_listed warn and adds a finding when the channel is absent (real empty-config case)", () => {
    const channelsList = json({ chat: {}, auth: [], usage: {} });
    const channelsStatusProbe = json({ channelOrder: [], channels: {} });
    const result = analyzeChannel("whatsapp", channelsList, channelsStatusProbe);
    const listed = result.stages.find((s) => s.id === "channel_listed");
    expect(listed?.status).toBe("warn");
    expect(result.findings.some((f) => f.code === "channel-not-listed")).toBe(true);
  });
});

describe("analyzeChannelLogs", () => {
  it("does not flag failure when returned logs are scoped to a different channel (real scope-mismatch case)", () => {
    // Real observed behavior: requesting an unconfigured channel's logs returns
    // { channel: "all", lines: [...] } instead of erroring.
    const channelLogs = json({
      channel: "all",
      lines: [{ message: "Failed to discover Ollama models: TypeError: fetch failed" }],
    });
    const result = analyzeChannelLogs("whatsapp", channelLogs);
    expect(result.logStage.status).toBe("warn");
    expect(result.findings.some((f) => f.code === "log-scope-mismatch")).toBe(true);
    expect(result.findings.some((f) => f.code === "log-failure-keywords")).toBe(false);
  });

  it("flags dead-letter keyword only when logs are correctly scoped to the requested channel", () => {
    const channelLogs = json({
      channel: "whatsapp",
      lines: [{ message: "outbound dispatch failed, wrote dead-letter entry" }],
    });
    const result = analyzeChannelLogs("whatsapp", channelLogs);
    expect(result.deadLetterStage.status).toBe("fail");
    expect(result.logStage.status).toBe("fail");
  });

  it("reports pass with no findings for clean, correctly-scoped logs", () => {
    const channelLogs = json({
      channel: "whatsapp",
      lines: [{ message: "web-inbound message received" }],
    });
    const result = analyzeChannelLogs("whatsapp", channelLogs);
    expect(result.logStage.status).toBe("pass");
    expect(result.deadLetterStage.status).toBe("pass");
  });
});

describe("decideChannelStatus", () => {
  const passStage = (id: string): StageResult => ({ id, label: id, status: "pass", evidence: "" });
  const warnStage = (id: string): StageResult => ({ id, label: id, status: "warn", evidence: "" });
  const failStage = (id: string): StageResult => ({ id, label: id, status: "fail", evidence: "" });

  it("fails immediately when the CLI is unavailable", () => {
    const decision = decideChannelStatus(
      failStage("openclaw_cli_available"),
      "pass",
      passStage("channel_listed"),
      passStage("channel_logs_collected"),
    );
    expect(decision.status).toBe("fail");
  });

  it("fails when the channel is not listed, even if the gateway is healthy", () => {
    const decision = decideChannelStatus(
      passStage("openclaw_cli_available"),
      "pass",
      warnStage("channel_listed"),
      passStage("channel_logs_collected"),
    );
    expect(decision.status).toBe("fail");
  });

  it("warns with gateway-health proof level when everything checkable passes but probe is unverified", () => {
    const decision = decideChannelStatus(
      passStage("openclaw_cli_available"),
      "pass",
      passStage("channel_listed"),
      passStage("channel_logs_collected"),
    );
    expect(decision.status).toBe("warn");
    expect(decision.proofLevel).toBe("gateway-health");
  });
});
