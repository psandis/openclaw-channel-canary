import fsExtra from 'fs-extra';
const { outputJson, outputFile } = fsExtra;
import path from 'node:path';
import type { EvidenceFile } from '../core/types.js';
import type { CollectedEvidence } from '../openclaw/openclawCommands.js';

export async function writeEvidenceFile(
  outputDir: string,
  id: string,
  command: string,
  evidence: CollectedEvidence,
): Promise<EvidenceFile> {
  const evidenceDir = path.join(outputDir, 'evidence');

  if (evidence.kind === 'json') {
    const filePath = path.join(evidenceDir, `${id}.json`);
    await outputJson(filePath, evidence.data, { spaces: 2 });
    return { id, path: filePath, kind: 'json', command, redacted: false };
  }

  const filePath = path.join(evidenceDir, `${id}.txt`);
  await outputFile(filePath, evidence.text);
  return { id, path: filePath, kind: 'text', command, redacted: false };
}
