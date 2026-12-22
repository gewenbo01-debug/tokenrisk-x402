/**
 * Base Token Watch & Cursor-Based Diff Engine:
 * Live Base Mainnet RPC evidence (decimals, totalSupply, owner, paused, EIP-1967 proxy slots,
 * bytecode admin selectors) + eligible Base DEX stable/major-quote pair telemetry + stateless
 * cursor diff for 1-10 ERC-20 tokens.
 */

import crypto from "node:crypto";
import { TOKEN_CHAINS } from "./config.js";
import {
  decodeAbiAddress,
  decodeAbiBool,
  decodeAbiString,
  decodeAbiUint,
  fetchWithTimeout,
  isValidAddress,
  rpcCall,
} from "./riskEngine.js";

const EIP1967_IMPL_SLOT = "0x360894a13ba1a3210667c828492db98dca3e2076cc3735a920a3ca505d382bbc";
const EIP1967_ADMIN_SLOT = "0xb53127684a568b3173ae13b9f8a6016e243e63b6e8ee1178d6a717850b5d6103";
const ZEPPELIN_IMPL_SLOT = "0x7050c9e0f4ca769c69bd3a8ef740bc37934f8e2c036e5a723fd8ee048ed3f8c3";
const ZERO_ADDRESS = "0x0000000000000000000000000000000000000000";
const ELIGIBLE_QUOTES = new Set(["USDC", "USDBC", "USDT", "DAI", "WETH", "ETH", "CBBTC"]);

export const DEFAULT_WATCH_TOKEN = "0x833589fcd6edb6e08f4c7c32d4f71b54bda02913";
export const DEFAULT_WATCH_DIFF_TOKENS = [
  "0x833589fcd6edb6e08f4c7c32d4f71b54bda02913",
  "0x4200000000000000000000000000000000000006",
];

function baseRpcEndpoints() {
  return [...new Set([TOKEN_CHAINS.base.rpc, "https://base-rpc.publicnode.com"].filter(Boolean))];
}

async function baseRpcCall(method, params, fetchFn) {
  const rpcs = baseRpcEndpoints();
  let lastErr = null;
  for (const rpcUrl of rpcs) {
    try {
      return await rpcCall(rpcUrl, method, params, fetchFn);
    } catch (err) {
      lastErr = err;
    }
  }
  throw lastErr || new Error("Base RPC unavailable");
}

function formatUnits(raw, decimals) {
  if (raw === null || raw === undefined) return null;
  const dec = Number.isInteger(decimals) && decimals >= 0 && decimals <= 36 ? decimals : 18;
  const s = raw.toString();
  if (dec === 0) return s;
  const padded = s.padStart(dec + 1, "0");
  const whole = padded.slice(0, -dec);
  const frac = padded.slice(-dec).replace(/0+$/, "").slice(0, 6);
  return frac ? `${whole}.${frac}` : whole;
}

function normalizeSlotAddress(slotHex) {
  const addr = decodeAbiAddress(slotHex);
  if (!addr || addr === ZERO_ADDRESS) return null;
  return addr;
}

function parseTokenList(raw) {
  if (Array.isArray(raw)) return raw.map((x) => String(x || "").trim()).filter(Boolean);
  if (typeof raw === "string") {
    return raw
      .split(/[\s,;]+/)
      .map((x) => x.trim())
      .filter(Boolean);
  }
  return [];
}

export function normalizeBaseWatchInput(input = {}) {
  const raw = String(input.token || input.address || "").trim();
  if (!isValidAddress(raw)) {
    return {
      ok: false,
      error: "Invalid Base ERC-20 token address. Expected 0x followed by 40 hex characters.",
    };
  }
  return { ok: true, token: raw.toLowerCase() };
}

