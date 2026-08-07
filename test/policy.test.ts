import { describe, expect, it } from "vitest";
import { classifyClick, likelyCartCount, PurchaseGuard } from "../src/policy.js";

describe("PurchaseGuard", () => {
  it("blocks cart and checkout mutations in dry-run mode", () => {
    const guard = new PurchaseGuard(false);
    expect(() => guard.assertAllowed("Add to cart - $18.99")).toThrow(/Dry-run/);
    expect(() => guard.assertAllowed("Checkout")).toThrow(/Dry-run/);
    expect(() => guard.assertAllowed("Place order")).toThrow(/Dry-run/);
  });

  it("allows exactly one cart addition and one purchase submission", () => {
    const guard = new PurchaseGuard(true);
    const add = guard.assertAllowed("Add to order");
    guard.recordSuccessfulClick(add);
    expect(() => guard.assertAllowed("Add to cart")).toThrow(/second cart/i);

    const purchase = guard.assertAllowed("Place Order");
    guard.recordSuccessfulClick(purchase);
    expect(() => guard.assertAllowed("Submit order")).toThrow(/duplicate/i);
  });

  it("keeps ordinary browsing read-only", () => {
    expect(classifyClick("Pepperoni Pizza")).toBe("read");
  });
});

describe("likelyCartCount", () => {
  it("recognizes common cart counters", () => {
    expect(likelyCartCount("Your Cart (2)")).toBe(2);
    expect(likelyCartCount("1 item in your cart")).toBe(1);
    expect(likelyCartCount("No cart yet")).toBe(0);
  });
});
