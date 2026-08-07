import path from "node:path";
import type { DiscoveryMode, RunOptions } from "./types.js";

function readFlagValue(args: string[], flag: string): string | undefined {
  const index = args.indexOf(flag);
  return index >= 0 ? args[index + 1] : undefined;
}

function positiveNumber(value: string | undefined, fallback: number, name: string): number {
  const parsed = value === undefined ? fallback : Number(value);
  if (!Number.isFinite(parsed) || parsed <= 0) {
    throw new Error(`${name} must be a positive number.`);
  }
  return parsed;
}

export function parseArgs(args: string[], env: NodeJS.ProcessEnv = process.env): RunOptions {
  const modeValue = readFlagValue(args, "--mode") ?? "direct";
  if (modeValue !== "direct" && modeValue !== "brave") {
    throw new Error("--mode must be either 'direct' or 'brave'.");
  }

  if (args.includes("--execute") && args.includes("--dry-run")) {
    throw new Error("Choose either --execute or --dry-run, not both.");
  }

  return {
    mode: modeValue as DiscoveryMode,
    execute: args.includes("--execute"),
    model: readFlagValue(args, "--model") ?? env.OPENAI_MODEL ?? "gpt-5.6-sol",
    budget: positiveNumber(
      readFlagValue(args, "--budget") ?? env.PIZZA_BUDGET,
      65,
      "budget",
    ),
    profileDir: path.resolve(
      readFlagValue(args, "--profile") ?? env.PIZZA_PROFILE_DIR ?? ".pizza-profile",
    ),
    cdpEndpoint: env.CDP_ENDPOINT,
    maxSteps: positiveNumber(readFlagValue(args, "--max-steps"), 35, "max steps"),
  };
}

export function usage(): string {
  return [
    "Pizza Race Agent",
    "",
    "Usage:",
    "  npm run agent -- --mode direct --dry-run",
    "  npm run agent -- --mode brave --dry-run",
    "  npm run agent -- --mode brave --execute",
    "",
    "Flags:",
    "  --mode direct|brave   Candidate discovery strategy (default: direct)",
    "  --dry-run             Browse and rank only; this is the default",
    "  --execute             Authorize one cart addition and one final purchase",
    "  --budget 65           Maximum total including fees and tip",
    "  --model MODEL         OpenAI model (default: gpt-5.6-sol)",
    "  --profile PATH        Dedicated persistent Chrome profile",
    "  --max-steps N         Maximum model/tool turns (default: 35)",
  ].join("\n");
}