export function decodeWatchCursor(cursorStr) {
  if (!cursorStr) return { ok: true, cursor: null };
  if (typeof cursorStr !== "string" || cursorStr.length > 16384) {
    return { ok: false, error: "Invalid watch cursor payload." };
  }
  try {
    const parsed = JSON.parse(Buffer.from(cursorStr, "base64url").toString("utf8"));
    if (!parsed || typeof parsed !== "object" || typeof parsed.states !== "object") {
      return { ok: false, error: "Malformed watch cursor structure." };
    }
    return { ok: true, cursor: parsed };
  } catch {
    return { ok: false, error: "Unable to decode base64url watch cursor." };
  }
}

export function encodeWatchCursor(checkedAt, snapshots) {
  const states = {};
  for (const s of snapshots) {
    states[s.token] = {
      totalSupplyRaw: s.totalSupplyRaw,
      owner: s.owner,
      paused: s.paused,
      implementation: s.eip1967.implementation,
      admin: s.eip1967.admin,
      liquidityUsd: s.eligiblePair?.liquidityUsd ?? null,
      priceUsd: s.eligiblePair?.priceUsd ?? null,
      riskScore: s.riskScore,
      verdict: s.verdict,
      stateHash: s.stateHash,
    };
  }
  return Buffer.from(JSON.stringify({ v: 1, ts: checkedAt, states }), "utf8").toString("base64url");
}

export function normalizeBaseWatchDiffInput(input = {}) {
  const rawList = parseTokenList(input.tokens ?? input.addresses ?? input.token ?? input.address);
  const deduped = [...new Set(rawList.map((t) => t.toLowerCase()))];
  if (deduped.length === 0 || deduped.length > 10) {
    return {
      ok: false,
      error: "Provide between 1 and 10 Base ERC-20 token addresses via 'tokens'.",
    };
  }
  for (const addr of deduped) {
    if (!isValidAddress(addr)) {
      return {
        ok: false,
        error: `Invalid Base ERC-20 address in tokens list: ${addr}`,
      };
    }
  }
  const cursorCheck = decodeWatchCursor(input.cursor);
  if (!cursorCheck.ok) return cursorCheck;
  return { ok: true, tokens: deduped, cursor: cursorCheck.cursor };
}

async function fetchEligibleBasePair(token, fetchFn) {
  const url = `https://api.dexscreener.com/latest/dex/tokens/${token}`;
  const res = await fetchWithTimeout(url, { headers: { Accept: "application/json" } }, 4500, fetchFn);
  if (!res.ok) throw new Error(`DexScreener HTTP ${res.status}`);
  const data = await res.json();
  const basePairs = (Array.isArray(data?.pairs) ? data.pairs : []).filter(
    (p) => String(p.chainId || "").toLowerCase() === "base"
  );
  if (!basePairs.length) return { available: false, pairCount: 0, eligiblePair: null };

  const tokenLower = token.toLowerCase();
  const directBasePairs = basePairs.filter(
    (p) => !p.baseToken?.address || String(p.baseToken.address).toLowerCase() === tokenLower
  );
  const poolSet = directBasePairs.length > 0 ? directBasePairs : basePairs;
  poolSet.sort((a, b) => (Number(b.liquidity?.usd) || 0) - (Number(a.liquidity?.usd) || 0));
  const eligible =
    poolSet.find((p) => ELIGIBLE_QUOTES.has(String(p.quoteToken?.symbol || "").toUpperCase())) ||
    poolSet[0];
  const isDirectBase = !eligible.baseToken?.address || String(eligible.baseToken.address).toLowerCase() === tokenLower;

  return {
    available: true,
    pairCount: basePairs.length,
    eligiblePair: {
      dexId: eligible.dexId || null,
      pairAddress: eligible.pairAddress || null,
      baseSymbol: eligible.baseToken?.symbol || null,
      quoteSymbol: eligible.quoteToken?.symbol || null,
      isStableQuote: ["USDC", "USDBC", "USDT", "DAI"].includes(
        String(eligible.quoteToken?.symbol || "").toUpperCase()
      ),
      priceUsd: isDirectBase && eligible.priceUsd ? Number(eligible.priceUsd) : null,
      liquidityUsd: Number((Number(eligible.liquidity?.usd) || 0).toFixed(2)),
      volume24hUsd: Number((Number(eligible.volume?.h24) || 0).toFixed(2)),
      fdvUsd: eligible.fdv ? Number(eligible.fdv) : null,
      ageHours: eligible.pairCreatedAt
        ? Number(((Date.now() - Number(eligible.pairCreatedAt)) / 3600000).toFixed(1))
        : null,
      url: eligible.url || null,
    },
  };
}

