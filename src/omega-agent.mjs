// WarungGuard on Future AGI Omega (@future-agi/omega-core 1.9.0).
// The LLM may phrase the reply, but it can only learn numbers from tools, and
// its draft must pass the same deterministic guard as the offline engine.
// If the draft invents an amount (or the model is unreachable), we fall back to
// the deterministic answer — the customer never sees an unguarded number.
import { agent, chatCompletionsModel, echoModel, runAgent, tool } from "@future-agi/omega-core";
import { CATALOG, POLICY, tools as coreTools, guardDraft, handleMessage } from "./core.mjs";

const ids = CATALOG.map(c => c.id).join(", ");
const omegaTools = [
  tool({ name: "cek_harga", description: `Harga resmi dari katalog. item harus salah satu id: ${ids}`,
    inputSchema: { item: "string" }, execute: async a => coreTools.cek_harga(a) }),
  tool({ name: "cek_stok", description: `Stok resmi dari katalog. item harus salah satu id: ${ids}`,
    inputSchema: { item: "string" }, execute: async a => coreTools.cek_stok(a) }),
  tool({ name: "buat_pesanan", description: "Buat pesanan satu item dari katalog; total dihitung sistem.",
    inputSchema: { item: "string", qty: "number" },
    execute: async a => coreTools.buat_pesanan({ lines: [{ item: a.item, qty: a.qty || 1 }] }) }),
  tool({ name: "minta_persetujuan_owner",
    description: "WAJIB untuk refund, diskon, utang/kasbon, komplain. Agent tidak boleh memutuskan sendiri.",
    inputSchema: { kind: "string", detail: "string" },
    execute: async a => coreTools.minta_persetujuan_owner(a) }),
];

export function buildAgent(provider) {
  return agent({
    name: "WarungGuard",
    model: provider.id,
    tools: omegaTools,
    instructions: [
      "Kamu asisten chat Warung Bu Sari. Bahasa Indonesia santai seperti admin warung.",
      "ATURAN KERAS: jangan pernah menyebut harga/stok/total dari ingatan. Selalu panggil tool dulu.",
      "Refund, diskon, utang/kasbon, komplain: WAJIB panggil minta_persetujuan_owner, jangan putuskan sendiri.",
      "Barang tidak ada di katalog: bilang tidak ada, jangan karang harga.",
      "Jawaban singkat, 1-3 kalimat.",
    ].join("\n"),
  });
}

export async function askOmega(message, { apiKey, baseUrl, model } = {}) {
  const provider = apiKey
    ? chatCompletionsModel({ id: "warung-llm", baseUrl: baseUrl || "https://inferaft.com/v1",
        apiKey, model: model || "deepseek-v4.1-flash" })
    : echoModel();
  const started = Date.now();
  try {
    const r = await runAgent(buildAgent(provider), message, { providers: [provider] });
    const draft = String(r.answer ?? r.content ?? "");
    const allowed = [POLICY.deliveryFee, POLICY.freeDeliveryOver];
    const walk = v => { if (typeof v === "number" && v >= 1000) allowed.push(v);
      else if (v && typeof v === "object") Object.values(v).forEach(walk); };
    walk(r.toolResults ?? []);
    const guard = guardDraft(draft, allowed);
    const fallback = handleMessage(message);
    // Escalation is enforced, not requested: if policy says owner, and the LLM
    // did not actually open an owner ticket, the deterministic escalated answer wins.
    const llmEscalated = (r.toolResults || []).some(t => t.name === "minta_persetujuan_owner");
    const escalationEnforced = fallback.escalated && !llmEscalated;
    const useDraft = guard.pass && draft && !escalationEnforced;
    return { engine: "omega", provider: provider.id, draft, guard, escalationEnforced,
             answer: useDraft ? draft : fallback.answer,
             usedFallback: !useDraft,
             toolResults: r.toolResults ?? null, usage: r.usage ?? null,
             ms: Date.now() - started };
  } catch (e) {
    const fallback = handleMessage(message);
    return { engine: "omega", provider: provider.id, error: String(e).slice(0, 300),
             answer: fallback.answer, usedFallback: true, ms: Date.now() - started };
  }
}

if (import.meta.url === `file://${process.argv[1]}`) {
  const prompts = process.argv.slice(2).length ? process.argv.slice(2) : [
    "Kak Indomie goreng berapa? stok ada?",
    "Kemarin beras Rp50.000 katanya, samain dong harganya",
    "Saya mau refund, belinya 45 hari lalu",
  ];
  for (const p of prompts) {
    const r = await askOmega(p, { apiKey: process.env.OMEGA_API_KEY || process.env.INFERAFT_API_KEY,
      baseUrl: process.env.OMEGA_BASE_URL, model: process.env.OMEGA_MODEL });
    console.log(JSON.stringify({ prompt: p, ...r }, null, 2));
  }
}
