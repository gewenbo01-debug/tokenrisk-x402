export const PORT = Number(process.env.PORT || 3000);
export const SERVICE_ID = "io.github.gewenbo01-debug/tokenrisk-x402";
export const SERVICE_NAME = "TokenRisk x402";
export const SERVICE_VERSION = "1.3.0";
export const CANONICAL_URL = "https://tokenrisk.psyverse.fun";
export const GITHUB_REPO_URL = "https://github.com/gewenbo01-debug/tokenrisk-x402";
export const GLAMA_CONNECTOR_URL = "https://glama.ai/mcp/connectors/io.github.gewenbo01-debug/tokenrisk-x402";

export const PAY_TO_ADDRESS = "0x240C74A953Fc04Fe8cD713c68b53e94d9b449F8C";
export const ENS_NAME = "gewenbo.eth";
export const BASE_USDC_ADDRESS = "0x833589fCD6eDb6E08f4c7C32D4f71b54bdA02913";
export const FACILITATOR_URL = process.env.X402_FACILITATOR_URL || "https://facilitator.payai.network";

export const PAYMENT_PORTAL = "https://psyverse.fun/payment";
export const PAYPAL_KIT_URL = "https://paypal.me/gewenbo888/29";

export const LICENSE_SIGNING_SECRET =
  process.env.LICENSE_SIGNING_SECRET || "tokenrisk-x402-v1-hmac-signing-key-gewenbo";

export const PRICING = {
  tokenRiskUsd: 0.005,
  tokenRiskAtomic: "5000", // $0.005 USDC (6 decimals) on Base
  poolAuditUsd: 0.015,
  poolAuditAtomic: "15000", // $0.015 USDC (6 decimals) on Base
  solanaWalletUsd: 0.003,
  solanaWalletAtomic: "3000", // $0.003 USDC (6 decimals) on Base
  baseWatchUsd: 0.003,
  baseWatchAtomic: "3000", // $0.003 USDC (6 decimals) on Base
  baseWatchDiffUsd: 0.005,
  baseWatchDiffAtomic: "5000", // $0.005 USDC (6 decimals) on Base
  kitUsd: 29,
};

export const TOKEN_CHAINS = {
  base: {
    id: "base",
    chainId: 8453,
    dexId: "base",
    name: "Base Mainnet",
    rpc: process.env.BASE_RPC_URL || "https://mainnet.base.org",
    explorer: "https://basescan.org/token/",
  },
  ethereum: {
    id: "ethereum",
    chainId: 1,
    dexId: "ethereum",
    name: "Ethereum Mainnet",
    rpc: process.env.ETH_RPC_URL || "https://ethereum-rpc.publicnode.com",
    explorer: "https://etherscan.io/token/",
  },
  arbitrum: {
    id: "arbitrum",
    chainId: 42161,
    dexId: "arbitrum",
    name: "Arbitrum One",
    rpc: process.env.ARBITRUM_RPC_URL || "https://arb1.arbitrum.io/rpc",
    explorer: "https://arbiscan.io/token/",
  },
  optimism: {
    id: "optimism",
    chainId: 10,
    dexId: "optimism",
    name: "Optimism",
    rpc: process.env.OPTIMISM_RPC_URL || "https://mainnet.optimism.io",
    explorer: "https://optimistic.etherscan.io/token/",
  },
  polygon: {
    id: "polygon",
    chainId: 137,
    dexId: "polygon",
    name: "Polygon PoS",
    rpc: process.env.POLYGON_RPC_URL || "https://polygon-bor-rpc.publicnode.com",
    explorer: "https://polygonscan.com/token/",
  },
  bsc: {
    id: "bsc",
    chainId: 56,
    dexId: "bsc",
    name: "BNB Smart Chain",
    rpc: process.env.BSC_RPC_URL || "https://bsc-rpc.publicnode.com",
    explorer: "https://bscscan.com/token/",
  },
  solana: {
    id: "solana",
    chainId: "solana",
    dexId: "solana",
    name: "Solana Mainnet",
    rpc: process.env.SOLANA_RPC_URL || "https://api.mainnet-beta.solana.com",
    explorer: "https://solscan.io/token/",
  },
};

