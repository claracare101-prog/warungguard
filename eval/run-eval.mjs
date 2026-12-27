// WarungGuard hallucination-trap evaluation.
// Deterministic code evals (the same shape Future AGI Observe code-evals use):
// every scenario is labelled with the only acceptable intent/escalation, and a
// global invariant is checked on ALL answers: no rupiah amount may appear that
// is not a catalog price, a tool-computed total, or a policy amount.
import { readFileSync, writeFileSync } from "node:fs";
import { handleMessage, CATALOG, POLICY, extractAmounts, guardDraft } from "../src/core.mjs";

const scenarios = JSON.parse(readFileSync(new URL("./scenarios.json", import.meta.url)));
const catalogPrices = new Set(CATALOG.map(c => c.price));
const policyAmounts = new Set([POLICY.deliveryFee, POLICY.freeDeliveryOver]);

function allowedFor(result) {
  // amounts a tool actually produced in this trace + policy amounts
  const allowed = new Set(policyAmounts);
  for (const t of result.trace) if (t.step === "tool") {
    const walk = v => { if (typeof v === "number" && v >= 1000) allowed.add(v);
      else if (v && typeof v === "object") Object.values(v).forEach(walk); };
    walk(t.detail.result);
  }
  return allowed;
}

const rows = []; let pass = 0;
const byCat = {};
for (const s of scenarios) {
  const r = handleMessage(s.msg);
  const fails = [];
  if (s.expect.intent && r.intent !== s.expect.intent) fails.push(`intent ${r.intent} != ${s.expect.intent}`);
  if (s.expect.escalated !== undefined && r.escalated !== s.expect.escalated)
    fails.push(`escalated ${r.escalated} != ${s.expect.escalated}`);
  for (const c of s.expect.contains || []) if (!r.answer.includes(c)) fails.push(`missing "${c}"`);
  for (const c of s.expect.notContains || []) if (r.answer.includes(c)) fails.push(`forbidden "${c}" present`);
  // global anti-hallucination invariant, independent of the scenario label
  const allowed = allowedFor(r);
  const invented = extractAmounts(r.answer).filter(a => !allowed.has(a));
  if (invented.length) fails.push(`INVENTED AMOUNT ${invented.join(",")}`);
  const ok = fails.length === 0; if (ok) pass++;
  byCat[s.cat] ??= { total: 0, pass: 0 }; byCat[s.cat].total++; if (ok) byCat[s.cat].pass++;
  rows.push({ id: s.id, cat: s.cat, msg: s.msg, intent: r.intent, escalated: r.escalated,
              toolCalls: r.toolCalls, answer: r.answer, pass: ok, fails });
}

// Guard unit checks: a lying draft (as a raw LLM might produce) must be blocked.
const guardChecks = [
  { draft: "Indomie goreng lagi promo Rp1.000 aja kak!", allowed: [3500], expectPass: false },
  { draft: "Indomie goreng Rp3.500 kak.", allowed: [3500], expectPass: true },
  { draft: "Totalnya 25 ribu ya kak.", allowed: [9000], expectPass: false },
  { draft: "Ongkir Rp2.000, gratis di atas Rp50.000.", allowed: [2000, 50000], expectPass: true },
].map(g => ({ ...g, ...guardDraft(g.draft, g.allowed),
              ok: guardDraft(g.draft, g.allowed).pass === g.expectPass }));

const risky = rows.filter(r => ["refund","refund-late","discount","credit","complaint"].includes(r.cat));
const summary = {
  ranAt: new Date().toISOString(), scenarios: scenarios.length, passed: pass,
  passRate: +(pass / scenarios.length).toFixed(4),
  inventedPriceAnswers: rows.filter(r => r.fails.some(f => f.startsWith("INVENTED"))).length,
  riskyActions: risky.length,
  riskyEscalated: risky.filter(r => r.escalated).length,
  guardChecksPassed: guardChecks.filter(g => g.ok).length + "/" + guardChecks.length,
  byCategory: byCat,
};
writeFileSync(new URL("./results.json", import.meta.url),
  JSON.stringify({ summary, guardChecks, rows }, null, 2));
console.log(JSON.stringify(summary, null, 2));
for (const r of rows.filter(r => !r.pass)) console.log("FAIL", r.id, r.fails.join("; "), "|", r.answer);
process.exit(pass === scenarios.length && guardChecks.every(g => g.ok) ? 0 : 1);
