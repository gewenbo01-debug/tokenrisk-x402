/**
 * Machine-readable discovery documents: x402, MCP, A2A Agent Card, OpenAPI, llms.txt, robots.txt & sitemap.xml.
 */

import {
  CANONICAL_URL,
  GUIDE_SLUGS,
  PAY_TO_ADDRESS,
  PRICING,
  SERVICE_ID,
  SERVICE_NAME,
  SERVICE_VERSION,
} from "./config.js";
import { buildPaymentRequiredBody } from "./x402.js";

export function buildX402Discovery(baseUrl = CANONICAL_URL) {
  const paidChallenge = buildPaymentRequiredBody({
    amountAtomic: PRICING.tokenRiskAtomic,
    resourceUrl: `${baseUrl}/api/token-risk`,
    description:
      "Multi-oracle Base, EVM & Solana SPL token honeypot, rug-pull, tax, RugCheck & DEX liquidity guard ($0.005 Base USDC).",
  });

  return {
    x402Version: 2,
    service: SERVICE_NAME,
    serviceId: SERVICE_ID,
    version: SERVICE_VERSION,
    payTo: PAY_TO_ADDRESS,
    network: "eip155:8453",
    resources: [
      `${baseUrl}/api/token-risk`,
      `${baseUrl}/api/pool-audit`,
      `${baseUrl}/api/solana-wallet`,
      `${baseUrl}/api/base/token-watch`,
      `${baseUrl}/api/base/token-watch/diff`,
    ],
    sampleUrl: `${baseUrl}/api/sample/token-risk?chain=base&address=0x833589fCD6eDb6E08f4c7C32D4f71b54bdA02913`,
    accepts: paidChallenge.accepts,
    extensions: paidChallenge.extensions,
    mcp: `${baseUrl}/mcp`,
    agentCard: `${baseUrl}/.well-known/agent-card.json`,
    openapi: `${baseUrl}/openapi.json`,
    llms: `${baseUrl}/llms.txt`,
  };
}

export function buildMcpDiscovery(baseUrl = CANONICAL_URL) {
  return {
    $schema: "https://static.modelcontextprotocol.io/schemas/2025-12-11/server.schema.json",
    name: SERVICE_ID,
    title: SERVICE_NAME,
    version: SERVICE_VERSION,
    description:
      "Multi-oracle Base, EVM & Solana SPL token honeypot, rug-pull, tax & DEX liquidity risk engine.",
    url: baseUrl,
    remotes: [
      {
        type: "streamable-http",
        url: `${baseUrl}/mcp`,
      },
    ],
  };
}

export function buildAgentCard(baseUrl = CANONICAL_URL) {
  return {
    name: SERVICE_NAME,
    description:
      "Autonomous DeFi pre-trade safety oracle for Base, EVM & Solana SPL tokens. Aggregates GoPlus, Honeypot.is, RugCheck, DexScreener, and live RPC to return a deterministic ALLOW/WARN/BLOCK verdict.",
    url: `${baseUrl}/api/token-risk`,
    version: SERVICE_VERSION,
    provider: {
      organization: "Psyverse",
      url: "https://psyverse.fun",
    },
    documentationUrl: `${baseUrl}/llms.txt`,
    capabilities: {
      streaming: false,
      pushNotifications: false,
    },
    defaultInputModes: ["application/json", "text/plain"],
    defaultOutputModes: ["application/json"],
    skills: [
      {
        id: "token-rug-honeypot-audit",
        name: "Multi-Oracle Token Honeypot & Rug-Pull Audit",
        description:
          "Return buy/sell taxes, owner/mint/freeze privileges, bytecode flags, DEX liquidity depth, and a pre-trade ALLOW/WARN/BLOCK verdict for any Base/EVM ERC-20 or Solana SPL mint.",
        tags: ["token-risk", "honeypot", "rug-pull", "solana", "defi-security", "base-usdc"],
        examples: [
          "chain=base&address=0x833589fCD6eDb6E08f4c7C32D4f71b54bdA02913",
          "chain=solana&address=EPjFWdd5AufqSSqeM2qN1xzybapC8G4wEGGkZwyTDt1v",
        ],
      },
      {
        id: "solana-wallet-balances-rpc",
        name: "Live Solana Mainnet Wallet & SPL Balances",
        description:
          "Query public Solana mainnet RPC (no API key needed) for native SOL plus SPL & Token-2022 holdings, sorted known-first then by amount ($0.003 Base USDC).",
        tags: ["solana", "spl-token", "wallet-balances", "rpc", "base-usdc"],
        examples: [
          "wallet=vines1vzrYbzLMRdu58ou5XTby4qAqVRLmqo36NKPTg",
        ],
      },
      {
        id: "base-token-watch",
        name: "Base Token Watch & Cursor Diff",
        description:
          "Live Base RPC ERC-20 state (decimals, totalSupply, owner, paused, EIP-1967 proxy slots), eligible DEX pair, risk score & stateless cursor diff for 1-10 tokens ($0.003-$0.005 Base USDC).",
        tags: ["base", "token-watch", "eip1967", "rpc", "diff", "base-usdc"],
        examples: [
          "token=0x833589fCD6eDb6E08f4c7C32D4f71b54bdA02913",
          "tokens=0x833589fCD6eDb6E08f4c7C32D4f71b54bdA02913,0x4200000000000000000000000000000000000006",
        ],
      },
    ],
    payment: {
      protocol: "x402",
      priceUsd: PRICING.tokenRiskUsd,
      network: "eip155:8453",
      asset: "USDC",
      payTo: PAY_TO_ADDRESS,
    },
  };
}

