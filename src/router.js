/**
 * Unified HTTP Router for TokenRisk x402 (Vercel Serverless + Node HTTP).
 * Supports GET, HEAD, POST, OPTIONS cleanly. Paid endpoints enforce 402-first + pre-settlement validation.
 */

import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { CANONICAL_URL, GUIDE_SLUGS, PRICING, SERVICE_ID, SERVICE_VERSION } from "./config.js";
import {
  buildAgentCard,
  buildLlmsTxt,
  buildMcpDiscovery,
  buildOpenApiSpec,
  buildRobotsTxt,
  buildSitemapXml,
  buildX402Discovery,
} from "./discovery.js";
import { handleMcpRequest } from "./mcp.js";
import { renderBadgeSvg, renderGuidePage, renderHomePage, renderReportPage } from "./pages.js";
import {
  DEFAULT_WATCH_DIFF_TOKENS,
  DEFAULT_WATCH_TOKEN,
  diffBaseTokenWatch,
  inspectBaseTokenWatch,
  normalizeBaseWatchDiffInput,
  normalizeBaseWatchInput,
} from "./baseWatch.js";
import { analyzeTokenRisk, normalizeTokenInput } from "./riskEngine.js";
import { fetchSolanaWalletBalances, normalizeSolanaWalletInput } from "./solanaWallet.js";
import { buildZipBuffer, getKitManifest, verifyOnChainStablecoinOrder, verifyOrderToken } from "./txVerifier.js";
import { buildPaymentRequiredBody, encodeBase64Json, extractPaymentHeader, verifyAndSettleX402 } from "./x402.js";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ICON_PATH = path.resolve(__dirname, "../public/icon.svg");
const OG_IMAGE_PATH = path.resolve(__dirname, "../public/og.png");

const DEFAULT_SAMPLE_ADDRESS = "0x833589fCD6eDb6E08f4c7C32D4f71b54bdA02913";
const DEFAULT_SAMPLE_SOLANA_WALLET = "vines1vzrYbzLMRdu58ou5XTby4qAqVRLmqo36NKPTg";

function corsHeaders(extra = {}) {
  return {
    "Access-Control-Allow-Origin": "*",
    "Access-Control-Allow-Methods": "GET, HEAD, POST, OPTIONS",
    "Access-Control-Allow-Headers": "Content-Type, PAYMENT-SIGNATURE, X-PAYMENT, Authorization, Mcp-Session-Id",
    "Access-Control-Expose-Headers": "PAYMENT-REQUIRED, PAYMENT-RESPONSE, X-PAYMENT-RESPONSE",
    ...extra,
  };
}

function sendJson(res, status, data, extraHeaders = {}, isHead = false) {
  res.writeHead(status, corsHeaders({ "Content-Type": "application/json; charset=utf-8", ...extraHeaders }));
  res.end(isHead ? undefined : JSON.stringify(data, null, 2));
}

function sendText(res, status, text, contentType = "text/plain; charset=utf-8", isHead = false) {
  res.writeHead(status, corsHeaders({ "Content-Type": contentType }));
  res.end(isHead ? undefined : text);
}

async function readJsonBody(req) {
  if (req.body && typeof req.body === "object") return req.body;
  const chunks = [];
  for await (const chunk of req) chunks.push(chunk);
  const raw = Buffer.concat(chunks).toString("utf8").trim();
  if (!raw) return {};
  return JSON.parse(raw);
}

function getBaseUrl(req) {
  const host = req.headers["x-forwarded-host"] || req.headers.host;
  if (!host) return CANONICAL_URL;
  const proto =
    req.headers["x-forwarded-proto"] ||
    (String(host).startsWith("127.0.0.1") || String(host).startsWith("localhost") ? "http" : "https");
  return `${proto}://${host}`;
}

