import OpenAI from "openai";
import { searchBrave } from "./brave.js";
import { DoorDashBrowser } from "./browser.js";
import { buildInstructions } from "./prompt.js";
import type { RunOptions } from "./types.js";

type ToolCall = {
  type: "function_call";
  name: string;
  call_id: string;
  arguments: string;
};

const functionTools = [
  {
    type: "function",
    name: "browser_observe",
    description: "Read the current page text and numbered visible interactive elements.",
    parameters: { type: "object", properties: {}, additionalProperties: false },
    strict: true,
  },
  {
    type: "function",
    name: "browser_goto",
    description: "Navigate the browser to an HTTPS URL.",
    parameters: {
      type: "object",
      properties: { url: { type: "string" } },
      required: ["url"],
      additionalProperties: false,
    },
    strict: true,
  },
  {
    type: "function",
    name: "browser_click",
    description: "Click one element using an ID from the latest browser observation.",
    parameters: {
      type: "object",
      properties: { element_id: { type: "string" } },
      required: ["element_id"],
      additionalProperties: false,
    },
    strict: true,
  },
  {
    type: "function",
    name: "browser_fill",
    description: "Replace the value of an input using an ID from the latest observation.",
    parameters: {
      type: "object",
      properties: {
        element_id: { type: "string" },
        value: { type: "string" },
      },
      required: ["element_id", "value"],
      additionalProperties: false,
    },
    strict: true,
  },
  {
    type: "function",
    name: "browser_press",
    description: "Press one allowed keyboard key: Enter, Escape, Tab, ArrowDown, or ArrowUp.",
    parameters: {
      type: "object",
      properties: { key: { type: "string", enum: ["Enter", "Escape", "Tab", "ArrowDown", "ArrowUp"] } },
      required: ["key"],
      additionalProperties: false,
    },
    strict: true,
  },
  {
    type: "function",
    name: "browser_back",
    description: "Go back one browser history entry.",
    parameters: { type: "object", properties: {}, additionalProperties: false },
    strict: true,
  },
  {
    type: "function",
    name: "browser_scroll",
    description: "Scroll the current page up or down.",
    parameters: {
      type: "object",
      properties: { direction: { type: "string", enum: ["up", "down"] } },
      required: ["direction"],
      additionalProperties: false,
    },
    strict: true,
  },
  {
    type: "function",
    name: "browser_wait",
    description: "Wait briefly for the UI to update, from 100 to 5000 milliseconds.",
    parameters: {
      type: "object",
      properties: { milliseconds: { type: "number" } },
      required: ["milliseconds"],
      additionalProperties: false,
    },
    strict: true,
  },
  {
    type: "function",
    name: "brave_search",
    description: "Search the public web for nearby restaurant/menu evidence. Discovery only; DoorDash must verify the result.",
    parameters: {
      type: "object",
      properties: {
        query: { type: "string" },
        limit: { type: "number" },
      },
      required: ["query", "limit"],
      additionalProperties: false,
    },
    strict: true,
  },
] as const;

function stage(label: string, detail: string): void {
  process.stdout.write(`[${label}] ${detail}\n`);
}

async function dispatchTool(
  call: ToolCall,
  browser: DoorDashBrowser,
  options: RunOptions,
): Promise<string> {
  const args = JSON.parse(call.arguments) as Record<string, unknown>;
  stage("TOOL", `${call.name} ${call.name === "browser_fill" ? "" : JSON.stringify(args)}`.trim());

  switch (call.name) {
    case "browser_observe":
      return JSON.stringify(await browser.observe());
    case "browser_goto":
      return JSON.stringify({ url: await browser.goto(String(args.url)) });
    case "browser_click":
      return JSON.stringify(await browser.click(String(args.element_id)));
    case "browser_fill":
      await browser.fill(String(args.element_id), String(args.value));
      return JSON.stringify({ ok: true });
    case "browser_press":
      await browser.press(String(args.key));
      return JSON.stringify({ ok: true });
    case "browser_back":
      return JSON.stringify({ url: await browser.back() });
    case "browser_scroll":
      await browser.scroll(args.direction === "up" ? "up" : "down");
      return JSON.stringify({ ok: true });
    case "browser_wait":
      await browser.wait(Number(args.milliseconds));
      return JSON.stringify({ ok: true });
    case "brave_search":
      if (options.mode !== "brave") throw new Error("Brave Search is disabled in direct mode.");
      return JSON.stringify(await searchBrave(
        String(args.query),
        process.env.BRAVE_API_KEY,
        Number(args.limit),
      ));
    default:
      throw new Error(`Unknown tool: ${call.name}`);
  }
}

export async function runAgent(options: RunOptions, browser: DoorDashBrowser): Promise<string> {
  if (!process.env.OPENAI_API_KEY) {
    throw new Error("OPENAI_API_KEY is required. Add it to .env or export it in your shell.");
  }

  const client = new OpenAI({ apiKey: process.env.OPENAI_API_KEY });
  const instructions = buildInstructions(options);
  let previousResponseId: string | undefined;
  let nextInput: unknown = options.execute
    ? "Start the race now. Observe the browser, then find and order the fastest valid pizza."
    : "Start the dry run now. Observe the browser, rank valid candidates, and do not mutate the cart.";

  stage("START", `${options.mode.toUpperCase()} / ${options.execute ? "EXECUTE" : "DRY-RUN"} / ${options.model}`);

  for (let step = 1; step <= options.maxSteps; step += 1) {
    const response = await client.responses.create({
      model: options.model,
      instructions,
      input: nextInput as never,
      previous_response_id: previousResponseId,
      reasoning: { effort: "low" },
      tools: functionTools as never,
      parallel_tool_calls: false,
    });
    previousResponseId = response.id;

    const calls = response.output.filter((item): item is ToolCall => item.type === "function_call");
    if (calls.length === 0) {
      const result = response.output_text.trim();
      stage("DONE", result || "Agent stopped without a final message.");
      return result;
    }

    const outputs = [];
    for (const call of calls) {
      try {
        const output = await dispatchTool(call, browser, options);
        outputs.push({ type: "function_call_output", call_id: call.call_id, output });
      } catch (error) {
        outputs.push({
          type: "function_call_output",
          call_id: call.call_id,
          output: JSON.stringify({ error: error instanceof Error ? error.message : String(error) }),
        });
      }
    }
    nextInput = outputs;
  }

  throw new Error(`Agent exceeded the ${options.maxSteps}-step limit.`);
}
