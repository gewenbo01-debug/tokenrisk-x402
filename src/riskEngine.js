/**
 * Multi-Oracle EVM & Base Token Risk Engine:
 * Aggregates On-Chain EVM RPC (ERC-20 metadata + owner + bytecode opcodes),
 * GoPlus Token Security, DexScreener DEX Liquidity, and Honeypot.is Simulation.
 */

import crypto from "node:crypto";
import { TOKEN_CHAINS } from "./config.js";

const CHAIN_ALIASES = {
  "8453": "base",
  base: "base",
  "1": "ethereum",
  eth: "ethereum",
  ethereum: "ethereum",
  "42161": "arbitrum",
  arb: "arbitrum",
  arbitrum: "arbitrum",
  "10": "optimism",
  op: "optimism",
  optimism: "optimism",
  "137": "polygon",
  matic: "polygon",
  polygon: "polygon",
  "56": "bsc",
  bnb: "bsc",
  bsc: "bsc",
  sol: "solana",
  solana: "solana",
  "solana-mainnet": "solana",
  "solana:5eykt4usfv8p8njdtrepy1vzqkqzkvdp": "solana",
};

export function normalizeChain(input = "base") {
  const key = CHAIN_ALIASES[String(input || "base").trim().toLowerCase()];
  return key ? TOKEN_CHAINS[key] : null;
}

export function isValidAddress(addr) {
  return typeof addr === "string" && /^0x[0-9a-fA-F]{40}$/.test(addr.trim());
}

export function isValidSolanaAddress(addr) {
  return typeof addr === "string" && /^[1-9A-HJ-NP-Za-km-z]{32,44}$/.test(addr.trim());
}

export function normalizeTokenInput(input = {}) {
  const address = String(input.address || input.token || "").trim();
  const rawChain = String(input.chain || input.network || "").trim();

  if (!rawChain && isValidSolanaAddress(address)) {
    return { ok: true, chain: TOKEN_CHAINS.solana, address };
  }

  const chainInput = rawChain || "base";
  const chain = normalizeChain(chainInput);
  if (!chain) {
    return {
      ok: false,
      error: `Unsupported chain '${chainInput}'. Supported: ${Object.keys(TOKEN_CHAINS).join(", ")}`,
    };
  }

  if (chain.id === "solana") {
    if (!isValidSolanaAddress(address)) {
      return {
        ok: false,
        error: "Invalid Solana SPL mint address. Expected Base58 public key (32-44 chars).",
      };
    }
    return { ok: true, chain, address };
  }

  if (!isValidAddress(address)) {
    return {
      ok: false,
      error: "Invalid ERC-20 token address. Expected 0x followed by 40 hex characters.",
    };
  }
  return { ok: true, chain, address: address.toLowerCase() };
}

export async function fetchWithTimeout(url, options = {}, timeoutMs = 4500, fetchFn = fetch) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    return await fetchFn(url, { ...options, signal: controller.signal });
  } finally {
    clearTimeout(timer);
  }
}

export function decodeAbiString(hex) {
  if (!hex || typeof hex !== "string" || !hex.startsWith("0x") || hex.length < 66) return null;
  const clean = hex.slice(2);
  try {
    // Dynamic ABI string: offset (32B) + length (32B) + data
    if (clean.length >= 128 && BigInt("0x" + clean.slice(0, 64)) === 32n) {
      const len = Number(BigInt("0x" + clean.slice(64, 128)));
      if (len > 0 && len <= 128 && clean.length >= 128 + len * 2) {
        return Buffer.from(clean.slice(128, 128 + len * 2), "hex")
          .toString("utf8")
          .replace(/\0/g, "")
          .trim();
      }
    }
    // bytes32 fallback (e.g. MKR)
    if (clean.length === 64) {
      return Buffer.from(clean, "hex").toString("utf8").replace(/\0/g, "").trim() || null;
    }
  } catch {
    return null;
  }
  return null;
}

export function decodeAbiAddress(hex) {
  if (!hex || typeof hex !== "string" || !hex.startsWith("0x") || hex.length < 66) return null;
  const addr = "0x" + hex.slice(-40).toLowerCase();
  if (/^0x0{40}$/.test(addr)) return "0x0000000000000000000000000000000000000000";
  return addr;
}

export function decodeAbiBool(hex) {
  if (!hex || typeof hex !== "string" || !hex.startsWith("0x") || hex.length < 66) return null;
  return BigInt(hex.slice(0, 66)) !== 0n;
}

export function decodeAbiUint(hex) {
  if (!hex || typeof hex !== "string" || !hex.startsWith("0x") || hex.length < 66) return null;
  try {
    return BigInt(hex.slice(0, 66));
  } catch {
    return null;
  }
}

