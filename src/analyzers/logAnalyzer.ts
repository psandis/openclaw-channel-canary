import logKeywords from '../core/logKeywords.json' with { type: 'json' };
import type { CollectedEvidence } from '../openclaw/openclawCommands.js';
import type { Finding, StageResult } from '../core/types.js';

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null;
}

function extractMessages(data: unknown): string[] {
  if (!isRecord(data) || !Array.isArray(data.lines)) return [];
  return data.lines
    .map((line) => (isRecord(line) && typeof line.message === 'string' ? line.message : null))
    .filter((line): line is string => line !== null);
}

function extractResponseChannel(data: unknown): string | null {
  if (!isRecord(data) || typeof data.channel !== 'string') return null;
  return data.channel;
}

function matchesAny(text: string, keywords: string[]): string[] {
  const lower = text.toLowerCase();
  return keywords.filter((keyword) => lower.includes(keyword));
}

export type LogAnalysis = {
  logStage: StageResult;
  deadLetterStage: StageResult;
  findings: Finding[];
};

function unscopedResult(requestedChannel: string, responseChannel: string): LogAnalysis {
  const evidence = `Requested logs for "${requestedChannel}" but "openclaw channels logs" returned logs scoped to "${responseChannel}" instead`;
  return {
    logStage: {
      id: 'channel_logs_collected',
      label: 'Channel logs collected',
      status: 'warn',
      evidence,
      details:
        'The channel filter did not apply as requested (this happens when the channel is not configured). Keyword matches in this response cannot be attributed to the requested channel, so they are not used to determine status.',
    },
    deadLetterStage: {
      id: 'channel_dead_letters',
      label: 'Dead letters (derived from log scan)',
      status: 'warn',
      evidence: 'Not evaluated: returned logs are not scoped to the requested channel',
    },
    findings: [
      {
        severity: 'info',
        code: 'log-scope-mismatch',
        title: 'Channel logs were not scoped to the requested channel',
        details: evidence,
        evidenceRef: 'channels-logs',
      },
    ],
  };
}

export function analyzeChannelLogs(
  requestedChannel: string,
  channelLogs: CollectedEvidence,
): LogAnalysis {
  const findings: Finding[] = [];

  if (channelLogs.kind !== 'json') {
    return {
      logStage: {
        id: 'channel_logs_collected',
        label: 'Channel logs collected',
        status: 'warn',
        evidence: 'channels logs --json did not return JSON',
        details: channelLogs.kind === 'text' ? channelLogs.parseWarning : undefined,
      },
      deadLetterStage: {
        id: 'channel_dead_letters',
        label: 'Dead letters (derived from log scan)',
        status: 'warn',
        evidence: 'No logs available to scan for dead-letter/outbound-failure keywords',
      },
      findings,
    };
  }

  const responseChannel = extractResponseChannel(channelLogs.data);
  if (
    requestedChannel !== 'all' &&
    responseChannel !== null &&
    responseChannel !== requestedChannel
  ) {
    return unscopedResult(requestedChannel, responseChannel);
  }

  const messages = extractMessages(channelLogs.data);
  let inboundSeen = false;
  let processingSeen = false;
  let reconnectSeen = false;
  let deadLetterSeen = false;
  const failureMatches = new Set<string>();

  for (const message of messages) {
    if (matchesAny(message, logKeywords.inboundEvidence).length > 0) inboundSeen = true;
    if (matchesAny(message, logKeywords.processingEvidence).length > 0) processingSeen = true;
    if (matchesAny(message, logKeywords.reconnectEvidence).length > 0) reconnectSeen = true;

    const failureMatched = matchesAny(message, logKeywords.failureEvidence);
    for (const keyword of failureMatched) {
      failureMatches.add(keyword);
      if (keyword === 'dead-letter') deadLetterSeen = true;
    }
  }

  const failureSeen = failureMatches.size > 0;

  if (failureSeen) {
    findings.push({
      severity: 'error',
      code: 'log-failure-keywords',
      title: 'Log lines contain failure-related keywords',
      details: `Matched: ${Array.from(failureMatches).join(', ')}`,
      evidenceRef: 'channels-logs',
    });
  }
  if (reconnectSeen) {
    findings.push({
      severity: 'warning',
      code: 'log-reconnect-keywords',
      title: 'Log lines show reconnect/heartbeat activity',
      details: 'This may indicate a disconnect/reconnect loop.',
      evidenceRef: 'channels-logs',
    });
  }
  if (inboundSeen) {
    findings.push({
      severity: 'info',
      code: 'log-inbound-observed',
      title: 'Inbound message activity observed in logs',
      details: 'A web-inbound keyword was found.',
      evidenceRef: 'channels-logs',
    });
  }
  if (processingSeen) {
    findings.push({
      severity: 'info',
      code: 'log-processing-observed',
      title: 'Auto-reply/dispatch activity observed in logs',
      details: 'A web-auto-reply or dispatch keyword was found.',
      evidenceRef: 'channels-logs',
    });
  }

  const logStatus = failureSeen ? 'fail' : messages.length === 0 ? 'warn' : 'pass';

  return {
    logStage: {
      id: 'channel_logs_collected',
      label: 'Channel logs collected',
      status: logStatus,
      evidence: `${messages.length} log lines scanned`,
      details: failureSeen ? 'Failure-related keywords found, see findings' : undefined,
    },
    deadLetterStage: {
      id: 'channel_dead_letters',
      label: 'Dead letters (derived from log scan)',
      status: deadLetterSeen ? 'fail' : 'pass',
      evidence: deadLetterSeen
        ? 'A "dead-letter" keyword was found in scanned log lines'
        : 'No "dead-letter" keyword found in scanned log lines',
      details:
        'No dedicated dead-letters command exists in this OpenClaw version; this is derived entirely from log keyword scanning.',
    },
    findings,
  };
}
