export type ClickKind = "read" | "cart-add" | "checkout" | "purchase";

const PURCHASE = /\b(place|submit|complete|confirm)\s+(the\s+)?order\b|\bpay\s+now\b/i;
const CHECKOUT = /\b(checkout|go to cart|view cart|continue to payment)\b/i;
const CART_ADD = /\b(add( item)? to (cart|order)|add to bag)\b/i;

export function classifyClick(label: string): ClickKind {
  if (PURCHASE.test(label)) return "purchase";
  if (CHECKOUT.test(label)) return "checkout";
  if (CART_ADD.test(label)) return "cart-add";
  return "read";
}

export class PurchaseGuard {
  private cartAdds = 0;
  private purchaseSubmitted = false;

  constructor(private readonly execute: boolean) {}

  assertAllowed(label: string): ClickKind {
    const kind = classifyClick(label);

    if (!this.execute && kind !== "read") {
      throw new Error(`Dry-run blocked a ${kind} click: ${JSON.stringify(label)}`);
    }
    if (kind === "cart-add" && this.cartAdds >= 1) {
      throw new Error("Blocked a second cart addition. This agent may order exactly one pizza.");
    }
    if (kind === "purchase" && this.purchaseSubmitted) {
      throw new Error("Blocked a duplicate final order submission.");
    }
    return kind;
  }

  recordSuccessfulClick(kind: ClickKind): void {
    if (kind === "cart-add") this.cartAdds += 1;
    if (kind === "purchase") this.purchaseSubmitted = true;
  }

  get submitted(): boolean {
    return this.purchaseSubmitted;
  }
}

export function likelyCartCount(bodyText: string): number {
  const patterns = [
    /\bcart\s*\((\d+)\)/i,
    /\b(\d+)\s+items?\s+in\s+(?:your\s+)?cart\b/i,
  ];
  for (const pattern of patterns) {
    const match = bodyText.match(pattern);
    if (match?.[1]) return Number(match[1]);
  }
  return 0;
}
