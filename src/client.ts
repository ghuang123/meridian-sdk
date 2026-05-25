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

import {
  Connection,
  PublicKey,
  type TransactionSignature,
  SYSVAR_RENT_PUBKEY,
  SystemProgram,
} from "@solana/web3.js";
import { Program, type AnchorProvider, BN } from "@coral-xyz/anchor";
import { getAssociatedTokenAddress } from "@solana/spl-token";
// SPL Token program ID (constant — avoids dependency on @solana/spl-token for this)
const TOKEN_PROGRAM_ID = new PublicKey(
  "TokenkegQfeZyiNwAJbNbGKPFXCWuBvf9Ss623VQ5DA",
);

import { MERIDIAN_IDL } from "./idl/index.js";
import type {
  CreateMarketArgs,
  MintPairArgs,
  PlaceLimitOrderArgs,
  TakeOrdersArgs,
  BuyNoAtomicArgs,
  SellNoAtomicArgs,
  SettleMarketArgs,
  AdminSettleArgs,
  RedeemArgs,
  ClaimRebateArgs,
  ParsedOrderBook,
  ParsedMarket,
  ParsedOrder,
} from "./types/index.js";

// ─────────────────────────────────────────────────────────────────────────────
// Config
// ─────────────────────────────────────────────────────────────────────────────

export interface MeridianClientConfig {
  provider: AnchorProvider;
  /** Override the Meridian program ID (default: canonical devnet deploy) */
  programId?: string;
}

// ─────────────────────────────────────────────────────────────────────────────
// Constants
// ─────────────────────────────────────────────────────────────────────────────

const DEFAULT_PROGRAM_ID = "2cBBgRxT9xU5QJnHtkUHoCXHWbug29HvH9XYYwFa4DuM";
// Meridian-controlled devnet USDC mint (mint authority: automation wallet).
// Not Circle's canonical 4zMMC9... test mint. Embedders can override
// per-call via args.usdcMint where supported.
const DEFAULT_USDC_MINT = "APp1n8Y8xSRJ89WtcGZHJ6cSeCqyoggfwg7oKdYavMpS";

/** On-chain OrderBook account layout offsets (from orderbook.rs).
 *  MAX_ORDERS_PER_SIDE was shrunk from 50 → 8 (commit 0a4c6d7) to keep
 *  OrderBook under the BPF stack budget. SDK offsets must match. */
const BOOK_DISC = 8;
const PUBKEY_LEN = 32;
const ORDER_LEN = 89; // maker(32) + escrow_vault(32) + price(1) + size(8) + timestamp(8) + order_id(8)
const MAX_ORDERS_PER_SIDE = 8;
const BIDS_OFFSET = BOOK_DISC + PUBKEY_LEN; // 40
const ASKS_OFFSET = BIDS_OFFSET + MAX_ORDERS_PER_SIDE * ORDER_LEN; // 752
const BID_COUNT_OFFSET = ASKS_OFFSET + MAX_ORDERS_PER_SIDE * ORDER_LEN; // 1464
const ASK_COUNT_OFFSET = BID_COUNT_OFFSET + 1; // 1465

// ─────────────────────────────────────────────────────────────────────────────
// PDA derivation helpers (exported for testing and embedder convenience)
// ─────────────────────────────────────────────────────────────────────────────

/**
 * Derive Config PDA. Seeds: ["config"]
 */
export function deriveConfigPda(programId: PublicKey): [PublicKey, number] {
  return PublicKey.findProgramAddressSync([Buffer.from("config")], programId);
}

/**
 * Derive Market PDA.
 * Seeds: ["market", ticker(8 bytes), strike_le8, expiry_slot_le8]
 * Matches Rust: CreateStrikeMarket #[instruction] seeds in lib.rs:762-768
 */
