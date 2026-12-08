import os from "node:os";
import pkg from "../../package.json" with { type: "json" };
import { analyzeChannel } from "../analyzers/channelAnalyzer.js";
import { decideChannelStatus } from "../analyzers/decisionEngine.js";
import { analyzeGateway } from "../analyzers/gatewayAnalyzer.js";
import { analyzeChannelLogs } from "../analyzers/logAnalyzer.js";
import type {
  CanaryReport,
  CanaryStatus,
  ChannelReport,
  EvidenceFile,
  Finding,
  StageResult,
} from "../core/types.js";
import {
  collectChannelLogs,
  collectChannelsList,
  collectChannelsStatusProbe,
  collectHealth,
  collectOpenClawVersion,
  collectStatusDeep,
} from "../openclaw/openclawCommands.js";
import { writeJsonReport } from "../reports/jsonReport.js";
import { writeEvidenceFile } from "../utils/filesystem.js";

export type CheckCommandOptions = {
  channel: string;
  lines: number;
  timeoutMs: number;
  outputDir: string;
  redact: boolean;
};

function countByStatus(status: CanaryStatus, statuses: CanaryStatus[]): number {
  return statuses.filter((s) => s === status).length;
}

export async function runCheckCommand(options: CheckCommandOptions): Promise<CanaryReport> {
  const evidenceFiles: EvidenceFile[] = [];

  const version = await collectOpenClawVersion(options.timeoutMs);
  evidenceFiles.push(
    await writeEvidenceFile(
      options.outputDir,
      "openclaw-version",
      "openclaw --version",
      version,
      options.redact,
    ),
  );

  const cliAvailable: StageResult =
    version.exitCode === 0
      ? {
          id: "openclaw_cli_available",
          label: "OpenClaw CLI available",
          status: "pass",
          evidence: version.kind === "text" ? version.text : JSON.stringify(version.data),
        }
      : {
          id: "openclaw_cli_available",
          label: "OpenClaw CLI available",
          status: "fail",
          evidence: version.error ?? "openclaw --version failed",
        };

  const health = await collectHealth(options.timeoutMs);
  evidenceFiles.push(
    await writeEvidenceFile(
      options.outputDir,
      "health",
      "openclaw health --json",
      health,
      options.redact,
    ),
  );

  const statusDeep = await collectStatusDeep(options.timeoutMs);
  evidenceFiles.push(
    await writeEvidenceFile(
      options.outputDir,
      "status-deep",
      "openclaw status --deep --json",
      statusDeep,
      options.redact,
    ),
  );

  const channelsList = await collectChannelsList(options.timeoutMs);
  evidenceFiles.push(
    await writeEvidenceFile(
      options.outputDir,
      "channels-list",
      "openclaw channels list --json",
      channelsList,
      options.redact,
    ),
  );

  const channelsStatusProbe = await collectChannelsStatusProbe(options.timeoutMs);
  evidenceFiles.push(
    await writeEvidenceFile(
      options.outputDir,
      "channels-status-probe",
      "openclaw channels status --probe --json",
      channelsStatusProbe,
      options.redact,
    ),
  );

  const channelLogs = await collectChannelLogs(options.channel, options.lines, options.timeoutMs);
  evidenceFiles.push(
    await writeEvidenceFile(
      options.outputDir,
      `channels-logs-${options.channel}`,
      `openclaw channels logs --channel ${options.channel} --lines ${options.lines} --json`,
      channelLogs,
      options.redact,
    ),
  );

  const gateway = analyzeGateway(health, statusDeep);
  const channelAnalysis = analyzeChannel(options.channel, channelsList, channelsStatusProbe);
  const logAnalysis = analyzeChannelLogs(options.channel, channelLogs);

  const channelListedStage = channelAnalysis.stages.find((s) => s.id === "channel_listed");
  if (!channelListedStage) {
    throw new Error("channelAnalyzer did not produce a channel_listed stage");
  }

  const decision = decideChannelStatus(
    cliAvailable,
    gateway.status,
    channelListedStage,
    logAnalysis.logStage,
  );

  const stages: StageResult[] = [
    cliAvailable,
    {
      id: "gateway_reachable",
      label: "Gateway reachable",
      status: gateway.status,
      evidence: gateway.reachable === null ? "unknown" : String(gateway.reachable),
    },
    ...channelAnalysis.stages,
    logAnalysis.logStage,
    logAnalysis.deadLetterStage,
    {
      id: "delivery_proof_level",
      label: "Delivery proof level",
      status: "pass",
      evidence: decision.proofLevel,
      details:
        "v0.1 does not send a real canary message. User-visible delivery is not proven by this proof level.",
    },
  ];

  const findings: Finding[] = [
    ...gateway.findings,
    ...channelAnalysis.findings,
    ...logAnalysis.findings,
  ];

  const channelReport: ChannelReport = {
    channel: options.channel,
    status: decision.status,
    proofLevel: decision.proofLevel,
    stages,
    findings,
    recommendations: [],
    rawEvidenceRefs: evidenceFiles.map((f) => f.id),
  };

  const channelStatuses = [channelReport.status];

  const report: CanaryReport = {
    tool: { name: pkg.name, version: pkg.version },
    generatedAt: new Date().toISOString(),
    host: {
      platform: os.platform(),
      arch: os.arch(),
      nodeVersion: process.version,
      cwd: process.cwd(),
    },
    options: {
      channel: options.channel,
      lines: options.lines,
      timeoutMs: options.timeoutMs,
      outputDir: options.outputDir,
      logsCollected: true,
      deadLettersCollected: false,
    },
    summary: {
      status: decision.status,
      checkedChannels: 1,
      passedChannels: countByStatus("pass", channelStatuses),
      warnedChannels: countByStatus("warn", channelStatuses),
      failedChannels: countByStatus("fail", channelStatuses),
      topFindings: findings.slice(0, 5),
    },
    gateway,
    channels: [channelReport],
    evidenceFiles,
    recommendations: [],
  };

  await writeJsonReport(report, options.outputDir);

  return report;
}
