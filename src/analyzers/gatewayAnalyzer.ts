import { z } from 'zod';
import type { CollectedEvidence } from '../openclaw/openclawCommands.js';
import type { Finding, GatewayEvidence } from '../core/types.js';

const HealthSchema = z
  .object({
    ok: z.boolean().optional(),
  })
  .partial();

const StatusDeepSchema = z
  .object({
    gateway: z
      .object({
        reachable: z.boolean().optional(),
        misconfigured: z.boolean().optional(),
      })
      .partial()
      .optional(),
  })
  .partial();

export function analyzeGateway(
  health: CollectedEvidence,
  statusDeep: CollectedEvidence,
): GatewayEvidence {
  const findings: Finding[] = [];
  let reachable: boolean | null = null;

  if (statusDeep.kind === 'json') {
    const parsed = StatusDeepSchema.safeParse(statusDeep.data);
    if (parsed.success && parsed.data.gateway?.reachable !== undefined) {
      reachable = parsed.data.gateway.reachable;
      if (parsed.data.gateway.misconfigured) {
        findings.push({
          severity: 'warning',
          code: 'gateway-misconfigured',
          title: 'Gateway reports misconfiguration',
          details: '"status --deep --json" reported gateway.misconfigured = true.',
          evidenceRef: 'status-deep',
        });
      }
    }
  } else {
    findings.push({
      severity: 'warning',
      code: 'status-deep-not-json',
      title: 'status --deep --json did not return JSON',
      details: statusDeep.kind === 'text' ? statusDeep.parseWarning : 'unknown',
      evidenceRef: 'status-deep',
    });
  }

  let healthOk: boolean | null = null;
  if (health.kind === 'json') {
    const parsed = HealthSchema.safeParse(health.data);
    if (parsed.success && parsed.data.ok !== undefined) {
      healthOk = parsed.data.ok;
    }
  } else {
    findings.push({
      severity: 'warning',
      code: 'health-not-json',
      title: 'health --json did not return JSON',
      details: health.kind === 'text' ? health.parseWarning : 'unknown',
      evidenceRef: 'health',
    });
  }

  if (reachable === null && healthOk !== null) {
    reachable = healthOk;
  }

  if (reachable === null && health.kind !== 'json' && statusDeep.kind !== 'json') {
    // Real observed behavior: an unreachable gateway makes both commands fail
    // outright (non-zero exit, empty stdout) rather than return JSON at all.
    reachable = false;
  }

  let status: GatewayEvidence['status'];
  if (reachable === true && healthOk !== false) {
    status = 'pass';
  } else if (reachable === false) {
    status = 'fail';
    findings.push({
      severity: 'error',
      code: 'gateway-unreachable',
      title: 'Gateway is not reachable',
      details:
        'Neither "health --json" nor "status --deep --json" returned a reachable gateway state.',
    });
  } else {
    status = 'warn';
    findings.push({
      severity: 'warning',
      code: 'gateway-status-uncertain',
      title: 'Gateway reachability could not be determined',
      details: 'Evidence was inconclusive: non-JSON output or missing expected fields.',
    });
  }

  return {
    status,
    reachable,
    findings,
    rawEvidenceRefs: ['health', 'status-deep'],
  };
}
