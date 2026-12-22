/**
 * x402 Payment Required (v2 + v1 normalized) verification & settlement via PayAI Facilitator on Base Mainnet.
 */

import { BASE_USDC_ADDRESS, FACILITATOR_URL, PAYMENT_PORTAL, PAY_TO_ADDRESS } from "./config.js";

export function buildPaymentRequirements({ amountAtomic, resourceUrl, description }) {
  return {
    scheme: "exact",
    network: "eip155:8453",
    amount: String(amountAtomic),
    asset: BASE_USDC_ADDRESS,
    payTo: PAY_TO_ADDRESS,
    maxTimeoutSeconds: 120,
    extra: {
      name: "USD Coin",
      version: "2",
      resource: resourceUrl,
      description,
    },
  };
}

const ROUTE_BAZAAR_META = {
  "/api/base/token-watch": {
    category: "data",
    tags: ["base", "erc20", "token-watch", "eip1967", "rpc", "dexscreener", "base-usdc", "x402"],
    queryParamsExample: {
      token: "0x833589fCD6eDb6E08f4c7C32D4f71b54bdA02913",
    },
    outputExample: {
      chain: "base",
      chainId: 8453,
      token: "0x833589fcd6edb6e08f4c7c32d4f71b54bda02913",
      symbol: "USDC",
      decimals: 6,
      totalSupplyFormatted: "3500000000",
      owner: "0x0000000000000000000000000000000000000000",
      paused: false,
      eip1967: { isProxy: true, implementation: "0x2ce6311ddae708829bc0784c967b7d77d19fd779", admin: null },
      riskScore: 15,
      verdict: "GREEN",
      nextCheckAt: "2026-12-22T13:30:00.000Z",
    },
    schemaProperties: {
      token: {
        type: "string",
        description: "Base ERC-20 contract address (0x + 40 hex characters)",
      },
    },
    requiredParams: ["token"],
  },
  "/api/base/token-watch/diff": {
    category: "data",
    tags: ["base", "erc20", "token-watch", "diff", "cursor", "liquidity", "base-usdc", "x402"],
    queryParamsExample: {
      tokens: "0x833589fCD6eDb6E08f4c7C32D4f71b54bdA02913,0x4200000000000000000000000000000000000006",
    },
    outputExample: {
      chain: "base",
      chainId: 8453,
      tokenCount: 2,
      changedCount: 0,
      changes: [],
      nextCursor: "eyJ2IjoxfQ",
      nextCheckAt: "2026-12-22T13:30:00.000Z",
    },
    schemaProperties: {
      tokens: {
        type: "string",
        description: "Comma-separated 1 to 10 Base ERC-20 contract addresses (0x + 40 hex)",
      },
      cursor: {
        type: "string",
        description: "Optional base64url nextCursor from previous check to return only actual changes",
      },
    },
    requiredParams: ["tokens"],
  },
  "/api/solana-wallet": {
    category: "data",
    tags: ["solana", "spl-token", "token-2022", "wallet-balances", "rpc", "base-usdc", "mcp", "x402"],
    queryParamsExample: {
      wallet: "vines1vzrYbzLMRdu58ou5XTby4qAqVRLmqo36NKPTg",
    },
    outputExample: {
      chain: "solana",
      network: "mainnet-beta",
      wallet: "vines1vzrYbzLMRdu58ou5XTby4qAqVRLmqo36NKPTg",
      nativeSol: { lamports: 39869364, uiAmount: 0.039869364, decimals: 9, usdValue: null },
      tokenAccountCount: 8,
      usdValueComputed: false,
      disclaimer: "Informational only, not investment advice.",
    },
    schemaProperties: {
      wallet: {
        type: "string",
        description: "Solana Base58 wallet public key (32-44 chars)",
      },
      includeZero: {
        type: "string",
        description: "Optional 'true' to include zero-balance SPL token accounts",
      },
    },
    requiredParams: ["wallet"],
  },
  default: {
    category: "verification",
    tags: ["token-risk", "honeypot", "rug-pull", "base-usdc", "defi-security", "dexscreener", "mcp", "x402"],
    queryParamsExample: {
      chain: "base",
      address: "0x833589fCD6eDb6E08f4c7C32D4f71b54bdA02913",
    },
    outputExample: {
      chain: "base",
      address: "0x833589fcd6edb6e08f4c7c32d4f71b54bda02913",
      symbol: "USDC",
      safetyScore: 98,
      riskScore: 2,
      grade: "A",
      verdict: "ALLOW",
      taxes: { buyTaxPct: 0, sellTaxPct: 0, transferTaxPct: 0 },
      liquidity: { totalLiquidityUsd: 250000000, volume24hUsd: 420000000 },
      preTradeGuard: { allowSwap: true, recommendedMaxSlippagePct: 0.5 },
    },
    schemaProperties: {
      chain: {
        type: "string",
        description: "Target chain: base, ethereum, arbitrum, optimism, polygon, bsc, or solana",
      },
      address: {
        type: "string",
        description: "ERC-20 contract address (0x + 40 hex) or Solana SPL mint (Base58)",
      },
    },
    requiredParams: ["address"],
  },
};