export async function rpcCall(rpcUrl, method, params, fetchFn) {
  const res = await fetchWithTimeout(
    rpcUrl,
    {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ jsonrpc: "2.0", id: 1, method, params }),
    },
    3800,
    fetchFn
  );
  if (!res.ok) throw new Error(`RPC HTTP ${res.status}`);
  const data = await res.json();
  if (data.error) throw new Error(data.error.message || "RPC error");
  return data.result;
}

async function fetchOnChainTokenProbe(chain, address, fetchFn) {
  const [codeHex, nameHex, symHex, decHex, ownerHex, pausedHex] = await Promise.all([
    rpcCall(chain.rpc, "eth_getCode", [address, "latest"], fetchFn).catch(() => null),
    rpcCall(chain.rpc, "eth_call", [{ to: address, data: "0x06fdde03" }, "latest"], fetchFn).catch(() => null),
    rpcCall(chain.rpc, "eth_call", [{ to: address, data: "0x95d89b41" }, "latest"], fetchFn).catch(() => null),
    rpcCall(chain.rpc, "eth_call", [{ to: address, data: "0x313ce567" }, "latest"], fetchFn).catch(() => null),
    rpcCall(chain.rpc, "eth_call", [{ to: address, data: "0x8da5cb5b" }, "latest"], fetchFn).catch(() => null),
    rpcCall(chain.rpc, "eth_call", [{ to: address, data: "0x5c975abb" }, "latest"], fetchFn).catch(() => null),
  ]);

  const bytecode = typeof codeHex === "string" ? codeHex.toLowerCase() : "";
  const isContract = bytecode.length > 2;
  const codeBytes = isContract ? (bytecode.length - 2) / 2 : 0;

  const hasSelfDestruct = isContract && bytecode.includes("ff");
  const hasDelegateCall = isContract && bytecode.includes("f4");
  const hasMintSelector = isContract && bytecode.includes("40c10f19"); // mint(address,uint256)
  const hasPauseSelector = isContract && bytecode.includes("8456cb59"); // pause()

  const decimalsRaw = decodeAbiUint(decHex);
  return {
    available: isContract || Boolean(symHex),
    isContract,
    codeBytes,
    codeHash: isContract ? crypto.createHash("sha256").update(bytecode).digest("hex").slice(0, 16) : null,
    name: decodeAbiString(nameHex),
    symbol: decodeAbiString(symHex),
    decimals: decimalsRaw !== null && decimalsRaw <= 36n ? Number(decimalsRaw) : null,
    owner: decodeAbiAddress(ownerHex),
    isPaused: decodeAbiBool(pausedHex),
    bytecodeSignals: {
      hasDelegateCall,
      hasMintSelector,
      hasPauseSelector,
      hasSelfDestructByte: hasSelfDestruct,
    },
  };
}

async function fetchGoPlus(chain, address, fetchFn) {
  const url = `https://api.gopluslabs.io/api/v1/token_security/${chain.chainId}?contract_addresses=${address}`;
  const res = await fetchWithTimeout(url, { headers: { Accept: "application/json" } }, 4500, fetchFn);
  if (!res.ok) throw new Error(`GoPlus HTTP ${res.status}`);
  const data = await res.json();
  const entry = data?.result?.[address.toLowerCase()] || null;
  if (!entry) return { available: false };

  const flag = (k) => entry[k] === "1" || entry[k] === 1 || entry[k] === true;
  const num = (k) => {
    const v = Number(entry[k]);
    return Number.isFinite(v) ? v : null;
  };
  const holders = Array.isArray(entry.holders) ? entry.holders : [];
  const top5HolderPct = holders
    .slice(0, 5)
    .reduce((acc, h) => acc + (Number(h.percent) || 0) * 100, 0);

  const lpHolders = Array.isArray(entry.lp_holders) ? entry.lp_holders : [];
  const lpLockedPct = lpHolders
    .filter((h) => h.is_locked === 1 || h.is_locked === "1" || /0x0{36,}/i.test(String(h.address || "")))
    .reduce((acc, h) => acc + (Number(h.percent) || 0) * 100, 0);

  return {
    available: true,
    name: entry.token_name || null,
    symbol: entry.token_symbol || null,
    isOpenSource: flag("is_open_source"),
    isProxy: flag("is_proxy"),
    isHoneypot: flag("is_honeypot"),
    isMintable: flag("is_mintable"),
    canTakeBackOwnership: flag("can_take_back_ownership"),
    ownerChangeBalance: flag("owner_change_balance"),
    hiddenOwner: flag("hidden_owner"),
    selfdestruct: flag("selfdestruct"),
    isBlacklisted: flag("is_blacklisted"),
    isWhitelisted: flag("is_whitelisted"),
    tradingCooldown: flag("trading_cooldown"),
    transferPausable: flag("transfer_pausable"),
    cannotSellAll: flag("cannot_sell_all"),
    slippageModifiable: flag("slippage_modifiable"),
    buyTaxPct: num("buy_tax") !== null ? Number((num("buy_tax") * 100).toFixed(2)) : null,
    sellTaxPct: num("sell_tax") !== null ? Number((num("sell_tax") * 100).toFixed(2)) : null,
    holderCount: num("holder_count"),
    lpHolderCount: num("lp_holder_count"),
    top5HolderPct: Number(top5HolderPct.toFixed(2)),
    lpLockedPct: Number(Math.min(100, lpLockedPct).toFixed(2)),
    ownerAddress: entry.owner_address ? entry.owner_address.toLowerCase() : null,
    creatorAddress: entry.creator_address ? entry.creator_address.toLowerCase() : null,
  };
}