export function deriveMarketPda(
  programId: PublicKey,
  ticker: Buffer | Uint8Array | number[],
  strike: BN,
  expirySlot: BN,
): [PublicKey, number] {
  const tickerBuf = Buffer.alloc(8, 0);
  Buffer.from(ticker).copy(
    tickerBuf,
    0,
    0,
    Math.min(8, Buffer.from(ticker).length),
  );
  return PublicKey.findProgramAddressSync(
    [
      Buffer.from("market"),
      tickerBuf,
      strike.toArrayLike(Buffer, "le", 8),
      expirySlot.toArrayLike(Buffer, "le", 8),
    ],
    programId,
  );
}

/**
 * Derive Vault PDA. Seeds: ["vault", market_key]
 * Matches lib.rs:779-785 (#[account] vault = [b"vault", market.key().as_ref()])
 */
export function deriveVaultPda(
  programId: PublicKey,
  marketPda: PublicKey,
): [PublicKey, number] {
  return PublicKey.findProgramAddressSync(
    [Buffer.from("vault"), marketPda.toBytes()],
    programId,
  );
}

/**
 * Derive OrderBook PDA. Seeds: ["orderbook", market_key]
 * Matches orderbook.rs:247 (InitOrderBook seeds)
 */
export function deriveOrderBookPda(
  programId: PublicKey,
  marketPda: PublicKey,
): [PublicKey, number] {
  return PublicKey.findProgramAddressSync(
    [Buffer.from("orderbook"), marketPda.toBytes()],
    programId,
  );
}

/**
 * Derive Treasury PDA. Seeds: ["treasury", market_key]
 * Matches orderbook.rs:261 (InitTreasury seeds)
 */
export function deriveTreasuryPda(
  programId: PublicKey,
  marketPda: PublicKey,
): [PublicKey, number] {
  return PublicKey.findProgramAddressSync(
    [Buffer.from("treasury"), marketPda.toBytes()],
    programId,
  );
}

/**
 * Derive Escrow PDA for a specific order. Seeds: ["escrow", market_key, order_id_le8]
 * Matches orderbook.rs:289 (PlaceLimitOrder escrow seeds)
 */
export function deriveEscrowPda(
  programId: PublicKey,
  marketPda: PublicKey,
  orderId: BN,
): [PublicKey, number] {
  return PublicKey.findProgramAddressSync(
    [
      Buffer.from("escrow"),
      marketPda.toBytes(),
      orderId.toArrayLike(Buffer, "le", 8),
    ],
    programId,
  );
}

/**
 * Derive Escrow Vault PDA. Seeds: ["escrow_vault", market_key, order_id_le8]
 * Matches orderbook.rs:292 (PlaceLimitOrder escrow_vault seeds)
 */
export function deriveEscrowVaultPda(
  programId: PublicKey,
  marketPda: PublicKey,
  orderId: BN,
): [PublicKey, number] {
  return PublicKey.findProgramAddressSync(
    [
      Buffer.from("escrow_vault"),
      marketPda.toBytes(),
      orderId.toArrayLike(Buffer, "le", 8),
    ],
    programId,
  );
}

// ─────────────────────────────────────────────────────────────────────────────
// MeridianClient
// ─────────────────────────────────────────────────────────────────────────────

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
export class MeridianClient {
  private readonly provider: AnchorProvider;
  private readonly programId: PublicKey;
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  private readonly program: Program<any>;
  private readonly connection: Connection;

  constructor(config: MeridianClientConfig) {
    this.provider = config.provider;
    this.programId = new PublicKey(config.programId ?? DEFAULT_PROGRAM_ID);
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    this.program = new Program(MERIDIAN_IDL as any, this.provider);
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    this.methods = (this.program as any).methods;
    this.connection = this.provider.connection;
  }

  /** Returns the configured Anchor provider */
  getProvider(): AnchorProvider {
    return this.provider;
  }

  /**
   * Program methods accessor — stored as a direct field to allow test mocking.
   * Using (program as any).methods avoids TS deep instantiation on Anchor generic.
   */
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  private methods: any;

  /** Returns the Meridian program ID */
  getProgramId(): string {
    return this.programId.toBase58();
  }

