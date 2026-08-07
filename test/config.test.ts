import { describe, expect, it } from "vitest";
import { parseArgs } from "../src/config.js";

describe("parseArgs", () => {
  it("defaults to a safe direct dry run", () => {
    const options = parseArgs([], {});
    expect(options.mode).toBe("direct");
    expect(options.execute).toBe(false);
    expect(options.budget).toBe(65);
    expect(options.model).toBe("gpt-5.6-sol");
  });

  it("requires an explicit execute flag", () => {
    expect(parseArgs(["--mode", "brave", "--execute"], {}).execute).toBe(true);
  });

  it("rejects contradictory mutation flags", () => {
    expect(() => parseArgs(["--execute", "--dry-run"], {})).toThrow(/either/i);
  });
});