async function fetchDexScreener(chain, address, fetchFn) {
  const url = `https://api.dexscreener.com/latest/dex/tokens/${address}`;
  const res = await fetchWithTimeout(url, { headers: { Accept: "application/json" } }, 4500, fetchFn);
  if (!res.ok) throw new Error(`DexScreener HTTP ${res.status}`);
  const data = await res.json();
  const allPairs = Array.isArray(data?.pairs) ? data.pairs : [];
  const chainPairs = allPairs.filter((p) => String(p.chainId || "").toLowerCase() === chain.dexId);
  const pairs = chainPairs.length > 0 ? chainPairs : allPairs;
  pairs.sort((a, b) => (Number(b.liquidity?.usd) || 0) - (Number(a.liquidity?.usd) || 0));

  const top = pairs[0] || null;
  const totalLiquidityUsd = chainPairs.reduce((s, p) => s + (Number(p.liquidity?.usd) || 0), 0);
  const volume24hUsd = chainPairs.reduce((s, p) => s + (Number(p.volume?.h24) || 0), 0);

  return {
    available: chainPairs.length > 0,
    crossChainPairsCount: allPairs.length,
    pairCount: chainPairs.length,
    totalLiquidityUsd: Number(totalLiquidityUsd.toFixed(2)),
    volume24hUsd: Number(volume24hUsd.toFixed(2)),
    washRatio:
      totalLiquidityUsd > 0 ? Number((volume24hUsd / totalLiquidityUsd).toFixed(2)) : null,
    topPair: top
      ? {
          dexId: top.dexId,
          pairAddress: top.pairAddress,
          baseName: top.baseToken?.name || null,
          baseSymbol: top.baseToken?.symbol || null,
          quoteSymbol: top.quoteToken?.symbol || null,
          priceUsd: top.priceUsd ? Number(top.priceUsd) : null,
          fdvUsd: top.fdv ? Number(top.fdv) : null,
          liquidityUsd: Number((Number(top.liquidity?.usd) || 0).toFixed(2)),
          volume24hUsd: Number((Number(top.volume?.h24) || 0).toFixed(2)),
          buys24h: Number(top.txns?.h24?.buys || 0),
          sells24h: Number(top.txns?.h24?.sells || 0),
          pairCreatedAt: top.pairCreatedAt || null,
          ageHours: top.pairCreatedAt
            ? Number(((Date.now() - Number(top.pairCreatedAt)) / 3600000).toFixed(1))
            : null,
          url: top.url || null,
        }
      : null,
    pairsPreview: chainPairs.slice(0, 5).map((p) => ({
      dexId: p.dexId,
      pairAddress: p.pairAddress,
      quoteSymbol: p.quoteToken?.symbol || null,
      liquidityUsd: Number((Number(p.liquidity?.usd) || 0).toFixed(2)),
      volume24hUsd: Number((Number(p.volume?.h24) || 0).toFixed(2)),
    })),
  };
}

async function fetchHoneypotSim(chain, address, fetchFn) {
  const url = `https://api.honeypot.is/v2/IsHoneypot?address=${address}&chainID=${chain.chainId}`;
  const res = await fetchWithTimeout(url, { headers: { Accept: "application/json" } }, 4500, fetchFn);
  if (!res.ok) throw new Error(`Honeypot.is HTTP ${res.status}`);
  const data = await res.json();
  return {
    available: Boolean(data?.token),
    name: data?.token?.name || null,
    symbol: data?.token?.symbol || null,
    totalHolders: typeof data?.token?.totalHolders === "number" ? data.token.totalHolders : null,
    isHoneypot: Boolean(data?.honeypotResult?.isHoneypot),
    honeypotReason: data?.honeypotResult?.honeypotReason || null,
    buyTaxPct:
      typeof data?.simulationResult?.buyTax === "number"
        ? Number(data.simulationResult.buyTax.toFixed(2))
        : null,
    sellTaxPct:
      typeof data?.simulationResult?.sellTax === "number"
        ? Number(data.simulationResult.sellTax.toFixed(2))
        : null,
    transferTaxPct:
      typeof data?.simulationResult?.transferTax === "number"
        ? Number(data.simulationResult.transferTax.toFixed(2))
        : null,
    simulationSuccess: data?.simulationSuccess !== false,
    router: data?.pair?.router || null,
  };
}