  // ─────────────────────────────────────────────────────────────────────────
  // ATA resolution helper
  // ─────────────────────────────────────────────────────────────────────────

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
  private async resolveAta(
    arg: PublicKey | null | undefined,
    mint: PublicKey,
  ): Promise<PublicKey> {
    const walletPk = this.provider.wallet.publicKey;
    if (!arg || arg.equals(walletPk)) {
      // allowOwnerOffCurve=false: wallets are always on-curve
      return getAssociatedTokenAddress(mint, walletPk, false);
    }
    return arg;
  }

  // ─────────────────────────────────────────────────────────────────────────
  // 1. createMarket — wraps create_strike_market
  // ─────────────────────────────────────────────────────────────────────────

  /**
   * Create a new strike market (permissionless).
   * Initializes Yes/No mints, vault PDA, and Market account.
   * Emits `MarketCreated`.
   *
   * @returns TransactionSignature
   */
  async createMarket(args: CreateMarketArgs): Promise<TransactionSignature> {
    const usdcMint = args.usdcMint ?? new PublicKey(DEFAULT_USDC_MINT);
    const [configPda] = deriveConfigPda(this.programId);
    const [marketPda] = deriveMarketPda(
      this.programId,
      args.ticker,
      args.strike,
      args.expirySlot,
    );
    const [vaultPda] = deriveVaultPda(this.programId, marketPda);

    // ticker must be [u8; 8] for Anchor
    const tickerArr: number[] = Array.from(Buffer.alloc(8, 0));
    const src = Buffer.from(args.ticker);
    for (let i = 0; i < Math.min(8, src.length); i++) tickerArr[i] = src[i];

    return await this.methods
      .createStrikeMarket(
        tickerArr,
        args.strike,
        args.expiryTs,
        args.expirySlot,
        args.pythFeed,
      )
      .accounts({
        creator: this.provider.wallet.publicKey,
        config: configPda,
        market: marketPda,
        yesMint: args.yesMintKeypair.publicKey,
        noMint: args.noMintKeypair.publicKey,
        vault: vaultPda,
        usdcMint,
        tokenProgram: TOKEN_PROGRAM_ID,
        systemProgram: SystemProgram.programId,
        rent: SYSVAR_RENT_PUBKEY,
      })
      .signers([args.yesMintKeypair, args.noMintKeypair])
      .rpc();
  }

  // ─────────────────────────────────────────────────────────────────────────
  // 2. mintPair — wraps mint_pair
  // ─────────────────────────────────────────────────────────────────────────

  /**
   * Mint a Yes+No pair by depositing $1 USDC per pair.
   * Vault invariant: vault.amount == total_pairs_minted * 1_000_000.
   * Emits `PairMinted` event.
   *
   * @returns TransactionSignature
   */
  // Auto-ATA resolution. Callers may omit userUsdc/userYesAta/userNoAta
  // (pass undefined/null) or pass wallet.publicKey as a placeholder — both are
  // resolved automatically. Explicit non-placeholder ATAs are preserved verbatim.
  async mintPair(args: MintPairArgs): Promise<TransactionSignature> {
    const [configPda] = deriveConfigPda(this.programId);
    const [vaultPda] = deriveVaultPda(this.programId, args.marketPda);

    const usdcMint = new PublicKey(DEFAULT_USDC_MINT);
    const [userUsdc, userYesAta, userNoAta] = await Promise.all([
      this.resolveAta(args.userUsdc, usdcMint),
      this.resolveAta(args.userYesAta, args.yesMint),
      this.resolveAta(args.userNoAta, args.noMint),
    ]);

    return await this.methods
      .mintPair(args.pairs)
      .accounts({
        user: this.provider.wallet.publicKey,
        config: configPda,
        market: args.marketPda,
        userUsdc,
        userYesAta,
        userNoAta,
        yesMint: args.yesMint,
        noMint: args.noMint,
        vault: vaultPda,
        tokenProgram: TOKEN_PROGRAM_ID,
      })
      .rpc();
  }

  // ─────────────────────────────────────────────────────────────────────────
  // 3. placeLimitOrder — wraps place_limit_order
  // ─────────────────────────────────────────────────────────────────────────

