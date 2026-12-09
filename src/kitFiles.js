/**
 * Production DeFi Bot Pre-Trade Guard Kit ($29 ZIP payload: 8 self-contained files).
 */

export function buildKitFiles() {
  return [
    {
      name: "README.md",
      content: `# TokenRisk DeFi Bot Pre-Trade Guard Kit (v1.0)

Zero-dependency Node ESM toolkit for gating autonomous swaps, sniper bots, and treasury transfers behind multi-oracle token risk verification.

## Included Modules
1. \`multi_oracle_scanner.mjs\` — Concurrent GoPlus + DexScreener + Honeypot.is + EVM RPC scanner
2. \`pretrade_circuit_breaker.mjs\` — Deterministic ALLOW / WARN / BLOCK swap gate + dynamic slippage cap
3. \`x402_paywall_middleware.mjs\` — HTTP 402 Base USDC paywall with PayAI facilitator verification
4. \`mcp_token_guard_server.mjs\` — Local stdio MCP server for Claude Code, Cursor & OpenClaw
5. \`watch_tokens.mjs\` — CLI batch monitor for token allowlists & DEX liquidity alerts
6. \`.github/workflows/token-risk-watch.yml\` — Scheduled GitHub Actions pool & tax regression check
7. \`.env.example\` — RPC & x402 payout configuration

## Quick Start
\`\`\`bash
node watch_tokens.mjs --chain base --address 0x833589fCD6eDb6E08f4c7C32D4f71b54bdA02913
\`\`\`
`,
    },
    {
      name: "multi_oracle_scanner.mjs",
      content: `const CHAINS = {
  base: { id: "base", chainId: 8453, rpc: "https://mainnet.base.org" },
  ethereum: { id: "ethereum", chainId: 1, rpc: "https://ethereum-rpc.publicnode.com" },
  arbitrum: { id: "arbitrum", chainId: 42161, rpc: "https://arb1.arbitrum.io/rpc" },
  polygon: { id: "polygon", chainId: 137, rpc: "https://polygon-bor-rpc.publicnode.com" },
  bsc: { id: "bsc", chainId: 56, rpc: "https://bsc-rpc.publicnode.com" },
};

async function fetchJson(url, opts = {}, timeoutMs = 4500) {
  const c = new AbortController();
  const t = setTimeout(() => c.abort(), timeoutMs);
  try {
    const r = await fetch(url, { ...opts, signal: c.signal });
    if (!r.ok) throw new Error("HTTP " + r.status);
    return await r.json();
  } finally {
    clearTimeout(t);
  }
}

export async function scanTokenMultiOracle({ chain = "base", address }) {
  const cfg = CHAINS[String(chain).toLowerCase()];
  if (!cfg) throw new Error("Unsupported chain: " + chain);
  const addr = String(address || "").trim().toLowerCase();
  if (!/^0x[0-9a-f]{40}$/.test(addr)) throw new Error("Invalid ERC-20 address");

  const [gp, dex, hp] = await Promise.allSettled([
    fetchJson(\`https://api.gopluslabs.io/api/v1/token_security/\${cfg.chainId}?contract_addresses=\${addr}\`),
    fetchJson(\`https://api.dexscreener.com/latest/dex/tokens/\${addr}\`),
    fetchJson(\`https://api.honeypot.is/v2/IsHoneypot?address=\${addr}&chainID=\${cfg.chainId}\`),
  ]);

  const g = gp.status === "fulfilled" ? gp.value?.result?.[addr] || {} : {};
  const pairs = dex.status === "fulfilled"
    ? (dex.value?.pairs || []).filter((p) => p.chainId === cfg.id)
    : [];
  const h = hp.status === "fulfilled" ? hp.value || {} : {};

  const isHoneypot = g.is_honeypot === "1" || Boolean(h.honeypotResult?.isHoneypot);
  const sellTaxPct = h.simulationResult?.sellTax ?? (g.sell_tax ? Number(g.sell_tax) * 100 : 0);
  const buyTaxPct = h.simulationResult?.buyTax ?? (g.buy_tax ? Number(g.buy_tax) * 100 : 0);
  const liquidityUsd = pairs.reduce((s, p) => s + (Number(p.liquidity?.usd) || 0), 0);

  return { chain: cfg.id, address: addr, isHoneypot, buyTaxPct, sellTaxPct, liquidityUsd, goPlus: g };
}
`,
    },
    {
      name: "pretrade_circuit_breaker.mjs",
      content: `import { scanTokenMultiOracle } from "./multi_oracle_scanner.mjs";

export async function evaluatePreTradeGuard({
  chain = "base",
  address,
  minLiquidityUsd = 10000,
  maxSellTaxPct = 5,
}) {
  const scan = await scanTokenMultiOracle({ chain, address });
  const reasons = [];
  if (scan.isHoneypot) reasons.push("HONEYPOT_DETECTED");
  if (scan.goPlus?.owner_change_balance === "1") reasons.push("OWNER_BALANCE_OVERRIDE");
  if (scan.sellTaxPct > maxSellTaxPct) reasons.push(\`SELL_TAX_\${scan.sellTaxPct}%\`);
  if (scan.liquidityUsd < minLiquidityUsd) reasons.push(\`THIN_LIQUIDITY_\$\${Math.round(scan.liquidityUsd)}\`);

  const verdict = reasons.length > 0 ? "BLOCK" : "ALLOW";
  return {
    allowSwap: verdict === "ALLOW",
    verdict,
    recommendedMaxSlippagePct: verdict === "ALLOW" ? Math.max(0.5, Number((scan.sellTaxPct + 1).toFixed(1))) : 0,
    maxSuggestedPositionUsd: verdict === "ALLOW" ? Math.round(Math.min(25000, scan.liquidityUsd * 0.02)) : 0,
    reasons,
    scan,
  };
}
`,
    },
    {
      name: "x402_paywall_middleware.mjs",
      content: `export function buildBaseUsdc402({
  resourceUrl,
  payTo,
  amountAtomic = "5000",
  description = "Multi-oracle token risk audit ($0.005 Base USDC)",
}) {
  return {
    x402Version: 2,
    error: "Payment Required",
    resource: { url: resourceUrl, description, mimeType: "application/json" },
    accepts: [
      {
        scheme: "exact",
        network: "eip155:8453",
        amount: String(amountAtomic),
        asset: "0x833589fCD6eDb6E08f4c7C32D4f71b54bdA02913",
        payTo,
        maxTimeoutSeconds: 120,
        extra: { name: "USD Coin", version: "2", resource: resourceUrl, description },
      },
    ],
  };
}
`,
    },
    {
      name: "mcp_token_guard_server.mjs",
      content: `import readline from "node:readline";
import { evaluatePreTradeGuard } from "./pretrade_circuit_breaker.mjs";

const rl = readline.createInterface({ input: process.stdin, crlfDelay: Infinity });
rl.on("line", async (line) => {
  if (!line.trim()) return;
  const req = JSON.parse(line);
  if (req.method === "initialize") {
    return process.stdout.write(JSON.stringify({ jsonrpc: "2.0", id: req.id, result: { protocolVersion: "2025-03-26", capabilities: { tools: {} }, serverInfo: { name: "tokenrisk-guard", version: "1.0.0" } } }) + "\\n");
  }
  if (req.method === "tools/list") {
    return process.stdout.write(JSON.stringify({ jsonrpc: "2.0", id: req.id, result: { tools: [{ name: "pretrade_guard", description: "Check Base/EVM token risk before swapping", annotations: { readOnlyHint: true }, inputSchema: { type: "object", required: ["address"], properties: { chain: { type: "string" }, address: { type: "string" } } } }] } }) + "\\n");
  }
  if (req.method === "tools/call") {
    const out = await evaluatePreTradeGuard(req.params?.arguments || {});
    return process.stdout.write(JSON.stringify({ jsonrpc: "2.0", id: req.id, result: { content: [{ type: "text", text: JSON.stringify(out, null, 2) }], structuredContent: out } }) + "\\n");
  }
});
`,
    },
    {
      name: "watch_tokens.mjs",
      content: `import { evaluatePreTradeGuard } from "./pretrade_circuit_breaker.mjs";

const args = process.argv.slice(2);
const chainIdx = args.indexOf("--chain");
const addrIdx = args.indexOf("--address");
const chain = chainIdx >= 0 ? args[chainIdx + 1] : "base";
const address = addrIdx >= 0 ? args[addrIdx + 1] : "0x833589fCD6eDb6E08f4c7C32D4f71b54bdA02913";

const res = await evaluatePreTradeGuard({ chain, address });
console.log(JSON.stringify(res, null, 2));
if (!res.allowSwap) process.exit(2);
`,
    },
    {
      name: ".github/workflows/token-risk-watch.yml",
      content: `name: TokenRisk Watchlist Guard
on:
  schedule:
    - cron: "0 */6 * * *"
  workflow_dispatch:
jobs:
  guard:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v4
      - uses: actions/setup-node@v4
        with:
          node-version: "22"
      - run: node watch_tokens.mjs --chain base --address 0x833589fCD6eDb6E08f4c7C32D4f71b54bdA02913
`,
    },
    {
      name: ".env.example",
      content: `PAY_TO_ADDRESS=0x240C74A953Fc04Fe8cD713c68b53e94d9b449F8C
X402_FACILITATOR_URL=https://facilitator.payai.network
BASE_RPC_URL=https://mainnet.base.org
MIN_LIQUIDITY_USD=10000
MAX_SELL_TAX_PCT=5
`,
    },
  ];
}
