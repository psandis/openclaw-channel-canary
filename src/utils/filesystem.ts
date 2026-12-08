import fsExtra from "fs-extra";

const { outputJson, outputFile } = fsExtra;

import path from "node:path";
import type { EvidenceFile } from "../core/types.js";
import type { CollectedEvidence } from "../openclaw/openclawCommands.js";
import { redactJsonSafely, redactText } from "./redact.js";

export async function writeEvidenceFile(
  outputDir: string,
  id: string,
  command: string,
  evidence: CollectedEvidence,
  redact: boolean,
): Promise<EvidenceFile> {
  const evidenceDir = path.join(outputDir, "evidence");

  if (evidence.kind === "json") {
    if (!redact) {
      const filePath = path.join(evidenceDir, `${id}.json`);
      await outputJson(filePath, evidence.data, { spaces: 2 });
      return { id, path: filePath, kind: "json", command, redacted: false };
    }

    const result = redactJsonSafely(evidence.data);
    if (result.data !== null) {
      const filePath = path.join(evidenceDir, `${id}.json`);
      await outputJson(filePath, result.data, { spaces: 2 });
      return { id, path: filePath, kind: "json", command, redacted: result.redacted };
    }

    // Redaction broke JSON structure, fall back to the redacted raw text.
    const { text } = redactText(JSON.stringify(evidence.data, null, 2));
    const filePath = path.join(evidenceDir, `${id}.txt`);
    await outputFile(filePath, text);
    return { id, path: filePath, kind: "text", command, redacted: true };
  }

  const filePath = path.join(evidenceDir, `${id}.txt`);
  if (!redact) {
    await outputFile(filePath, evidence.text);
    return { id, path: filePath, kind: "text", command, redacted: false };
  }

  const { text, redacted } = redactText(evidence.text);
  await outputFile(filePath, text);
  return { id, path: filePath, kind: "text", command, redacted };
}