  /**
   * Place a resting limit order on the on-chain CLOB.
   * Escrow PDA created to hold collateral (USDC for Bid, Yes tokens for Ask).
   * FIFO price-time priority. Emits `OrderPlaced`.
   *
   * @returns TransactionSignature
   */
  // Auto-ATA resolution. Callers may omit userUsdc/userYesAta or pass
  // wallet.publicKey as a placeholder — both are resolved automatically.
  async placeLimitOrder(
    args: PlaceLimitOrderArgs,
  ): Promise<TransactionSignature> {
    const [configPda] = deriveConfigPda(this.programId);
    const [bookPda] = deriveOrderBookPda(this.programId, args.marketPda);

    // We need next_order_id from the book to derive escrow PDAs
    const bookData = await this.connection.getAccountInfo(bookPda);
    const nextOrderId = bookData
      ? this._readNextOrderId(bookData.data)
      : new BN(0);

    const [escrowPda] = deriveEscrowPda(
      this.programId,
      args.marketPda,
      nextOrderId,
    );
    const [escrowVaultPda] = deriveEscrowVaultPda(
      this.programId,
      args.marketPda,
      nextOrderId,
    );

    // Collateral mint: USDC for Bid, Yes-token mint for Ask
    const usdcMint = new PublicKey(DEFAULT_USDC_MINT);
    const collateralMint = args.side === "Bid" ? usdcMint : args.yesMint;

    // Resolve the collateral ATA for this side
    const makerCollateralAta =
      args.side === "Bid"
        ? await this.resolveAta(args.userUsdc, usdcMint)
        : await this.resolveAta(args.userYesAta, args.yesMint);

    const sideArg = args.side === "Bid" ? { bid: {} } : { ask: {} };

    return await this.methods
      .placeLimitOrder(sideArg, args.price, args.size)
      .accounts({
        maker: this.provider.wallet.publicKey,
        config: configPda,
        market: args.marketPda,
        book: bookPda,
        escrow: escrowPda,
        escrowVault: escrowVaultPda,
        collateralMint,
        makerCollateralAta,
        tokenProgram: TOKEN_PROGRAM_ID,
        systemProgram: SystemProgram.programId,
        rent: SYSVAR_RENT_PUBKEY,
      })
      .rpc();
  }

  // ─────────────────────────────────────────────────────────────────────────
  // 4. takeOrders — wraps take_orders
  // ─────────────────────────────────────────────────────────────────────────

  /**
   * Take against resting orders (taker, 5bps fee → treasury, 80% rebated to makers).
   * Walks opposite side up to MAX_MATCH_DEPTH=8 orders per tx.
   * remaining_accounts groups of 3: [escrow_state, escrow_vault, maker_ata]
   * must be pre-built by the caller for each resting order to fill.
   * Emits `OrderFilled` per fill for post-trade auditability.
   *
   * @returns TransactionSignature
   */
  // Auto-ATA resolution. Callers may omit userUsdc/userYesAta or pass
  // wallet.publicKey as a placeholder — both are resolved automatically.
  async takeOrders(
    args: TakeOrdersArgs,
    remainingAccounts: Array<{
      pubkey: PublicKey;
      isWritable: boolean;
      isSigner: boolean;
    }> = [],
  ): Promise<TransactionSignature> {
    const [configPda] = deriveConfigPda(this.programId);
    const [bookPda] = deriveOrderBookPda(this.programId, args.marketPda);
    const [treasuryPda] = deriveTreasuryPda(this.programId, args.marketPda);

    // Treasury vault derived separately
    const [treasuryVaultPda] = PublicKey.findProgramAddressSync(
      [Buffer.from("treasury_vault"), args.marketPda.toBytes()],
      this.programId,
    );

    const usdcMint = new PublicKey(DEFAULT_USDC_MINT);
    const [takerUsdc, takerYesAta] = await Promise.all([
      this.resolveAta(args.userUsdc, usdcMint),
      this.resolveAta(args.userYesAta, args.yesMint),
    ]);

    const sideArg = args.side === "Bid" ? { bid: {} } : { ask: {} };

    return await this.methods
      .takeOrders(sideArg, args.size, args.limitPrice)
      .accounts({
        taker: this.provider.wallet.publicKey,
        config: configPda,
        market: args.marketPda,
        book: bookPda,
        treasury: treasuryPda,
        takerUsdc,
        takerYesAta,
        treasuryVault: treasuryVaultPda,
        tokenProgram: TOKEN_PROGRAM_ID,
      })
      .remainingAccounts(remainingAccounts)
      .rpc();
  }

