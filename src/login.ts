#!/usr/bin/env node
import "dotenv/config";
import readline from "node:readline/promises";
import { DoorDashBrowser } from "./browser.js";
import { parseArgs } from "./config.js";
import { PurchaseGuard } from "./policy.js";

async function main(): Promise<void> {
  const options = parseArgs(process.argv.slice(2));
  const browser = new DoorDashBrowser(new PurchaseGuard(false));
  const terminal = readline.createInterface({ input: process.stdin, output: process.stdout });
  try {
    await browser.open(options.profileDir, options.cdpEndpoint);
    process.stdout.write("Sign into DoorDash in the opened Chrome window and confirm the saved address/payment.\n");
    await terminal.question("Press Enter here when login is complete... ");
  } finally {
    terminal.close();
    await browser.close();
  }
}

main().catch((error) => {
  process.stderr.write(`[ERROR] ${error instanceof Error ? error.message : String(error)}\n`);
  process.exitCode = 1;
});