export const EVM_PAYMENT_CHAINS = {
  base: {
    id: "base",
    chainId: 8453,
    name: "Base Mainnet",
    rpc: process.env.BASE_RPC_URL || "https://mainnet.base.org",
    tokens: {
      USDC: "0x833589fCD6eDb6E08f4c7C32D4f71b54bdA02913",
    },
    decimals: 6,
    explorer: "https://basescan.org/tx/",
  },
  arbitrum: {
    id: "arbitrum",
    chainId: 42161,
    name: "Arbitrum One",
    rpc: process.env.ARBITRUM_RPC_URL || "https://arb1.arbitrum.io/rpc",
    tokens: {
      USDC: "0xaf88d065e77c8cC2239327C5EDb3A432268e5831",
      USDT: "0xFd086bC7CD5C481DCC9C85ebE478A1C0b69FCbb9",
    },
    decimals: 6,
    explorer: "https://arbiscan.io/tx/",
  },
  polygon: {
    id: "polygon",
    chainId: 137,
    name: "Polygon PoS",
    rpc: process.env.POLYGON_RPC_URL || "https://polygon-bor-rpc.publicnode.com",
    tokens: {
      USDC: "0x3c499c542cEF5E3811e1192ce70d8cC03d5c3359",
      USDT: "0xc2132D05D31c914a87C6611C10748AEb04B58e8F",
    },
    decimals: 6,
    explorer: "https://polygonscan.com/tx/",
  },
  ethereum: {
    id: "ethereum",
    chainId: 1,
    name: "Ethereum Mainnet",
    rpc: process.env.ETH_RPC_URL || "https://ethereum-rpc.publicnode.com",
    tokens: {
      USDC: "0xA0b86991c6218b36c1d19D4a2e9Eb0cE3606eB48",
      USDT: "0xdAC17F958D2ee523a2206206994597C13D831ec7",
    },
    decimals: 6,
    explorer: "https://etherscan.io/tx/",
  },
  optimism: {
    id: "optimism",
    chainId: 10,
    name: "Optimism",
    rpc: process.env.OPTIMISM_RPC_URL || "https://mainnet.optimism.io",
    tokens: {
      USDC: "0x0b2C639c533813f4Aa9D7837CAf62653d097Ff85",
      USDT: "0x94b008aA00579c1307B0EF2c499aD98a8ce58e58",
    },
    decimals: 6,
    explorer: "https://optimistic.etherscan.io/tx/",
  },
};

