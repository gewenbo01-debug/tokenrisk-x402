import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import fs from "node:fs";
import http from "node:http";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { diffBaseTokenWatch, inspectBaseTokenWatch } from "../src/baseWatch.js";
import { analyzeTokenRisk } from "../src/riskEngine.js";
import { routeRequest } from "../src/router.js";
import { fetchSolanaWalletBalances } from "../src/solanaWallet.js";
import { buildZipBuffer, getKitManifest, issueOrderToken, verifyOnChainStablecoinOrder, verifyOrderToken } from "../src/txVerifier.js";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const USDC_BASE = "0x833589fcd6edb6e08f4c7c32d4f71b54bda02913";
const SCAM_ADDR = "0x1111111111111111111111111111111111111111";
const USDC_SOL = "EPjFWdd5AufqSSqeM2qN1xzybapC8G4wEGGkZwyTDt1v";
const SCAM_SOL = "ScamMint11111111111111111111111111111111111";

function mockFetch(url, opts = {}) {
  const u = String(url);
  if (u.includes("rugcheck.xyz")) {
    const isScam = u.includes(SCAM_SOL);
    return Promise.resolve(
      new Response(
        JSON.stringify(
          isScam
            ? {
                tokenProgram: "TokenzQdBNbLqP5VEhdkAS6EPFLC1PHnBqCXEpPxuEb",
                score: 9500,
                score_normalised: 95,
                lpLockedPct: 0,
                risks: [
                  { name: "Freeze Authority still enabled", level: "danger", description: "Freeze enabled", score: 5000 },
                  { name: "Mint Authority still enabled", level: "danger", description: "Mint enabled", score: 5000 },
                ],
              }
            : {
                tokenProgram: "TokenkegQfeZyiNwAJbNbGKPFXCWuBvf9Ss623VQ5DA",
                score: 1,
                score_normalised: 1,
                lpLockedPct: 99.5,
                risks: [],
              }
        ),
        { status: 200 }
      )
    );
  }
  if (u.includes("gopluslabs.io")) {
    const isScam = u.toLowerCase().includes(SCAM_ADDR);
    const addr = isScam ? SCAM_ADDR : USDC_BASE;
    return Promise.resolve(
      new Response(
        JSON.stringify({
          code: 1,
          result: {
            [addr]: isScam
              ? {
                  token_name: "RugCoin",
                  token_symbol: "RUG",
                  is_honeypot: "1",
                  is_open_source: "0",
                  owner_change_balance: "1",
                  buy_tax: "0.05",
                  sell_tax: "0.99",
                  holder_count: "42",
                  holders: [{ percent: "0.85" }],
                }
              : {
                  token_name: "USD Coin",
                  token_symbol: "USDC",
                  is_honeypot: "0",
                  is_open_source: "1",
                  is_proxy: "1",
                  buy_tax: "0",
                  sell_tax: "0",
                  holder_count: "2500000",
                  holders: [{ percent: "0.05" }],
                },
          },
        }),
        { status: 200 }
      )
    );
  }
  if (u.includes("dexscreener.com")) {
    const isScam = u.toLowerCase().includes(SCAM_ADDR);
    const isSolSafe = u.includes(USDC_SOL);
    const isSolScam = u.includes(SCAM_SOL);
    let pairs;
    if (isSolSafe) {
      pairs = [
        {
          chainId: "solana",
          dexId: "raydium",
          baseToken: { name: "USD Coin", symbol: "USDC" },
          quoteToken: { symbol: "SOL" },
          liquidity: { usd: 25000000 },
          volume: { h24: 48000000 },
          priceUsd: "1.00",
        },
      ];
    } else if (isSolScam) {
      pairs = [
        {
          chainId: "solana",
          dexId: "pumpfun",
          baseToken: { name: "SolRug", symbol: "SRUG" },
          quoteToken: { symbol: "SOL" },
          liquidity: { usd: 1200 },
          volume: { h24: 90000 },
        },
      ];
    } else if (isScam) {
      pairs = [{ chainId: "base", dexId: "uniswap", liquidity: { usd: 900 }, volume: { h24: 45000 } }];
    } else {
      pairs = [{ chainId: "base", dexId: "aerodrome", liquidity: { usd: 85000000 }, volume: { h24: 120000000 }, priceUsd: "1.00" }];
    }
    return Promise.resolve(new Response(JSON.stringify({ pairs }), { status: 200 }));
  }
  if (u.includes("honeypot.is")) {
    const isScam = u.toLowerCase().includes(SCAM_ADDR);
    return Promise.resolve(
      new Response(
        JSON.stringify({
          token: { name: isScam ? "RugCoin" : "USD Coin", symbol: isScam ? "RUG" : "USDC", totalHolders: isScam ? 42 : 2500000 },
          honeypotResult: { isHoneypot: isScam, honeypotReason: isScam ? "Execution reverted on transfer" : null },
          simulationResult: { buyTax: isScam ? 5 : 0, sellTax: isScam ? 99 : 0, transferTax: 0 },
        }),
        { status: 200 }
      )
    );
  }
  // Mock EVM & Solana RPC
  const body = opts.body ? JSON.parse(opts.body) : {};
  if (body.method === "getAccountInfo") {
    const mint = body.params?.[0];
    const isSolScam = mint === SCAM_SOL;
    return Promise.resolve(
      new Response(
        JSON.stringify({
          jsonrpc: "2.0",
          id: 1,
          result: {
            value: {
              owner: isSolScam ? "TokenzQdBNbLqP5VEhdkAS6EPFLC1PHnBqCXEpPxuEb" : "TokenkegQfeZyiNwAJbNbGKPFXCWuBvf9Ss623VQ5DA",
              data: {
                parsed: {
                  type: "mint",
                  info: isSolScam
                    ? {
                        decimals: 6,
                        supply: "1000000000",
                        mintAuthority: "ScamAuth1111111111111111111111111111111111",
                        freezeAuthority: "ScamAuth1111111111111111111111111111111111",
                        extensions: [{ extension: "permanentDelegate" }],
                      }
                    : {
                        decimals: 6,
                        supply: "8521141853798451",
                        mintAuthority: "BJE5MMbqXjVwjAF7oxwPYXnTXDyspzZyt4vwenNw5ruG",
                        freezeAuthority: "7dGbd2QZcCKcTndnHcTL8q7SMVXAkp688NTQYwrRCrar",
                      },
                },
              },
            },
          },
        }),
        { status: 200 }
      )
    );
  }
  if (body.method === "getBalance") {
    return Promise.resolve(
      new Response(JSON.stringify({ jsonrpc: "2.0", id: 1, result: { context: { slot: 310000123 }, value: 2500000000 } }), {
        status: 200,
      })
    );
  }
  if (body.method === "getTokenAccountsByOwner") {
    const prog = body.params?.[1]?.programId;
    if (prog === "TokenzQdBNbLqP5VEhdkAS6EPFLC1PHnBqCXEpPxuEb") {
      return Promise.resolve(new Response(JSON.stringify({ jsonrpc: "2.0", id: 1, result: { context: { slot: 310000123 }, value: [] } }), { status: 200 }));
    }
    return Promise.resolve(
      new Response(
        JSON.stringify({
          jsonrpc: "2.0",
          id: 1,
          result: {
            context: { slot: 310000123 },
            value: [
              {
                pubkey: "AccUnknownBig111111111111111111111111111111",
                account: {
                  data: {
                    parsed: {
                      info: {
                        mint: "UnknownMint1111111111111111111111111111111",
                        state: "initialized",
                        tokenAmount: { amount: "500000000", decimals: 6, uiAmount: 500, uiAmountString: "500" },
                      },
                    },
                  },
                },
              },
              {
                pubkey: "AccUsdc111111111111111111111111111111111111",
                account: {
                  data: {
                    parsed: {
                      info: {
                        mint: USDC_SOL,
                        state: "initialized",
                        tokenAmount: { amount: "12340000", decimals: 6, uiAmount: 12.34, uiAmountString: "12.34" },
                      },
                    },
                  },
                },
              },
              {
                pubkey: "AccZero111111111111111111111111111111111111",
                account: {
                  data: {
                    parsed: {
                      info: {
                        mint: "ZeroMint1111111111111111111111111111111111",
                        state: "initialized",
                        tokenAmount: { amount: "0", decimals: 6, uiAmount: 0, uiAmountString: "0" },
                      },
                    },
                  },
                },
              },
            ],
          },
        }),
        { status: 200 }
      )
    );
  }
  if (body.method === "eth_getCode") {
    const target = String(body.params?.[0] || "").toLowerCase();
    if (target === SCAM_ADDR) {
      return Promise.resolve(new Response(JSON.stringify({ jsonrpc: "2.0", id: 1, result: "0x" }), { status: 200 }));
    }
    return Promise.resolve(new Response(JSON.stringify({ jsonrpc: "2.0", id: 1, result: "0x6080604040c10f19" }), { status: 200 }));
  }
  if (body.method === "eth_getStorageAt") {
    const slot = String(body.params?.[1] || "").toLowerCase();
    const isImpl = slot.startsWith("0x360894");
    const val = isImpl
      ? "0x0000000000000000000000002ce6311ddae708829bc0784c967b7d77d19fd779"
      : "0x0000000000000000000000000000000000000000000000000000000000000000";
    return Promise.resolve(new Response(JSON.stringify({ jsonrpc: "2.0", id: 1, result: val }), { status: 200 }));
  }
  if (body.method === "eth_call") {
    const dataHex = String(body.params?.[0]?.data || "").toLowerCase();
    const target = String(body.params?.[0]?.to || "").toLowerCase();
    if (dataHex === "0x313ce567") {
      return Promise.resolve(new Response(JSON.stringify({ jsonrpc: "2.0", id: 1, result: "0x" + (6n).toString(16).padStart(64, "0") }), { status: 200 }));
    }
    if (dataHex === "0x18160ddd") {
      const supply = target === SCAM_ADDR ? 1_000_000n : 3_500_000_000_000_000n;
      return Promise.resolve(new Response(JSON.stringify({ jsonrpc: "2.0", id: 1, result: "0x" + supply.toString(16).padStart(64, "0") }), { status: 200 }));
    }
    if (dataHex === "0x8da5cb5b") {
      const ownerWord =
        target === SCAM_ADDR
          ? "0x0000000000000000000000009999999999999999999999999999999999999999"
          : "0x0000000000000000000000000000000000000000000000000000000000000000";
      return Promise.resolve(new Response(JSON.stringify({ jsonrpc: "2.0", id: 1, result: ownerWord }), { status: 200 }));
    }
    if (dataHex === "0x5c975abb") {
      return Promise.resolve(new Response(JSON.stringify({ jsonrpc: "2.0", id: 1, result: "0x" + (target === SCAM_ADDR ? "1" : "0").padStart(64, "0") }), { status: 200 }));
    }
    return Promise.resolve(new Response(JSON.stringify({ jsonrpc: "2.0", id: 1, result: "0x" }), { status: 200 }));
  }
  if (body.method === "eth_getTransactionReceipt") {
    return Promise.resolve(
      new Response(
        JSON.stringify({
          jsonrpc: "2.0",
          id: 1,
          result: {
            status: "0x1",
            logs: [
              {
                address: "0xFd086bC7CD5C481DCC9C85ebE478A1C0b69FCbb9",
                topics: [
                  "0xddf252ad1be2c89b69c2b068fc378daa952ba7f163c4a11628f55a4df523b3ef",
                  "0x000000000000000000000000aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa",
                  "0x000000000000000000000000240c74a953fc04fe8cd713c68b53e94d9b449f8c",
                ],
                data: "0x" + (29_000_000n).toString(16).padStart(64, "0"),
              },
            ],
          },
        }),
        { status: 200 }
      )
    );
  }
  return Promise.resolve(new Response(JSON.stringify({ jsonrpc: "2.0", id: 1, result: "0x" }), { status: 200 }));
}

