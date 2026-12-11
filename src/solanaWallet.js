/**
 * Live Solana Mainnet RPC Wallet & SPL / Token-2022 Holdings Lookup (No API Key Needed).
 * Returns native SOL + all SPL/Token-2022 holdings sorted known-first then by balance descending.
 * USD values are intentionally null (never invented).
 */

import crypto from "node:crypto";
import { TOKEN_CHAINS } from "./config.js";

export const SPL_TOKEN_PROGRAM_ID = "TokenkegQfeZyiNwAJbNbGKPFXCWuBvf9Ss623VQ5DA";
export const TOKEN_2022_PROGRAM_ID = "TokenzQdBNbLqP5VEhdkAS6EPFLC1PHnBqCXEpPxuEb";

export const KNOWN_SOLANA_MINTS = {
  EPjFWdd5AufqSSqeM2qN1xzybapC8G4wEGGkZwyTDt1v: { symbol: "USDC", name: "USD Coin", rank: 1 },
  Es9vMFrzaCERmJfrF4H2FYD4KCoNkY11McCe8BenwNYB: { symbol: "USDT", name: "Tether USD", rank: 2 },
  So11111111111111111111111111111111111111112: { symbol: "WSOL", name: "Wrapped SOL", rank: 3 },
  "2b1kV6DkPAnxd5ixfnxCpjxmKwQjjaYmCZfHsFu24GXo": { symbol: "PYUSD", name: "PayPal USD", rank: 4 },
  "2u1tszSeqZ3qBWF3uNGPFc8TzMk2tdiwknnRMWGWjGWH": { symbol: "USDG", name: "Global Dollar", rank: 5 },
  cbbtcf3aa214zXHbiAZQwf4122FBYbraNdFqgw4iMij: { symbol: "cbBTC", name: "Coinbase Wrapped BTC", rank: 6 },
  mSoLzYCxHdYgdzU16g5QSh3i5K3z3KZK7ytfqcJm7So: { symbol: "mSOL", name: "Marinade staked SOL", rank: 7 },
  J1toso1uCk3RLmjorhTtrVwY9HJ7X8V9yYac6Y7kGCPn: { symbol: "jitoSOL", name: "Jito Staked SOL", rank: 8 },
  JUPyiwrYJFskUPiHa7hkeR8VUtAeFoSYbKedZNsDvCN: { symbol: "JUP", name: "Jupiter", rank: 9 },
  HZ1JovNiVvGrGNiiYvEozEVgZ58xaU3RKwX8eACQBCt3: { symbol: "PYTH", name: "Pyth Network", rank: 10 },
  jtojtomepa8beP8AuQc6eXt5FriJwfFMwQx2v2f9mCL: { symbol: "JTO", name: "Jito", rank: 11 },
  "4k3Dyjzvzp8eMZWUXbBCjEvwSkkk59S5iCNLY3QrkX6R": { symbol: "RAY", name: "Raydium", rank: 12 },
  orcaEKTdK7LKz57vaAYr9QeNsVEPfiu6QeMU1kektZE: { symbol: "ORCA", name: "Orca", rank: 13 },
  DezXAZ8z7PnrnRJjz3wXBoRgixCa6xjnB7YaB1pPB263: { symbol: "BONK", name: "Bonk", rank: 14 },
  EKpQGSJtjMFqKZ9KQanSqYXRcF8fBopzLHYxdM65zcjm: { symbol: "WIF", name: "dogwifhat", rank: 15 },
};

export function isValidSolanaWallet(wallet) {
  return typeof wallet === "string" && /^[1-9A-HJ-NP-Za-km-z]{32,44}$/.test(wallet.trim());
}

export function normalizeSolanaWalletInput(input = {}) {
  const wallet = String(input.wallet || input.address || input.owner || "").trim();
  if (!isValidSolanaWallet(wallet)) {
    return {
      ok: false,
      error: "Invalid Solana wallet address. Expected Base58 public key (32-44 chars).",
    };
  }
  const includeZero =
    input.includeZero === true ||
    String(input.includeZero || input.include_zero || "").toLowerCase() === "true" ||
    String(input.includeZero || input.include_zero || "") === "1";
  return { ok: true, wallet, includeZero };
}

async function callSolanaRpc(method, params, { fetchFn = fetch, timeoutMs = 6000, rpcs } = {}) {
  const endpoints = rpcs || [TOKEN_CHAINS.solana.rpc, "https://solana-rpc.publicnode.com"].filter(Boolean);
  let lastErr = null;
  for (const rpc of endpoints) {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), timeoutMs);
    try {
      const res = await fetchFn(rpc, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "User-Agent": "TokenRisk-x402/1.2",
        },
        body: JSON.stringify({ jsonrpc: "2.0", id: 1, method, params }),
        signal: controller.signal,
      });
      if (!res.ok) {
        lastErr = new Error(`RPC ${rpc} HTTP ${res.status}`);
        continue;
      }
      const data = await res.json();
      if (data?.error) {
        lastErr = new Error(`RPC ${rpc} error: ${data.error.message || JSON.stringify(data.error)}`);
        continue;
      }
      return { ok: true, rpc, result: data?.result };
    } catch (err) {
      lastErr = err;
    } finally {
      clearTimeout(timer);
    }
  }
  return { ok: false, error: lastErr?.message || "Solana RPC unreachable" };
}