async function fetchSolanaMintProbe(chain, address, fetchFn) {
  const rpcs = [chain.rpc, "https://solana-rpc.publicnode.com"].filter(Boolean);
  let result = null;
  let lastErr = null;
  for (const rpcUrl of [...new Set(rpcs)]) {
    try {
      result = await rpcCall(
        rpcUrl,
        "getAccountInfo",
        [address, { encoding: "jsonParsed" }],
        fetchFn
      );
      break;
    } catch (err) {
      lastErr = err;
    }
  }
  if (result === null && lastErr) throw lastErr;
  const val = result?.value || null;
  if (!val) {
    return { available: true, isContract: false };
  }
  const parsedInfo = val?.data?.parsed?.info || {};
  const ownerProgram = val?.owner || null;
  const isToken2022 = ownerProgram === "TokenzQdBNbLqP5VEhdkAS6EPFLC1PHnBqCXEpPxuEb";
  const extensions = Array.isArray(parsedInfo.extensions) ? parsedInfo.extensions : [];
  const transferFeeExt = extensions.find((e) => e?.extension === "transferFeeConfig")?.state || null;
  const hasPermanentDelegate = extensions.some((e) => e?.extension === "permanentDelegate");
  const hasTransferHook = extensions.some((e) => e?.extension === "transferHook");
  const transferFeeBps =
    transferFeeExt?.newerTransferFee?.transferFeeBasisPoints ??
    transferFeeExt?.olderTransferFee?.transferFeeBasisPoints ??
    null;

  return {
    available: true,
    isContract: val?.data?.parsed?.type === "mint" || Boolean(ownerProgram),
    ownerProgram,
    isToken2022,
    decimals: typeof parsedInfo.decimals === "number" ? parsedInfo.decimals : null,
    supply: parsedInfo.supply || null,
    mintAuthority: parsedInfo.mintAuthority || null,
    freezeAuthority: parsedInfo.freezeAuthority || null,
    hasPermanentDelegate,
    hasTransferHook,
    transferFeePct:
      typeof transferFeeBps === "number" ? Number((transferFeeBps / 100).toFixed(2)) : null,
  };
}

async function fetchRugCheckSummary(address, fetchFn) {
  const url = `https://api.rugcheck.xyz/v1/tokens/${address}/report/summary`;
  const res = await fetchWithTimeout(url, { headers: { Accept: "application/json" } }, 4500, fetchFn);
  if (!res.ok) throw new Error(`RugCheck HTTP ${res.status}`);
  const data = await res.json();
  const risks = Array.isArray(data?.risks) ? data.risks : [];
  return {
    available: true,
    tokenProgram: data?.tokenProgram || null,
    tokenType: data?.tokenType || null,
    score: typeof data?.score === "number" ? data.score : null,
    scoreNormalised: typeof data?.score_normalised === "number" ? data.score_normalised : null,
    lpLockedPct:
      typeof data?.lpLockedPct === "number" ? Number(Math.min(100, data.lpLockedPct).toFixed(2)) : null,
    risks: risks.map((r) => ({
      name: r?.name || "risk",
      level: String(r?.level || "warn").toLowerCase(),
      description: r?.description || r?.value || "",
      score: typeof r?.score === "number" ? r.score : 0,
    })),
  };
}

