/**
 * @meridian/sdk — TypeScript types
 *
 * Typed args and return types for all 11 MeridianClient methods.
 * Uses BN for u64 (Anchor convention), PublicKey for keys.
 */

import type { PublicKey, Keypair } from "@solana/web3.js";
import type { BN } from "@coral-xyz/anchor";

// ─────────────────────────────────────────────────────────────────────────────
// Market creation
// ─────────────────────────────────────────────────────────────────────────────

/** Args for createMarket — wraps create_strike_market */
export interface CreateMarketArgs {
  /** 8-byte ticker, e.g. Buffer.from("META\0\0\0\0") or encodeTicker("META") */
  ticker: Buffer | Uint8Array | number[];
  /** Strike price in 6-decimal USDC units ($680.00 = 680_000_000) */
  strike: BN;
  /** 4:00 PM ET expiry as Unix timestamp (i64) */
  expiryTs: BN;
  /** Solana slot at expiry — used by Pyth Benchmarks pull in settle_market */
  expirySlot: BN;
  /** Pyth price feed account pubkey for this ticker */
  pythFeed: PublicKey;
  /** Fresh keypair for the Yes-outcome SPL mint — must sign the transaction */
  yesMintKeypair: Keypair;
  /** Fresh keypair for the No-outcome SPL mint — must sign the transaction */
  noMintKeypair: Keypair;
  /** USDC mint address (6 decimals) — defaults to devnet USDC */
  usdcMint?: PublicKey;
}

// ─────────────────────────────────────────────────────────────────────────────
// Pair minting
// ─────────────────────────────────────────────────────────────────────────────

/** Args for mintPair — wraps mint_pair */
export interface MintPairArgs {
  /** Market PDA pubkey */
  marketPda: PublicKey;
  /** Number of pairs to mint (1 pair = 1 Yes + 1 No token = $1 USDC locked) */
  pairs: BN;
  /** User's USDC token account (source) */
  userUsdc: PublicKey;
  /** User's Yes-token ATA (destination) */
  userYesAta: PublicKey;
  /** User's No-token ATA (destination) */
  userNoAta: PublicKey;
  /** Yes mint address (from Market account) */
  yesMint: PublicKey;
  /** No mint address (from Market account) */
  noMint: PublicKey;
}

// ─────────────────────────────────────────────────────────────────────────────
// Order book
// ─────────────────────────────────────────────────────────────────────────────

/** Order book side */
export type Side = "Bid" | "Ask";

/** Args for placeLimitOrder — wraps place_limit_order */
export interface PlaceLimitOrderArgs {
  /** Market PDA pubkey */
  marketPda: PublicKey;
  /** Side: Bid = buy Yes (pay USDC), Ask = sell Yes (receive USDC) */
  side: Side;
  /** Price in cents 1–99 */
  price: number;
  /** Size in Yes-token units (6 decimals) */
  size: BN;
  /** User's Yes-token ATA (source for Ask, left as-is for Bid) */
  userYesAta: PublicKey;
  /** User's USDC account (source for Bid escrow) */
  userUsdc: PublicKey;
  /** Yes mint */
  yesMint: PublicKey;
  /** No mint */
  noMint: PublicKey;
}

/** Args for takeOrders — wraps take_orders */
export interface TakeOrdersArgs {
  /** Market PDA pubkey */
  marketPda: PublicKey;
  /** Side to take: Bid = buy Yes by hitting asks, Ask = sell Yes by hitting bids */
  side: Side;
  /** Max size to fill */
  size: BN;
  /** Slippage limit price (worst acceptable price in cents) */
  limitPrice: number;
  /** User's USDC account */
  userUsdc: PublicKey;
  /** User's Yes-token ATA */
  userYesAta: PublicKey;
  /** Yes mint */
  yesMint: PublicKey;
  /** No mint */
  noMint: PublicKey;
}

// ─────────────────────────────────────────────────────────────────────────────
// Atomic composite trades
// ─────────────────────────────────────────────────────────────────────────────

/** Args for buyNoAtomic — wraps buy_no_atomic (mint_pair + take_orders sell-Yes) */
export interface BuyNoAtomicArgs {
  /** Market PDA pubkey */
  marketPda: PublicKey;
  /** Number of No-outcome pairs to acquire */
  pairs: BN;
  /** Max Yes tokens the user is willing to keep as residual (slippage guard) */
  maxYesResidual: BN;
  /** Minimum price at which to sell the Yes tokens (cents) */
  minYesSalePrice: number;
  /** User's USDC account */
  userUsdc: PublicKey;
  /** User's Yes-token ATA */
  userYesAta: PublicKey;
  /** User's No-token ATA */
  userNoAta: PublicKey;
  /** Yes mint */
  yesMint: PublicKey;
  /** No mint */
  noMint: PublicKey;
}

