# TokenRisk x402 · Multi-Oracle Token Honeypot, Rug-Pull & Pool Guard

[![Indexed on TensorBlock MCP Index](https://mcp-index.tensorblock.co/v1/servers/github-gewenbo01-debug-tokenrisk-x402-1dc6dce5/badge.svg)](https://www.tensorblock.co/mcp/servers/github-gewenbo01-debug-tokenrisk-x402-1dc6dce5)

Live zero-API-key ERC-20 & Base token risk engine combining **On-Chain EVM RPC**, **GoPlus Security**, **DexScreener Liquidity**, and **Honeypot.is Simulation** into one deterministic `ALLOW / WARN / BLOCK` pre-trade verdict.

## Links

- **Live:** [tokenrisk.psyverse.fun](https://tokenrisk.psyverse.fun)
- **GitHub:** [github.com/gewenbo01-debug/tokenrisk-x402](https://github.com/gewenbo01-debug/tokenrisk-x402)
- **MCP Endpoint:** `https://tokenrisk.psyverse.fun/mcp`
- **Sample Output:** [tokenrisk.psyverse.fun/api/sample/token-risk](https://tokenrisk.psyverse.fun/api/sample/token-risk)
- **CLI / Local stdio MCP:** `npx -y github:gewenbo01-debug/tokenrisk-x402 --scan 0x833589fCD6eDb6E08f4c7C32D4f71b54bdA02913 --chain base`
- **Glama Connector:** [glama.ai/mcp/connectors/io.github.gewenbo01-debug/tokenrisk-x402](https://glama.ai/mcp/connectors/io.github.gewenbo01-debug/tokenrisk-x402)

## Pricing & Endpoints

- `GET /api/token-quick?chain=base&address=0x...` — Free fast summary scan
- `GET /api/sample/token-risk` — Free deterministic sample JSON schema for Base USDC
- `GET /api/sample/solana-wallet` — Free live sample Solana mainnet wallet & SPL holdings JSON
- `GET|POST /api/token-risk?chain=base&address=0x...` — **$0.005 Base USDC (x402)** full multi-oracle honeypot, tax, ownership & pre-trade bot guard verdict
- `GET|POST /api/pool-audit?chain=base&address=0x...` — **$0.015 Base USDC (x402)** deep multi-pair DEX liquidity, whale concentration & slippage audit
- `GET|POST /api/solana-wallet?wallet=...` — **$0.003 Base USDC (x402)** live public Solana mainnet RPC (no API key) returning native SOL + SPL & Token-2022 holdings sorted known-first
- `POST /mcp` — Streamable HTTP MCP server with 5 read-only annotated tools (`scan_token_risk`, `audit_dex_liquidity`, `check_honeypot_simulation`, `pretrade_bot_guard`, `get_solana_wallet_balances`)
- **$29 DeFi Bot Pre-Trade Guard Kit ZIP** — Instant 5-chain USDC/USDT or PayPal delivery

## About

Part of the [Psyverse](https://psyverse.fun) portfolio by [Gewenbo](https://psyverse.fun).