function finalizeRiskVerdict({
  chain,
  address,
  name,
  symbol,
  decimals,
  buyTaxPct,
  sellTaxPct,
  transferTaxPct,
  ownership,
  dex,
  holders,
  safetyScore,
  redFlags,
  trustSignals,
  oracles,
}) {
  const clamped = Math.max(0, Math.min(100, Math.round(safetyScore)));
  const riskScore = 100 - clamped;
  const grade =
    clamped >= 85 ? "A" : clamped >= 70 ? "B" : clamped >= 55 ? "C" : clamped >= 35 ? "D" : "F";
  const hasCriticalFlag = redFlags.some(
    (f) =>
      f.startsWith("HONEYPOT_CONFIRMED") ||
      f.startsWith("OWNER_BALANCE_OVERRIDE") ||
      f.startsWith("NO_CONTRACT_BYTECODE") ||
      f.startsWith("NO_SOLANA_MINT_ACCOUNT") ||
      f.startsWith("PERMANENT_DELEGATE_RISK")
  );
  const verdict = hasCriticalFlag || clamped < 55 ? "BLOCK" : clamped < 80 ? "WARN" : "ALLOW";

  const totalLiquidityUsd = dex.totalLiquidityUsd || 0;
  const maxRecommendedSlippage =
    verdict === "BLOCK"
      ? 0
      : Math.min(12, Math.max(0.5, Number(((sellTaxPct || 0) + (transferTaxPct || 0) + 1.0).toFixed(1))));
  const maxSuggestedPositionUsd =
    verdict === "BLOCK"
      ? 0
      : Math.round(Math.min(50000, Math.max(50, totalLiquidityUsd * 0.02)));

  return {
    ok: true,
    auditedAt: new Date().toISOString(),
    chain: chain.id,
    chainId: chain.chainId,
    chainName: chain.name,
    explorerUrl: `${chain.explorer}${address}`,
    address,
    name,
    symbol,
    decimals: decimals ?? null,
    safetyScore: clamped,
    riskScore,
    grade,
    verdict,
    taxes: {
      buyTaxPct,
      sellTaxPct,
      transferTaxPct,
    },
    ownership,
    liquidity: {
      totalLiquidityUsd,
      volume24hUsd: dex.volume24hUsd || 0,
      washRatio: dex.washRatio ?? null,
      pairCount: dex.pairCount || 0,
      topPair: dex.topPair || null,
      pairsPreview: dex.pairsPreview || [],
    },
    holders,
    preTradeGuard: {
      allowSwap: verdict !== "BLOCK",
      verdict,
      recommendedMaxSlippagePct: maxRecommendedSlippage,
      maxSuggestedPositionUsd,
      circuitBreakerReasons: verdict === "BLOCK" ? redFlags.slice(0, 4) : [],
    },
    redFlags,
    trustSignals,
    oracles,
  };
}

