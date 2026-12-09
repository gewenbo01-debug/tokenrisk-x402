/**
 * 5-Chain EVM USDC/USDT Receipt Verifier + HMAC License Issuer + Pure-Node ZIP Builder.
 */

import crypto from "node:crypto";
import { EVM_PAYMENT_CHAINS, LICENSE_SIGNING_SECRET, PAY_TO_ADDRESS, PRICING } from "./config.js";
import { buildKitFiles } from "./kitFiles.js";

const TRANSFER_TOPIC = "0xddf252ad1be2c89b69c2b068fc378daa952ba7f163c4a11628f55a4df523b3ef";

const CRC_TABLE = (() => {
  const table = new Uint32Array(256);
  for (let i = 0; i < 256; i++) {
    let c = i;
    for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    table[i] = c >>> 0;
  }
  return table;
})();

function crc32(buf) {
  let c = 0xffffffff;
  for (let i = 0; i < buf.length; i++) c = CRC_TABLE[(c ^ buf[i]) & 0xff] ^ (c >>> 8);
  return (c ^ 0xffffffff) >>> 0;
}

export function buildZipBuffer(files = buildKitFiles(), rootDir = "tokenrisk-bot-guard-kit/") {
  const localParts = [];
  const centralParts = [];
  let offset = 0;

  for (const file of files) {
    const nameBuf = Buffer.from(`${rootDir}${file.name}`, "utf8");
    const dataBuf = Buffer.from(file.content, "utf8");
    const crc = crc32(dataBuf);

    const local = Buffer.alloc(30 + nameBuf.length);
    local.writeUInt32LE(0x04034b50, 0);
    local.writeUInt16LE(20, 4);
    local.writeUInt16LE(0x0800, 6);
    local.writeUInt16LE(0x5421, 12);
    local.writeUInt32LE(crc, 14);
    local.writeUInt32LE(dataBuf.length, 18);
    local.writeUInt32LE(dataBuf.length, 22);
    local.writeUInt16LE(nameBuf.length, 26);
    nameBuf.copy(local, 30);

    const central = Buffer.alloc(46 + nameBuf.length);
    central.writeUInt32LE(0x02014b50, 0);
    central.writeUInt16LE(20, 4);
    central.writeUInt16LE(20, 6);
    central.writeUInt16LE(0x0800, 8);
    central.writeUInt16LE(0x5421, 14);
    central.writeUInt32LE(crc, 16);
    central.writeUInt32LE(dataBuf.length, 20);
    central.writeUInt32LE(dataBuf.length, 24);
    central.writeUInt16LE(nameBuf.length, 28);
    central.writeUInt32LE(offset, 42);
    nameBuf.copy(central, 46);

    localParts.push(local, dataBuf);
    centralParts.push(central);
    offset += local.length + dataBuf.length;
  }

  const centralBuf = Buffer.concat(centralParts);
  const eocd = Buffer.alloc(22);
  eocd.writeUInt32LE(0x06054b50, 0);
  eocd.writeUInt16LE(files.length, 8);
  eocd.writeUInt16LE(files.length, 10);
  eocd.writeUInt32LE(centralBuf.length, 12);
  eocd.writeUInt32LE(offset, 16);

  return Buffer.concat([...localParts, centralBuf, eocd]);
}

export function getKitManifest() {
  const files = buildKitFiles();
  return {
    sku: "TOKENRISK-BOT-GUARD-KIT-V1",
    priceUsd: PRICING.kitUsd,
    totalFiles: files.length,
    totalBytes: files.reduce((a, f) => a + Buffer.byteLength(f.content, "utf8"), 0),
    totalLines: files.reduce((a, f) => a + f.content.split("\n").length, 0),
    files: files.map((f) => ({
      path: f.name,
      bytes: Buffer.byteLength(f.content, "utf8"),
      lines: f.content.split("\n").length,
    })),
  };
}

export function isValidTxHash(hash) {
  return typeof hash === "string" && /^0x[0-9a-fA-F]{64}$/.test(hash.trim());
}

export function issueOrderToken({ sku = "TOKENRISK-BOT-GUARD-KIT-V1", payer, chain, txHash, amountUsd }) {
  const payload = {
    sku,
    payer: String(payer || "").toLowerCase(),
    chain,
    txHash: String(txHash || "").toLowerCase(),
    amountUsd,
    issuedAt: new Date().toISOString(),
  };
  const encoded = Buffer.from(JSON.stringify(payload), "utf8").toString("base64url");
  const sig = crypto.createHmac("sha256", LICENSE_SIGNING_SECRET).update(encoded).digest("base64url");
  return `TOKENRISK-ORDER.${encoded}.${sig}`;
}

