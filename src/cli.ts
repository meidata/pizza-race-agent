#!/usr/bin/env node
import "dotenv/config";
import { runAgent } from "./agent.js";
import { DoorDashBrowser } from "./browser.js";
import { parseArgs, usage } from "./config.js";
import { likelyCartCount, PurchaseGuard } from "./policy.js";

async function main(): Promise<void> {
  if (process.argv.includes("--help") || process.argv.includes("-h")) {
    process.stdout.write(`${usage()}\n`);
    return;
  }

  const options = parseArgs(process.argv.slice(2));
  const guard = new PurchaseGuard(options.execute);
  const browser = new DoorDashBrowser(guard);

  try {
    await browser.open(options.profileDir, options.cdpEndpoint);
    const initial = await browser.observe();
    if (options.execute && likelyCartCount(initial.bodyText) > 0) {
      throw new Error("The DoorDash cart is not empty. Empty it manually before an execute run.");
    }
    await runAgent(options, browser);
    if (guard.submitted) {
      const screenshot = await browser.screenshot();
      process.stdout.write(`[CONFIRMATION] Screenshot saved to ${screenshot}\n`);
    }
  } finally {
    await browser.close();
  }
}

main().catch((error) => {
  process.stderr.write(`[ERROR] ${error instanceof Error ? error.message : String(error)}\n`);
  process.exitCode = 1;
});
