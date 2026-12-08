import type { Finding, StageResult } from "../core/types.js";
import type { CollectedEvidence } from "../openclaw/openclawCommands.js";

export type ChannelAnalysis = {
  stages: StageResult[];
  findings: Finding[];
};

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null;
}

export function analyzeChannel(
  channel: string,
  channelsList: CollectedEvidence,
  channelsStatusProbe: CollectedEvidence,
): ChannelAnalysis {
  const findings: Finding[] = [];
  const stages: StageResult[] = [];

  let listed = false;
  if (
    channelsList.kind === "json" &&
    isRecord(channelsList.data) &&
    isRecord(channelsList.data.chat)
  ) {
    listed = Object.keys(channelsList.data.chat).includes(channel);
  }

  stages.push({
    id: "channel_listed",
    label: "Channel listed in configuration",
    status: listed ? "pass" : "warn",
    evidence: listed
      ? `"${channel}" found in "channels list --json" chat map`
      : `"${channel}" not found in "channels list --json" chat map`,
    details: channelsList.kind === "text" ? "channels list --json did not return JSON" : undefined,
  });

  let seenInProbe = false;
  if (
    channelsStatusProbe.kind === "json" &&
    isRecord(channelsStatusProbe.data) &&
    Array.isArray(channelsStatusProbe.data.channelOrder)
  ) {
    seenInProbe = channelsStatusProbe.data.channelOrder.includes(channel);
  }

  stages.push({
    id: "channel_live_probe",
    label: "Channel live probe",
    status: "warn",
    evidence: seenInProbe
      ? `"${channel}" present in "channels status --probe --json" channelOrder`
      : `"${channel}" not present in "channels status --probe --json" channelOrder`,
    details:
      "Per-channel probe result interpretation (works / probe failed / disconnected) is not implemented: no real populated example of this field has been observed on any configured channel to verify field names against.",
  });

  if (!listed) {
    findings.push({
      severity: "warning",
      code: "channel-not-listed",
      title: `Channel "${channel}" not found in OpenClaw configuration`,
      details: 'It does not appear in "channels list --json". It may not be configured.',
      evidenceRef: "channels-list",
    });
  }

  return { stages, findings };
}
