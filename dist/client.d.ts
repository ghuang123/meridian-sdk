/**
 * MeridianClient — @meridian/sdk typed client for the Meridian binary outcome markets protocol.
 *
 * The SDK ships alongside the Meridian app so third-party apps, tools, and
 * market operators can embed the full instruction surface without
 * re-implementing PDA derivation or account layout.
 *
 * Design decisions:
 * 1. Program-from-IDL approach (matches app/src/lib/anchor-client.ts and
 *    automation/src/program-client.ts) — shorter and type-safe.
 * 2. PDAs derived in SDK to remove boilerplate from callers.
 * 3. AnchorProvider model (not wallet-adapter) — general-purpose; callers
 *    compose wallet-adapter → AnchorProvider in their app layer.
 * 4. Method split: 9 transaction methods + 2 subscription methods = 11 total.
 *    client.ts stays under 400 lines by using typed arg interfaces from types/.
 *
 * NOTE on collision: this MeridianClient and app/src/lib/anchor-client.ts:MeridianClient
 * share the same name. SDK's MeridianClient is the canonical name; app's should be renamed
 * to TradingClient in a follow-up audit-cleanup task.
 *
 * Known limitations:
 * Hardware-wallet constraint: this client uses Anchor's `.transaction()` build
 * path (then sendRawTransaction) rather than `.rpc()` because the latter cannot
 * pass requireAllSignatures:false. Frontend wallet-adapter apps need the partial
 * signing flow. The `SdkMeridianClient` alias used in some external references is
 * intentionally not re-exported from index.ts to avoid the rpc-path footgun.
 *
 * @see https://github.com/ghuang123/meridian
 */
import { PublicKey, type TransactionSignature } from "@solana/web3.js";
import { type AnchorProvider, BN } from "@coral-xyz/anchor";
import type { CreateMarketArgs, MintPairArgs, PlaceLimitOrderArgs, TakeOrdersArgs, BuyNoAtomicArgs, SellNoAtomicArgs, SettleMarketArgs, AdminSettleArgs, RedeemArgs, ClaimRebateArgs, ParsedOrderBook, ParsedMarket } from "./types/index.js";
export interface MeridianClientConfig {
    provider: AnchorProvider;
    /** Override the Meridian program ID (default: canonical devnet deploy) */
    programId?: string;
}
/**
 * Derive Config PDA. Seeds: ["config"]
 */
export declare function deriveConfigPda(programId: PublicKey): [PublicKey, number];
/**
 * Derive Market PDA.
 * Seeds: ["market", ticker(8 bytes), strike_le8, expiry_slot_le8]
 * Matches Rust: CreateStrikeMarket #[instruction] seeds in lib.rs:762-768
 */
export declare function deriveMarketPda(programId: PublicKey, ticker: Buffer | Uint8Array | number[], strike: BN, expirySlot: BN): [PublicKey, number];
/**
 * Derive Vault PDA. Seeds: ["vault", market_key]
 * Matches lib.rs:779-785 (#[account] vault = [b"vault", market.key().as_ref()])
 */
export declare function deriveVaultPda(programId: PublicKey, marketPda: PublicKey): [PublicKey, number];
/**
 * Derive OrderBook PDA. Seeds: ["orderbook", market_key]
 * Matches orderbook.rs:247 (InitOrderBook seeds)
 */
export declare function deriveOrderBookPda(programId: PublicKey, marketPda: PublicKey): [PublicKey, number];
/**
 * Derive Treasury PDA. Seeds: ["treasury", market_key]
 * Matches orderbook.rs:261 (InitTreasury seeds)
 */
export declare function deriveTreasuryPda(programId: PublicKey, marketPda: PublicKey): [PublicKey, number];
/**
 * Derive Escrow PDA for a specific order. Seeds: ["escrow", market_key, order_id_le8]
 * Matches orderbook.rs:289 (PlaceLimitOrder escrow seeds)
 */
export declare function deriveEscrowPda(programId: PublicKey, marketPda: PublicKey, orderId: BN): [PublicKey, number];
/**
 * Derive Escrow Vault PDA. Seeds: ["escrow_vault", market_key, order_id_le8]
 * Matches orderbook.rs:292 (PlaceLimitOrder escrow_vault seeds)
 */
