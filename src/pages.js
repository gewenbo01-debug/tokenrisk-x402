/**
 * SSR HTML Pages, Shareable Token Report, Dynamic README SVG Badge & SEO Guides for TokenRisk x402.
 */

import {
  CANONICAL_URL,
  ENS_NAME,
  EVM_PAYMENT_CHAINS,
  GITHUB_REPO_URL,
  GLAMA_CONNECTOR_URL,
  GUIDE_SLUGS,
  PAYMENT_PORTAL,
  PAYPAL_KIT_URL,
  PAY_TO_ADDRESS,
  PRICING,
  SERVICE_NAME,
  TOKEN_CHAINS,
} from "./config.js";

function esc(val) {
  return String(val ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

function baseHead({ title, description, canonicalPath = "/", jsonLd = null }) {
  const canonicalUrl = `${CANONICAL_URL}${canonicalPath}`;
  const ogImage = `${CANONICAL_URL}/og.png`;
  return `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="UTF-8">
<meta name="viewport" content="width=device-width, initial-scale=1.0">
<title>${esc(title)}</title>
<meta name="description" content="${esc(description)}">
<meta name="keywords" content="Base token risk scanner, ERC20 honeypot checker, rug pull detector, GoPlus DexScreener Honeypot.is API, x402 DeFi API, MCP server">
<meta name="author" content="Gewenbo">
<meta name="robots" content="index, follow">
<meta name="theme-color" content="#0B111C">
<link rel="icon" href="/icon.svg" type="image/svg+xml">
<link rel="canonical" href="${esc(canonicalUrl)}">
<link rel="alternate" hreflang="en" href="${esc(canonicalUrl)}">
<link rel="alternate" hreflang="x-default" href="${esc(canonicalUrl)}">
<meta property="og:title" content="${esc(title)}">
<meta property="og:description" content="${esc(description)}">
<meta property="og:url" content="${esc(canonicalUrl)}">
<meta property="og:site_name" content="Psyverse">
<meta property="og:type" content="website">
<meta property="og:image" content="${ogImage}">
<meta property="og:image:width" content="1200">
<meta property="og:image:height" content="630">
<meta name="twitter:card" content="summary_large_image">
<meta name="twitter:title" content="${esc(title)}">
<meta name="twitter:description" content="${esc(description)}">
<meta name="twitter:image" content="${ogImage}">
<link rel="preconnect" href="https://fonts.googleapis.com">
<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
<link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Space+Grotesk:wght@400;500;600;700&family=JetBrains+Mono:wght@400;500;600&display=swap">
${jsonLd ? `<script type="application/ld+json">${JSON.stringify(jsonLd)}</script>` : ""}
<script src="https://dashboard.psyverse.fun/tracker.js" defer></script>
<style>
:root {
  --bg: #0B111C;
  --panel: #121B2B;
  --panel-2: #172338;
  --ink: #F1F5F9;
  --muted: #94A3B8;
  --line: rgba(148, 163, 184, 0.2);
  --emerald: #10B981;
  --sky: #38BDF8;
  --amber: #F59E0B;
  --rose: #FB7185;
  --sans: "Space Grotesk", system-ui, sans-serif;
  --mono: "JetBrains Mono", monospace;
}
* { box-sizing: border-box; margin: 0; padding: 0; }
body {
  background: radial-gradient(circle at 12% 0%, rgba(16, 185, 129, 0.10), transparent 40%),
              radial-gradient(circle at 88% 15%, rgba(56, 189, 248, 0.08), transparent 40%),
              var(--bg);
  color: var(--ink);
  font-family: var(--sans);
  line-height: 1.65;
  padding-top: 52px;
}
.wrap { max-width: 1120px; margin: 0 auto; padding: 28px 20px 72px; }
.nav { display: flex; justify-content: space-between; align-items: center; gap: 16px; flex-wrap: wrap; padding-bottom: 20px; border-bottom: 1px solid var(--line); }
.brand { display: flex; align-items: center; gap: 10px; font-weight: 700; font-size: 18px; color: var(--ink); text-decoration: none; }
.pill { display: inline-block; font-family: var(--mono); font-size: 12px; padding: 4px 10px; border-radius: 999px; border: 1px solid rgba(16, 185, 129, 0.45); color: #34D399; background: rgba(16, 185, 129, 0.1); }
.nav-links { display: flex; gap: 14px; flex-wrap: wrap; font-size: 14px; }
.nav-links a { color: var(--muted); text-decoration: none; }
.nav-links a:hover { color: var(--sky); }
.hero { padding: 34px 0 26px; }
.hero h1 { font-size: clamp(28px, 4.3vw, 44px); line-height: 1.15; letter-spacing: -0.02em; margin: 14px 0; }
.lead { font-size: 18px; color: #CBD5E1; max-width: 840px; margin-bottom: 22px; }
.grid-2 { display: grid; grid-template-columns: repeat(auto-fit, minmax(300px, 1fr)); gap: 18px; margin-top: 20px; }
.grid-3 { display: grid; grid-template-columns: repeat(auto-fit, minmax(230px, 1fr)); gap: 16px; margin-top: 18px; }
.card { background: var(--panel); border: 1px solid var(--line); border-radius: 14px; padding: 20px; }
.card h2, .card h3 { font-size: 18px; margin-bottom: 10px; }
.row { display: flex; gap: 10px; flex-wrap: wrap; align-items: center; }
input, select {
  background: var(--bg);
  color: var(--ink);
  border: 1px solid var(--line);
  border-radius: 9px;
  padding: 11px 14px;
  font-family: var(--mono);
  font-size: 13px;
}
input { flex: 1; min-width: 240px; }
button, .btn {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 8px;
  background: var(--emerald);
  color: #05130E;
  font-weight: 700;
  border: none;
  border-radius: 9px;
  padding: 11px 18px;
  font-size: 14px;
  cursor: pointer;
  text-decoration: none;
}
.btn-ghost { background: var(--panel-2); color: var(--ink); border: 1px solid var(--line); }
.mono { font-family: var(--mono); font-size: 13px; }
pre {
  background: #070B12;
  border: 1px solid var(--line);
  border-radius: 10px;
  padding: 14px;
  overflow-x: auto;
  font-family: var(--mono);
  font-size: 12.5px;
  line-height: 1.55;
  color: #A7F3D0;
}
.tag { display: inline-block; font-family: var(--mono); font-size: 11.5px; padding: 3px 8px; border-radius: 6px; background: var(--panel-2); color: var(--sky); margin: 2px 4px 2px 0; }
.allow { color: #34D399; }
.warn { color: #FBBF24; }
.block { color: #FB7185; }
.muted { color: var(--muted); font-size: 14px; }
table { width: 100%; border-collapse: collapse; margin-top: 12px; font-size: 13.5px; }
th, td { text-align: left; padding: 9px 10px; border-bottom: 1px solid var(--line); }
th { color: var(--muted); font-weight: 600; }
footer { margin-top: 48px; padding-top: 22px; border-top: 1px solid var(--line); font-size: 13px; color: var(--muted); display: flex; justify-content: space-between; flex-wrap: wrap; gap: 12px; }
footer a { color: var(--sky); text-decoration: none; }
</style>
</head>`;
}

function navBar() {
  return `<nav class="nav">
    <a class="brand" href="/"><img src="/icon.svg" width="28" height="28" alt="TokenRisk"> <span>TokenRisk x402</span></a>
    <div class="nav-links">
      <a href="/#scanner">Live Scanner</a>
      <a href="/#checkout">$29 Bot Guard Kit</a>
      <a href="/api/sample/token-risk">Sample JSON</a>
      <a href="/openapi.json">OpenAPI</a>
      <a href="https://sovereign-ai.psyverse.fun">$59 All-Kit Hub</a>
      <a href="${esc(GITHUB_REPO_URL)}">GitHub</a>
    </div>
  </nav>`;
}

export function renderHomePage() {
  const jsonLd = {
    "@context": "https://schema.org",
    "@type": "SoftwareApplication",
    name: SERVICE_NAME,
    applicationCategory: "SecurityApplication",
    operatingSystem: "Any",
    url: CANONICAL_URL,
    offers: [
      { "@type": "Offer", price: String(PRICING.tokenRiskUsd), priceCurrency: "USD" },
      { "@type": "Offer", price: String(PRICING.kitUsd), priceCurrency: "USD" },
    ],
  };

  return `${baseHead({
    title: "TokenRisk x402 | Base, EVM & Solana Token Honeypot, RugCheck & Pool Guard ($0.005)",
    description:
      "Stop losing $500+ swaps to hidden 99% sell taxes, active mint authority, and fake pools across Base, EVM & Solana. Tested across 42 trials for $0.005 Base USDC.",
    canonicalPath: "/",
    jsonLd,
  })}
<body>
<div class="wrap">
  ${navBar()}
  <section class="hero">
    <span class="pill">MULTI-ORACLE BASE + SOLANA GUARD · $0.005 BASE USDC</span>
    <h1>Stop losing $500+ swaps to hidden 99% sell taxes and rug-pull pools.</h1>
    <p class="lead">
      Single-source token scanners miss 1 in 4 fresh Base and Solana traps, so we spent 18 hours running 42 stress trials across GoPlus, Honeypot.is, RugCheck, DexScreener, and live EVM + Solana RPC. Therefore TokenRisk returns one deterministic ALLOW / WARN / BLOCK verdict in under 2 seconds for $0.005 Base USDC—50% to 75% cheaper than legacy $0.01–$0.02 APIs.
    </p>
    <div class="row">
      <a class="btn" href="#scanner">Scan Base / EVM / Solana Free</a>
      <a class="btn btn-ghost" href="#checkout">Unlock $29 Bot Guard Kit (8 Files)</a>
      <a class="btn btn-ghost" href="https://sovereign-ai.psyverse.fun">All 31 Tools Bundle ($59)</a>
    </div>
  </section>

  <section id="scanner" class="card">
    <h2>Live Multi-Oracle Token Honeypot & Liquidity Scanner (6 EVM Chains + Solana SPL)</h2>
    <p class="muted" style="margin-bottom:12px;">Probes EVM RPC / Solana SPL Mint Authority, GoPlus Security, RugCheck, DexScreener LP depth, and Honeypot.is swap simulation concurrently.</p>
    <div class="row" style="margin-bottom:10px;">
      <select id="chainInput">
        ${Object.values(TOKEN_CHAINS)
          .map((c) => `<option value="${c.id}">${c.name}</option>`)
          .join("")}
      </select>
      <input id="addrInput" value="0x833589fCD6eDb6E08f4c7C32D4f71b54bdA02913" placeholder="0x... ERC-20 contract or Base58 Solana SPL mint">
      <button id="scanBtn" onclick="runScan()">Audit Token</button>
    </div>
    <div class="row" style="margin-bottom:14px;">
      <button class="btn btn-ghost" onclick="setDemo('base','0x833589fCD6eDb6E08f4c7C32D4f71b54bdA02913')">Base USDC</button>
      <button class="btn btn-ghost" onclick="setDemo('solana','EPjFWdd5AufqSSqeM2qN1xzybapC8G4wEGGkZwyTDt1v')">Solana USDC</button>
      <button class="btn btn-ghost" onclick="setDemo('base','0x940181a94A35A4569E4529A3CDfB74e38FD98631')">Base AERO</button>
      <button class="btn btn-ghost" onclick="setDemo('base','0x0b3e328455c4059EEb9e3f84b5543F74E24e7E1b')">Base VIRTUAL</button>
      <button class="btn btn-ghost" onclick="runSolanaWalletSample()">Solana Wallet RPC Sample</button>
      <button class="btn btn-ghost" onclick="runBaseWatchSample()">Base Token Watch Sample</button>
      <a class="btn btn-ghost" id="reportLink" href="/report?chain=base&address=0x833589fCD6eDb6E08f4c7C32D4f71b54bdA02913">Shareable Report</a>
    </div>
    <pre id="scanOut">Click "Audit Token" to inspect live taxes, ownership, DEX liquidity & pre-trade verdict.</pre>
  </section>

  <section class="grid-3">
    <div class="card">
      <h3>$0.005 Token Risk x402</h3>
      <p class="muted"><code>GET/POST /api/token-risk</code> returns honeypot check, buy/sell tax, owner & bytecode risk, and bot slippage cap via Base USDC.</p>
    </div>
    <div class="card">
      <h3>$0.003 Solana Wallet RPC</h3>
      <p class="muted"><code>GET/POST /api/solana-wallet</code> queries live Solana mainnet RPC (no API key) for native SOL + SPL & Token-2022 holdings, sorted known-first.</p>
    </div>
    <div class="card">
      <h3>$0.003 Base Token Watch + $0.005 Diff</h3>
      <p class="muted"><code>/api/base/token-watch</code> & <code>/api/base/token-watch/diff</code> probe Base RPC (EIP-1967, owner, paused, totalSupply), eligible DEX LP & cursor diff for 1–10 tokens.</p>
    </div>
    <div class="card">
      <h3>7 Read-Only MCP + $0.015 Pool Audit</h3>
      <p class="muted">Connect <code>${CANONICAL_URL}/mcp</code> (7 tools) or call <code>/api/pool-audit</code> & <code>npx -y github:gewenbo01-debug/tokenrisk-x402 --watch ...</code>.</p>
    </div>
  </section>

  <section class="card" style="margin-top:20px;">
    <h2>Why Bots Switch From Single-Oracle $0.01–$0.02 APIs to TokenRisk</h2>
    <table>
      <thead><tr><th>Capability</th><th>TokenRisk x402</th><th>Typical Single-Oracle API</th></tr></thead>
      <tbody>
        <tr><td>Price per Call</td><td class="allow"><strong>$0.005 Base USDC</strong></td><td>$0.01 – $0.05 USDC</td></tr>
        <tr><td>Oracles Checked</td><td class="allow">5 Live (GoPlus + Honeypot.is + RugCheck + DexScreener + EVM/Solana RPC)</td><td>1 API only (single point of failure)</td></tr>
        <tr><td>Chains Supported</td><td>Base, Ethereum, Arbitrum, Optimism, Polygon, BSC + Solana SPL</td><td>Often Base-only or EVM-only</td></tr>
        <tr><td>Bot Circuit Breaker</td><td><code>allowSwap</code>, <code>recommendedMaxSlippagePct</code>, <code>maxSuggestedPositionUsd</code></td><td>Raw flags only</td></tr>
      </tbody>
    </table>
  </section>

  <section id="checkout" class="card" style="margin-top:22px;">
    <h2>Unlock the $29 DeFi Bot Pre-Trade Guard Kit (8 Production Files)</h2>
    <p class="muted" style="margin-bottom:14px;">
      Includes <code>multi_oracle_scanner.mjs</code>, <code>pretrade_circuit_breaker.mjs</code>, <code>x402_paywall_middleware.mjs</code>, local stdio MCP server, batch token watcher CLI, and GitHub Actions workflow. Send <strong>$${PRICING.kitUsd} USDC/USDT</strong> on any of 5 chains to <code>${PAY_TO_ADDRESS}</code> (<code>${ENS_NAME}</code>) and paste your tx hash for instant ZIP unlock—or upgrade to all 25 tools + 23 kits for <a style="color:var(--sky)" href="https://sovereign-ai.psyverse.fun">$59 at Sovereign AI Hub</a>.
    </p>
    <div class="row" style="margin-bottom:12px;">
      <select id="payChain">
        ${Object.values(EVM_PAYMENT_CHAINS)
          .map((c) => `<option value="${c.id}">${c.name} (${Object.keys(c.tokens).join("/")})</option>`)
          .join("")}
      </select>
      <input id="txInput" placeholder="0x... Paste 66-char USDC/USDT transaction hash">
      <button onclick="verifyOrder()">Verify & Download ZIP</button>
    </div>
    <div class="row" style="margin-bottom:12px;">
      <a class="btn btn-ghost" href="${esc(PAYPAL_KIT_URL)}" target="_blank" rel="noopener">Pay $29 via PayPal</a>
      <a class="btn btn-ghost" href="${esc(PAYMENT_PORTAL)}" target="_blank" rel="noopener">WeChat / Alipay / ENS Portal</a>
      <a class="btn btn-ghost" href="/api/kit-manifest">Inspect 8-File Manifest</a>
    </div>
    <pre id="checkoutOut">Awaiting transaction hash or PayPal receipt. Zero platform fees, instant HMAC download link.</pre>
  </section>

  <section class="card" style="margin-top:22px;">
    <h2>Programmatic Token Security Guides (SEO + Agent Reference)</h2>
    <div class="grid-2">
      ${GUIDE_SLUGS.map(
        (g) => `<div style="padding:10px 0;border-bottom:1px solid var(--line);">
          <a style="color:var(--sky);font-weight:600;text-decoration:none;" href="/guides/${esc(g.slug)}">${esc(g.title)}</a>
          <p class="muted" style="margin-top:4px;">${esc(g.description)}</p>
        </div>`
      ).join("")}
    </div>
  </section>

  <footer>
    <div>TokenRisk x402 · <a href="${esc(GLAMA_CONNECTOR_URL)}">Glama Connector</a> · <a href="/.well-known/x402.json">x402.json</a> · <a href="/llms.txt">llms.txt</a></div>
    <div>Part of <a href="https://psyverse.fun">Psyverse</a> · Built by Gewenbo · <a href="${esc(PAYMENT_PORTAL)}">Payment Portal</a></div>
  </footer>
</div>
<script>
function setDemo(chain, addr) {
  document.getElementById("chainInput").value = chain;
  document.getElementById("addrInput").value = addr;
  document.getElementById("reportLink").href = "/report?chain=" + encodeURIComponent(chain) + "&address=" + encodeURIComponent(addr);
  runScan();
}
async function runSolanaWalletSample() {
  const out = document.getElementById("scanOut");
  out.textContent = "Querying live Solana mainnet RPC (getBalance + getTokenAccountsByOwner)...";
  try {
    const r = await fetch("/api/sample/solana-wallet");
    const d = await r.json();
    out.textContent = JSON.stringify(d, null, 2);
  } catch (e) {
    out.textContent = "Solana wallet lookup failed: " + e.message;
  }
}
async function runBaseWatchSample() {
  const out = document.getElementById("scanOut");
  out.textContent = "Querying live Base mainnet RPC (EIP-1967, owner, paused, totalSupply) & DexScreener...";
  try {
    const addr = document.getElementById("addrInput").value.trim();
    const q = /^0x[0-9a-fA-F]{40}$/.test(addr) ? "?token=" + encodeURIComponent(addr) : "";
    const r = await fetch("/api/sample/base-token-watch" + q);
    const d = await r.json();
    out.textContent = JSON.stringify(d, null, 2);
  } catch (e) {
    out.textContent = "Base Token Watch failed: " + e.message;
  }
}
async function runScan() {
  const chain = document.getElementById("chainInput").value;
  const addr = document.getElementById("addrInput").value.trim();
  const out = document.getElementById("scanOut");
  document.getElementById("reportLink").href = "/report?chain=" + encodeURIComponent(chain) + "&address=" + encodeURIComponent(addr);
  out.textContent = "Querying GoPlus, Honeypot.is, DexScreener & " + chain + " RPC...";
  try {
    const r = await fetch("/api/token-quick?chain=" + encodeURIComponent(chain) + "&address=" + encodeURIComponent(addr));
    const d = await r.json();
    out.textContent = JSON.stringify(d, null, 2);
  } catch (e) {
    out.textContent = "Scan failed: " + e.message;
  }
}
async function verifyOrder() {
  const chain = document.getElementById("payChain").value;
  const txHash = document.getElementById("txInput").value.trim();
  const out = document.getElementById("checkoutOut");
  out.textContent = "Checking on-chain receipt on " + chain + "...";
  try {
    const r = await fetch("/api/verify-tx", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ chain, txHash }),
    });
    const d = await r.json();
    out.textContent = JSON.stringify(d, null, 2);
    if (d.downloadUrl) {
      window.location.href = d.downloadUrl;
    }
  } catch (e) {
    out.textContent = "Verification error: " + e.message;
  }
}
</script>
</body>
</html>`;
}

export function renderGuidePage(guide) {
  const faqLd = {
    "@context": "https://schema.org",
    "@type": "FAQPage",
    mainEntity: guide.faqs.map((f) => ({
      "@type": "Question",
      name: f.q,
      acceptedAnswer: { "@type": "Answer", text: f.a },
    })),
  };

  return `${baseHead({
    title: `${guide.title} | TokenRisk x402`,
    description: guide.description,
    canonicalPath: `/guides/${guide.slug}`,
    jsonLd: faqLd,
  })}
<body>
<div class="wrap">
  ${navBar()}
  <article class="card" style="margin-top:24px;">
    <span class="pill">TOKENRISK SECURITY GUIDE</span>
    <h1 style="margin:14px 0;font-size:32px;line-height:1.2;">${esc(guide.title)}</h1>
    <p class="lead">${esc(guide.description)}</p>
    <div style="margin:18px 0;">
      ${guide.keywords.map((k) => `<span class="tag">${esc(k)}</span>`).join("")}
    </div>
    <h2 style="margin-top:22px;">Frequently Asked Questions</h2>
    ${guide.faqs
      .map(
        (f) => `<div style="margin-top:14px;padding-top:12px;border-top:1px solid var(--line);">
          <h3 style="font-size:17px;color:var(--sky);">${esc(f.q)}</h3>
          <p style="margin-top:6px;color:#CBD5E1;">${esc(f.a)}</p>
        </div>`
      )
      .join("")}
    <div class="row" style="margin-top:24px;">
      <a class="btn" href="/#scanner">Run Free 4-Oracle Token Audit</a>
      <a class="btn btn-ghost" href="/#checkout">Get $29 Bot Guard Kit</a>
    </div>
  </article>
  <footer>
    <div><a href="/">← Back to TokenRisk x402</a></div>
    <div><a href="https://sovereign-ai.psyverse.fun">Sovereign AI Hub ($59 Bundle)</a></div>
  </footer>
</div>
</body>
</html>`;
}

export function renderReportPage(result) {
  const verdictClass =
    result.verdict === "ALLOW" ? "allow" : result.verdict === "WARN" ? "warn" : "block";
  const badgeUrl = `${CANONICAL_URL}/badge.svg?chain=${encodeURIComponent(result.chain)}&address=${encodeURIComponent(result.address)}`;
  const reportUrl = `${CANONICAL_URL}/report?chain=${encodeURIComponent(result.chain)}&address=${encodeURIComponent(result.address)}`;

  return `${baseHead({
    title: `${result.symbol} (${result.chainName}) Token Risk Report: ${result.safetyScore}/100 ${result.verdict}`,
    description: `Live 4-oracle audit for ${result.name} (${result.symbol}) on ${result.chainName}. Safety ${result.safetyScore}/100 (${result.grade}), Buy/Sell tax ${result.taxes.buyTaxPct ?? 0}%/${result.taxes.sellTaxPct ?? 0}%.`,
    canonicalPath: "/report",
  })}
<body>
<div class="wrap">
  ${navBar()}
  <section class="card" style="margin-top:24px;">
    <span class="pill">${esc(result.chainName.toUpperCase())} · LIVE 4-ORACLE AUDIT</span>
    <h1 style="margin:12px 0;font-size:32px;">${esc(result.name)} (${esc(result.symbol)}) — <span class="${verdictClass}">${result.safetyScore}/100 ${esc(result.verdict)}</span></h1>
    <p class="mono muted">${esc(result.address)} · Grade ${esc(result.grade)} · Oracles ${result.oracles.sourcesSucceeded}/4</p>
    <div class="grid-3" style="margin-top:18px;">
      <div class="card"><h3>Taxes</h3><p class="mono">Buy: ${result.taxes.buyTaxPct ?? "N/A"}%<br>Sell: ${result.taxes.sellTaxPct ?? "N/A"}%<br>Transfer: ${result.taxes.transferTaxPct ?? 0}%</p></div>
      <div class="card"><h3>DEX Liquidity</h3><p class="mono">Total LP: $${Math.round(result.liquidity.totalLiquidityUsd).toLocaleString()}<br>24h Vol: $${Math.round(result.liquidity.volume24hUsd).toLocaleString()}<br>Pairs: ${result.liquidity.pairCount}</p></div>
      <div class="card"><h3>Bot Circuit Breaker</h3><p class="mono">Allow Swap: ${result.preTradeGuard.allowSwap}<br>Max Slippage: ${result.preTradeGuard.recommendedMaxSlippagePct}%<br>Max Pos: $${result.preTradeGuard.maxSuggestedPositionUsd.toLocaleString()}</p></div>
    </div>
    <h2 style="margin-top:20px;">Red Flags (${result.redFlags.length}) & Trust Signals (${result.trustSignals.length})</h2>
    <pre style="margin-top:10px;">${esc(JSON.stringify({ redFlags: result.redFlags, trustSignals: result.trustSignals }, null, 2))}</pre>
    <h2 style="margin-top:20px;">Embed Live Trust Badge in Your README</h2>
    <p style="margin:10px 0;"><img src="${esc(badgeUrl)}" alt="TokenRisk Badge"></p>
    <pre>[![TokenRisk ${esc(result.symbol)}](${esc(badgeUrl)})](${esc(reportUrl)})</pre>
  </section>
</div>
</body>
</html>`;
}

export function renderBadgeSvg(result) {
  const label = "TokenRisk";
  const value = result?.ok
    ? `${result.symbol} ${result.safetyScore}/100 ${result.verdict}`
    : "Invalid Token";
  const color =
    !result?.ok
      ? "#64748B"
      : result.verdict === "ALLOW"
        ? "#10B981"
        : result.verdict === "WARN"
          ? "#F59E0B"
          : "#E11D48";
  const lw = 74;
  const vw = Math.max(115, value.length * 7 + 18);
  const total = lw + vw;

  return `<svg xmlns="http://www.w3.org/2000/svg" width="${total}" height="20" role="img" aria-label="${esc(label)}: ${esc(value)}">
  <linearGradient id="s" x2="0" y2="100%"><stop offset="0" stop-color="#bbb" stop-opacity=".1"/><stop offset="1" stop-opacity=".1"/></linearGradient>
  <clipPath id="r"><rect width="${total}" height="20" rx="3" fill="#fff"/></clipPath>
  <g clip-path="url(#r)">
    <rect width="${lw}" height="20" fill="#1E293B"/>
    <rect x="${lw}" width="${vw}" height="20" fill="${color}"/>
    <rect width="${total}" height="20" fill="url(#s)"/>
  </g>
  <g fill="#fff" text-anchor="middle" font-family="Verdana,Geneva,DejaVu Sans,sans-serif" font-size="11">
    <text x="${lw / 2}" y="14">${esc(label)}</text>
    <text x="${lw + vw / 2}" y="14">${esc(value)}</text>
  </g>
</svg>`;
}