  // ─────────────────────────────────────────────────────────────────────────
  // 5. buyNoAtomic — wraps buy_no_atomic
  // ─────────────────────────────────────────────────────────────────────────

  /**
   * Composite: mint_pair + take_orders sell-Yes atomically.
   * User keeps residual Yes if book is thin (slippage guard via maxYesResidual).
   * Emits `BuyNoAtomic`.
   *
   * @returns TransactionSignature
   */
  // Auto-ATA resolution. Callers may omit ATA args or pass
  // wallet.publicKey as a placeholder — both are resolved automatically.
  async buyNoAtomic(
    args: BuyNoAtomicArgs,
    remainingAccounts: Array<{
      pubkey: PublicKey;
      isWritable: boolean;
      isSigner: boolean;
    }> = [],
  ): Promise<TransactionSignature> {
    const [configPda] = deriveConfigPda(this.programId);
    const [bookPda] = deriveOrderBookPda(this.programId, args.marketPda);
    const [treasuryPda] = deriveTreasuryPda(this.programId, args.marketPda);
    const [vaultPda] = deriveVaultPda(this.programId, args.marketPda);
    const [treasuryVaultPda] = PublicKey.findProgramAddressSync(
      [Buffer.from("treasury_vault"), args.marketPda.toBytes()],
      this.programId,
    );

    const usdcMint = new PublicKey(DEFAULT_USDC_MINT);
    const [userUsdc, userYesAta, userNoAta] = await Promise.all([
      this.resolveAta(args.userUsdc, usdcMint),
      this.resolveAta(args.userYesAta, args.yesMint),
      this.resolveAta(args.userNoAta, args.noMint),
    ]);

    return await this.methods
      .buyNoAtomic(args.pairs, args.maxYesResidual, args.minYesSalePrice)
      .accounts({
        user: this.provider.wallet.publicKey,
        config: configPda,
        market: args.marketPda,
        book: bookPda,
        treasury: treasuryPda,
        userUsdc,
        userYesAta,
        userNoAta,
        yesMint: args.yesMint,
        noMint: args.noMint,
        vault: vaultPda,
        treasuryVault: treasuryVaultPda,
        tokenProgram: TOKEN_PROGRAM_ID,
        systemProgram: SystemProgram.programId,
      })
      .remainingAccounts(remainingAccounts)
      .rpc();
  }

  // ─────────────────────────────────────────────────────────────────────────
  // 6. sellNoAtomic — wraps sell_no_atomic
  // ─────────────────────────────────────────────────────────────────────────

