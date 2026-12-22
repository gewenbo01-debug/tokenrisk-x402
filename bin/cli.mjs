#!/usr/bin/env node
/**
 * TokenRisk x402 CLI & Local stdio MCP Server.
 * Usage:
 *   npx -y github:gewenbo01-debug/tokenrisk-x402 --stdio
 *   npx -y github:gewenbo01-debug/tokenrisk-x402 --scan 0x833589fCD6eDb6E08f4c7C32D4f71b54bdA02913 --chain base
 *   npx -y github:gewenbo01-debug/tokenrisk-x402 --pool 0x833589fCD6eDb6E08f4c7C32D4f71b54bdA02913 --chain base
 *   npx -y github:gewenbo01-debug/tokenrisk-x402 --solana-wallet vines1vzrYbzLMRdu58ou5XTby4qAqVRLmqo36NKPTg
 */

import readline from "node:readline";
import { diffBaseTokenWatch, inspectBaseTokenWatch } from "../src/baseWatch.js";
import { handleMcpRequest } from "../src/mcp.js";
import { analyzeTokenRisk } from "../src/riskEngine.js";
import { fetchSolanaWalletBalances } from "../src/solanaWallet.js";

function parseArgs(argv) {
  const out = { stdio: false, chain: "", scan: "", pool: "", solanaWallet: "", watch: "", watchDiff: "", cursor: "", includeZero: false };
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    if (a === "--stdio") out.stdio = true;
    else if (a === "--chain" && argv[i + 1]) out.chain = argv[++i];
    else if (a === "--scan" && argv[i + 1]) out.scan = argv[++i];
    else if (a === "--pool" && argv[i + 1]) out.pool = argv[++i];
    else if (a === "--solana-wallet" && argv[i + 1]) out.solanaWallet = argv[++i];
    else if (a === "--watch" && argv[i + 1]) out.watch = argv[++i];
    else if (a === "--watch-diff" && argv[i + 1]) out.watchDiff = argv[++i];
    else if (a === "--cursor" && argv[i + 1]) out.cursor = argv[++i];
    else if (a === "--include-zero") out.includeZero = true;
  }
  return out;
}

const args = parseArgs(process.argv.slice(2));

if (args.stdio) {
  const rl = readline.createInterface({ input: process.stdin, crlfDelay: Infinity });
  rl.on("line", async (line) => {
    const trimmed = line.trim();
    if (!trimmed) return;
    try {
      const req = JSON.parse(trimmed);
      const res = await handleMcpRequest(req);
      process.stdout.write(`${JSON.stringify(res)}\n`);
    } catch (err) {
      process.stdout.write(
        `${JSON.stringify({ jsonrpc: "2.0", id: null, error: { code: -32700, message: err.message } })}\n`
      );
    }
  });
} else if (args.watch) {
  const result = await inspectBaseTokenWatch({ token: args.watch });
  if (!result.ok) {
    console.error(JSON.stringify(result, null, 2));
    process.exit(1);
  }
  console.log(JSON.stringify(result, null, 2));
} else if (args.watchDiff) {
  const result = await diffBaseTokenWatch({ tokens: args.watchDiff, cursor: args.cursor });
  if (!result.ok) {
    console.error(JSON.stringify(result, null, 2));
    process.exit(1);
  }
  console.log(JSON.stringify(result, null, 2));
} else if (args.solanaWallet) {
  const result = await fetchSolanaWalletBalances({ wallet: args.solanaWallet, includeZero: args.includeZero });
  if (!result.ok) {
    console.error(JSON.stringify(result, null, 2));
    process.exit(1);
  }
  console.log(JSON.stringify(result, null, 2));
} else {
  const target = args.pool || args.scan || "0x833589fCD6eDb6E08f4c7C32D4f71b54bdA02913";
  const result = await analyzeTokenRisk({ chain: args.chain, address: target });
  if (!result.ok) {
    console.error(JSON.stringify(result, null, 2));
    process.exit(1);
  }
  const output = args.pool
    ? {
        chain: result.chain,
        address: result.address,
        symbol: result.symbol,
        safetyScore: result.safetyScore,
        verdict: result.verdict,
        liquidity: result.liquidity,
        holders: result.holders,
      }
    : result;
  console.log(JSON.stringify(output, null, 2));
}