// 1. Safe token vs Honeypot detection
const safeRes = await analyzeTokenRisk({ chain: "base", address: USDC_BASE }, { fetchFn: mockFetch });
assert.equal(safeRes.ok, true);
assert.equal(safeRes.verdict, "ALLOW");
assert.ok(safeRes.safetyScore >= 85);

const scamRes = await analyzeTokenRisk({ chain: "base", address: SCAM_ADDR }, { fetchFn: mockFetch });
assert.equal(scamRes.ok, true);
assert.equal(scamRes.verdict, "BLOCK");
assert.equal(scamRes.preTradeGuard.allowSwap, false);
assert.ok(scamRes.safetyScore < 30);

// 1b. Solana SPL auto-detection + safe vs rug detection
const solSafe = await analyzeTokenRisk({ address: USDC_SOL }, { fetchFn: mockFetch });
assert.equal(solSafe.ok, true);
assert.equal(solSafe.chain, "solana");
assert.equal(solSafe.verdict, "ALLOW");
assert.ok(solSafe.safetyScore >= 85);

const solScam = await analyzeTokenRisk({ chain: "solana", address: SCAM_SOL }, { fetchFn: mockFetch });
assert.equal(solScam.ok, true);
assert.equal(solScam.chain, "solana");
assert.equal(solScam.verdict, "BLOCK");
assert.equal(solScam.preTradeGuard.allowSwap, false);
assert.ok(solScam.safetyScore < 30);