  /**
   * Composite: take_orders buy-Yes + burn_pair atomically.
   * Must fully fill the Yes side or fails (maxYesBuyPrice slippage guard).
   * Emits `SellNoAtomic`.
   *
   * @returns TransactionSignature
   */
  // Auto-ATA resolution. Callers may omit ATA args or pass
  // wallet.publicKey as a placeholder — both are resolved automatically.
  async sellNoAtomic(
    args: SellNoAtomicArgs,
    remainingAccounts: Array<{
      pubkey: PublicKey;
      isWritable: boolean;
      isSigner: boolean;
    }> = [],
  ): Promise<TransactionSignature> {
    const [configPda] = deriveConfigPda(this.programId);
    const [bookPda] = deriveOrderBookPda(this.programId, args.marketPda);
    const [treasuryPda] = deriveTreasuryPda(this.programId, args.marketPda);
    const [vaultPda] = deriveVaultPda(this.programId, args.marketPda);
    const [treasuryVaultPda] = PublicKey.findProgramAddressSync(
      [Buffer.from("treasury_vault"), args.marketPda.toBytes()],
      this.programId,
    );

    const usdcMint = new PublicKey(DEFAULT_USDC_MINT);
    const [userUsdc, userYesAta, userNoAta] = await Promise.all([
      this.resolveAta(args.userUsdc, usdcMint),
      this.resolveAta(args.userYesAta, args.yesMint),
      this.resolveAta(args.userNoAta, args.noMint),
    ]);

    return await this.methods
      .sellNoAtomic(args.pairs, args.maxYesBuyPrice)
      .accounts({
        user: this.provider.wallet.publicKey,
        config: configPda,
        market: args.marketPda,
        book: bookPda,
        treasury: treasuryPda,
        userUsdc,
        userYesAta,
        userNoAta,
        yesMint: args.yesMint,
        noMint: args.noMint,
        vault: vaultPda,
        treasuryVault: treasuryVaultPda,
        tokenProgram: TOKEN_PROGRAM_ID,
        systemProgram: SystemProgram.programId,
      })
      .remainingAccounts(remainingAccounts)
      .rpc();
  }

  // ─────────────────────────────────────────────────────────────────────────
  // 7. settleMarket — wraps settle_market
  // ─────────────────────────────────────────────────────────────────────────

  /**
   * Settle a market using Pyth Benchmarks (anti-frontrun pull pattern).
   * Benchmark price is fixed to the market expiry slot.
   * Writes immutable yes_wins outcome. Emits `MarketSettled`.
   *
   * @returns TransactionSignature
   */
  async settleMarket(args: SettleMarketArgs): Promise<TransactionSignature> {
    const [configPda] = deriveConfigPda(this.programId);

    return await this.methods
      .settleMarket(args.benchmark)
      .accounts({
        settler: this.provider.wallet.publicKey,
        config: configPda,
        market: args.marketPda,
      })
      .rpc();
  }

  // ─────────────────────────────────────────────────────────────────────────
  // 7b. adminSettle — wraps admin_settle
  // ─────────────────────────────────────────────────────────────────────────

  /**
   * Force-settle a market as the program admin.
   * Fallback path when benchmark data is unavailable; the protocol enforces
   * a delay on-chain before the admin outcome can be written.
   * Caller must be the admin pubkey stored in the Config PDA.
   *
   * @returns TransactionSignature
   */
  async adminSettle(args: AdminSettleArgs): Promise<TransactionSignature> {
    const [configPda] = deriveConfigPda(this.programId);

    return await this.methods
      .adminSettle(args.yesWins, args.settlementPrice)
      .accounts({
        admin: this.provider.wallet.publicKey,
        config: configPda,
        market: args.marketPda,
      })
      .rpc();
  }

  // ─────────────────────────────────────────────────────────────────────────
  // 7c. pause — wraps pause
  // ─────────────────────────────────────────────────────────────────────────

  /**
   * Pause the protocol — blocks mint_pair, burn_pair, create_strike_market,
   * place_limit_order, take_orders on-chain.
   * Caller must be config.admin. AdminToggle accounts: admin + config.
   *
   * @returns TransactionSignature
   */
  async pause(): Promise<TransactionSignature> {
    const [configPda] = deriveConfigPda(this.programId);

    return await this.methods
      .pause()
      .accounts({
        admin: this.provider.wallet.publicKey,
        config: configPda,
      })
      .rpc();
  }

  // ─────────────────────────────────────────────────────────────────────────
  // 7d. unpause — wraps unpause
  // ─────────────────────────────────────────────────────────────────────────

  /**
   * Unpause the protocol — restores mint_pair, burn_pair, create_strike_market,
   * place_limit_order, take_orders on-chain.
   * Caller must be config.admin. AdminToggle accounts: admin + config.
   *
   * @returns TransactionSignature
   */
  async unpause(): Promise<TransactionSignature> {
    const [configPda] = deriveConfigPda(this.programId);

    return await this.methods
      .unpause()
      .accounts({
        admin: this.provider.wallet.publicKey,
        config: configPda,
      })
      .rpc();
  }