export function verifyOrderToken(token) {
  if (!token || typeof token !== "string" || !token.startsWith("TOKENRISK-ORDER.")) {
    return { valid: false, reason: "invalid_format" };
  }
  const parts = token.trim().split(".");
  if (parts.length !== 3) return { valid: false, reason: "invalid_segments" };
  const [, encoded, sig] = parts;
  const expected = crypto.createHmac("sha256", LICENSE_SIGNING_SECRET).update(encoded).digest("base64url");
  const sigBuf = Buffer.from(sig);
  const expBuf = Buffer.from(expected);
  if (sigBuf.length !== expBuf.length || !crypto.timingSafeEqual(sigBuf, expBuf)) {
    return { valid: false, reason: "invalid_signature" };
  }
  try {
    const payload = JSON.parse(Buffer.from(encoded, "base64url").toString("utf8"));
    return { valid: true, payload };
  } catch {
    return { valid: false, reason: "corrupt_payload" };
  }
}

function topicToAddress(topic) {
  if (!topic || typeof topic !== "string" || topic.length < 42) return "";
  return `0x${topic.slice(-40).toLowerCase()}`;
}

export async function verifyOnChainStablecoinOrder({
  txHash,
  chain = "base",
  minAmountUsd = PRICING.kitUsd,
  fetchFn = fetch,
}) {
  if (!isValidTxHash(txHash)) {
    return { verified: false, error: "Invalid EVM transaction hash format (expect 0x + 64 hex chars)." };
  }
  const chainCfg = EVM_PAYMENT_CHAINS[String(chain).toLowerCase()];
  if (!chainCfg) {
    return {
      verified: false,
      error: `Unsupported chain '${chain}'. Supported: ${Object.keys(EVM_PAYMENT_CHAINS).join(", ")}`,
    };
  }

  let rpcJson;
  try {
    const res = await fetchFn(chainCfg.rpc, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        jsonrpc: "2.0",
        id: 1,
        method: "eth_getTransactionReceipt",
        params: [txHash.trim()],
      }),
    });
    rpcJson = await res.json();
  } catch (err) {
    return { verified: false, error: `RPC fetch failed on ${chainCfg.name}: ${err.message}` };
  }

  const receipt = rpcJson?.result;
  if (!receipt) {
    return { verified: false, error: `Transaction not found or pending on ${chainCfg.name}.` };
  }
  if (receipt.status !== "0x1") {
    return { verified: false, error: `Transaction reverted on ${chainCfg.name}.` };
  }

  const targetAddr = PAY_TO_ADDRESS.toLowerCase();
  const minAtomic = BigInt(Math.round(minAmountUsd * 10 ** chainCfg.decimals));
  const logs = Array.isArray(receipt.logs) ? receipt.logs : [];

  for (const log of logs) {
    const logAddr = String(log.address || "").toLowerCase();
    let matchedToken = null;
    for (const [sym, tokenAddr] of Object.entries(chainCfg.tokens || {})) {
      if (logAddr === tokenAddr.toLowerCase()) {
        matchedToken = sym;
        break;
      }
    }
    if (!matchedToken) continue;
    const topics = Array.isArray(log.topics) ? log.topics : [];
    if (topics.length < 3 || String(topics[0]).toLowerCase() !== TRANSFER_TOPIC) continue;
    const fromAddr = topicToAddress(topics[1]);
    const toAddr = topicToAddress(topics[2]);
    if (toAddr !== targetAddr) continue;

    let value = 0n;
    try {
      value = BigInt(log.data || "0x0");
    } catch {
      continue;
    }

    if (value >= minAtomic) {
      const amountUsd = Number(value) / 10 ** chainCfg.decimals;
      const orderToken = issueOrderToken({
        payer: fromAddr,
        chain: chainCfg.id,
        txHash: txHash.trim(),
        amountUsd,
      });
      return {
        verified: true,
        chain: chainCfg.name,
        token: matchedToken,
        txHash: txHash.trim(),
        explorerUrl: `${chainCfg.explorer}${txHash.trim()}`,
        payer: fromAddr,
        recipient: targetAddr,
        amountUsd,
        orderToken,
        downloadUrl: `/api/download-kit?token=${encodeURIComponent(orderToken)}`,
      };
    }
  }

  return {
    verified: false,
    error: `No ${Object.keys(chainCfg.tokens).join("/")} transfer >= $${minAmountUsd} to ${PAY_TO_ADDRESS} found in ${chainCfg.name} tx logs.`,
  };
}