async function handlePaidX402Route({
  req,
  res,
  isHead,
  fetchFn,
  baseUrl,
  pathname,
  amountAtomic,
  description,
  validateFn,
  invalidReason,
  executeFn,
  formatOutputFn,
}) {
  const resourceUrl = `${baseUrl}${pathname}`;
  const payment = extractPaymentHeader(req.headers);
  if (!payment) {
    const challenge = buildPaymentRequiredBody({
      amountAtomic,
      resourceUrl,
      description,
      routePath: pathname,
    });
    return sendJson(res, 402, challenge, { "PAYMENT-REQUIRED": encodeBase64Json(challenge) }, isHead);
  }

  const settle = await verifyAndSettleX402({
    headers: req.headers,
    amountAtomic,
    resourceUrl,
    description,
    fetchFn,
    preVerifyFn: async () => {
      const check = validateFn();
      if (!check.ok) {
        return { ok: false, statusCode: 400, reason: invalidReason, detail: check.error };
      }
      return { ok: true };
    },
  });

  if (!settle.ok) {
    if (settle.statusCode === 400) {
      return sendJson(res, 400, { error: settle.reason, detail: settle.detail });
    }
    const challenge = buildPaymentRequiredBody({
      amountAtomic,
      resourceUrl,
      description,
      routePath: pathname,
    });
    return sendJson(
      res,
      402,
      { ...challenge, settlementError: settle.reason, detail: settle.detail },
      { "PAYMENT-REQUIRED": encodeBase64Json(challenge) }
    );
  }

  const result = await executeFn();
  if (!result.ok) {
    return sendJson(res, 400, { error: "execution_failed", detail: result.error });
  }

  const payResp = encodeBase64Json({
    success: true,
    transaction: settle.txHash,
    network: "eip155:8453",
    payer: settle.payer,
  });

  return sendJson(res, 200, formatOutputFn(result, settle), {
    "PAYMENT-RESPONSE": payResp,
    "X-PAYMENT-RESPONSE": payResp,
  });
}