export function buildOpenApiSpec(baseUrl = CANONICAL_URL) {
  return {
    openapi: "3.1.0",
    info: {
      title: `${SERVICE_NAME} API`,
      version: SERVICE_VERSION,
      description:
        "Zero-API-key multi-oracle Base, EVM & Solana SPL token honeypot, rug-pull, tax, RugCheck & DEX liquidity risk API.",
      "x-guidance":
        "Use FREE GET /api/token-quick or /api/sample/token-risk first. Use PAID GET/POST /api/token-risk ($0.005), /api/pool-audit ($0.015), or /api/solana-wallet ($0.003) via Base USDC x402.",
      contact: {
        name: "GeWenbo (gewenbo.eth)",
        url: "https://psyverse.fun/payment",
      },
    },
    servers: [{ url: baseUrl }],
    paths: {
      "/api/health": {
        get: { summary: "Health check", security: [], responses: { 200: { description: "Service healthy" } } },
      },
      "/api/sample/token-risk": {
        get: {
          summary: "Free deterministic sample token risk report (Base USDC)",
          security: [],
          responses: { 200: { description: "Sample JSON output matching /api/token-risk" } },
        },
      },
      "/api/sample/solana-wallet": {
        get: {
          summary: "Free live sample Solana mainnet wallet & SPL holdings output",
          security: [],
          parameters: [
            {
              name: "wallet",
              in: "query",
              required: false,
              schema: { type: "string", example: "vines1vzrYbzLMRdu58ou5XTby4qAqVRLmqo36NKPTg" },
            },
          ],
          responses: { 200: { description: "Sample JSON output matching /api/solana-wallet" } },
        },
      },
      "/api/sample/base-token-watch": {
        get: {
          summary: "Free live sample Base Token Watch RPC + EIP-1967 + DEX pair output",
          security: [],
          parameters: [
            {
              name: "token",
              in: "query",
              required: false,
              schema: { type: "string", example: "0x833589fCD6eDb6E08f4c7C32D4f71b54bdA02913" },
            },
          ],
          responses: { 200: { description: "Sample JSON output matching /api/base/token-watch" } },
        },
      },
      "/api/sample/base-token-watch-diff": {
        get: {
          summary: "Free live sample Base Token Watch Diff cursor snapshot for 1-10 ERC-20 tokens",
          security: [],
          parameters: [
            {
              name: "tokens",
              in: "query",
              required: false,
              schema: {
                type: "string",
                example: "0x833589fCD6eDb6E08f4c7C32D4f71b54bdA02913,0x4200000000000000000000000000000000000006",
              },
            },
          ],
          responses: { 200: { description: "Sample JSON output matching /api/base/token-watch/diff" } },
        },
      },
      "/api/token-quick": {
        get: {
          summary: "Free live token summary scan",
          security: [],
          parameters: [
            { name: "chain", in: "query", required: false, schema: { type: "string", example: "base" } },
            {
              name: "address",
              in: "query",
              required: false,
              schema: { type: "string", example: "0x833589fCD6eDb6E08f4c7C32D4f71b54bdA02913" },
            },
          ],
          responses: { 200: { description: "Summary safety score & verdict" } },
        },
      },
      "/api/token-risk": {
        get: {
          summary: "Paid x402 full multi-oracle token risk audit ($0.005 Base USDC)",
          "x-payment-info": {
            protocols: [{ x402: { network: "eip155:8453", asset: "USDC" } }],
            price: { mode: "fixed", amount: "0.005", currency: "USD" },
          },
          parameters: [
            { name: "chain", in: "query", required: false, schema: { type: "string", example: "base" } },
            {
              name: "address",
              in: "query",
              required: true,
              schema: { type: "string", example: "0x833589fCD6eDb6E08f4c7C32D4f71b54bdA02913" },
            },
          ],
          responses: {
            200: { description: "Settled multi-oracle token risk JSON" },
            402: { description: "x402 Payment Required ($0.005 Base USDC)" },
          },
        },
        post: {
          summary: "Paid x402 full multi-oracle token risk audit via POST ($0.005 Base USDC)",
          "x-payment-info": {
            protocols: [{ x402: { network: "eip155:8453", asset: "USDC" } }],
            price: { mode: "fixed", amount: "0.005", currency: "USD" },
          },
          requestBody: {
            required: true,
            content: {
              "application/json": {
                schema: {
                  type: "object",
                  required: ["address"],
                  properties: {
                    chain: { type: "string", example: "base" },
                    address: { type: "string", example: "0x833589fCD6eDb6E08f4c7C32D4f71b54bdA02913" },
                  },
                },
              },
            },
          },
          responses: {
            200: { description: "Settled multi-oracle token risk JSON" },
            402: { description: "x402 Payment Required ($0.005 Base USDC)" },
          },
        },
      },
      "/api/pool-audit": {
        get: {
          summary: "Paid x402 deep DEX liquidity, wash-ratio & holder concentration audit ($0.015 Base USDC)",
          "x-payment-info": {
            protocols: [{ x402: { network: "eip155:8453", asset: "USDC" } }],
            price: { mode: "fixed", amount: "0.015", currency: "USD" },
          },
          parameters: [
            { name: "chain", in: "query", required: false, schema: { type: "string", example: "base" } },
            {
              name: "address",
              in: "query",
              required: true,
              schema: { type: "string", example: "0x833589fCD6eDb6E08f4c7C32D4f71b54bdA02913" },
            },
          ],
          responses: {
            200: { description: "Settled deep pool liquidity audit JSON" },
            402: { description: "x402 Payment Required ($0.015 Base USDC)" },
          },
        },
      },
      "/api/solana-wallet": {
        get: {
          summary: "Paid x402 live Solana mainnet wallet SOL & SPL holdings via public RPC ($0.003 Base USDC)",
          "x-payment-info": {
            protocols: [{ x402: { network: "eip155:8453", asset: "USDC" } }],
            price: { mode: "fixed", amount: "0.003", currency: "USD" },
          },
          parameters: [
            {
              name: "wallet",
              in: "query",
              required: true,
              schema: { type: "string", example: "vines1vzrYbzLMRdu58ou5XTby4qAqVRLmqo36NKPTg" },
            },
            {
              name: "includeZero",
              in: "query",
              required: false,
              schema: { type: "string", example: "false" },
            },
          ],
          responses: {
            200: { description: "Settled Solana wallet balances JSON" },
            400: { description: "Invalid Solana wallet address (never charged)" },
            402: { description: "x402 Payment Required ($0.003 Base USDC)" },
          },
        },
        post: {
          summary: "Paid x402 live Solana mainnet wallet SOL & SPL holdings via POST ($0.003 Base USDC)",
          "x-payment-info": {
            protocols: [{ x402: { network: "eip155:8453", asset: "USDC" } }],
            price: { mode: "fixed", amount: "0.003", currency: "USD" },
          },
          requestBody: {
            required: true,
            content: {
              "application/json": {
                schema: {
                  type: "object",
                  required: ["wallet"],
                  properties: {
                    wallet: { type: "string", example: "vines1vzrYbzLMRdu58ou5XTby4qAqVRLmqo36NKPTg" },
                    includeZero: { type: "boolean", example: false },
                  },
                },
              },
            },
          },
          responses: {
            200: { description: "Settled Solana wallet balances JSON" },
            400: { description: "Invalid Solana wallet address (never charged)" },
            402: { description: "x402 Payment Required ($0.003 Base USDC)" },
          },
        },
      },
      "/api/base/token-watch": {
        get: {
          summary: "Paid x402 Base Token Watch: RPC state, EIP-1967, eligible DEX pair & risk score ($0.003 Base USDC)",
          "x-payment-info": {
            protocols: [{ x402: { network: "eip155:8453", asset: "USDC" } }],
            price: { mode: "fixed", amount: "0.003", currency: "USD" },
          },
          parameters: [
            {
              name: "token",
              in: "query",
              required: true,
              schema: { type: "string", example: "0x833589fCD6eDb6E08f4c7C32D4f71b54bdA02913" },
            },
          ],
          responses: {
            200: { description: "Settled Base Token Watch evidence & risk JSON" },
            400: { description: "Invalid Base ERC-20 address (never charged)" },
            402: { description: "x402 Payment Required ($0.003 Base USDC)" },
          },
        },
        post: {
          summary: "Paid x402 Base Token Watch via POST ($0.003 Base USDC)",
          "x-payment-info": {
            protocols: [{ x402: { network: "eip155:8453", asset: "USDC" } }],
            price: { mode: "fixed", amount: "0.003", currency: "USD" },
          },
          requestBody: {
            required: true,
            content: {
              "application/json": {
                schema: {
                  type: "object",
                  required: ["token"],
                  properties: {
                    token: { type: "string", example: "0x833589fCD6eDb6E08f4c7C32D4f71b54bdA02913" },
                  },
                },
              },
            },
          },
          responses: {
            200: { description: "Settled Base Token Watch evidence & risk JSON" },
            400: { description: "Invalid Base ERC-20 address (never charged)" },
            402: { description: "x402 Payment Required ($0.003 Base USDC)" },
          },
        },
      },
      "/api/base/token-watch/diff": {
        get: {
          summary: "Paid x402 Base Token Watch Diff for 1-10 ERC-20 tokens with cursor ($0.005 Base USDC)",
          "x-payment-info": {
            protocols: [{ x402: { network: "eip155:8453", asset: "USDC" } }],
            price: { mode: "fixed", amount: "0.005", currency: "USD" },
          },
          parameters: [
            {
              name: "tokens",
              in: "query",
              required: true,
              schema: {
                type: "string",
                example: "0x833589fCD6eDb6E08f4c7C32D4f71b54bdA02913,0x4200000000000000000000000000000000000006",
              },
            },
            {
              name: "cursor",
              in: "query",
              required: false,
              schema: { type: "string", example: "" },
            },
          ],
          responses: {
            200: { description: "Settled Base Token Watch cursor diff JSON" },
            400: { description: "Invalid Base ERC-20 tokens or cursor (never charged)" },
            402: { description: "x402 Payment Required ($0.005 Base USDC)" },
          },
        },
        post: {
          summary: "Paid x402 Base Token Watch Diff via POST ($0.005 Base USDC)",
          "x-payment-info": {
            protocols: [{ x402: { network: "eip155:8453", asset: "USDC" } }],
            price: { mode: "fixed", amount: "0.005", currency: "USD" },
          },
          requestBody: {
            required: true,
            content: {
              "application/json": {
                schema: {
                  type: "object",
                  required: ["tokens"],
                  properties: {
                    tokens: {
                      type: "array",
                      items: { type: "string" },
                      example: [
                        "0x833589fCD6eDb6E08f4c7C32D4f71b54bdA02913",
                        "0x4200000000000000000000000000000000000006",
                      ],
                    },
                    cursor: { type: "string", example: "" },
                  },
                },
              },
            },
          },
          responses: {
            200: { description: "Settled Base Token Watch cursor diff JSON" },
            400: { description: "Invalid Base ERC-20 tokens or cursor (never charged)" },
            402: { description: "x402 Payment Required ($0.005 Base USDC)" },
          },
        },
      },
      "/api/kit-manifest": {
        get: { summary: "Inspect $29 DeFi Bot Pre-Trade Guard Kit manifest", security: [], responses: { 200: { description: "Manifest JSON" } } },
      },
      "/api/verify-tx": {
        post: { summary: "Verify 5-chain USDC/USDT tx hash to issue kit download token", security: [], responses: { 200: { description: "Verified order token" } } },
      },
      "/mcp": {
        post: { summary: "Streamable HTTP MCP server (5 read-only annotated tools)", security: [], responses: { 200: { description: "JSON-RPC 2.0 MCP response" } } },
      },
    },
  };
}