/** Args for sellNoAtomic — wraps sell_no_atomic (take_orders buy-Yes + burn_pair) */
export interface SellNoAtomicArgs {
  /** Market PDA pubkey */
  marketPda: PublicKey;
  /** Number of No pairs to sell */
  pairs: BN;
  /** Maximum price to pay for the Yes tokens needed to complete the pair (cents) */
  maxYesBuyPrice: number;
  /** User's USDC account */
  userUsdc: PublicKey;
  /** User's Yes-token ATA */
  userYesAta: PublicKey;
  /** User's No-token ATA */
  userNoAta: PublicKey;
  /** Yes mint */
  yesMint: PublicKey;
  /** No mint */
  noMint: PublicKey;
}

// ─────────────────────────────────────────────────────────────────────────────
// Settlement
// ─────────────────────────────────────────────────────────────────────────────

/**
 * Pyth Benchmarks price data — mirrors oracle.rs BenchmarkPriceArgs.
 * Obtained from Pyth Hermes API for the market's expiry_slot.
 * Benchmark pull pattern for settlement.
 */
export interface BenchmarkPriceArgs {
  /** Pyth feed ID as 32-byte array */
  feedId: number[];
  /** Price mantissa (multiply by 10^exponent to get price) */
  price: BN;
  /** Confidence interval */
  conf: BN;
  /** Price exponent (typically -8) */
  exponent: number;
  /** Unix timestamp when the benchmark was published */
  publishTime: BN;
}

/** Args for settleMarket — wraps settle_market */
export interface SettleMarketArgs {
  /** Market PDA pubkey */
  marketPda: PublicKey;
  /** Pyth Benchmarks price data for the market's expiry slot */
  benchmark: BenchmarkPriceArgs;
}

// ─────────────────────────────────────────────────────────────────────────────
// Redemption
// ─────────────────────────────────────────────────────────────────────────────

/** Args for redeem — wraps redeem */
export interface RedeemArgs {
  /** Market PDA pubkey */
  marketPda: PublicKey;
  /** Amount of winning tokens to burn (6 decimals) */
  amount: BN;
  /** User's winning-side ATA (Yes or No — determined by market.yes_wins) */
  userWinningAta: PublicKey;
  /** Winning mint (yes_mint if yes_wins, no_mint otherwise) */
  winningMint: PublicKey;
  /** User's USDC account (destination) */
  userUsdc: PublicKey;
}

// ─────────────────────────────────────────────────────────────────────────────
// Admin settlement
// ─────────────────────────────────────────────────────────────────────────────

/**
 * Args for adminSettle — wraps admin_settle.
 * Fallback settlement path with an on-chain delay before outcome writes.
 * Used when benchmark data is unavailable after retries.
 * Only callable by the program admin pubkey stored in the Config PDA.
 */
export interface AdminSettleArgs {
  /** Market PDA pubkey */
  marketPda: PublicKey;
  /** true = YES side wins, false = NO side wins */
  yesWins: boolean;
  /** Settlement price in 6-decimal USDC units (informational — logged in event) */
  settlementPrice: BN;
}

// ─────────────────────────────────────────────────────────────────────────────
// Maker rebate
// ─────────────────────────────────────────────────────────────────────────────

/** Args for claimRebate — wraps claim_maker_rebate */
export interface ClaimRebateArgs {
  /** Market PDA pubkey */
  marketPda: PublicKey;
  /** Maker's USDC account (destination) */
  makerUsdc: PublicKey;
}

// ─────────────────────────────────────────────────────────────────────────────
// Subscriptions
// ─────────────────────────────────────────────────────────────────────────────

/** A parsed order entry from the on-chain OrderBook account */
export interface ParsedOrder {
  maker: PublicKey;
  price: number; // cents 1–99
  size: bigint; // Yes-token units (6 decimals)
  timestamp: bigint; // unix seconds
  orderId: bigint;
}

/** Parsed order book state (both sides) */
export interface ParsedOrderBook {
  marketPda: PublicKey;
  bids: ParsedOrder[];
  asks: ParsedOrder[];
  bidCount: number;
  askCount: number;
}

/** Parsed market state */
export interface ParsedMarket {
  marketPda: PublicKey;
  ticker: string;
  strike: BN;
  expiryTs: BN;
  expirySlot: BN;
  yesMint: PublicKey;
  noMint: PublicKey;
  vault: PublicKey;
  pythFeed: PublicKey;
  totalPairsMinted: BN;
  settled: boolean;
  yesWins: boolean;
  settlementPrice: BN;
}

// ─────────────────────────────────────────────────────────────────────────────
// Utility
// ─────────────────────────────────────────────────────────────────────────────

/**
 * Encode a ticker string (e.g. "META") to a null-padded 8-byte Buffer.
 * Matches the on-chain ticker encoding in PDA seeds.
 */
export function encodeTicker(ticker: string): Buffer {
  const buf = Buffer.alloc(8, 0);
  Buffer.from(ticker.slice(0, 8), "ascii").copy(buf);
  return buf;
}

/**
 * Decode a null-padded 8-byte ticker back to a string (e.g. "META").
 */
export function decodeTicker(arr: number[] | Buffer | Uint8Array): string {
  return Buffer.from(arr).toString("ascii").replace(/\0/g, "").trim();
}
