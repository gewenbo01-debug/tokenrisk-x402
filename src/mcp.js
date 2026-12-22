/**
 * Streamable HTTP + stdio MCP Server for TokenRisk x402 (5 read-only annotated tools).
 */

import { SERVICE_ID, SERVICE_NAME, SERVICE_VERSION } from "./config.js";
import { diffBaseTokenWatch, inspectBaseTokenWatch } from "./baseWatch.js";
import { analyzeTokenRisk } from "./riskEngine.js";
import { fetchSolanaWalletBalances } from "./solanaWallet.js";

const READONLY_ANNOTATIONS = {
  readOnlyHint: true,
  destructiveHint: false,
  idempotentHint: true,
  openWorldHint: true,
};

export const MCP_TOOLS = [
  {
    name: "scan_token_risk",
    description:
      "Run a multi-oracle Base, EVM & Solana SPL token security audit across GoPlus, Honeypot.is, RugCheck, DexScreener, and live RPC. Returns safetyScore (0-100), ALLOW/WARN/BLOCK verdict, buy/sell taxes, mint/freeze flags, and liquidity USD.",
    annotations: READONLY_ANNOTATIONS,
    inputSchema: {
      type: "object",
      additionalProperties: false,
      required: ["address"],
      properties: {
        chain: {
          type: "string",
          description: "Chain: base, ethereum, arbitrum, optimism, polygon, bsc, or solana (auto-detected for SPL mints; default: base)",
        },
        address: {
          type: "string",
          description: "ERC-20 contract address (0x + 40 hex) or Solana SPL mint (Base58)",
        },
      },
    },
  },
  {
    name: "audit_dex_liquidity",
    description:
      "Inspect a Base, EVM, or Solana token's DEX pairs on DexScreener + holder/LP lock telemetry to flag thin liquidity, wash-volume anomalies, and top-5 whale concentration.",
    annotations: READONLY_ANNOTATIONS,
    inputSchema: {
      type: "object",
      additionalProperties: false,
      required: ["address"],
      properties: {
        chain: { type: "string", description: "Chain: base, ethereum, arbitrum, optimism, polygon, bsc, or solana (default: base)" },
        address: { type: "string", description: "ERC-20 address or Solana SPL mint" },
      },
    },
  },
  {
    name: "check_honeypot_simulation",
    description:
      "Check simulated swap execution taxes (buyTaxPct, sellTaxPct, transferTaxPct), mint/freeze authority, and honeypot sell-lock risk before executing a DEX swap.",
    annotations: READONLY_ANNOTATIONS,
    inputSchema: {
      type: "object",
      additionalProperties: false,
      required: ["address"],
      properties: {
        chain: { type: "string", description: "Chain: base, ethereum, arbitrum, optimism, polygon, bsc, or solana (default: base)" },
        address: { type: "string", description: "ERC-20 address or Solana SPL mint" },
      },
    },
  },
  {
    name: "pretrade_bot_guard",
    description:
      "Return an autonomous trading-bot circuit-breaker verdict (allowSwap boolean, recommendedMaxSlippagePct, maxSuggestedPositionUsd, and circuitBreakerReasons) for Base, EVM, or Solana tokens.",
    annotations: READONLY_ANNOTATIONS,
    inputSchema: {
      type: "object",
      additionalProperties: false,
      required: ["address"],
      properties: {
        chain: { type: "string", description: "Chain: base, ethereum, arbitrum, optimism, polygon, bsc, or solana (default: base)" },
        address: { type: "string", description: "ERC-20 address or Solana SPL mint" },
      },
    },
  },
  {
    name: "get_solana_wallet_balances",
    description:
      "Query live public Solana mainnet RPC (no API key needed) for a wallet's native SOL balance plus all SPL & Token-2022 holdings, sorted known tokens first then by balance.",
    annotations: READONLY_ANNOTATIONS,
    inputSchema: {
      type: "object",
      additionalProperties: false,
      required: ["wallet"],
      properties: {
        wallet: {
          type: "string",
          description: "Solana Base58 wallet public key (32-44 chars)",
        },
        includeZero: {
          type: "boolean",
          description: "Include zero-balance SPL token accounts (default: false)",
        },
      },
    },
  },
  {
    name: "base_token_watch",
    description:
      "Inspect live Base mainnet RPC state for one ERC-20 token (decimals, totalSupply, owner, paused, EIP-1967 proxy implementation/admin slots, bytecode selectors), eligible Base DEX pair, and hourly GREEN/AMBER/RED risk score.",
    annotations: READONLY_ANNOTATIONS,
    inputSchema: {
      type: "object",
      additionalProperties: false,
      required: ["token"],
      properties: {
        token: {
          type: "string",
          pattern: "^0x[0-9a-fA-F]{40}$",
          maxLength: 42,
          description: "Base ERC-20 contract address (0x + 40 hex characters)",
        },
      },
    },
  },
  {
    name: "base_token_watch_diff",
    description:
      "Cursor-based Base ERC-20 state and DEX liquidity diff across 1 to 10 tokens. Returns only actual state/liquidity changes against a supplied nextCursor, plus a fresh nextCursor for hourly monitoring.",
    annotations: READONLY_ANNOTATIONS,
    inputSchema: {
      type: "object",
      additionalProperties: false,
      required: ["tokens"],
      properties: {
        tokens: {
          type: "array",
          minItems: 1,
          maxItems: 10,
          items: { type: "string", pattern: "^0x[0-9a-fA-F]{40}$", maxLength: 42 },
          description: "Array of 1 to 10 Base ERC-20 contract addresses",
        },
        cursor: {
          type: "string",
          maxLength: 16384,
          description: "Optional nextCursor returned by a prior base_token_watch_diff call",
        },
      },
    },
  },
];