export async function routeRequest(req, res, deps = {}) {
  const rawMethod = String(req.method || "GET").toUpperCase();
  if (rawMethod === "OPTIONS") {
    res.writeHead(204, corsHeaders());
    return res.end();
  }
  const isHead = rawMethod === "HEAD";
  const method = isHead ? "GET" : rawMethod;

  const fetchFn = deps.fetchFn || fetch;
  const baseUrl = getBaseUrl(req);
  const urlObj = new URL(req.url || "/", baseUrl);
  const pathname = urlObj.pathname;
  const query = Object.fromEntries(urlObj.searchParams.entries());

  if ((pathname === "/icon.svg" || pathname === "/favicon.ico") && method === "GET") {
    return sendText(res, 200, fs.readFileSync(ICON_PATH, "utf8"), "image/svg+xml; charset=utf-8", isHead);
  }

  if (pathname === "/og.png" && method === "GET" && fs.existsSync(OG_IMAGE_PATH)) {
    res.writeHead(200, corsHeaders({ "Content-Type": "image/png" }));
    return res.end(isHead ? undefined : fs.readFileSync(OG_IMAGE_PATH));
  }

  if (pathname === "/api/health" && method === "GET") {
    return sendJson(res, 200, { ok: true, service: SERVICE_ID, version: SERVICE_VERSION }, {}, isHead);
  }

  if ((pathname === "/.well-known/x402.json" || pathname === "/.well-known/x402" || pathname === "/api/x402/catalog") && method === "GET") {
    return sendJson(res, 200, buildX402Discovery(baseUrl), {}, isHead);
  }

  if (pathname === "/.well-known/mcp.json" && method === "GET") {
    return sendJson(res, 200, buildMcpDiscovery(baseUrl), {}, isHead);
  }

  if ((pathname === "/.well-known/agent-card.json" || pathname === "/.well-known/agent.json") && method === "GET") {
    return sendJson(res, 200, buildAgentCard(baseUrl), {}, isHead);
  }

  if (pathname === "/openapi.json" && method === "GET") {
    return sendJson(res, 200, buildOpenApiSpec(baseUrl), {}, isHead);
  }

  if (pathname === "/llms.txt" && method === "GET") {
    return sendText(res, 200, buildLlmsTxt(baseUrl), "text/plain; charset=utf-8", isHead);
  }

  if (pathname === "/robots.txt" && method === "GET") {
    return sendText(res, 200, buildRobotsTxt(baseUrl), "text/plain; charset=utf-8", isHead);
  }

  if (pathname === "/sitemap.xml" && method === "GET") {
    return sendText(res, 200, buildSitemapXml(baseUrl), "application/xml; charset=utf-8", isHead);
  }

  if (pathname === "/api/kit-manifest" && method === "GET") {
    return sendJson(res, 200, getKitManifest(), {}, isHead);
  }

  if (pathname === "/api/sample/token-risk" && method === "GET") {
    const chain = query.chain || "";
    const address = query.address || DEFAULT_SAMPLE_ADDRESS;
    const result = await analyzeTokenRisk({ chain, address }, { fetchFn });
    return sendJson(res, result.ok ? 200 : 400, { sample: true, ...result }, {}, isHead);
  }

  if (pathname === "/api/sample/solana-wallet" && method === "GET") {
    const wallet = query.wallet || DEFAULT_SAMPLE_SOLANA_WALLET;
    const result = await fetchSolanaWalletBalances({ wallet, includeZero: query.includeZero }, { fetchFn });
    return sendJson(res, result.ok ? 200 : 400, { sample: true, ...result }, {}, isHead);
  }

  if (pathname === "/api/sample/base-token-watch" && method === "GET") {
    const result = await inspectBaseTokenWatch({ token: query.token || query.address || DEFAULT_WATCH_TOKEN }, { fetchFn });
    return sendJson(res, result.ok ? 200 : 400, { sample: true, ...result }, {}, isHead);
  }

  if (pathname === "/api/sample/base-token-watch-diff" && method === "GET") {
    const result = await diffBaseTokenWatch(
      { tokens: query.tokens || DEFAULT_WATCH_DIFF_TOKENS, cursor: query.cursor },
      { fetchFn }
    );
    return sendJson(res, result.ok ? 200 : 400, { sample: true, ...result }, {}, isHead);
  }

  if (pathname === "/api/token-quick" && method === "GET") {
    const chain = query.chain || "";
    const address = query.address || DEFAULT_SAMPLE_ADDRESS;
    const result = await analyzeTokenRisk({ chain, address }, { fetchFn });
    if (!result.ok) {
      return sendJson(res, 400, { ok: false, error: result.error }, {}, isHead);
    }
    return sendJson(
      res,
      200,
      {
        ok: true,
        chain: result.chain,
        chainName: result.chainName,
        address: result.address,
        name: result.name,
        symbol: result.symbol,
        safetyScore: result.safetyScore,
        grade: result.grade,
        verdict: result.verdict,
        taxes: result.taxes,
        totalLiquidityUsd: result.liquidity.totalLiquidityUsd,
        volume24hUsd: result.liquidity.volume24hUsd,
        redFlags: result.redFlags.slice(0, 4),
        trustSignals: result.trustSignals.slice(0, 4),
        oracles: result.oracles,
        reportUrl: `${baseUrl}/report?chain=${encodeURIComponent(result.chain)}&address=${encodeURIComponent(result.address)}`,
        badgeUrl: `${baseUrl}/badge.svg?chain=${encodeURIComponent(result.chain)}&address=${encodeURIComponent(result.address)}`,
      },
      {},
      isHead
    );
  }

  if (pathname === "/badge.svg" && method === "GET") {
    const result = await analyzeTokenRisk(
      { chain: query.chain || "", address: query.address || DEFAULT_SAMPLE_ADDRESS },
      { fetchFn }
    );
    return sendText(res, 200, renderBadgeSvg(result), "image/svg+xml; charset=utf-8", isHead);
  }

  if ((pathname === "/report" || pathname.startsWith("/report/")) && method === "GET") {
    const result = await analyzeTokenRisk(
      { chain: query.chain || "", address: query.address || DEFAULT_SAMPLE_ADDRESS },
      { fetchFn }
    );
    if (!result.ok) {
      return sendJson(res, 400, { ok: false, error: result.error }, {}, isHead);
    }
    return sendText(res, 200, renderReportPage(result), "text/html; charset=utf-8", isHead);
  }

  if (pathname.startsWith("/guides/") && method === "GET") {
    const slug = pathname.replace("/guides/", "").replace(/\/$/, "");
    const guide = GUIDE_SLUGS.find((g) => g.slug === slug);
    if (!guide) {
      return sendJson(res, 404, { error: "guide_not_found" }, {}, isHead);
    }
    return sendText(res, 200, renderGuidePage(guide), "text/html; charset=utf-8", isHead);
  }

  if (pathname === "/api/solana-wallet" && (method === "GET" || method === "POST")) {
    let bodyObj = {};
    if (method === "POST") {
      try {
        bodyObj = await readJsonBody(req);
      } catch {
        // Defer invalid body check until after 402 challenge if unpaid
      }
    }
    const params = {
      wallet: query.wallet || query.address || query.owner || bodyObj.wallet || bodyObj.address || bodyObj.owner || "",
      includeZero: query.includeZero ?? query.include_zero ?? bodyObj.includeZero ?? bodyObj.include_zero,
    };
    return handlePaidX402Route({
      req,
      res,
      isHead,
      fetchFn,
      baseUrl,
      pathname,
      amountAtomic: PRICING.solanaWalletAtomic,
      description:
        "Live public Solana mainnet RPC wallet SOL & SPL / Token-2022 balances sorted known-first ($0.003 Base USDC).",
      validateFn: () => normalizeSolanaWalletInput(params),
      invalidReason: "invalid_solana_wallet",
      executeFn: () => fetchSolanaWalletBalances(params, { fetchFn }),
      formatOutputFn: (result, settle) => ({ paid: true, txHash: settle.txHash, ...result }),
    });
  }

  if (pathname === "/api/base/token-watch" && (method === "GET" || method === "POST")) {
    let bodyObj = {};
    if (method === "POST") {
      try {
        bodyObj = await readJsonBody(req);
      } catch {
        // Defer invalid body check until after 402 challenge if unpaid
      }
    }
    const params = {
      token: query.token || query.address || bodyObj.token || bodyObj.address || "",
    };
    return handlePaidX402Route({
      req,
      res,
      isHead,
      fetchFn,
      baseUrl,
      pathname,
      amountAtomic: PRICING.baseWatchAtomic,
      description:
        "Base Token Watch: live Base RPC ERC-20 state (decimals, totalSupply, owner, paused, EIP-1967 proxy slots), eligible DEX pair & hourly risk verdict ($0.003 Base USDC).",
      validateFn: () => normalizeBaseWatchInput(params),
      invalidReason: "invalid_base_token",
      executeFn: () => inspectBaseTokenWatch(params, { fetchFn }),
      formatOutputFn: (result, settle) => ({ paid: true, txHash: settle.txHash, ...result }),
    });
  }

  if (pathname === "/api/base/token-watch/diff" && (method === "GET" || method === "POST")) {
    let bodyObj = {};
    if (method === "POST") {
      try {
        bodyObj = await readJsonBody(req);
      } catch {
        // Defer invalid body check until after 402 challenge if unpaid
      }
    }
    const params = {
      tokens: query.tokens || query.addresses || bodyObj.tokens || bodyObj.addresses || "",
      cursor: query.cursor || bodyObj.cursor || "",
    };
    return handlePaidX402Route({
      req,
      res,
      isHead,
      fetchFn,
      baseUrl,
      pathname,
      amountAtomic: PRICING.baseWatchDiffAtomic,
      description:
        "Base Token Watch Diff: cursor-based Base ERC-20 state & eligible DEX liquidity diff for 1-10 tokens ($0.005 Base USDC).",
      validateFn: () => normalizeBaseWatchDiffInput(params),
      invalidReason: "invalid_base_watch_diff_input",
      executeFn: () => diffBaseTokenWatch(params, { fetchFn }),
      formatOutputFn: (result, settle) => ({ paid: true, txHash: settle.txHash, ...result }),
    });
  }

  if ((pathname === "/api/token-risk" || pathname === "/api/pool-audit") && (method === "GET" || method === "POST")) {
    const isPoolAudit = pathname === "/api/pool-audit";
    const amountAtomic = isPoolAudit ? PRICING.poolAuditAtomic : PRICING.tokenRiskAtomic;
    const priceLabel = isPoolAudit ? "$0.015" : "$0.005";
    const description = isPoolAudit
      ? `Deep DEX multi-pair liquidity, wash-volume & whale concentration audit across Base, EVM & Solana (${priceLabel} Base USDC).`
      : `Multi-oracle Base, EVM & Solana token honeypot, rug-pull, tax, RugCheck & pre-trade verdict (${priceLabel} Base USDC).`;

    let bodyObj = {};
    if (method === "POST") {
      try {
        bodyObj = await readJsonBody(req);
      } catch {
        // Defer invalid body check until after 402 challenge if unpaid
      }
    }

    const params = {
      chain: query.chain || bodyObj.chain || "",
      address: query.address || query.token || bodyObj.address || bodyObj.token || "",
    };

    return handlePaidX402Route({
      req,
      res,
      isHead,
      fetchFn,
      baseUrl,
      pathname,
      amountAtomic,
      description,
      validateFn: () => normalizeTokenInput(params),
      invalidReason: "invalid_token_input",
      executeFn: () => analyzeTokenRisk(params, { fetchFn }),
      formatOutputFn: (analysis, settle) =>
        isPoolAudit
          ? {
              paid: true,
              txHash: settle.txHash,
              chain: analysis.chain,
              chainName: analysis.chainName,
              address: analysis.address,
              symbol: analysis.symbol,
              safetyScore: analysis.safetyScore,
              verdict: analysis.verdict,
              liquidity: analysis.liquidity,
              holders: analysis.holders,
              preTradeGuard: analysis.preTradeGuard,
              redFlags: analysis.redFlags,
            }
          : { paid: true, txHash: settle.txHash, ...analysis },
    });
  }

  if (pathname === "/api/verify-tx" && method === "POST") {
    let bodyObj;
    try {
      bodyObj = await readJsonBody(req);
    } catch {
      return sendJson(res, 400, { verified: false, error: "Invalid JSON body" });
    }
    const resObj = await verifyOnChainStablecoinOrder({
      txHash: bodyObj.txHash,
      chain: bodyObj.chain || "base",
      fetchFn,
    });
    return sendJson(res, resObj.verified ? 200 : 400, resObj);
  }

  if (pathname === "/api/download-kit" && method === "GET") {
    const check = verifyOrderToken(query.token || "");
    if (!check.valid) {
      return sendJson(res, 403, { error: "invalid_order_token", reason: check.reason });
    }
    const zip = buildZipBuffer();
    res.writeHead(
      200,
      corsHeaders({
        "Content-Type": "application/zip",
        "Content-Disposition": 'attachment; filename="tokenrisk-bot-guard-kit-v1.0.zip"',
        "Content-Length": String(zip.length),
      })
    );
    return res.end(isHead ? undefined : zip);
  }

  if (pathname === "/mcp" && method === "POST") {
    let bodyObj;
    try {
      bodyObj = await readJsonBody(req);
    } catch {
      return sendJson(res, 400, { jsonrpc: "2.0", id: null, error: { code: -32700, message: "Parse error" } });
    }
    const rpcRes = await handleMcpRequest(bodyObj, { fetchFn });
    return sendJson(res, 200, rpcRes);
  }

  if (pathname === "/" && method === "GET") {
    return sendText(res, 200, renderHomePage(), "text/html; charset=utf-8", isHead);
  }

  return sendJson(res, 404, { error: "not_found", path: pathname }, {}, isHead);
}
