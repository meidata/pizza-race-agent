import { describe, expect, it, vi } from "vitest";
import { searchBrave } from "../src/brave.js";

describe("searchBrave", () => {
  it("returns compact candidates and topping evidence", async () => {
    const fetcher = vi.fn(async () => new Response(JSON.stringify({
      web: {
        results: [{
          title: "Fast Pizza menu",
          url: "https://example.com/menu",
          description: "Pepperoni pizza near Embarcadero",
          extra_snippets: ["Customize it with jalapeño toppings"],
        }],
      },
    }), { status: 200 }));

    const candidates = await searchBrave("pizza", "secret", 3, fetcher as typeof fetch);
    expect(candidates).toHaveLength(1);
    expect(candidates[0]?.evidence.join(" ")).toMatch(/pepperoni/i);
    expect(candidates[0]?.evidence.join(" ")).toMatch(/jalapeño/i);
    expect(fetcher).toHaveBeenCalledOnce();
  });

  it("does not run without a key", async () => {
    await expect(searchBrave("pizza", undefined)).rejects.toThrow(/BRAVE_API_KEY/);
  });
});