export declare function deriveEscrowVaultPda(programId: PublicKey, marketPda: PublicKey, orderId: BN): [PublicKey, number];
/**
 * MeridianClient — typed client for the Meridian binary outcome markets protocol.
 *
 * Usage:
 * ```ts
 * import { MeridianClient } from '@meridian/sdk';
 * import { AnchorProvider } from '@coral-xyz/anchor';
 *
 * const provider = new AnchorProvider(connection, wallet, {});
 * const client = new MeridianClient({ provider });
 *
 * const sig = await client.createMarket({ ticker: encodeTicker('META'), strike: new BN(680_000_000), ... });
 * ```
 */
export declare class MeridianClient {
    private readonly provider;
    private readonly programId;
    private readonly program;
    private readonly connection;
    constructor(config: MeridianClientConfig);
    /** Returns the configured Anchor provider */
    getProvider(): AnchorProvider;
    /**
     * Program methods accessor — stored as a direct field to allow test mocking.
     * Using (program as any).methods avoids TS deep instantiation on Anchor generic.
     */
    private methods;
    /** Returns the Meridian program ID */
    getProgramId(): string;
    /**
     * Resolve an Associated Token Address for (mint, wallet.publicKey).
     *
     * Auto-resolves when:
     *   • `arg` is null or undefined (omitted by caller)
     *   • `arg` equals `wallet.publicKey` — the broken placeholder pattern used
     *     by mm-mode.ts and early callers. Passing the wallet key directly as an
     *     ATA causes on-chain "invalid account" failures (RISKS.md §11).
     *
     * Callers that pass a different explicit PublicKey keep their override verbatim.
     *
     * @param arg  The ATA argument passed by the caller (may be null/undefined/placeholder).
     * @param mint The SPL mint for which to derive the ATA.
     * @returns    The resolved ATA PublicKey.
     */
    private resolveAta;
    /**
     * Create a new strike market (permissionless).
     * Initializes Yes/No mints, vault PDA, and Market account.
     * Emits `MarketCreated`.
     *
     * @returns TransactionSignature
     */
    createMarket(args: CreateMarketArgs): Promise<TransactionSignature>;
    /**
     * Mint a Yes+No pair by depositing $1 USDC per pair.
     * Vault invariant: vault.amount == total_pairs_minted * 1_000_000.
     * Emits `PairMinted` event.
     *
     * @returns TransactionSignature
     */
    mintPair(args: MintPairArgs): Promise<TransactionSignature>;
    /**
     * Place a resting limit order on the on-chain CLOB.
     * Escrow PDA created to hold collateral (USDC for Bid, Yes tokens for Ask).
     * FIFO price-time priority. Emits `OrderPlaced`.
     *
     * @returns TransactionSignature
     */
    placeLimitOrder(args: PlaceLimitOrderArgs): Promise<TransactionSignature>;
    /**
     * Take against resting orders (taker, 5bps fee → treasury, 80% rebated to makers).
     * Walks opposite side up to MAX_MATCH_DEPTH=8 orders per tx.
     * remaining_accounts groups of 3: [escrow_state, escrow_vault, maker_ata]
     * must be pre-built by the caller for each resting order to fill.
     * Emits `OrderFilled` per fill for post-trade auditability.
     *
     * @returns TransactionSignature
     */
    takeOrders(args: TakeOrdersArgs, remainingAccounts?: Array<{
        pubkey: PublicKey;
        isWritable: boolean;
        isSigner: boolean;
    }>): Promise<TransactionSignature>;
    /**
     * Composite: mint_pair + take_orders sell-Yes atomically.
     * User keeps residual Yes if book is thin (slippage guard via maxYesResidual).
     * Emits `BuyNoAtomic`.
     *
     * @returns TransactionSignature
     */
    buyNoAtomic(args: BuyNoAtomicArgs, remainingAccounts?: Array<{
        pubkey: PublicKey;
        isWritable: boolean;
        isSigner: boolean;
    }>): Promise<TransactionSignature>;
    /**
     * Composite: take_orders buy-Yes + burn_pair atomically.
     * Must fully fill the Yes side or fails (maxYesBuyPrice slippage guard).
     * Emits `SellNoAtomic`.
     *
     * @returns TransactionSignature
     */
    sellNoAtomic(args: SellNoAtomicArgs, remainingAccounts?: Array<{
        pubkey: PublicKey;
        isWritable: boolean;
        isSigner: boolean;
    }>): Promise<TransactionSignature>;
    /**
     * Settle a market using Pyth Benchmarks (anti-frontrun pull pattern).
     * Benchmark price is fixed to the market expiry slot.
     * Writes immutable yes_wins outcome. Emits `MarketSettled`.
     *
     * @returns TransactionSignature
     */
    settleMarket(args: SettleMarketArgs): Promise<TransactionSignature>;
    /**
     * Force-settle a market as the program admin.
     * Fallback path when benchmark data is unavailable; the protocol enforces
     * a delay on-chain before the admin outcome can be written.
     * Caller must be the admin pubkey stored in the Config PDA.
     *
     * @returns TransactionSignature
     */
    adminSettle(args: AdminSettleArgs): Promise<TransactionSignature>;
    /**
     * Pause the protocol — blocks mint_pair, burn_pair, create_strike_market,
     * place_limit_order, take_orders on-chain.
     * Caller must be config.admin. AdminToggle accounts: admin + config.
     *
     * @returns TransactionSignature
     */
    pause(): Promise<TransactionSignature>;
    /**
     * Unpause the protocol — restores mint_pair, burn_pair, create_strike_market,
     * place_limit_order, take_orders on-chain.
     * Caller must be config.admin. AdminToggle accounts: admin + config.
     *
     * @returns TransactionSignature
     */
    unpause(): Promise<TransactionSignature>;
    /**
     * Burn winning tokens to receive $1 USDC per token (after settlement).
     * Amount must be > 0. Emits `Redeemed`.
     *
     * @returns TransactionSignature
     */
    redeem(args: RedeemArgs): Promise<TransactionSignature>;
    /**
     * Claim accumulated maker rebate (80% of 5bps taker fees from orders filled).
     * Pull-model rebate claim. Emits `RebateClaimed`.
     *
     * @returns TransactionSignature
     */
    claimRebate(args: ClaimRebateArgs): Promise<TransactionSignature>;
    /**
     * Subscribe to real-time OrderBook PDA changes via `onAccountChange`.
     * Parses the on-chain byte layout (orderbook.rs OrderBook struct).
     * Returns an unsubscribe function — call it to clean up the listener.
     *
     * OrderBook layout (bytes):
     *   [0..8]     discriminator
     *   [8..40]    market: Pubkey
     *   [40..752]  bids: [Order; 8]  (each Order = 89 bytes)
     *   [752..1464] asks: [Order; 8]
     *   [1464]     bid_count: u8
     *   [1465]     ask_count: u8
     *   [1466..1474] next_order_id: u64
     *   [1474]     bump: u8
     */
    subscribeOrderBook(marketPda: PublicKey, callback: (book: ParsedOrderBook) => void): () => void;
    /**
     * Subscribe to real-time Market PDA changes via `onAccountChange`.
     * Useful for detecting settlement — callback fires when `settled` flips to true.
     * Returns an unsubscribe function.
     */
    subscribeMarket(marketPda: PublicKey, callback: (market: ParsedMarket) => void): () => void;
    /** Parse a single Order from raw bytes at a given offset */
    private _parseOrder;
    /**
     * Parse next_order_id from raw OrderBook account data.
     * Offset: 8 (disc) + 32 (market) + 8*89 (bids) + 8*89 (asks) + 1 + 1 = 1466
     *
     * Was 8942 when MAX_ORDERS_PER_SIDE was 50, but the deployed program
     * shrunk that to 8 (commit 0a4c6d7) to fit the BPF stack budget. Account
     * is 1475 bytes total; the stale 8942 offset always returned 0 via the
     * bounds-check fallback, which silently broke escrow PDA derivation as
     * soon as next_order_id > 0 — every second placeLimitOrder against the
     * same market would fail with ConstraintSeeds.
     */
    private _readNextOrderId;
    /**
     * Parse Market account data into ParsedMarket.
     * Layout mirrors lib.rs Market struct (Anchor borsh encoding):
     *   disc(8) + ticker(8) + strike(8) + expiry_ts(8) + expiry_slot(8)
     *   + yes_mint(32) + no_mint(32) + vault(32) + pyth_feed(32)
     *   + total_pairs_minted(8) + settled(1) + yes_wins(1) + settlement_price(8) + bump(1) + vault_bump(1)
     */
    private _parseMarketData;
}
//# sourceMappingURL=client.d.ts.map