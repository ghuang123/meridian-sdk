/**
 * Meridian IDL for @meridian/sdk — camelCase format required by @coral-xyz/anchor 0.30.x.
 *
 * Source of truth: the Meridian on-chain program IDL, normalized to the
 * camelCase names expected by Anchor's TypeScript client.
 *
 * Key constraint: Anchor 0.30.x TypeScript client expects
 * camelCase instruction names, account names, arg names, and type names.
 * The on-chain program still uses snake_case in its Rust IDL; the camelCase IDL
 * is purely for the JS/TS .methods dispatcher.
 *
 * Covers the transaction methods exposed by MeridianClient.
 *
 * Discriminators: sha256("global:<snake_case_name>")[0..8]
 */
/**
 * Full Meridian IDL in camelCase format for Anchor 0.30.x Program instantiation.
 * Covers all instructions, accounts, and custom types needed by MeridianClient.
 */
export const MERIDIAN_IDL = {
    address: "2cBBgRxT9xU5QJnHtkUHoCXHWbug29HvH9XYYwFa4DuM",
    metadata: {
        name: "meridian",
        version: "0.1.0",
        spec: "0.1.0",
    },
    instructions: [
        // ── Base protocol instructions ───────────────────────────────────────────
        {
            name: "initializeConfig",
            discriminator: [208, 127, 21, 1, 194, 190, 196, 70],
            accounts: [
                { name: "admin", writable: true, signer: true },
                { name: "config", writable: true },
                { name: "usdcMint" },
                { name: "systemProgram" },
            ],
            args: [],
        },
        {
            name: "createStrikeMarket",
            discriminator: [21, 162, 50, 119, 68, 218, 221, 35],
            accounts: [
                { name: "creator", writable: true, signer: true },
                { name: "config" },
                { name: "market", writable: true },
                { name: "yesMint", writable: true, signer: true },
                { name: "noMint", writable: true, signer: true },
                { name: "vault", writable: true },
                { name: "usdcMint" },
                { name: "tokenProgram" },
                { name: "systemProgram" },
                { name: "rent" },
            ],
            args: [
                { name: "ticker", type: { array: ["u8", 8] } },
                { name: "strike", type: "u64" },
                { name: "expiryTs", type: "i64" },
                { name: "expirySlot", type: "u64" },
                { name: "pythFeed", type: "pubkey" },
            ],
        },
        {
            name: "mintPair",
            discriminator: [19, 149, 94, 110, 181, 186, 33, 107],
            accounts: [
                { name: "user", writable: true, signer: true },
                { name: "config" },
                { name: "market", writable: true },
                { name: "userUsdc", writable: true },
                { name: "userYesAta", writable: true },
                { name: "userNoAta", writable: true },
                { name: "yesMint", writable: true },
                { name: "noMint", writable: true },
                { name: "vault", writable: true },
                { name: "tokenProgram" },
            ],
            args: [{ name: "pairs", type: "u64" }],
        },
        {
            name: "redeem",
            discriminator: [184, 12, 86, 149, 70, 196, 97, 225],
            accounts: [
                { name: "user", writable: true, signer: true },
                { name: "config" },
                { name: "market", writable: true },
                { name: "winningMint", writable: true },
                { name: "userWinningAta", writable: true },
                { name: "userUsdc", writable: true },
                { name: "vault", writable: true },
                { name: "tokenProgram" },
            ],
            args: [{ name: "amount", type: "u64" }],
        },
        // ── Order book instructions ──────────────────────────────────────────────
        {
            name: "initOrderBook",
            discriminator: [225, 19, 88, 90, 233, 246, 140, 84],
            accounts: [
                { name: "payer", writable: true, signer: true },
                { name: "market" },
                { name: "book", writable: true },
                { name: "systemProgram" },
            ],
            args: [],
        },
        {
            name: "initTreasury",
            discriminator: [105, 152, 173, 51, 158, 151, 49, 14],
            accounts: [
                { name: "payer", writable: true, signer: true },
                { name: "market" },
                { name: "treasury", writable: true },
                { name: "treasuryVault", writable: true },
                { name: "usdcMint" },
                { name: "tokenProgram" },
                { name: "systemProgram" },
                { name: "rent" },
            ],
            args: [],
        },
        {
            name: "placeLimitOrder",
            discriminator: [108, 176, 33, 186, 146, 229, 1, 197],
            accounts: [
                { name: "maker", writable: true, signer: true },
                { name: "config" },
                { name: "market", writable: true },
                { name: "book", writable: true },
                { name: "escrow", writable: true },
                { name: "escrowVault", writable: true },
                { name: "collateralMint" },
                { name: "makerCollateralAta", writable: true },
                { name: "tokenProgram" },
                { name: "systemProgram" },
                { name: "rent" },
            ],
            args: [
                {
                    name: "side",
                    type: { defined: { name: "Side" } },
                },
                { name: "priceCents", type: "u8" },
                { name: "size", type: "u64" },
            ],
        },
        {
            name: "cancelOrder",
            discriminator: [95, 129, 237, 240, 8, 49, 223, 132],
            accounts: [
                { name: "maker", writable: true, signer: true },
                { name: "market", writable: true },
                { name: "book", writable: true },
                { name: "escrow", writable: true },
                { name: "escrowVault", writable: true },
                { name: "makerCollateralAta", writable: true },
                { name: "tokenProgram" },
                { name: "systemProgram" },
            ],
            args: [{ name: "orderId", type: "u64" }],
        },
        {
            name: "takeOrders",
            discriminator: [51, 29, 114, 56, 149, 97, 235, 162],
            accounts: [
                { name: "taker", writable: true, signer: true },
                { name: "config" },
                { name: "market", writable: true },
                { name: "book", writable: true },
                { name: "treasury", writable: true },
                { name: "takerUsdc", writable: true },
                { name: "takerYesAta", writable: true },
                { name: "treasuryVault", writable: true },
                { name: "tokenProgram" },
            ],
            args: [
                {
                    name: "side",
                    type: { defined: { name: "Side" } },
                },
                { name: "size", type: "u64" },
                { name: "limitPrice", type: "u8" },
            ],
        },
        {
            name: "buyNoAtomic",
            discriminator: [166, 89, 150, 133, 228, 100, 122, 98],
            accounts: [
                { name: "user", writable: true, signer: true },
                { name: "config" },
                { name: "market", writable: true },
                { name: "book", writable: true },
                { name: "treasury", writable: true },
                { name: "userUsdc", writable: true },
                { name: "userYesAta", writable: true },
                { name: "userNoAta", writable: true },
                { name: "yesMint", writable: true },
                { name: "noMint", writable: true },
                { name: "vault", writable: true },
                { name: "treasuryVault", writable: true },
                { name: "tokenProgram" },
                { name: "systemProgram" },
            ],
            args: [
                { name: "pairs", type: "u64" },
                { name: "maxYesResidual", type: "u64" },
                { name: "minYesSalePrice", type: "u8" },
            ],
        },
        {
            name: "sellNoAtomic",
            discriminator: [179, 21, 40, 48, 147, 126, 131, 33],
            accounts: [
                { name: "user", writable: true, signer: true },
                { name: "config" },
                { name: "market", writable: true },
                { name: "book", writable: true },
                { name: "treasury", writable: true },
                { name: "userUsdc", writable: true },
                { name: "userYesAta", writable: true },
                { name: "userNoAta", writable: true },
                { name: "yesMint", writable: true },
                { name: "noMint", writable: true },
                { name: "vault", writable: true },
                { name: "treasuryVault", writable: true },
                { name: "tokenProgram" },
                { name: "systemProgram" },
            ],
            args: [
                { name: "pairs", type: "u64" },
                { name: "maxYesBuyPrice", type: "u8" },
            ],
        },
        {
            name: "claimMakerRebate",
            discriminator: [228, 244, 145, 93, 1, 49, 248, 27],
            accounts: [
                { name: "maker", writable: true, signer: true },
                { name: "market" },
                { name: "treasury", writable: true },
                { name: "treasuryVault", writable: true },
                { name: "makerUsdc", writable: true },
                { name: "tokenProgram" },
            ],
            args: [],
        },
        // ── Settlement instructions ──────────────────────────────────────────────
        {
            name: "settleMarket",
            discriminator: [193, 153, 95, 216, 166, 6, 144, 217],
            accounts: [
                { name: "settler", signer: true },
                { name: "market", writable: true },
            ],
            args: [
                {
                    name: "benchmark",
                    type: { defined: { name: "BenchmarkPriceArgs" } },
                },
            ],
        },
        {
            name: "adminSettle",
            discriminator: [138, 218, 221, 118, 96, 220, 75, 11],
            accounts: [
                { name: "admin", signer: true },
                { name: "config" },
                { name: "market", writable: true },
            ],
            args: [
                { name: "yesWins", type: "bool" },
                { name: "settlementPrice", type: "u64" },
            ],
        },
        {
            name: "pause",
            discriminator: [211, 22, 221, 251, 74, 121, 193, 47],
            accounts: [
                { name: "admin", signer: true },
                { name: "config", writable: true },
            ],
            args: [],
        },
        {
            name: "unpause",
            discriminator: [169, 144, 4, 38, 10, 141, 188, 255],
            accounts: [
                { name: "admin", signer: true },
                { name: "config", writable: true },
            ],
            args: [],
        },
        {
            name: "cleanupSettledOrders",
            discriminator: [40, 149, 27, 176, 70, 91, 216, 172],
            accounts: [
                { name: "caller", signer: true },
                { name: "market" },
                { name: "escrow" },
            ],
            args: [{ name: "orderId", type: "u64" }],
        },
    ],
    accounts: [
        { name: "Config", discriminator: [155, 12, 170, 224, 30, 250, 204, 130] },
        { name: "Market", discriminator: [219, 190, 213, 55, 0, 227, 198, 154] },
        {
            name: "OrderBook",
            discriminator: [96, 241, 77, 193, 239, 52, 74, 237],
        },
        {
            name: "Treasury",
            discriminator: [84, 209, 165, 163, 52, 14, 129, 198],
        },
        {
            name: "Escrow",
            discriminator: [201, 152, 31, 170, 159, 25, 14, 185],
        },
    ],
    events: [],
    errors: [
        { code: 6000, name: "Paused", msg: "Protocol is paused" },
        {
            code: 6001,
            name: "MarketSettled",
            msg: "Market has already been settled",
        },
        { code: 6002, name: "NotSettled", msg: "Market has not been settled yet" },
        { code: 6003, name: "Unauthorized", msg: "Caller is not authorized" },
        {
            code: 6004,
            name: "InvalidAmount",
            msg: "Amount must be greater than zero",
        },
        { code: 6005, name: "MathOverflow", msg: "Arithmetic overflow" },
        {
            code: 6006,
            name: "InvalidPrice",
            msg: "Price must be in range 1-99 cents",
        },
        {
            code: 6007,
            name: "OrderBookFull",
            msg: "Order book is full (50 orders per side max)",
        },
        { code: 6008, name: "OrderNotFound", msg: "Order not found in book" },
        { code: 6009, name: "SlippageExceeded", msg: "Slippage limit exceeded" },
        {
            code: 6010,
            name: "NoRebateToClaim",
            msg: "No rebate available to claim",
        },
        {
            code: 6011,
            name: "InvalidCollateralMint",
            msg: "Invalid collateral mint for this order side",
        },
        {
            code: 6012,
            name: "InsufficientRemainingAccounts",
            msg: "Insufficient remaining_accounts for fills",
        },
        {
            code: 6013,
            name: "OracleFeedMismatch",
            msg: "Oracle price feed ID does not match market",
        },
        {
            code: 6014,
            name: "OracleStale",
            msg: "Oracle price is stale (publish_time too old)",
        },
        {
            code: 6015,
            name: "OracleConfidenceTooWide",
            msg: "Oracle confidence interval too wide (>2% of price)",
        },
        {
            code: 6016,
            name: "BenchmarkSlotMismatch",
            msg: "Benchmark publish_time does not match market expiry",
        },
        {
            code: 6017,
            name: "AdminSettleTooEarly",
            msg: "Admin settle requires 1-hour delay after expiry",
        },
        { code: 6018, name: "AlreadySettled", msg: "Market is already settled" },
    ],
    types: [
        // ── Enums ─────────────────────────────────────────────────────────────────
        {
            name: "Side",
            type: {
                kind: "enum",
                variants: [{ name: "Bid" }, { name: "Ask" }],
            },
        },
        // ── Composite arg types ───────────────────────────────────────────────────
        {
            name: "BenchmarkPriceArgs",
            type: {
                kind: "struct",
                fields: [
                    { name: "feedId", type: { array: ["u8", 32] } },
                    { name: "price", type: "i64" },
                    { name: "conf", type: "u64" },
                    { name: "exponent", type: "i32" },
                    { name: "publishTime", type: "i64" },
                ],
            },
        },
        // ── Account types ─────────────────────────────────────────────────────────
        {
            name: "Config",
            type: {
                kind: "struct",
                fields: [
                    { name: "admin", type: "pubkey" },
                    { name: "pythFeeds", type: { array: ["pubkey", 7] } },
                    { name: "usdcMint", type: "pubkey" },
                    { name: "treasuryPda", type: "pubkey" },
                    { name: "paused", type: "bool" },
                    { name: "bump", type: "u8" },
                ],
            },
        },
        {
            name: "Market",
            type: {
                kind: "struct",
                fields: [
                    { name: "ticker", type: { array: ["u8", 8] } },
                    { name: "strike", type: "u64" },
                    { name: "expiryTs", type: "i64" },
                    { name: "expirySlot", type: "u64" },
                    { name: "yesMint", type: "pubkey" },
                    { name: "noMint", type: "pubkey" },
                    { name: "vault", type: "pubkey" },
                    { name: "pythFeed", type: "pubkey" },
                    { name: "totalPairsMinted", type: "u64" },
                    { name: "settled", type: "bool" },
                    { name: "yesWins", type: "bool" },
                    { name: "settlementPrice", type: "u64" },
                    { name: "bump", type: "u8" },
                    { name: "vaultBump", type: "u8" },
                ],
            },
        },
        {
            name: "Order",
            type: {
                kind: "struct",
                fields: [
                    { name: "maker", type: "pubkey" },
                    { name: "escrowVault", type: "pubkey" },
                    { name: "price", type: "u8" },
                    { name: "size", type: "u64" },
                    { name: "timestamp", type: "i64" },
                    { name: "orderId", type: "u64" },
                ],
            },
        },
        {
            name: "OrderBook",
            type: {
                kind: "struct",
                fields: [
                    { name: "market", type: "pubkey" },
                    {
                        name: "bids",
                        type: { array: [{ defined: { name: "Order" } }, 8] },
                    },
                    {
                        name: "asks",
                        type: { array: [{ defined: { name: "Order" } }, 8] },
                    },
                    { name: "bidCount", type: "u8" },
                    { name: "askCount", type: "u8" },
                    { name: "nextOrderId", type: "u64" },
                    { name: "bump", type: "u8" },
                ],
            },
        },
        {
            name: "MakerRebateEntry",
            type: {
                kind: "struct",
                fields: [
                    { name: "maker", type: "pubkey" },
                    { name: "accumulated", type: "u64" },
                ],
            },
        },
        {
            name: "Treasury",
            type: {
                kind: "struct",
                fields: [
                    { name: "market", type: "pubkey" },
                    { name: "usdcVault", type: "pubkey" },
                    { name: "totalFeesCollected", type: "u64" },
                    {
                        name: "makerRebates",
                        type: {
                            array: [{ defined: { name: "MakerRebateEntry" } }, 32],
                        },
                    },
                    { name: "rebateCount", type: "u8" },
                    { name: "bump", type: "u8" },
                ],
            },
        },
        {
            name: "Escrow",
            type: {
                kind: "struct",
                fields: [
                    { name: "market", type: "pubkey" },
                    { name: "maker", type: "pubkey" },
                    { name: "orderId", type: "u64" },
                    { name: "amount", type: "u64" },
                    { name: "mint", type: "pubkey" },
                    { name: "bump", type: "u8" },
                ],
            },
        },
    ],
};
//# sourceMappingURL=index.js.map