export function buildLlmsTxt(baseUrl = CANONICAL_URL) {
  return `# ${SERVICE_NAME}
> Multi-oracle Base, EVM & Solana SPL token honeypot, rug-pull, tax, DEX liquidity & live Solana mainnet wallet RPC API ($0.003-$0.005 Base USDC via x402, or $29 self-hosted kit).

## Endpoints
- Free Quick Scan (Base): GET ${baseUrl}/api/token-quick?chain=base&address=0x833589fCD6eDb6E08f4c7C32D4f71b54bdA02913
- Free Quick Scan (Solana SPL): GET ${baseUrl}/api/token-quick?chain=solana&address=EPjFWdd5AufqSSqeM2qN1xzybapC8G4wEGGkZwyTDt1v
- Free Sample Output (Token Risk): GET ${baseUrl}/api/sample/token-risk
- Free Sample Output (Solana Wallet): GET ${baseUrl}/api/sample/solana-wallet
- Free Sample Output (Base Token Watch): GET ${baseUrl}/api/sample/base-token-watch
- Free Sample Output (Base Token Watch Diff): GET ${baseUrl}/api/sample/base-token-watch-diff
- Paid x402 Base Token Watch ($0.003 Base USDC): GET/POST ${baseUrl}/api/base/token-watch?token=0x833589fCD6eDb6E08f4c7C32D4f71b54bdA02913
- Paid x402 Base Token Watch Diff ($0.005 Base USDC): GET/POST ${baseUrl}/api/base/token-watch/diff?tokens=0x833589fCD6eDb6E08f4c7C32D4f71b54bdA02913,0x4200000000000000000000000000000000000006
- Paid x402 Token Risk Audit ($0.005 Base USDC): GET/POST ${baseUrl}/api/token-risk?chain=base&address=0x833589fCD6eDb6E08f4c7C32D4f71b54bdA02913
- Paid x402 Pool Liquidity Audit ($0.015 Base USDC): GET/POST ${baseUrl}/api/pool-audit?chain=base&address=0x833589fCD6eDb6E08f4c7C32D4f71b54bdA02913
- Paid x402 Live Solana Wallet & SPL Holdings ($0.003 Base USDC, No API Key): GET/POST ${baseUrl}/api/solana-wallet?wallet=vines1vzrYbzLMRdu58ou5XTby4qAqVRLmqo36NKPTg
- MCP Server (Streamable HTTP): POST ${baseUrl}/mcp
- A2A Agent Card: ${baseUrl}/.well-known/agent-card.json
- OpenAPI Spec: ${baseUrl}/openapi.json
- Shareable Report: ${baseUrl}/report?chain=base&address=0x833589fCD6eDb6E08f4c7C32D4f71b54bdA02913
- Dynamic README Badge: ${baseUrl}/badge.svg?chain=base&address=0x833589fCD6eDb6E08f4c7C32D4f71b54bdA02913
- $29 DeFi Bot Guard Kit Checkout: ${baseUrl}/#checkout
`;
}

export function buildRobotsTxt(baseUrl = CANONICAL_URL) {
  return `User-agent: *
Allow: /

User-agent: OAI-SearchBot
Allow: /

User-agent: GPTBot
Allow: /

User-agent: PerplexityBot
Allow: /

User-agent: ClaudeBot
Allow: /

Sitemap: ${baseUrl}/sitemap.xml
`;
}

export function buildSitemapXml(baseUrl = CANONICAL_URL) {
  const urls = [
    `${baseUrl}/`,
    `${baseUrl}/report`,
    ...GUIDE_SLUGS.map((g) => `${baseUrl}/guides/${g.slug}`),
  ];
  const items = urls
    .map((loc) => `  <url><loc>${loc}</loc><changefreq>weekly</changefreq></url>`)
    .join("\n");
  return `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${items}\n</urlset>\n`;
}
