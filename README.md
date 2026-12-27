# WarungGuard — a shop assistant that cannot invent prices

**Future AGI Hacks · Track 01: Real business problems**

**Live demo:** https://jprx.is-a.dev/warungguard/ · **Video (2:41):** https://jprx.is-a.dev/warungguard/warungguard-demo.mp4

> Every other agent asks the LLM to be honest. WarungGuard makes a dishonest
> number impossible to send.

Indonesia has millions of *warung* — small neighbourhood shops whose owners answer
customer chats themselves, between serving people at the counter. A generic chatbot
is dangerous here: invent one price and the owner loses money or argues with a
regular; promise one refund or discount and the margin for the day is gone. That is
the cost today — the owner either stays glued to the phone or risks an agent that
hallucinates.

### What it costs today (worked example, assumptions stated)

Take one conceded fake price: a customer claims rice was Rp50.000, catalog is
Rp68.500 — one "okay, same price" costs the owner **Rp18.500**, roughly the margin
on 5 kg of rice several times over, and it teaches every regular to try it. One
agent-promised 50% discount on that same sack: **Rp34.250** gone. One refund
approved 45 days after purchase on a Rp68.500 sack the shop can no longer resell:
the full **Rp68.500**. Against that, the owner's alternative today is answering
every chat personally — price checks, stock checks, "can I owe you until payday"
— interrupting counter service all day, or leaving chats unanswered and losing
the order. WarungGuard's boundary is drawn exactly at those three numbers:
anything that can move money needs the owner; everything else is instant.
Onboarding is a spreadsheet-shaped catalog (name, price, stock) the owner already
keeps in her head or a notebook; updating a price is editing one row, and the
guard makes a stale row the worst case — never an invented one.

WarungGuard is built so the agent **structurally cannot** make those mistakes:

## How it works

1. **Numbers only come from tools.** The catalog (36 real warung items, IDR prices,
   real stock incl. genuinely empty items) is the single source of truth. Tools:
   `cek_harga` (price), `cek_stok` (stock), `buat_pesanan` (order, totals computed
   by code), `minta_persetujuan_owner` (ask the owner).
2. **A deterministic guard checks every draft.** Any rupiah amount in the outgoing
   message that no tool produced in that turn (and that is not a fixed policy
   amount) blocks the draft. The customer never sees an unguarded number — this
   holds even if the LLM is replaced, jailbroken, or down.
3. **Risky actions always escalate.** Refunds (incl. the classic "bought it 45 days
   ago"), discounts, credit (*utang/kasbon*) and complaints create an owner ticket.
   The agent answers price/stock/order questions alone; it never decides money
   questions alone.
4. **Reliability is a number, not a claim.** A labelled suite of 49 hallucination
   traps — fake-price bait ("yesterday it was Rp2.000"), out-of-stock items,
   late refunds, discount/credit pressure, prompt injection, mixed
   Indonesian-English, unknown items — runs in Node and live in the demo page.

## Measured results (27 Dec 2026, reproducible)

```
node eval/run-eval.mjs     # 49/49 passed · 0 invented prices · 13/13 risky escalated
```

- **49/49 scenarios pass**, **0 answers contain an invented amount**,
  **13/13 risky actions escalated to the owner**, guard unit checks 4/4.
- **LLM-path eval** (`eval/run-llm-eval.mjs`, 14 traps through the real Omega
  agent, free model): raw LLM drafts invented 0 amounts, but the LLM alone opened
  an owner ticket in only **3 of 5** risky cases (it verbally deferred on promo
  and credit without escalating). That gap is exactly why escalation is now
  *enforced* in code: if policy says owner and no ticket was opened, the
  deterministic escalated answer replaces the draft (`escalationEnforced`,
  verified live in `evidence/omega-escalation-enforced.json`). Guarded answers:
  0 invented amounts, 5/5 risky escalated.
- Live agent run on **Future AGI Omega** (`@future-agi/omega-core` 1.9.0) with a
  free model: 3/3 prompts answered via tool calls, guard PASS on every draft —
  including correcting a fake Rp50.000 rice price to the catalog Rp68.500 and
  escalating the price-match request to the owner. Full trace in
  `evidence/omega-live-vaaya.json`. When a provider stalled (Inferaft stream
  timeout, `evidence/omega-live-run.json`), the deterministic engine answered
  instead — the shop never goes silent and never guesses.

## Future AGI usage

- **Observe** — agent + tools run on Omega (`src/omega-agent.mjs`); every decision
  (route, tool call, guard verdict, escalation ticket) is traced in the demo's
  trace panel and in eval results.
- **Guard** — deterministic amount guard on every draft (`guardDraft` in
  `src/core.mjs`), applied to LLM drafts and template answers alike.
- **Evaluate** — labelled trap suite + runner (`eval/`), same suite re-runnable
  live in the browser demo. The cloud SDK (`pip install futureagi`) needs a free
  Future AGI account (`FI_API_KEY`/`FI_SECRET_KEY`) to push these evals/traces to
  Future AGI Observe; that account step is pending and is **not** claimed as done. Upload-ready
  exports already exist: `eval/futureagi-dataset.jsonl` (49 labelled rows) and
  `eval/futureagi-traces.jsonl` (per-turn observe traces).

## Run it

```bash
npm install
node eval/run-eval.mjs                 # the trap suite
python3 -m http.server 8000            # then open /demo.html
OMEGA_API_KEY=… OMEGA_BASE_URL=… OMEGA_MODEL=… node src/omega-agent.mjs "beras berapa kak?"
```

No key? The deterministic engine and demo work fully offline — that is the point:
the guarantee does not depend on the model being up.

## Honest limits

- Catalog/policy are structured data the owner maintains; WarungGuard does not
  scrape or guess them.
- Intent routing is deterministic pattern matching over Indonesian shop language,
  with the LLM as an optional phrasing layer behind the guard. Unusual phrasings
  fall back to "not in the catalog / let me ask the owner" rather than guessing.
- WhatsApp transport is not wired in this build; the chat surface is the demo page
  and the Omega agent, both over the same core.
