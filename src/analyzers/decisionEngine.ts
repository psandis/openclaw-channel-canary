import type { CanaryStatus, DeliveryProofLevel, StageResult } from '../core/types.js';

export type ChannelDecision = {
  status: CanaryStatus;
  proofLevel: DeliveryProofLevel;
};

export function decideChannelStatus(
  cliAvailable: StageResult,
  gatewayStatus: CanaryStatus,
  channelListed: StageResult,
  logStage: StageResult,
): ChannelDecision {
  if (cliAvailable.status === 'fail') {
    return { status: 'fail', proofLevel: 'config-only' };
  }

  if (channelListed.status !== 'pass') {
    return { status: 'fail', proofLevel: 'config-only' };
  }

  if (gatewayStatus === 'fail') {
    return { status: 'fail', proofLevel: 'config-only' };
  }

  if (logStage.status === 'fail') {
    return { status: 'fail', proofLevel: 'gateway-health' };
  }

  if (gatewayStatus === 'pass') {
    return { status: 'warn', proofLevel: 'gateway-health' };
  }

  return { status: 'warn', proofLevel: 'config-only' };
}