export async function handleMcpRequest(body, deps = {}) {
  if (!body || typeof body !== "object") {
    return { jsonrpc: "2.0", id: null, error: { code: -32600, message: "Invalid JSON-RPC request" } };
  }

  const { id = null, method, params = {} } = body;
  const fetchFn = deps.fetchFn || fetch;

  if (method === "initialize") {
    return {
      jsonrpc: "2.0",
      id,
      result: {
        protocolVersion: "2025-03-26",
        capabilities: { tools: { listChanged: false } },
        serverInfo: { name: SERVICE_NAME, title: SERVICE_ID, version: SERVICE_VERSION },
      },
    };
  }

  if (method === "notifications/initialized" || method === "ping") {
    return { jsonrpc: "2.0", id, result: {} };
  }

  if (method === "tools/list") {
    return { jsonrpc: "2.0", id, result: { tools: MCP_TOOLS } };
  }

  if (method === "tools/call") {
    const toolName = params?.name;
    const args = params?.arguments || {};

    try {
      if (toolName === "get_solana_wallet_balances") {
        const walletRes = await fetchSolanaWalletBalances(
          { wallet: args.wallet || args.address, includeZero: args.includeZero },
          { fetchFn }
        );
        if (!walletRes.ok) {
          return {
            jsonrpc: "2.0",
            id,
            result: {
              isError: true,
              content: [{ type: "text", text: `Validation error: ${walletRes.error}` }],
            },
          };
        }
        return {
          jsonrpc: "2.0",
          id,
          result: {
            content: [{ type: "text", text: JSON.stringify(walletRes, null, 2) }],
            structuredContent: walletRes,
          },
        };
      }

      if (toolName === "base_token_watch" || toolName === "base_token_watch_diff") {
        const watchRes =
          toolName === "base_token_watch"
            ? await inspectBaseTokenWatch({ token: args.token || args.address }, { fetchFn })
            : await diffBaseTokenWatch({ tokens: args.tokens, cursor: args.cursor }, { fetchFn });
        if (!watchRes.ok) {
          return {
            jsonrpc: "2.0",
            id,
            result: {
              isError: true,
              content: [{ type: "text", text: `Validation error: ${watchRes.error}` }],
            },
          };
        }
        return {
          jsonrpc: "2.0",
          id,
          result: {
            content: [{ type: "text", text: JSON.stringify(watchRes, null, 2) }],
            structuredContent: watchRes,
          },
        };
      }

      const scan = await analyzeTokenRisk(
        { chain: args.chain, address: args.address },
        { fetchFn }
      );
      if (!scan.ok) {
        return {
          jsonrpc: "2.0",
          id,
          result: {
            isError: true,
            content: [{ type: "text", text: `Validation error: ${scan.error}` }],
          },
        };
      }

      let payload;
      if (toolName === "scan_token_risk") {
        payload = scan;
      } else if (toolName === "audit_dex_liquidity") {
        payload = {
          chain: scan.chain,
          address: scan.address,
          symbol: scan.symbol,
          safetyScore: scan.safetyScore,
          verdict: scan.verdict,
          liquidity: scan.liquidity,
          holders: scan.holders,
          redFlags: scan.redFlags,
        };
      } else if (toolName === "check_honeypot_simulation") {
        payload = {
          chain: scan.chain,
          address: scan.address,
          symbol: scan.symbol,
          verdict: scan.verdict,
          taxes: scan.taxes,
          ownership: {
            isOpenSource: scan.ownership.isOpenSource,
            isBlacklisted: scan.ownership.isBlacklisted,
            isPaused: scan.ownership.isPaused,
            ownerChangeBalance: scan.ownership.ownerChangeBalance,
          },
          redFlags: scan.redFlags,
        };
      } else if (toolName === "pretrade_bot_guard") {
        payload = {
          chain: scan.chain,
          address: scan.address,
          symbol: scan.symbol,
          safetyScore: scan.safetyScore,
          grade: scan.grade,
          preTradeGuard: scan.preTradeGuard,
        };
      } else {
        return { jsonrpc: "2.0", id, error: { code: -32601, message: `Unknown MCP tool: ${toolName}` } };
      }

      return {
        jsonrpc: "2.0",
        id,
        result: {
          content: [{ type: "text", text: JSON.stringify(payload, null, 2) }],
          structuredContent: payload,
        },
      };
    } catch (err) {
      return {
        jsonrpc: "2.0",
        id,
        result: {
          isError: true,
          content: [{ type: "text", text: `Error: ${err.message}` }],
        },
      };
    }
  }

  return { jsonrpc: "2.0", id, error: { code: -32601, message: `Method not found: ${method}` } };
}