function parseTokenAccountItem(item, programLabel) {
  const info = item?.account?.data?.parsed?.info;
  if (!info || !info.mint) return null;
  const amountObj = info.tokenAmount || {};
  const uiAmount = typeof amountObj.uiAmount === "number" ? amountObj.uiAmount : Number(amountObj.uiAmountString || 0);
  const known = KNOWN_SOLANA_MINTS[info.mint] || null;
  return {
    mint: info.mint,
    tokenAccount: item.pubkey || null,
    program: programLabel,
    symbol: known ? known.symbol : null,
    name: known ? known.name : null,
    knownToken: Boolean(known),
    knownRank: known ? known.rank : 9999,
    amountRaw: String(amountObj.amount ?? "0"),
    decimals: typeof amountObj.decimals === "number" ? amountObj.decimals : null,
    uiAmount: Number.isFinite(uiAmount) ? uiAmount : null,
    uiAmountString: amountObj.uiAmountString ?? null,
    state: info.state || null,
    usdValue: null,
  };
}

export async function fetchSolanaWalletBalances(input = {}, deps = {}) {
  const norm = normalizeSolanaWalletInput(input);
  if (!norm.ok) {
    return { ok: false, error: norm.error };
  }
  const fetchFn = deps.fetchFn || fetch;
  const { wallet, includeZero } = norm;

  const [balRes, splRes, t22Res] = await Promise.all([
    callSolanaRpc("getBalance", [wallet, { commitment: "confirmed" }], { fetchFn }),
    callSolanaRpc(
      "getTokenAccountsByOwner",
      [wallet, { programId: SPL_TOKEN_PROGRAM_ID }, { encoding: "jsonParsed", commitment: "confirmed" }],
      { fetchFn, rpcs: [TOKEN_CHAINS.solana.rpc] }
    ),
    callSolanaRpc(
      "getTokenAccountsByOwner",
      [wallet, { programId: TOKEN_2022_PROGRAM_ID }, { encoding: "jsonParsed", commitment: "confirmed" }],
      { fetchFn, rpcs: [TOKEN_CHAINS.solana.rpc] }
    ),
  ]);

  if (!balRes.ok && !splRes.ok && !t22Res.ok) {
    return {
      ok: false,
      error: `Solana mainnet RPC unavailable: ${balRes.error || splRes.error || "unknown error"}`,
    };
  }

  const lamports = typeof balRes.result?.value === "number" ? balRes.result.value : null;
  const solBalance = lamports !== null ? Number((lamports / 1e9).toFixed(9)) : null;
  const slot =
    balRes.result?.context?.slot ??
    splRes.result?.context?.slot ??
    t22Res.result?.context?.slot ??
    null;

  const rawSpl = Array.isArray(splRes.result?.value) ? splRes.result.value : [];
  const rawT22 = Array.isArray(t22Res.result?.value) ? t22Res.result.value : [];

  const parsed = [
    ...rawSpl.map((item) => parseTokenAccountItem(item, "spl-token")),
    ...rawT22.map((item) => parseTokenAccountItem(item, "token-2022")),
  ].filter(Boolean);

  const filtered = includeZero ? parsed : parsed.filter((t) => (t.uiAmount ?? 0) > 0);
  filtered.sort((a, b) => {
    if (a.knownToken !== b.knownToken) return a.knownToken ? -1 : 1;
    if (a.knownRank !== b.knownRank) return a.knownRank - b.knownRank;
    const diff = (b.uiAmount ?? 0) - (a.uiAmount ?? 0);
    if (diff !== 0) return diff;
    return a.mint.localeCompare(b.mint);
  });

  const tokens = filtered.map(({ knownRank, ...rest }) => rest);
  const fetchedAt = new Date().toISOString();
  const facts = {
    chain: "solana",
    network: "mainnet-beta",
    wallet,
    slot,
    nativeSol: {
      lamports,
      uiAmount: solBalance,
      decimals: 9,
      usdValue: null,
    },
    tokenAccountCount: tokens.length,
    knownTokenCount: tokens.filter((t) => t.knownToken).length,
    tokens,
  };
  const factsHash = crypto.createHash("sha256").update(JSON.stringify(facts)).digest("hex");

  return {
    ok: true,
    ...facts,
    totalAccountsScanned: parsed.length,
    usdValueComputed: false,
    sources: {
      balanceRpc: balRes.ok ? balRes.rpc : null,
      splTokenRpc: splRes.ok ? splRes.rpc : null,
      token2022Rpc: t22Res.ok ? t22Res.rpc : null,
    },
    disclaimer: "Informational only, not investment advice.",
    fetchedAt,
    audit_receipt: {
      facts_hash: `sha256:${factsHash}`,
      slot,
      fetched_at: fetchedAt,
    },
  };
}
