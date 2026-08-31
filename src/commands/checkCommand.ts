import os from 'node:os';
import pkg from '../../package.json' with { type: 'json' };
import {
  collectChannelLogs,
  collectChannelsList,
  collectChannelsStatusProbe,
  collectHealth,
  collectOpenClawVersion,
  collectStatusDeep,
} from '../openclaw/openclawCommands.js';
import { writeEvidenceFile } from '../utils/filesystem.js';
import { writeJsonReport } from '../reports/jsonReport.js';
import type {
  CanaryReport,
  ChannelReport,
  EvidenceFile,
  Finding,
  GatewayEvidence,
  StageResult,
} from '../core/types.js';

export type CheckCommandOptions = {
  channel: string;
  lines: number;
  timeoutMs: number;
  outputDir: string;
};

export async function runCheckCommand(options: CheckCommandOptions): Promise<CanaryReport> {
  const evidenceFiles: EvidenceFile[] = [];

  const version = await collectOpenClawVersion(options.timeoutMs);
  evidenceFiles.push(
    await writeEvidenceFile(options.outputDir, 'openclaw-version', 'openclaw --version', version),
  );

  const cliAvailable: StageResult =
    version.exitCode === 0
      ? {
          id: 'openclaw_cli_available',
          label: 'OpenClaw CLI available',
          status: 'pass',
          evidence: version.kind === 'text' ? version.text : JSON.stringify(version.data),
        }
      : {
          id: 'openclaw_cli_available',
          label: 'OpenClaw CLI available',
          status: 'fail',
          evidence: version.error ?? 'openclaw --version failed',
        };

  const health = await collectHealth(options.timeoutMs);
  evidenceFiles.push(
    await writeEvidenceFile(options.outputDir, 'health', 'openclaw health --json', health),
  );

  const statusDeep = await collectStatusDeep(options.timeoutMs);
  evidenceFiles.push(
    await writeEvidenceFile(
      options.outputDir,
      'status-deep',
      'openclaw status --deep --json',
      statusDeep,
    ),
  );

  const channelsList = await collectChannelsList(options.timeoutMs);
  evidenceFiles.push(
    await writeEvidenceFile(
      options.outputDir,
      'channels-list',
      'openclaw channels list --json',
      channelsList,
    ),
  );

  const channelsStatusProbe = await collectChannelsStatusProbe(options.timeoutMs);
  evidenceFiles.push(
    await writeEvidenceFile(
      options.outputDir,
      'channels-status-probe',
      'openclaw channels status --probe --json',
      channelsStatusProbe,
    ),
  );

  const channelLogs = await collectChannelLogs(options.channel, options.lines, options.timeoutMs);
  evidenceFiles.push(
    await writeEvidenceFile(
      options.outputDir,
      `channels-logs-${options.channel}`,
      `openclaw channels logs --channel ${options.channel} --lines ${options.lines} --json`,
      channelLogs,
    ),
  );

  const pendingFinding: Finding = {
    severity: 'info',
    code: 'analysis-not-implemented',
    title: 'Evidence collected, analysis not yet implemented',
    details:
      'Gateway/channel/log analyzers and the decision engine are not built yet. Raw evidence has been collected and saved, but the pass/warn/fail verdicts below are placeholders, not real analysis.',
  };

  const gatewayReachable = health.exitCode === 0 || statusDeep.exitCode === 0;

  const gateway: GatewayEvidence = {
    status: 'warn',
    reachable: gatewayReachable,
    findings: [pendingFinding],
    rawEvidenceRefs: ['health', 'status-deep'],
  };

  const stages: StageResult[] = [
    cliAvailable,
    {
      id: 'gateway_reachable',
      label: 'Gateway reachable',
      status: 'warn',
      evidence: gatewayReachable
        ? 'health or status --deep succeeded'
        : 'health and status --deep both failed',
      details: 'Interpretation pending gateway analyzer',
    },
    {
      id: 'channel_logs_collected',
      label: 'Channel logs collected',
      status: channelLogs.exitCode === 0 ? 'pass' : 'warn',
      evidence:
        channelLogs.exitCode === 0
          ? 'openclaw channels logs succeeded'
          : (channelLogs.error ?? 'log collection failed'),
    },
  ];

  const channelReport: ChannelReport = {
    channel: options.channel,
    status: 'warn',
    proofLevel: 'config-only',
    stages,
    findings: [pendingFinding],
    recommendations: [],
    rawEvidenceRefs: evidenceFiles.map((f) => f.id),
  };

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
      status: 'warn',
      checkedChannels: 1,
      passedChannels: 0,
      warnedChannels: 1,
      failedChannels: 0,
      topFindings: [pendingFinding],
    },
    gateway,
    channels: [channelReport],
    evidenceFiles,
    recommendations: [],
  };

  await writeJsonReport(report, options.outputDir);

  return report;
}