export async function inspectBaseTokenWatch(params = {}, deps = {}) {
  const norm = normalizeBaseWatchInput(params);
  if (!norm.ok) return norm;
  const fetchFn = deps.fetchFn || fetch;
  const token = norm.token;
  const now = new Date();
  const checkedAt = now.toISOString();
  const nextCheckAt = new Date(now.getTime() + 3600 * 1000).toISOString();

  const [
    codeHex,
    nameHex,
    symHex,
    decHex,
    supplyHex,
    ownerHex,
    getOwnerHex,
    pausedHex,
    implSlotHex,
    zeppelinSlotHex,
    adminSlotHex,
    dexRes,
  ] = await Promise.all([
    baseRpcCall("eth_getCode", [token, "latest"], fetchFn).catch(() => null),
    baseRpcCall("eth_call", [{ to: token, data: "0x06fdde03" }, "latest"], fetchFn).catch(() => null),
    baseRpcCall("eth_call", [{ to: token, data: "0x95d89b41" }, "latest"], fetchFn).catch(() => null),
    baseRpcCall("eth_call", [{ to: token, data: "0x313ce567" }, "latest"], fetchFn).catch(() => null),
    baseRpcCall("eth_call", [{ to: token, data: "0x18160ddd" }, "latest"], fetchFn).catch(() => null),
    baseRpcCall("eth_call", [{ to: token, data: "0x8da5cb5b" }, "latest"], fetchFn).catch(() => null),
    baseRpcCall("eth_call", [{ to: token, data: "0x893d20e8" }, "latest"], fetchFn).catch(() => null),
    baseRpcCall("eth_call", [{ to: token, data: "0x5c975abb" }, "latest"], fetchFn).catch(() => null),
    baseRpcCall("eth_getStorageAt", [token, EIP1967_IMPL_SLOT, "latest"], fetchFn).catch(() => null),
    baseRpcCall("eth_getStorageAt", [token, ZEPPELIN_IMPL_SLOT, "latest"], fetchFn).catch(() => null),
    baseRpcCall("eth_getStorageAt", [token, EIP1967_ADMIN_SLOT, "latest"], fetchFn).catch(() => null),
    fetchEligibleBasePair(token, fetchFn).catch(() => ({ available: false, pairCount: 0, eligiblePair: null })),
  ]);

  const bytecode = typeof codeHex === "string" ? codeHex.toLowerCase() : "";
  const isContract = bytecode.length > 2;
  const codeBytes = isContract ? (bytecode.length - 2) / 2 : 0;
  const codeHash = isContract ? crypto.createHash("sha256").update(bytecode).digest("hex").slice(0, 16) : null;

  const decimalsRaw = decodeAbiUint(decHex);
  const decimals = decimalsRaw !== null && decimalsRaw <= 36n ? Number(decimalsRaw) : null;
  const supplyBig = decodeAbiUint(supplyHex);
  const totalSupplyRaw = supplyBig !== null ? supplyBig.toString() : null;
  const totalSupplyFormatted = supplyBig !== null ? formatUnits(supplyBig, decimals) : null;

  const owner = decodeAbiAddress(ownerHex) || decodeAbiAddress(getOwnerHex);
  const ownerRenounced = owner === ZERO_ADDRESS;
  const paused = decodeAbiBool(pausedHex);
  const implementation = normalizeSlotAddress(implSlotHex) || normalizeSlotAddress(zeppelinSlotHex);
  const admin = normalizeSlotAddress(adminSlotHex);

  const hasMintSelector = isContract && bytecode.includes("40c10f19");
  const hasPauseSelector = isContract && bytecode.includes("8456cb59");
  const hasBlacklistSelector =
    isContract &&
    (bytecode.includes("0ecb93c0") || bytecode.includes("f9f92be4") || bytecode.includes("e47d6060"));

  const flags = [];
  let riskScore = 0;

  if (!isContract) {
    riskScore += 80;
    flags.push({ code: "NO_CONTRACT_BYTECODE", severity: "HIGH", detail: "Address has no deployed bytecode on Base." });
  }
  if (paused === true) {
    riskScore += 35;
    flags.push({ code: "TRANSFERS_PAUSED", severity: "HIGH", detail: "Contract paused() currently returns true." });
  }
  if (implementation) {
    riskScore += 15;
    flags.push({
      code: "EIP1967_UPGRADEABLE_PROXY",
      severity: "MEDIUM",
      detail: `EIP-1967 proxy points to implementation ${implementation}.`,
    });
  }
  if (owner && !ownerRenounced) {
    riskScore += 10;
    flags.push({ code: "ACTIVE_OWNER", severity: "LOW", detail: `Privileged owner address ${owner}.` });
  }
  if (hasMintSelector && !ownerRenounced) {
    riskScore += 15;
    flags.push({ code: "MINT_SELECTOR_PRESENT", severity: "MEDIUM", detail: "Bytecode exposes mint(address,uint256)." });
  }
  if (hasPauseSelector && !ownerRenounced) {
    riskScore += 10;
    flags.push({ code: "PAUSE_SELECTOR_PRESENT", severity: "LOW", detail: "Bytecode exposes pause()." });
  }
  if (hasBlacklistSelector && !ownerRenounced) {
    riskScore += 10;
    flags.push({ code: "BLACKLIST_SELECTOR_PRESENT", severity: "LOW", detail: "Bytecode contains blacklist/freeze selector." });
  }

  const lpUsd = dexRes.eligiblePair?.liquidityUsd ?? 0;
  if (!dexRes.available) {
    riskScore += 25;
    flags.push({ code: "NO_ELIGIBLE_BASE_PAIR", severity: "MEDIUM", detail: "No Base DEX pair indexed on DexScreener." });
  } else if (lpUsd < 5000) {
    riskScore += 30;
    flags.push({ code: "THIN_DEX_LIQUIDITY", severity: "HIGH", detail: `Eligible Base DEX LP is $${lpUsd}.` });
  } else if (lpUsd < 25000) {
    riskScore += 12;
    flags.push({ code: "MODERATE_DEX_LIQUIDITY", severity: "MEDIUM", detail: `Eligible Base DEX LP is $${lpUsd}.` });
  }

  riskScore = Math.max(0, Math.min(100, riskScore));
  const verdict = riskScore <= 25 ? "GREEN" : riskScore <= 55 ? "AMBER" : "RED";

  const statePayload = {
    token,
    decimals,
    totalSupplyRaw,
    owner,
    paused,
    implementation,
    admin,
    codeHash,
    liquidityBucket: lpUsd > 0 ? Math.round(lpUsd / 100) * 100 : 0,
  };
  const stateHash = crypto.createHash("sha256").update(JSON.stringify(statePayload)).digest("hex").slice(0, 24);

  return {
    ok: true,
    chain: "base",
    chainId: 8453,
    token,
    name: decodeAbiString(nameHex),
    symbol: decodeAbiString(symHex),
    decimals,
    totalSupplyRaw,
    totalSupplyFormatted,
    owner,
    ownerRenounced,
    paused,
    eip1967: {
      isProxy: Boolean(implementation),
      implementation,
      admin,
    },
    bytecode: {
      isContract,
      codeBytes,
      codeHash,
      hasMintSelector,
      hasPauseSelector,
      hasBlacklistSelector,
    },
    pairCount: dexRes.pairCount,
    eligiblePair: dexRes.eligiblePair,
    riskScore,
    verdict,
    flags,
    stateHash,
    checkedAt,
    nextCheckAt,
    disclaimer: "Evidenced Base RPC and DEX telemetry only; not investment advice.",
  };
}