// 1c. Solana Mainnet Wallet & SPL Holdings lookup (known-first sort + null USD + disclaimer)
const solWallet = await fetchSolanaWalletBalances(
  { wallet: "vines1vzrYbzLMRdu58ou5XTby4qAqVRLmqo36NKPTg" },
  { fetchFn: mockFetch }
);
assert.equal(solWallet.ok, true);
assert.equal(solWallet.nativeSol.uiAmount, 2.5);
assert.equal(solWallet.nativeSol.usdValue, null);
assert.equal(solWallet.usdValueComputed, false);
assert.ok(solWallet.disclaimer.toLowerCase().includes("not investment advice"));
assert.equal(solWallet.tokens.length, 2); // zero balance filtered out
assert.equal(solWallet.tokens[0].symbol, "USDC"); // known token sorted before larger unknown token
assert.equal(solWallet.tokens[0].knownToken, true);
assert.equal(solWallet.tokens[1].knownToken, false);

// 2. Arbitrum USDT order verification + HMAC + ZIP structure
const txRes = await verifyOnChainStablecoinOrder({
  txHash: "0x" + "a".repeat(64),
  chain: "arbitrum",
  fetchFn: mockFetch,
});
assert.equal(txRes.verified, true);
assert.equal(txRes.token, "USDT");
assert.equal(txRes.amountUsd, 29);
const tokCheck = verifyOrderToken(txRes.orderToken);
assert.equal(tokCheck.valid, true);
const zip = buildZipBuffer();
assert.equal(zip.readUInt32LE(0), 0x04034b50);
assert.equal(getKitManifest().totalFiles, 8);