export function buildPaymentRequiredBody({
  amountAtomic,
  resourceUrl,
  description,
  routePath = "/api/token-risk",
}) {
  const requirements = buildPaymentRequirements({ amountAtomic, resourceUrl, description });
  const priceUsd = (Number(amountAtomic) / 1e6).toFixed(4).replace(/0+$/, "").replace(/\.$/, "");
  const meta = ROUTE_BAZAAR_META[routePath] || ROUTE_BAZAAR_META.default;

  return {
    x402Version: 2,
    error: "Payment Required",
    message: `This endpoint requires $${priceUsd} USDC on Base (eip155:8453) via x402.`,
    resource: {
      url: resourceUrl,
      description,
      mimeType: "application/json",
    },
    accepts: [requirements],
    extensions: {
      bazaar: {
        name: "TokenRisk x402",
        discoverable: true,
        category: meta.category,
        tags: meta.tags,
        info: {
          input: {
            type: "http",
            method: "GET",
            queryParams: meta.queryParamsExample,
            headers: {
              "PAYMENT-SIGNATURE": "x402 EIP-3009 USDC payment signature (Base mainnet)",
            },
          },
          output: {
            type: "json",
            example: meta.outputExample,
          },
        },
        schema: {
          $schema: "https://json-schema.org/draft/2020-12/schema",
          type: "object",
          properties: {
            input: {
              type: "object",
              properties: {
                method: { type: "string", const: "GET" },
                queryParams: {
                  type: "object",
                  properties: meta.schemaProperties,
                  required: meta.requiredParams,
                },
              },
              required: ["method", "queryParams"],
            },
            output: {
              type: "object",
              properties: {
                type: { type: "string", const: "json" },
                example: { type: "object" },
              },
            },
          },
        },
      },
    },
    human_fallback: {
      payment_portal: PAYMENT_PORTAL,
      ens: "gewenbo.eth",
      wallet: PAY_TO_ADDRESS,
      route: routePath,
      note: "For the $29 DeFi Bot Pre-Trade Guard Kit ZIP, visit https://tokenrisk.psyverse.fun/#checkout or https://psyverse.fun/payment.",
    },
  };
}

export function encodeBase64Json(obj) {
  return Buffer.from(JSON.stringify(obj), "utf8").toString("base64");
}

export function extractPaymentHeader(headers, meta = null) {
  const rawV2 = headers["payment-signature"] || headers["PAYMENT-SIGNATURE"];
  const rawV1 = headers["x-payment"] || headers["X-PAYMENT"];
  const raw = rawV2 || rawV1;
  if (!raw) return null;
  try {
    const json = Buffer.from(String(raw).trim(), "base64").toString("utf8");
    return { version: rawV2 ? 2 : 1, payload: JSON.parse(json), raw };
  } catch {
    if (meta) meta.parseError = true;
    return null;
  }
}