async function analyzeSolanaTokenRisk(chain, address, fetchFn) {
  const [rpcRes, rugRes, dexRes] = await Promise.allSettled([
    fetchSolanaMintProbe(chain, address, fetchFn),
    fetchRugCheckSummary(address, fetchFn),
    fetchDexScreener(chain, address, fetchFn),
  ]);

  const solMint = rpcRes.status === "fulfilled" ? rpcRes.value : { available: false, error: rpcRes.reason?.message };
  const rugCheck = rugRes.status === "fulfilled" ? rugRes.value : { available: false, error: rugRes.reason?.message };
  const dex = dexRes.status === "fulfilled" ? dexRes.value : { available: false, error: dexRes.reason?.message };

  const symbol = dex.topPair?.baseSymbol || (address === "EPjFWdd5AufqSSqeM2qN1xzybapC8G4wEGGkZwyTDt1v" ? "USDC" : "SPL");
  const name = dex.topPair?.baseName || (symbol === "USDC" ? "USD Coin" : symbol);
  const totalLiquidityUsd = dex.totalLiquidityUsd || 0;

  let safetyScore = 100;
  const redFlags = [];
  const trustSignals = [];

  if (solMint.available && !solMint.isContract) {
    safetyScore -= 85;
    redFlags.push("NO_SOLANA_MINT_ACCOUNT: Mint account does not exist or is uninitialized on Solana mainnet.");
  }

  const isEstablishedInstitutional =
    totalLiquidityUsd >= 2_000_000 || (rugCheck.available && (rugCheck.scoreNormalised ?? 99) <= 10);

  if (solMint.mintAuthority) {
    if (isEstablishedInstitutional) {
      trustSignals.push(`Regulated/high-liquidity mint authority present (${solMint.mintAuthority.slice(0, 8)}...).`);
    } else {
      safetyScore -= 25;
      redFlags.push(`SOLANA_MINT_AUTHORITY_ACTIVE: Supply can be minted (${solMint.mintAuthority}).`);
    }
  } else if (solMint.available && solMint.isContract) {
    trustSignals.push("Solana mint authority revoked (fixed supply).");
  }

  if (solMint.freezeAuthority) {
    if (isEstablishedInstitutional) {
      trustSignals.push(`Regulated/high-liquidity freeze authority present (${solMint.freezeAuthority.slice(0, 8)}...).`);
    } else {
      safetyScore -= 25;
      redFlags.push(`SOLANA_FREEZE_AUTHORITY_ACTIVE: Accounts can be frozen (${solMint.freezeAuthority}).`);
    }
  } else if (solMint.available && solMint.isContract) {
    trustSignals.push("Solana freeze authority revoked (holders cannot be frozen).");
  }

  if (solMint.hasPermanentDelegate) {
    safetyScore -= 45;
    redFlags.push("PERMANENT_DELEGATE_RISK: Token-2022 permanent delegate can burn or transfer holder balances.");
  }
  if (solMint.hasTransferHook) {
    safetyScore -= 15;
    redFlags.push("TRANSFER_HOOK_ACTIVE: Token-2022 custom transfer hook executes external program logic.");
  }
  const transferTaxPct = solMint.transferFeePct ?? 0;
  if (transferTaxPct >= 10) {
    safetyScore -= 30;
    redFlags.push(`HIGH_TRANSFER_FEE: Token-2022 enforces ${transferTaxPct}% transfer fee.`);
  } else if (transferTaxPct > 0) {
    safetyScore -= 8;
    redFlags.push(`TRANSFER_FEE_PRESENT: Token-2022 enforces ${transferTaxPct}% transfer fee.`);
  }

  if (rugCheck.available) {
    const dangers = rugCheck.risks.filter((r) => r.level === "danger" || r.level === "critical");
    const warns = rugCheck.risks.filter((r) => r.level !== "danger" && r.level !== "critical");
    for (const r of dangers.slice(0, 4)) {
      safetyScore -= 22;
      redFlags.push(`RUGCHECK_DANGER: ${r.name}${r.description ? ` — ${r.description}` : ""}`);
    }
    for (const r of warns.slice(0, 3)) {
      safetyScore -= 10;
      redFlags.push(`RUGCHECK_WARN: ${r.name}${r.description ? ` — ${r.description}` : ""}`);
    }
    if (rugCheck.risks.length === 0) {
      trustSignals.push(`RugCheck clean (normalized risk ${rugCheck.scoreNormalised ?? 0}/100, 0 alerts).`);
    }
    if (rugCheck.lpLockedPct !== null && rugCheck.lpLockedPct < 50 && totalLiquidityUsd < 500_000) {
      safetyScore -= 15;
      redFlags.push(`LOW_LP_LOCK: Only ${rugCheck.lpLockedPct}% LP locked on RugCheck.`);
    } else if (rugCheck.lpLockedPct !== null && rugCheck.lpLockedPct >= 80) {
      trustSignals.push(`High LP lock (${rugCheck.lpLockedPct}%).`);
    }
  }

  if (dex.available) {
    if (totalLiquidityUsd < 5000) {
      safetyScore -= 28;
      redFlags.push(`THIN_LIQUIDITY: Only $${totalLiquidityUsd.toLocaleString()} USD on-chain DEX liquidity.`);
    } else if (totalLiquidityUsd < 25000) {
      safetyScore -= 10;
      redFlags.push(`MODERATE_LIQUIDITY: $${totalLiquidityUsd.toLocaleString()} USD Solana DEX liquidity.`);
    } else {
      trustSignals.push(`Deep Solana DEX liquidity ($${Math.round(totalLiquidityUsd).toLocaleString()} USD across ${dex.pairCount} pairs).`);
    }
    if (dex.washRatio !== null && dex.washRatio > 25 && totalLiquidityUsd < 100_000) {
      safetyScore -= 12;
      redFlags.push(`WASH_VOLUME_ANOMALY: 24h volume is ${dex.washRatio}x pool liquidity.`);
    }
  } else {
    safetyScore -= 18;
    redFlags.push("NO_DEX_LIQUIDITY: No active Solana DEX pool indexed on DexScreener.");
  }

  const sourcesOk = [solMint.available, rugCheck.available, dex.available].filter(Boolean).length;

  return finalizeRiskVerdict({
    chain,
    address,
    name,
    symbol,
    decimals: solMint.decimals,
    buyTaxPct: 0,
    sellTaxPct: transferTaxPct,
    transferTaxPct,
    ownership: {
      ownerAddress: solMint.mintAuthority || null,
      freezeAuthority: solMint.freezeAuthority || null,
      tokenProgram: solMint.ownerProgram || rugCheck.tokenProgram || null,
      isToken2022: Boolean(solMint.isToken2022),
      isRenounced: solMint.available ? !solMint.mintAuthority && !solMint.freezeAuthority : false,
      isProxy: false,
      isOpenSource: true,
      isMintable: Boolean(solMint.mintAuthority),
      canTakeBackOwnership: false,
      ownerChangeBalance: Boolean(solMint.hasPermanentDelegate),
      isBlacklisted: Boolean(solMint.freezeAuthority),
      isPaused: false,
      codeBytes: 0,
      codeHash: null,
    },
    dex,
    holders: {
      holderCount: null,
      lpHolderCount: null,
      top5HolderPct: null,
      lpLockedPct: rugCheck.lpLockedPct ?? null,
    },
    safetyScore,
    redFlags,
    trustSignals,
    oracles: {
      sourcesSucceeded: sourcesOk,
      onChainRpc: Boolean(solMint.available),
      rugCheck: Boolean(rugCheck.available),
      dexScreener: Boolean(dex.available),
      goPlus: false,
      honeypotSim: false,
    },
  });
}

