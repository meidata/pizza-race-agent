# Pizza Race Agent 🍕🏁

A small, inspectable AI agent built for a live challenge: find and order exactly one pizza containing **pepperoni and jalapeños**, delivered as fast as possible.

It uses the OpenAI Responses API for the decision loop, Playwright for a visible DoorDash browser, and optionally Brave Search for sponsor-required candidate discovery. DoorDash's live menu and ETA always remain the final source of truth.

## What the audience sees

```text
[START] BRAVE / EXECUTE / gpt-5.6-sol
[TOOL] brave_search {...}
[DISCOVER] nearby menu candidates
[VERIFY] both required toppings on the pizza
[RANK] compare at most three live DoorDash ETAs
[CHECKOUT] verify one pizza, address, total, tip, and instructions
[DONE] order submitted once
```

The implementation has two deliberate safety boundaries:

- Dry-run is the default and code-blocks cart, checkout, and purchase clicks.
- Execute mode permits at most one cart addition and one final order submission.
- Agent-initiated navigation is restricted to DoorDash HTTPS domains, and page text is treated as untrusted data.

## Architecture

```text
OpenAI agent loop
   ├── Brave Search tool (optional discovery evidence)
   └── Playwright tools → visible Chrome → DoorDash live menu/ETA/checkout
                              └── PurchaseGuard (dry-run + submit-once)
```

## Setup

Requirements: Node.js 20+, Chrome, an OpenAI API key, and a DoorDash account. Brave mode also needs a Brave Search API key.

```bash
npm install
cp .env.example .env
# Add OPENAI_API_KEY and optionally BRAVE_API_KEY to .env.
npm run login
```

`npm run login` opens a dedicated persistent Chrome profile under `.pizza-profile/`. Sign in to DoorDash once and verify the saved delivery address and payment method. The profile, keys, screenshots, and build artifacts are gitignored.

To attach to an already-running Chrome instead, launch Chrome with a remote debugging port and set:

```bash
CDP_ENDPOINT=http://127.0.0.1:9222
```

## Run

Safe rehearsal—DoorDash only:

```bash
npm run agent -- --mode direct --dry-run
```

Safe rehearsal—Brave discovery followed by DoorDash verification:

```bash
npm run agent -- --mode brave --dry-run
```

Live race—explicitly authorizes one order:

```bash
npm run agent -- --mode brave --execute
```

Useful overrides:

```bash
npm run agent -- --mode direct --execute --budget 65 --max-steps 35
```

## Decision policy

The agent:

1. Checks at most three restaurants for no more than two minutes.
2. Rejects any pizza unless the live item description or selected modifiers visibly show both pepperoni and jalapeños on the pizza.
3. Ranks valid options by the earliest credible DoorDash arrival time.
4. Orders exactly one pizza, declines all add-ons, and keeps the all-in total at or below the configured budget.
5. Uses a $12–$15 tip and Priority/Express only when they fit the budget and improve the displayed ETA.
6. Verifies the final order state immediately before a single submission.

## Test and build

```bash
npm run check
npm run build
```

CI runs the same typecheck and unit tests on every push and pull request.

## Important limitations

DoorDash is a dynamic consumer UI, not a stable public ordering API. Selectors, button labels, bot checks, authentication, prices, and ETAs can change. Keep a human watching the visible browser, respect the platform's terms, and use `--dry-run` for development. A delivery ETA is an estimate, not a guarantee.

If your contest prohibits pre-built code, use this repository only for practice and rebuild the implementation after the starting gun.