export async function verifyAndSettleX402({
  headers,
  amountAtomic,
  resourceUrl,
  description,
  fetchFn = fetch,
  preVerifyFn = null,
}) {
  const meta = { parseError: false };
  const parsed = extractPaymentHeader(headers, meta);
  if (!parsed) {
    return {
      ok: false,
      reason: meta.parseError ? "malformed_payment_header" : "missing_payment_header",
    };
  }

  if (typeof preVerifyFn === "function") {
    const pre = await preVerifyFn();
    if (pre && pre.ok === false) {
      return {
        ok: false,
        reason: pre.reason || "invalid_request_before_settlement",
        detail: pre.detail || "Invalid request input; payment was not settled.",
        statusCode: pre.statusCode || 400,
      };
    }
  }

  const requirements = buildPaymentRequirements({ amountAtomic, resourceUrl, description });
  const payloadObj = parsed.payload;
  const version = Number(payloadObj?.x402Version || (payloadObj?.network === "base" ? 1 : 0) || parsed.version || 2);
  const accepted =
    payloadObj && typeof payloadObj === "object"
      ? {
          scheme: payloadObj.accepted?.scheme || requirements.scheme,
          network: payloadObj.accepted?.network || payloadObj.network || requirements.network,
          amount: String(payloadObj.accepted?.amount || requirements.amount),
          asset: payloadObj.accepted?.asset || requirements.asset,
          payTo: payloadObj.accepted?.payTo || requirements.payTo,
          maxTimeoutSeconds: payloadObj.accepted?.maxTimeoutSeconds || requirements.maxTimeoutSeconds,
          extra: payloadObj.accepted?.extra || requirements.extra,
        }
      : requirements;

  const normalizedPayload =
    version === 1
      ? { ...payloadObj, x402Version: 1 }
      : payloadObj && typeof payloadObj === "object" && (!payloadObj.accepted || !payloadObj.accepted.amount)
        ? { ...payloadObj, x402Version: 2, accepted }
        : payloadObj;
  const paymentRequirements =
    version === 1
      ? {
          scheme: "exact",
          network: "base",
          maxAmountRequired: String(amountAtomic),
          resource: resourceUrl,
          description,
          mimeType: "application/json",
          payTo: PAY_TO_ADDRESS,
          maxTimeoutSeconds: 120,
          asset: BASE_USDC_ADDRESS,
          extra: { name: "USD Coin", version: "2" },
        }
      : requirements;

  const body = JSON.stringify({
    x402Version: version,
    paymentPayload: normalizedPayload,
    paymentRequirements,
  });

  try {
    const verifyRes = await fetchFn(`${FACILITATOR_URL}/verify`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body,
    });
    const verifyJson = await verifyRes.json().catch(() => ({}));
    if (!verifyRes.ok || verifyJson.isValid === false) {
      return {
        ok: false,
        reason: verifyJson.invalidReason || verifyJson.error || "payment_verification_failed",
        detail: verifyJson,
      };
    }

    const settleRes = await fetchFn(`${FACILITATOR_URL}/settle`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body,
    });
    const settleJson = await settleRes.json().catch(() => ({}));
    if (!settleRes.ok || settleJson.success === false) {
      return {
        ok: false,
        reason: settleJson.errorReason || settleJson.error || "payment_settlement_failed",
        detail: settleJson,
      };
    }

    return {
      ok: true,
      version: parsed.version,
      settlement: settleJson,
      payer: verifyJson.payer || settleJson.payer || null,
      txHash: settleJson.transaction || settleJson.txHash || null,
    };
  } catch (err) {
    return {
      ok: false,
      reason: "facilitator_unreachable",
      detail: err.message,
    };
  }
}