function pctDelta(prevVal, currVal) {
  if (typeof prevVal !== "number" || typeof currVal !== "number" || prevVal === 0) return null;
  return Number((((currVal - prevVal) / prevVal) * 100).toFixed(2));
}

export async function diffBaseTokenWatch(params = {}, deps = {}) {
  const norm = normalizeBaseWatchDiffInput(params);
  if (!norm.ok) return norm;
  const fetchFn = deps.fetchFn || fetch;

  const snapshots = await Promise.all(
    norm.tokens.map((token) => inspectBaseTokenWatch({ token }, { fetchFn }))
  );

  const checkedAt = snapshots[0]?.checkedAt || new Date().toISOString();
  const nextCheckAt = snapshots[0]?.nextCheckAt || new Date(Date.now() + 3600 * 1000).toISOString();
  const prevStates = norm.cursor?.states || null;
  const changes = [];

  for (const snap of snapshots) {
    if (!prevStates || !prevStates[snap.token]) {
      continue;
    }
    const prev = prevStates[snap.token];
    const diffs = {};
    if (prev.owner !== snap.owner) diffs.owner = { from: prev.owner, to: snap.owner };
    if (prev.paused !== snap.paused) diffs.paused = { from: prev.paused, to: snap.paused };
    if (prev.implementation !== snap.eip1967.implementation) {
      diffs.implementation = { from: prev.implementation, to: snap.eip1967.implementation };
    }
    if (prev.admin !== snap.eip1967.admin) {
      diffs.admin = { from: prev.admin, to: snap.eip1967.admin };
    }
    if (prev.totalSupplyRaw !== snap.totalSupplyRaw) {
      diffs.totalSupplyRaw = { from: prev.totalSupplyRaw, to: snap.totalSupplyRaw };
    }
    if (prev.verdict !== snap.verdict) {
      diffs.verdict = { from: prev.verdict, to: snap.verdict };
    }
    const currLp = snap.eligiblePair?.liquidityUsd ?? null;
    const lpDeltaPct = pctDelta(prev.liquidityUsd, currLp);
    if (lpDeltaPct !== null && Math.abs(lpDeltaPct) >= 1) {
      diffs.liquidityUsd = { from: prev.liquidityUsd, to: currLp, deltaPct: lpDeltaPct };
    }
    const currPrice = snap.eligiblePair?.priceUsd ?? null;
    const priceDeltaPct = pctDelta(prev.priceUsd, currPrice);
    if (priceDeltaPct !== null && Math.abs(priceDeltaPct) >= 0.5) {
      diffs.priceUsd = { from: prev.priceUsd, to: currPrice, deltaPct: priceDeltaPct };
    }

    if (Object.keys(diffs).length > 0) {
      changes.push({
        token: snap.token,
        symbol: snap.symbol,
        verdict: snap.verdict,
        riskScore: snap.riskScore,
        diffs,
      });
    }
  }

  return {
    ok: true,
    chain: "base",
    chainId: 8453,
    tokenCount: snapshots.length,
    hasPreviousCursor: Boolean(prevStates),
    previousCheckedAt: norm.cursor?.ts || null,
    checkedAt,
    nextCheckAt,
    changedCount: changes.length,
    unchangedCount: prevStates ? snapshots.length - changes.length : 0,
    changes,
    snapshots: prevStates && changes.length > 0 ? undefined : snapshots,
    nextCursor: encodeWatchCursor(checkedAt, snapshots),
    disclaimer: "Evidenced Base RPC and DEX telemetry only; not investment advice.",
  };
}