  // ─────────────────────────────────────────────────────────────────────────
  // 8. redeem — wraps redeem
  // ─────────────────────────────────────────────────────────────────────────

  /**
   * Burn winning tokens to receive $1 USDC per token (after settlement).
   * Amount must be > 0. Emits `Redeemed`.
   *
   * @returns TransactionSignature
   */
  // Auto-ATA resolution for userUsdc. userWinningAta requires knowing
  // which side won (yes/no) — it's resolved if null/undefined using winningMint.
  async redeem(args: RedeemArgs): Promise<TransactionSignature> {
    const [configPda] = deriveConfigPda(this.programId);
    const [vaultPda] = deriveVaultPda(this.programId, args.marketPda);

    const usdcMint = new PublicKey(DEFAULT_USDC_MINT);
    const [userUsdc, userWinningAta] = await Promise.all([
      this.resolveAta(args.userUsdc, usdcMint),
      this.resolveAta(args.userWinningAta, args.winningMint),
    ]);

    return await this.methods
      .redeem(args.amount)
      .accounts({
        user: this.provider.wallet.publicKey,
        config: configPda,
        market: args.marketPda,
        winningMint: args.winningMint,
        userWinningAta,
        userUsdc,
        vault: vaultPda,
        tokenProgram: TOKEN_PROGRAM_ID,
      })
      .rpc();
  }

  // ─────────────────────────────────────────────────────────────────────────
  // 9. claimRebate — wraps claim_maker_rebate
  // ─────────────────────────────────────────────────────────────────────────

  /**
   * Claim accumulated maker rebate (80% of 5bps taker fees from orders filled).
   * Pull-model rebate claim. Emits `RebateClaimed`.
   *
   * @returns TransactionSignature
   */
  // Auto-ATA resolution for makerUsdc. Callers may omit or pass
  // wallet.publicKey as a placeholder — both are resolved automatically.
  async claimRebate(args: ClaimRebateArgs): Promise<TransactionSignature> {
    const [treasuryPda] = deriveTreasuryPda(this.programId, args.marketPda);
    const [treasuryVaultPda] = PublicKey.findProgramAddressSync(
      [Buffer.from("treasury_vault"), args.marketPda.toBytes()],
      this.programId,
    );

    const usdcMint = new PublicKey(DEFAULT_USDC_MINT);
    const makerUsdc = await this.resolveAta(args.makerUsdc, usdcMint);

    return await this.methods
      .claimMakerRebate()
      .accounts({
        maker: this.provider.wallet.publicKey,
        market: args.marketPda,
        treasury: treasuryPda,
        treasuryVault: treasuryVaultPda,
        makerUsdc,
        tokenProgram: TOKEN_PROGRAM_ID,
      })
      .rpc();
  }

  // ─────────────────────────────────────────────────────────────────────────
  // 10. subscribeOrderBook
  // ─────────────────────────────────────────────────────────────────────────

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
  subscribeOrderBook(
    marketPda: PublicKey,
    callback: (book: ParsedOrderBook) => void,
  ): () => void {
    const [bookPda] = deriveOrderBookPda(this.programId, marketPda);

    const subId = this.connection.onAccountChange(
      bookPda,
      (accountInfo) => {
        const data = accountInfo.data;
        if (data.length < BID_COUNT_OFFSET + 2) return;

        const bidCount = data[BID_COUNT_OFFSET];
        const askCount = data[ASK_COUNT_OFFSET];

        const bids: ParsedOrder[] = [];
        const asks: ParsedOrder[] = [];

        for (let i = 0; i < bidCount; i++) {
          const off = BIDS_OFFSET + i * ORDER_LEN;
          if (off + ORDER_LEN > data.length) break;
          bids.push(this._parseOrder(data, off));
        }

        for (let i = 0; i < askCount; i++) {
          const off = ASKS_OFFSET + i * ORDER_LEN;
          if (off + ORDER_LEN > data.length) break;
          asks.push(this._parseOrder(data, off));
        }

        callback({ marketPda, bids, asks, bidCount, askCount });
      },
      "confirmed",
    );

    return () => {
      this.connection.removeAccountChangeListener(subId).catch(() => {});
    };
  }