export async function analyzeTokenRisk(input = {}, deps = {}) {
  const normalized = normalizeTokenInput(input);
  if (!normalized.ok) {
    return { ok: false, error: normalized.error };
  }

  const { chain, address } = normalized;
  const fetchFn = deps.fetchFn || fetch;

  if (chain.id === "solana") {
    return analyzeSolanaTokenRisk(chain, address, fetchFn);
  }

  const [rpcRes, goPlusRes, dexRes, hpRes] = await Promise.allSettled([
    fetchOnChainTokenProbe(chain, address, fetchFn),
    fetchGoPlus(chain, address, fetchFn),
    fetchDexScreener(chain, address, fetchFn),
    fetchHoneypotSim(chain, address, fetchFn),
  ]);

  const onChain = rpcRes.status === "fulfilled" ? rpcRes.value : { available: false, error: rpcRes.reason?.message };
  const goPlus = goPlusRes.status === "fulfilled" ? goPlusRes.value : { available: false, error: goPlusRes.reason?.message };
  const dex = dexRes.status === "fulfilled" ? dexRes.value : { available: false, error: dexRes.reason?.message };
  const honeypot = hpRes.status === "fulfilled" ? hpRes.value : { available: false, error: hpRes.reason?.message };

  const symbol = onChain.symbol || goPlus.symbol || honeypot.symbol || dex.topPair?.baseSymbol || "UNKNOWN";
  const name = onChain.name || goPlus.name || honeypot.name || symbol;

  const buyTaxPct = honeypot.buyTaxPct ?? goPlus.buyTaxPct ?? null;
  const sellTaxPct = honeypot.sellTaxPct ?? goPlus.sellTaxPct ?? null;
  const transferTaxPct = honeypot.transferTaxPct ?? 0;

  const ownerAddress = onChain.owner || goPlus.ownerAddress || null;
  const isRenounced =
    ownerAddress === "0x0000000000000000000000000000000000000000" || ownerAddress === "";

  let safetyScore = 100;
  const redFlags = [];
  const trustSignals = [];

  if (onChain.available && !onChain.isContract) {
    safetyScore -= 85;
    redFlags.push("NO_CONTRACT_BYTECODE: Address is not a deployed token contract on this chain.");
  }

  if (honeypot.isHoneypot || goPlus.isHoneypot) {
    safetyScore -= 70;
    redFlags.push(
      `HONEYPOT_CONFIRMED: Swap simulation or GoPlus flagged sell lock${honeypot.honeypotReason ? ` (${honeypot.honeypotReason})` : ""}.`
    );
  } else if (honeypot.available || goPlus.available) {
    trustSignals.push("No honeypot sell-lock detected across simulation & security oracle.");
  }

  if (goPlus.ownerChangeBalance) {
    safetyScore -= 45;
    redFlags.push("OWNER_BALANCE_OVERRIDE: Contract owner can arbitrarily modify holder balances.");
  }
  if (goPlus.canTakeBackOwnership) {
    safetyScore -= 30;
    redFlags.push("RECLAIMABLE_OWNERSHIP: Contract allows taking back renounced ownership.");
  }
  if (goPlus.hiddenOwner) {
    safetyScore -= 25;
    redFlags.push("HIDDEN_OWNER: Privileged owner address obfuscated in contract.");
  }
  if (goPlus.selfdestruct) {
    safetyScore -= 35;
    redFlags.push("SELFDESTRUCT_RISK: Contract exposes selfdestruct logic.");
  }
  if (goPlus.cannotSellAll) {
    safetyScore -= 30;
    redFlags.push("CANNOT_SELL_ALL: Holders may be blocked from liquidating 100% of balance.");
  }

  if (sellTaxPct !== null) {
    if (sellTaxPct >= 25) {
      safetyScore -= 45;
      redFlags.push(`EXTREME_SELL_TAX: ${sellTaxPct}% sell tax detected.`);
    } else if (sellTaxPct >= 10) {
      safetyScore -= 20;
      redFlags.push(`HIGH_SELL_TAX: ${sellTaxPct}% sell tax detected.`);
    } else if (sellTaxPct >= 5) {
      safetyScore -= 8;
      redFlags.push(`ELEVATED_SELL_TAX: ${sellTaxPct}% sell tax.`);
    } else {
      trustSignals.push(`Low/zero swap taxes (buy ${buyTaxPct ?? 0}% / sell ${sellTaxPct}%).`);
    }
  }

  if (goPlus.slippageModifiable) {
    safetyScore -= 18;
    redFlags.push("DYNAMIC_TAX_MODIFIABLE: Tax/slippage parameters can be raised post-launch.");
  }
  if (goPlus.isBlacklisted) {
    safetyScore -= 8;
    redFlags.push("BLACKLIST_FUNCTION: Contract includes address freeze/blacklist logic.");
  }
  if (goPlus.transferPausable || onChain.isPaused) {
    safetyScore -= 8;
    redFlags.push("PAUSABLE_TRANSFERS: Token transfers can be paused by admin.");
  }
  if (goPlus.available && !goPlus.isOpenSource) {
    safetyScore -= 15;
    redFlags.push("UNVERIFIED_SOURCE: Contract source is not open-source verified.");
  } else if (goPlus.isOpenSource) {
    trustSignals.push("Open-source verified contract.");
  }

  const totalLiquidityUsd = dex.totalLiquidityUsd || 0;
  if (dex.available) {
    if (totalLiquidityUsd < 5000) {
      safetyScore -= 28;
      redFlags.push(`THIN_LIQUIDITY: Only $${totalLiquidityUsd.toLocaleString()} USD on-chain liquidity.`);
    } else if (totalLiquidityUsd < 25000) {
      safetyScore -= 10;
      redFlags.push(`MODERATE_LIQUIDITY: $${totalLiquidityUsd.toLocaleString()} USD DEX liquidity.`);
    } else {
      trustSignals.push(`Deep DEX liquidity ($${Math.round(totalLiquidityUsd).toLocaleString()} USD across ${dex.pairCount} pairs).`);
    }

    if (dex.washRatio !== null && dex.washRatio > 25 && totalLiquidityUsd < 100000) {
      safetyScore -= 12;
      redFlags.push(`WASH_VOLUME_ANOMALY: 24h volume is ${dex.washRatio}x pool liquidity.`);
    }
  } else {
    safetyScore -= 15;
    redFlags.push("NO_DEX_LIQUIDITY: No active DEX liquidity pool indexed on this chain.");
  }

  if (goPlus.available && goPlus.top5HolderPct > 55 && !goPlus.isProxy) {
    safetyScore -= 12;
    redFlags.push(`WHALE_CONCENTRATION: Top 5 holders control ${goPlus.top5HolderPct}% of supply.`);
  }

  const holders = goPlus.holderCount ?? honeypot.totalHolders ?? 0;
  if (holders >= 5000) {
    trustSignals.push(`Broad distribution (${holders.toLocaleString()}+ holders).`);
  }
  if (isRenounced) {
    trustSignals.push("Contract ownership renounced (zero address).");
  }
  if (goPlus.isMintable && holders < 10000) {
    safetyScore -= 10;
    redFlags.push("MINTABLE_SUPPLY: Supply can be inflated by privileged role.");
  }

  const sourcesOk = [onChain.available, goPlus.available, dex.available, honeypot.available].filter(Boolean).length;

  return finalizeRiskVerdict({
    chain,
    address,
    name,
    symbol,
    decimals: onChain.decimals,
    buyTaxPct,
    sellTaxPct,
    transferTaxPct,
    ownership: {
      ownerAddress,
      isRenounced,
      isProxy: Boolean(goPlus.isProxy),
      isOpenSource: Boolean(goPlus.isOpenSource),
      isMintable: Boolean(goPlus.isMintable),
      canTakeBackOwnership: Boolean(goPlus.canTakeBackOwnership),
      ownerChangeBalance: Boolean(goPlus.ownerChangeBalance),
      isBlacklisted: Boolean(goPlus.isBlacklisted),
      isPaused: Boolean(onChain.isPaused),
      codeBytes: onChain.codeBytes || 0,
      codeHash: onChain.codeHash || null,
    },
    dex,
    holders: {
      holderCount: holders || null,
      lpHolderCount: goPlus.lpHolderCount ?? null,
      top5HolderPct: goPlus.top5HolderPct ?? null,
      lpLockedPct: goPlus.lpLockedPct ?? null,
    },
    safetyScore,
    redFlags,
    trustSignals,
    oracles: {
      sourcesSucceeded: sourcesOk,
      onChainRpc: Boolean(onChain.available),
      goPlus: Boolean(goPlus.available),
      dexScreener: Boolean(dex.available),
      honeypotSim: Boolean(honeypot.available),
      rugCheck: false,
    },
  });
}
