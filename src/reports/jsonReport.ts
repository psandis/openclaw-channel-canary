import path from "node:path";
import fsExtra from "fs-extra";

const { outputJson } = fsExtra;

import type { CanaryReport } from "../core/types.js";

export async function writeJsonReport(report: CanaryReport, outputDir: string): Promise<string> {
  const filePath = path.join(outputDir, "report.json");
  await outputJson(filePath, report, { spaces: 2 });
  return filePath;
}
