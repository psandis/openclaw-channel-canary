export type DeliveryProofLevel =
  | 'config-only'
  | 'gateway-health'
  | 'channel-probe'
  | 'inbound-observed'
  | 'outbound-observed'
  | 'user-visible-confirmed';

export type CanaryStatus = 'pass' | 'warn' | 'fail';

export type StageResult = {
  id: string;
  label: string;
  status: CanaryStatus;
  evidence: string;
  details?: string;
};

export type HostInfo = {
  platform: string;
  arch: string;
  nodeVersion: string;
  cwd: string;
};

export type CheckOptionsSnapshot = {
  channel: string;
  account?: string;
  profile?: string;
  lines: number;
  timeoutMs: number;
  outputDir: string;
  logsCollected: boolean;
  deadLettersCollected: boolean;
};

export type Finding = {
  severity: 'info' | 'warning' | 'error';
  code: string;
  title: string;
  details: string;
  evidenceRef?: string;
};

export type Recommendation = {
  priority: 'low' | 'medium' | 'high';
  title: string;
  command?: string;
  details: string;
};

export type EvidenceFile = {
  id: string;
  path: string;
  kind: 'json' | 'text' | 'log';
  command: string;
  redacted: boolean;
};

export type GatewayEvidence = {
  status: CanaryStatus;
  reachable: boolean | null;
  capability?: string;
  findings: Finding[];
  rawEvidenceRefs: string[];
};

export type ChannelReport = {
  channel: string;
  account?: string;
  status: CanaryStatus;
  proofLevel: DeliveryProofLevel;
  stages: StageResult[];
  findings: Finding[];
  recommendations: Recommendation[];
  rawEvidenceRefs: string[];
};

export type CanarySummary = {
  status: CanaryStatus;
  checkedChannels: number;
  passedChannels: number;
  warnedChannels: number;
  failedChannels: number;
  topFindings: Finding[];
};

export type CanaryReport = {
  tool: {
    name: string;
    version: string;
  };
  generatedAt: string;
  host: HostInfo;
  options: CheckOptionsSnapshot;
  summary: CanarySummary;
  gateway: GatewayEvidence;
  channels: ChannelReport[];
  evidenceFiles: EvidenceFile[];
  recommendations: Recommendation[];
};
