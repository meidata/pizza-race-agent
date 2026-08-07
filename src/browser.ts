import { mkdir } from "node:fs/promises";
import path from "node:path";
import { chromium, type Browser, type BrowserContext, type Page } from "playwright";
import { PurchaseGuard, type ClickKind } from "./policy.js";
import type { BrowserObservation } from "./types.js";

const DOORDASH_HOME = "https://www.doordash.com/home/";

export class DoorDashBrowser {
  private browser?: Browser;
  private context!: BrowserContext;
  private page!: Page;
  private ownsContext = false;

  constructor(private readonly guard: PurchaseGuard) {}

  async open(profileDir: string, cdpEndpoint?: string): Promise<void> {
    if (cdpEndpoint) {
      this.browser = await chromium.connectOverCDP(cdpEndpoint);
      this.context = this.browser.contexts()[0] ?? (() => {
        throw new Error("The attached Chrome instance has no browser context.");
      })();
      this.page = this.context.pages().find((candidate) => candidate.url().includes("doordash.com"))
        ?? this.context.pages()[0]
        ?? await this.context.newPage();
    } else {
      await mkdir(path.resolve(profileDir), { recursive: true });
      this.context = await chromium.launchPersistentContext(profileDir, {
        channel: "chrome",
        headless: false,
        viewport: { width: 1440, height: 1000 },
      });
      this.ownsContext = true;
      this.page = this.context.pages()[0] ?? await this.context.newPage();
    }

    if (this.page.url() === "about:blank") {
      await this.page.goto(DOORDASH_HOME, { waitUntil: "domcontentloaded" });
    }
  }

  async close(): Promise<void> {
    if (this.ownsContext) await this.context.close();
  }

  async observe(): Promise<BrowserObservation> {
    await this.page.waitForTimeout(300);
    return this.page.evaluate(() => {
      const selector = [
        "a",
        "button",
        "input",
        "textarea",
        "select",
        "[role='button']",
        "[role='link']",
        "[role='textbox']",
        "[contenteditable='true']",
      ].join(",");

      const visible = (element: Element): element is HTMLElement => {
        if (!(element instanceof HTMLElement)) return false;
        const style = window.getComputedStyle(element);
        const rect = element.getBoundingClientRect();
        return style.visibility !== "hidden" && style.display !== "none" && rect.width > 0 && rect.height > 0;
      };

      document.querySelectorAll("[data-pizza-agent-id]").forEach((element) => {
        element.removeAttribute("data-pizza-agent-id");
      });

      const elements = Array.from(document.querySelectorAll(selector))
        .filter(visible)
        .slice(0, 100)
        .map((element, index) => {
          const id = String(index + 1);
          element.setAttribute("data-pizza-agent-id", id);
          const input = element instanceof HTMLInputElement || element instanceof HTMLTextAreaElement
            ? element
            : undefined;
          const label = (
            element.getAttribute("aria-label")
            ?? element.getAttribute("placeholder")
            ?? element.getAttribute("title")
            ?? element.innerText
            ?? input?.value
            ?? ""
          ).replace(/\s+/g, " ").trim().slice(0, 240);
          return {
            id,
            tag: element.tagName.toLowerCase(),
            role: element.getAttribute("role") ?? "",
            label,
            value: input?.value?.slice(0, 240),
          };
        });

      return {
        url: window.location.href,
        title: document.title,
        bodyText: (document.body?.innerText ?? "").replace(/\n{3,}/g, "\n\n").slice(0, 18_000),
        elements,
      };
    });
  }

  async goto(url: string): Promise<string> {
    const parsed = new URL(url);
    if (parsed.protocol !== "https:") throw new Error("Only HTTPS navigation is allowed.");
    if (parsed.hostname !== "doordash.com" && !parsed.hostname.endsWith(".doordash.com")) {
      throw new Error(`Navigation outside DoorDash is blocked: ${parsed.hostname}`);
    }
    await this.page.goto(parsed.toString(), { waitUntil: "domcontentloaded" });
    return this.page.url();
  }

  async click(elementId: string): Promise<{ kind: ClickKind; url: string }> {
    const locator = this.page.locator(`[data-pizza-agent-id="${elementId}"]`).first();
    const count = await locator.count();
    if (count === 0) throw new Error(`Element ${elementId} is stale or missing. Observe the page again.`);
    const label = await locator.evaluate((element) => (
      element.getAttribute("aria-label")
      ?? (element as HTMLElement).innerText
      ?? element.getAttribute("value")
      ?? ""
    ).replace(/\s+/g, " ").trim());
    const kind = this.guard.assertAllowed(label);
    await locator.click({ timeout: 10_000 });
    this.guard.recordSuccessfulClick(kind);
    return { kind, url: this.page.url() };
  }

  async fill(elementId: string, value: string): Promise<void> {
    const locator = this.page.locator(`[data-pizza-agent-id="${elementId}"]`).first();
    if (await locator.count() === 0) {
      throw new Error(`Element ${elementId} is stale or missing. Observe the page again.`);
    }
    await locator.fill(value);
  }

  async press(key: string): Promise<void> {
    const allowed = new Set(["Enter", "Escape", "Tab", "ArrowDown", "ArrowUp"]);
    if (!allowed.has(key)) throw new Error(`Key ${JSON.stringify(key)} is not allowed.`);
    await this.page.keyboard.press(key);
  }

  async back(): Promise<string> {
    await this.page.goBack({ waitUntil: "domcontentloaded" });
    return this.page.url();
  }

  async scroll(direction: "up" | "down"): Promise<void> {
    await this.page.mouse.wheel(0, direction === "down" ? 750 : -750);
  }

  async wait(milliseconds: number): Promise<void> {
    await this.page.waitForTimeout(Math.min(Math.max(milliseconds, 100), 5_000));
  }

  async screenshot(): Promise<string> {
    const output = path.resolve("artifacts", `confirmation-${Date.now()}.png`);
    await mkdir(path.dirname(output), { recursive: true });
    await this.page.screenshot({ path: output, fullPage: true });
    return output;
  }
}