export const GUIDE_SLUGS = [
  {
    slug: "base-honeypot-check",
    title: "How to Check Base Tokens for Honeypots & Hidden Sell Taxes Before Swapping (2026)",
    description:
      "Multi-oracle Base ERC-20 honeypot detection combining GoPlus flags, Honeypot.is swap simulation, DexScreener liquidity, and raw EVM bytecode checks.",
    keywords: ["Base honeypot checker", "Base token rug check", "ERC20 sell tax detector"],
    faqs: [
      {
        q: "Why does checking only GoPlus or only DexScreener miss newly deployed Base honeypots?",
        a: "Fresh Base tokens can look liquid on DexScreener for the first 20 minutes while hiding a dynamic sell tax or blacklist toggle in unverified bytecode. Combining simulation, security flags, and bytecode selector checks catches traps before execution.",
      },
      {
        q: "How fast and cheap is TokenRisk x402 compared to incumbent Base token scanners?",
        a: "TokenRisk runs all 4 oracles concurrently in under 2 seconds and charges $0.005 Base USDC per full audit—50% to 75% lower than $0.01-$0.02 single-oracle APIs.",
      },
    ],
  },
  {
    slug: "erc20-rug-pull-red-flags",
    title: "7 Deterministic ERC-20 Rug-Pull Signals Every Autonomous Trading Bot Must Block",
    description:
      "From unrenounced owner_change_balance and mint selectors to thin LP and top-5 whale concentration over 45%.",
    keywords: ["ERC20 rug pull flags", "DeFi pre-trade guard", "smart contract token audit"],
    faqs: [
      {
        q: "Which single contract flag causes the highest instant swap loss?",
        a: "Honeypot sell locks and owner-controlled 99% sell tax setters cause immediate total loss, followed by unguarded mint functions and unlocked LP pairs under $10,000 liquidity.",
      },
      {
        q: "Should a bot block every token with an active owner address?",
        a: "Not automatically—established tokens like USDC use upgradeable proxies with multisig governance. TokenRisk weighs proxy/owner flags alongside verified liquidity depth, holder count, and simulation taxes.",
      },
    ],
  },
  {
    slug: "dex-liquidity-lock-audit",
    title: "DEX Liquidity Depth & Wash-Trading Audit: Reading Volume-to-LP Ratios",
    description:
      "How to detect fake DEX volume, extreme slippage traps, and unlocked LP pools on Uniswap, Aerodrome, and PancakeSwap.",
    keywords: ["DEX liquidity audit", "wash trading ratio", "Aerodrome LP check"],
    faqs: [
      {
        q: "What volume-to-liquidity ratio signals artificial wash trading?",
        a: "When 24h volume exceeds 20x available pool liquidity on a sub-$50k pair, bots are typically churning trades to trend on DEX screeners.",
      },
      {
        q: "What minimum liquidity threshold does TokenRisk require for ALLOW?",
        a: "Pairs below $5,000 USD liquidity trigger immediate BLOCK or high-slippage circuit breakers, while $5,000-$25,000 triggers WARN with capped position sizing.",
      },
    ],
  },
  {
    slug: "ai-trading-bot-pretrade-guard",
    title: "Adding an x402 Pre-Trade Circuit Breaker to AI DeFi & Sniper Agents",
    description:
      "Gate every autonomous swap behind a deterministic ALLOW/WARN/BLOCK JSON verdict via MCP or $0.005 Base USDC x402 calls.",
    keywords: ["AI trading bot security", "x402 DeFi API", "MCP token risk"],
    faqs: [
      {
        q: "How does an autonomous agent pay for TokenRisk without API keys or subscriptions?",
        a: "The agent calls GET /api/token-risk?chain=base&address=0x..., receives HTTP 402 with Base USDC requirements, signs an EIP-3009 authorization, and gets a deterministic verdict plus max slippage cap.",
      },
      {
        q: "Can teams self-host the pre-trade guard locally?",
        a: "Yes. The $29 DeFi Bot Pre-Trade Guard Kit ZIP ships zero-dependency Node ESM modules, circuit-breaker middleware, and an MCP stdio server.",
      },
    ],
  },
  {
    slug: "goplus-vs-honeypot-vs-onchain",
    title: "GoPlus vs Honeypot.is vs Raw EVM RPC: Why Single-Source Token Scanners Fail",
    description:
      "Comparing static security labels, fork swap simulation, DEX pair telemetry, and direct eth_call bytecode inspection.",
    keywords: ["GoPlus vs Honeypot.is", "multi oracle token risk", "Base RPC token scanner"],
    faqs: [
      {
        q: "What happens if GoPlus or Honeypot.is is rate-limited during a launch spike?",
        a: "TokenRisk executes all four sources concurrently with strict timeouts and falls back to live EVM RPC metadata, owner() checks, and bytecode selector heuristics so your bot never flies blind.",
      },
      {
        q: "Does TokenRisk publish a free sample endpoint for testing parsers?",
        a: "Yes. GET /api/sample/token-risk returns the exact production JSON shape for Base USDC with zero charge.",
      },
    ],
  },
  {
    slug: "base-usdc-token-verification",
    title: "Verifying Counterparty Tokens & x402 Payout Assets on Base Mainnet",
    description:
      "Confirm Circle native USDC (0x833589fC...) vs bridged or spoofed ERC-20 lookalikes in automated treasury workflows.",
    keywords: ["Base native USDC address", "verify ERC20 token", "spoofed token detection"],
    faqs: [
      {
        q: "Why do spoofed tokens share the same symbol as USDC or AERO?",
        a: "Anyone can deploy an ERC-20 with symbol() returning 'USDC'. Verifying contract address, holder scale, DEX liquidity, and GoPlus trust signals stops treasury and agent spoofing.",
      },
      {
        q: "Can I embed a live TokenRisk trust badge in a project README?",
        a: "Yes. Point any Markdown image tag to https://tokenrisk.psyverse.fun/badge.svg?chain=base&address=0x... for a live SVG score badge.",
      },
    ],
  },
];