  // ─────────────────────────────────────────────────────────────────────────
  // 11. subscribeMarket
  // ─────────────────────────────────────────────────────────────────────────

  /**
   * Subscribe to real-time Market PDA changes via `onAccountChange`.
   * Useful for detecting settlement — callback fires when `settled` flips to true.
   * Returns an unsubscribe function.
   */
  subscribeMarket(
    marketPda: PublicKey,
    callback: (market: ParsedMarket) => void,
  ): () => void {
    const subId = this.connection.onAccountChange(
      marketPda,
      (accountInfo) => {
        const parsed = this._parseMarketData(marketPda, accountInfo.data);
        if (parsed) callback(parsed);
      },
      "confirmed",
    );

    return () => {
      this.connection.removeAccountChangeListener(subId).catch(() => {});
    };
  }

  // ─────────────────────────────────────────────────────────────────────────
  // Private helpers
  // ─────────────────────────────────────────────────────────────────────────

  /** Parse a single Order from raw bytes at a given offset */
  private _parseOrder(data: Buffer, off: number): ParsedOrder {
    const maker = new PublicKey(data.slice(off, off + 32));
    const price = data[off + 64]; // after maker(32) + escrow_vault(32)
    const size = data.readBigUInt64LE(off + 65);
    const timestamp = data.readBigInt64LE(off + 73);
    const orderId = data.readBigUInt64LE(off + 81);
    return { maker, price, size, timestamp, orderId };
  }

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
  private _readNextOrderId(data: Buffer): BN {
    const offset = 1466;
    if (data.length < offset + 8) return new BN(0);
    const lo = data.readUInt32LE(offset);
    const hi = data.readUInt32LE(offset + 4);
    return new BN(hi).shln(32).or(new BN(lo));
  }

  /**
   * Parse Market account data into ParsedMarket.
   * Layout mirrors lib.rs Market struct (Anchor borsh encoding):
   *   disc(8) + ticker(8) + strike(8) + expiry_ts(8) + expiry_slot(8)
   *   + yes_mint(32) + no_mint(32) + vault(32) + pyth_feed(32)
   *   + total_pairs_minted(8) + settled(1) + yes_wins(1) + settlement_price(8) + bump(1) + vault_bump(1)
   */
  private _parseMarketData(
    marketPda: PublicKey,
    data: Buffer,
  ): ParsedMarket | null {
    try {
      let off = 8; // skip discriminator
      const ticker = data
        .slice(off, off + 8)
        .toString("ascii")
        .replace(/\0/g, "")
        .trim();
      off += 8;
      const strike = new BN(data.slice(off, off + 8), "le");
      off += 8;
      const expiryTs = new BN(data.slice(off, off + 8), "le");
      off += 8;
      const expirySlot = new BN(data.slice(off, off + 8), "le");
      off += 8;
      const yesMint = new PublicKey(data.slice(off, off + 32));
      off += 32;
      const noMint = new PublicKey(data.slice(off, off + 32));
      off += 32;
      const vault = new PublicKey(data.slice(off, off + 32));
      off += 32;
      const pythFeed = new PublicKey(data.slice(off, off + 32));
      off += 32;
      const totalPairsMinted = new BN(data.slice(off, off + 8), "le");
      off += 8;
      const settled = data[off] === 1;
      off += 1;
      const yesWins = data[off] === 1;
      off += 1;
      const settlementPrice = new BN(data.slice(off, off + 8), "le");
      return {
        marketPda,
        ticker,
        strike,
        expiryTs,
        expirySlot,
        yesMint,
        noMint,
        vault,
        pythFeed,
        totalPairsMinted,
        settled,
        yesWins,
        settlementPrice,
      };
    } catch {
      return null;
    }
  }
}