// 3. HTTP router tests (402-first GET/POST, HEAD, MCP, discovery, download)
const srv = http.createServer((req, res) => routeRequest(req, res, { fetchFn: mockFetch }));
await new Promise((r) => srv.listen(0, "127.0.0.1", r));
const port = srv.address().port;
const base = `http://127.0.0.1:${port}`;

try {
  const headRoot = await fetch(`${base}/`, { method: "HEAD" });
  assert.equal(headRoot.status, 200);
  const headMap = await fetch(`${base}/sitemap.xml`, { method: "HEAD" });
  assert.equal(headMap.status, 200);

  const sample = await (await fetch(`${base}/api/sample/token-risk`)).json();
  assert.equal(sample.sample, true);
  assert.equal(sample.verdict, "ALLOW");

  const unpaidGet = await fetch(`${base}/api/token-risk`);
  assert.equal(unpaidGet.status, 402);
  assert.ok(unpaidGet.headers.get("payment-required"));
  assert.ok((unpaidGet.headers.get("access-control-expose-headers") || "").includes("PAYMENT-REQUIRED"));

  const unpaidPost = await fetch(`${base}/api/pool-audit`, { method: "POST", body: "{}" });
  assert.equal(unpaidPost.status, 402);

  const badPaid = await fetch(`${base}/api/token-risk?address=not-an-address`, {
    headers: { "PAYMENT-SIGNATURE": Buffer.from(JSON.stringify({ x402Version: 2 })).toString("base64") },
  });
  assert.equal(badPaid.status, 400);

  const sampleWallet = await (await fetch(`${base}/api/sample/solana-wallet`)).json();
  assert.equal(sampleWallet.sample, true);
  assert.equal(sampleWallet.nativeSol.uiAmount, 2.5);

  const headWalletSample = await fetch(`${base}/api/sample/solana-wallet`, { method: "HEAD" });
  assert.equal(headWalletSample.status, 200);

  const unpaidSolWallet = await fetch(`${base}/api/solana-wallet`);
  assert.equal(unpaidSolWallet.status, 402);
  const unpaidSolWalletBody = await unpaidSolWallet.json();
  assert.equal(unpaidSolWalletBody.accepts[0].amount, "3000");
  assert.ok(unpaidSolWalletBody.extensions.bazaar.schema.properties.input.properties.queryParams.required.includes("wallet"));

  const badSolWallet = await fetch(`${base}/api/solana-wallet?wallet=invalid-wallet`, {
    headers: { "PAYMENT-SIGNATURE": Buffer.from(JSON.stringify({ x402Version: 2 })).toString("base64") },
  });
  assert.equal(badSolWallet.status, 400);

  const mcpList = await (
    await fetch(`${base}/mcp`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ jsonrpc: "2.0", id: 1, method: "tools/list", params: {} }),
    })
  ).json();
  assert.equal(mcpList.result.tools.length, 7);
  assert.equal(mcpList.result.tools[0].annotations.readOnlyHint, true);
  assert.equal(mcpList.result.tools[4].name, "get_solana_wallet_balances");
  assert.equal(mcpList.result.tools[5].name, "base_token_watch");
  assert.equal(mcpList.result.tools[6].name, "base_token_watch_diff");

  const watchSample = await (await fetch(`${base}/api/sample/base-token-watch`)).json();
  assert.equal(watchSample.sample, true);
  assert.equal(watchSample.decimals, 6);
  assert.equal(watchSample.totalSupplyFormatted, "3500000000");
  assert.equal(watchSample.eip1967.isProxy, true);
  assert.equal(watchSample.verdict, "GREEN");

  const watchDiffSample = await (await fetch(`${base}/api/sample/base-token-watch-diff`)).json();
  assert.equal(watchDiffSample.sample, true);
  assert.equal(watchDiffSample.tokenCount, 2);
  assert.ok(watchDiffSample.nextCursor);

  const watchDiffSecond = await diffBaseTokenWatch(
    { tokens: [USDC_BASE, SCAM_ADDR], cursor: watchDiffSample.nextCursor },
    { fetchFn: mockFetch }
  );
  assert.equal(watchDiffSecond.ok, true);
  assert.equal(watchDiffSecond.hasPreviousCursor, true);
  assert.equal(watchDiffSecond.changedCount, 0);

  const unpaidWatch = await fetch(`${base}/api/base/token-watch`);
  assert.equal(unpaidWatch.status, 402);
  assert.equal((await unpaidWatch.json()).accepts[0].amount, "3000");

  const unpaidWatchDiff = await fetch(`${base}/api/base/token-watch/diff`, { method: "POST", body: "{}" });
  assert.equal(unpaidWatchDiff.status, 402);
  assert.equal((await unpaidWatchDiff.json()).accepts[0].amount, "5000");

  const badWatch = await fetch(`${base}/api/base/token-watch?token=invalid`, {
    headers: { "PAYMENT-SIGNATURE": Buffer.from(JSON.stringify({ x402Version: 2 })).toString("base64") },
  });
  assert.equal(badWatch.status, 400);

  const badWatchDiff = await fetch(`${base}/api/base/token-watch/diff?tokens=invalid`, {
    headers: { "PAYMENT-SIGNATURE": Buffer.from(JSON.stringify({ x402Version: 2 })).toString("base64") },
  });
  assert.equal(badWatchDiff.status, 400);

  const x402Doc = await (await fetch(`${base}/.well-known/x402.json`)).json();
  assert.ok(x402Doc.sampleUrl.includes("/api/sample/token-risk"));
  assert.ok(x402Doc.resources.some((r) => r.endsWith("/api/solana-wallet")));
  assert.ok(x402Doc.resources.some((r) => r.endsWith("/api/base/token-watch")));
  assert.ok(x402Doc.resources.some((r) => r.endsWith("/api/base/token-watch/diff")));
  assert.equal(x402Doc.resources.some((r) => r.includes("/sample/") || r.includes("quick")), false);

  const tok = issueOrderToken({ payer: "0x1", chain: "base", txHash: "0x2", amountUsd: 29 });
  const zipRes = await fetch(`${base}/api/download-kit?token=${encodeURIComponent(tok)}`);
  assert.equal(zipRes.status, 200);
  const tmpZip = path.join(__dirname, "tmp-test.zip");
  fs.writeFileSync(tmpZip, Buffer.from(await zipRes.arrayBuffer()));
  fs.unlinkSync(tmpZip);
} finally {
  srv.close();
}

// 4. stdio MCP roundtrip
await new Promise((resolve, reject) => {
  const child = spawn("node", [path.resolve(__dirname, "../bin/cli.mjs"), "--stdio"], {
    stdio: ["pipe", "pipe", "pipe"],
  });
  let out = "";
  child.stdout.on("data", (d) => {
    out += d.toString();
    if (out.includes("scan_token_risk")) {
      child.kill();
      resolve();
    }
  });
  child.on("error", reject);
  child.stdin.write(JSON.stringify({ jsonrpc: "2.0", id: 9, method: "tools/list", params: {} }) + "\n");
});

console.log("ALL TOKENRISK TESTS PASSED");
