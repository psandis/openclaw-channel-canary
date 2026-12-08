import { Command } from "commander";
import pkg from "../package.json" with { type: "json" };
import { runCheckCommand } from "./commands/checkCommand.js";

const program = new Command();

program.name("oc-canary").description(pkg.description).version(pkg.version);

program
  .command("check")
  .description("Check OpenClaw channel delivery health")
  .option("--channel <name|all>", "Channel to check", "all")
  .option("--account <id>", "Optional channel account id")
  .option("--profile <name>", "Optional OpenClaw profile")
  .option("--lines <number>", "Log lines to collect", "200")
  .option("--timeout <ms>", "Per-command timeout", "15000")
  .option("--output <dir>", "Output directory", ".oc-canary")
  .option("--format <md|json|both>", "Output format", "both")
  .option("--bundle", "Create sanitized evidence bundle later")
  .option("--no-logs", "Do not collect logs")
  .option("--no-dead-letters", "Do not collect dead letters")
  .option("--no-redact", "Do not redact sensitive values")
  .option("--fail-on <warn|fail>", "Exit non-zero on threshold", "fail")
  .option("--verbose", "Print command execution details")
  .addHelpText(
    "after",
    `
Examples:
  oc-canary check --channel whatsapp
  oc-canary check --channel telegram --lines 500
  oc-canary check --channel all
  oc-canary check --channel slack --profile work`,
  )
  .action(async (options) => {
    const report = await runCheckCommand({
      channel: options.channel,
      lines: Number(options.lines),
      timeoutMs: Number(options.timeout),
      outputDir: options.output,
      redact: options.redact,
    });

    console.log(`Report written to ${options.output}/report.json`);
    console.log(`Status: ${report.summary.status}`);

    if (options.verbose) {
      console.log(JSON.stringify(report, null, 2));
    }

    const threshold = options.failOn === "warn" ? ["warn", "fail"] : ["fail"];
    if (threshold.includes(report.summary.status)) {
      process.exitCode = 1;
    }
  });

program.parse();
