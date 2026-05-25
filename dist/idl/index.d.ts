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
export declare const MERIDIAN_IDL: {
    readonly address: "2cBBgRxT9xU5QJnHtkUHoCXHWbug29HvH9XYYwFa4DuM";
    readonly metadata: {
        readonly name: "meridian";
        readonly version: "0.1.0";
        readonly spec: "0.1.0";
    };
    readonly instructions: readonly [{
        readonly name: "initializeConfig";
        readonly discriminator: readonly [208, 127, 21, 1, 194, 190, 196, 70];
        readonly accounts: readonly [{
            readonly name: "admin";
            readonly writable: true;
            readonly signer: true;
        }, {
            readonly name: "config";
            readonly writable: true;
        }, {
            readonly name: "usdcMint";
        }, {
            readonly name: "systemProgram";
        }];
        readonly args: readonly [];
    }, {
        readonly name: "createStrikeMarket";
        readonly discriminator: readonly [21, 162, 50, 119, 68, 218, 221, 35];
        readonly accounts: readonly [{
            readonly name: "creator";
            readonly writable: true;
            readonly signer: true;
        }, {
            readonly name: "config";
        }, {
            readonly name: "market";
            readonly writable: true;
        }, {
            readonly name: "yesMint";
            readonly writable: true;
            readonly signer: true;
        }, {
            readonly name: "noMint";
            readonly writable: true;
            readonly signer: true;
        }, {
            readonly name: "vault";
            readonly writable: true;
        }, {
            readonly name: "usdcMint";
        }, {
            readonly name: "tokenProgram";
        }, {
            readonly name: "systemProgram";
        }, {
            readonly name: "rent";
        }];
        readonly args: readonly [{
            readonly name: "ticker";
            readonly type: {
                readonly array: readonly ["u8", 8];
            };
        }, {
            readonly name: "strike";
            readonly type: "u64";
        }, {
            readonly name: "expiryTs";
            readonly type: "i64";
        }, {
            readonly name: "expirySlot";
            readonly type: "u64";
        }, {
            readonly name: "pythFeed";
            readonly type: "pubkey";
        }];
    }, {
        readonly name: "mintPair";
        readonly discriminator: readonly [19, 149, 94, 110, 181, 186, 33, 107];
        readonly accounts: readonly [{
            readonly name: "user";
            readonly writable: true;
            readonly signer: true;
        }, {
            readonly name: "config";
        }, {
            readonly name: "market";
            readonly writable: true;
        }, {
            readonly name: "userUsdc";
            readonly writable: true;
        }, {
            readonly name: "userYesAta";
            readonly writable: true;
        }, {
            readonly name: "userNoAta";
            readonly writable: true;
        }, {
            readonly name: "yesMint";
            readonly writable: true;
        }, {
            readonly name: "noMint";
            readonly writable: true;
        }, {
            readonly name: "vault";
            readonly writable: true;
        }, {
            readonly name: "tokenProgram";
        }];
        readonly args: readonly [{
            readonly name: "pairs";
            readonly type: "u64";
        }];
    }, {
        readonly name: "redeem";
        readonly discriminator: readonly [184, 12, 86, 149, 70, 196, 97, 225];
        readonly accounts: readonly [{
            readonly name: "user";
            readonly writable: true;
            readonly signer: true;
        }, {
            readonly name: "config";
        }, {
            readonly name: "market";
            readonly writable: true;
        }, {
            readonly name: "winningMint";
            readonly writable: true;
        }, {
            readonly name: "userWinningAta";
            readonly writable: true;
        }, {
            readonly name: "userUsdc";
            readonly writable: true;
        }, {
            readonly name: "vault";
            readonly writable: true;
        }, {
            readonly name: "tokenProgram";
        }];
        readonly args: readonly [{
            readonly name: "amount";
            readonly type: "u64";
        }];
    }, {
        readonly name: "initOrderBook";
        readonly discriminator: readonly [225, 19, 88, 90, 233, 246, 140, 84];
        readonly accounts: readonly [{
            readonly name: "payer";
            readonly writable: true;
            readonly signer: true;
        }, {
            readonly name: "market";
        }, {
            readonly name: "book";
            readonly writable: true;
        }, {
            readonly name: "systemProgram";
        }];
        readonly args: readonly [];
    }, {
        readonly name: "initTreasury";
        readonly discriminator: readonly [105, 152, 173, 51, 158, 151, 49, 14];
        readonly accounts: readonly [{
            readonly name: "payer";
            readonly writable: true;
            readonly signer: true;
        }, {
            readonly name: "market";
        }, {
            readonly name: "treasury";
            readonly writable: true;
        }, {
            readonly name: "treasuryVault";
            readonly writable: true;
        }, {
            readonly name: "usdcMint";
        }, {
            readonly name: "tokenProgram";
        }, {
            readonly name: "systemProgram";
        }, {
            readonly name: "rent";
        }];
        readonly args: readonly [];
    }, {
        readonly name: "placeLimitOrder";
        readonly discriminator: readonly [108, 176, 33, 186, 146, 229, 1, 197];
        readonly accounts: readonly [{
            readonly name: "maker";
            readonly writable: true;
            readonly signer: true;
        }, {
            readonly name: "config";
        }, {
            readonly name: "market";
            readonly writable: true;
        }, {
            readonly name: "book";
            readonly writable: true;
        }, {
            readonly name: "escrow";
            readonly writable: true;
        }, {
            readonly name: "escrowVault";
            readonly writable: true;
        }, {
            readonly name: "collateralMint";
        }, {
            readonly name: "makerCollateralAta";
            readonly writable: true;
        }, {
            readonly name: "tokenProgram";
        }, {
            readonly name: "systemProgram";
        }, {
            readonly name: "rent";
        }];
        readonly args: readonly [{
            readonly name: "side";
            readonly type: {
                readonly defined: {
                    readonly name: "Side";
                };
            };
        }, {
            readonly name: "priceCents";
            readonly type: "u8";
        }, {
            readonly name: "size";
            readonly type: "u64";
        }];
    }, {
        readonly name: "cancelOrder";
        readonly discriminator: readonly [95, 129, 237, 240, 8, 49, 223, 132];
        readonly accounts: readonly [{
            readonly name: "maker";
            readonly writable: true;
            readonly signer: true;
        }, {
            readonly name: "market";
            readonly writable: true;
        }, {
            readonly name: "book";
            readonly writable: true;
        }, {
            readonly name: "escrow";
            readonly writable: true;
        }, {
            readonly name: "escrowVault";
            readonly writable: true;
        }, {
            readonly name: "makerCollateralAta";
            readonly writable: true;
        }, {
            readonly name: "tokenProgram";
        }, {
            readonly name: "systemProgram";
        }];
        readonly args: readonly [{
            readonly name: "orderId";
            readonly type: "u64";
        }];
    }, {
        readonly name: "takeOrders";
        readonly discriminator: readonly [51, 29, 114, 56, 149, 97, 235, 162];
        readonly accounts: readonly [{
            readonly name: "taker";
            readonly writable: true;
            readonly signer: true;
        }, {
            readonly name: "config";
        }, {
            readonly name: "market";
            readonly writable: true;
        }, {
            readonly name: "book";
            readonly writable: true;
        }, {
            readonly name: "treasury";
            readonly writable: true;
        }, {
            readonly name: "takerUsdc";
            readonly writable: true;
        }, {
            readonly name: "takerYesAta";
            readonly writable: true;
        }, {
            readonly name: "treasuryVault";
            readonly writable: true;
        }, {
            readonly name: "tokenProgram";
        }];
        readonly args: readonly [{
            readonly name: "side";
            readonly type: {
                readonly defined: {
                    readonly name: "Side";
                };
            };
        }, {
            readonly name: "size";
            readonly type: "u64";
        }, {
            readonly name: "limitPrice";
            readonly type: "u8";
        }];
    }, {
        readonly name: "buyNoAtomic";
        readonly discriminator: readonly [166, 89, 150, 133, 228, 100, 122, 98];
        readonly accounts: readonly [{
            readonly name: "user";
            readonly writable: true;
            readonly signer: true;
        }, {
            readonly name: "config";
        }, {
            readonly name: "market";
            readonly writable: true;
        }, {
            readonly name: "book";
            readonly writable: true;
        }, {
            readonly name: "treasury";
            readonly writable: true;
        }, {
            readonly name: "userUsdc";
            readonly writable: true;
        }, {
            readonly name: "userYesAta";
            readonly writable: true;
        }, {
            readonly name: "userNoAta";
            readonly writable: true;
        }, {
            readonly name: "yesMint";
            readonly writable: true;
        }, {
            readonly name: "noMint";
            readonly writable: true;
        }, {
            readonly name: "vault";
            readonly writable: true;
        }, {
            readonly name: "treasuryVault";
            readonly writable: true;
        }, {
            readonly name: "tokenProgram";
        }, {
            readonly name: "systemProgram";
        }];
        readonly args: readonly [{
            readonly name: "pairs";
            readonly type: "u64";
        }, {
            readonly name: "maxYesResidual";
            readonly type: "u64";
        }, {
            readonly name: "minYesSalePrice";
            readonly type: "u8";
        }];
    }, {
        readonly name: "sellNoAtomic";
        readonly discriminator: readonly [179, 21, 40, 48, 147, 126, 131, 33];
        readonly accounts: readonly [{
            readonly name: "user";
            readonly writable: true;
            readonly signer: true;
        }, {
            readonly name: "config";
        }, {
            readonly name: "market";
            readonly writable: true;
        }, {
            readonly name: "book";
            readonly writable: true;
        }, {
            readonly name: "treasury";
            readonly writable: true;
        }, {
            readonly name: "userUsdc";
            readonly writable: true;
        }, {
            readonly name: "userYesAta";
            readonly writable: true;
        }, {
            readonly name: "userNoAta";
            readonly writable: true;
        }, {
            readonly name: "yesMint";
            readonly writable: true;
        }, {
            readonly name: "noMint";
            readonly writable: true;
        }, {
            readonly name: "vault";
            readonly writable: true;
        }, {
            readonly name: "treasuryVault";
            readonly writable: true;
        }, {
            readonly name: "tokenProgram";
        }, {
            readonly name: "systemProgram";
        }];
        readonly args: readonly [{
            readonly name: "pairs";
            readonly type: "u64";
        }, {
            readonly name: "maxYesBuyPrice";
            readonly type: "u8";
        }];
    }, {
        readonly name: "claimMakerRebate";
        readonly discriminator: readonly [228, 244, 145, 93, 1, 49, 248, 27];
        readonly accounts: readonly [{
            readonly name: "maker";
            readonly writable: true;
            readonly signer: true;
        }, {
            readonly name: "market";
        }, {
            readonly name: "treasury";
            readonly writable: true;
        }, {
            readonly name: "treasuryVault";
            readonly writable: true;
        }, {
            readonly name: "makerUsdc";
            readonly writable: true;
        }, {
            readonly name: "tokenProgram";
        }];
        readonly args: readonly [];
    }, {
        readonly name: "settleMarket";
        readonly discriminator: readonly [193, 153, 95, 216, 166, 6, 144, 217];
        readonly accounts: readonly [{
            readonly name: "settler";
            readonly signer: true;
        }, {
            readonly name: "market";
            readonly writable: true;
        }];
        readonly args: readonly [{
            readonly name: "benchmark";
            readonly type: {
                readonly defined: {
                    readonly name: "BenchmarkPriceArgs";
                };
            };
        }];
    }, {
        readonly name: "adminSettle";
        readonly discriminator: readonly [138, 218, 221, 118, 96, 220, 75, 11];
        readonly accounts: readonly [{
            readonly name: "admin";
            readonly signer: true;
        }, {
            readonly name: "config";
        }, {
            readonly name: "market";
            readonly writable: true;
        }];
        readonly args: readonly [{
            readonly name: "yesWins";
            readonly type: "bool";
        }, {
            readonly name: "settlementPrice";
            readonly type: "u64";
        }];
    }, {
        readonly name: "pause";
        readonly discriminator: readonly [211, 22, 221, 251, 74, 121, 193, 47];
        readonly accounts: readonly [{
            readonly name: "admin";
            readonly signer: true;
        }, {
            readonly name: "config";
            readonly writable: true;
        }];
        readonly args: readonly [];
    }, {
        readonly name: "unpause";
        readonly discriminator: readonly [169, 144, 4, 38, 10, 141, 188, 255];
        readonly accounts: readonly [{
            readonly name: "admin";
            readonly signer: true;
        }, {
            readonly name: "config";
            readonly writable: true;
        }];
        readonly args: readonly [];
    }, {
        readonly name: "cleanupSettledOrders";
        readonly discriminator: readonly [40, 149, 27, 176, 70, 91, 216, 172];
        readonly accounts: readonly [{
            readonly name: "caller";
            readonly signer: true;
        }, {
            readonly name: "market";
        }, {
            readonly name: "escrow";
        }];
        readonly args: readonly [{
            readonly name: "orderId";
            readonly type: "u64";
        }];
    }];
    readonly accounts: readonly [{
        readonly name: "Config";
        readonly discriminator: readonly [155, 12, 170, 224, 30, 250, 204, 130];
    }, {
        readonly name: "Market";
        readonly discriminator: readonly [219, 190, 213, 55, 0, 227, 198, 154];
    }, {
        readonly name: "OrderBook";
        readonly discriminator: readonly [96, 241, 77, 193, 239, 52, 74, 237];
    }, {
        readonly name: "Treasury";
        readonly discriminator: readonly [84, 209, 165, 163, 52, 14, 129, 198];
    }, {
        readonly name: "Escrow";
        readonly discriminator: readonly [201, 152, 31, 170, 159, 25, 14, 185];
    }];
    readonly events: readonly [];
    readonly errors: readonly [{
        readonly code: 6000;
        readonly name: "Paused";
        readonly msg: "Protocol is paused";
    }, {
        readonly code: 6001;
        readonly name: "MarketSettled";
        readonly msg: "Market has already been settled";
    }, {
        readonly code: 6002;
        readonly name: "NotSettled";
        readonly msg: "Market has not been settled yet";
    }, {
        readonly code: 6003;
        readonly name: "Unauthorized";
        readonly msg: "Caller is not authorized";
    }, {
        readonly code: 6004;
        readonly name: "InvalidAmount";
        readonly msg: "Amount must be greater than zero";
    }, {
        readonly code: 6005;
        readonly name: "MathOverflow";
        readonly msg: "Arithmetic overflow";
    }, {
        readonly code: 6006;
        readonly name: "InvalidPrice";
        readonly msg: "Price must be in range 1-99 cents";
    }, {
        readonly code: 6007;
        readonly name: "OrderBookFull";
        readonly msg: "Order book is full (50 orders per side max)";
    }, {
        readonly code: 6008;
        readonly name: "OrderNotFound";
        readonly msg: "Order not found in book";
    }, {
        readonly code: 6009;
        readonly name: "SlippageExceeded";
        readonly msg: "Slippage limit exceeded";
    }, {
        readonly code: 6010;
        readonly name: "NoRebateToClaim";
        readonly msg: "No rebate available to claim";
    }, {
        readonly code: 6011;
        readonly name: "InvalidCollateralMint";
        readonly msg: "Invalid collateral mint for this order side";
    }, {
        readonly code: 6012;
        readonly name: "InsufficientRemainingAccounts";
        readonly msg: "Insufficient remaining_accounts for fills";
    }, {
        readonly code: 6013;
        readonly name: "OracleFeedMismatch";
        readonly msg: "Oracle price feed ID does not match market";
    }, {
        readonly code: 6014;
        readonly name: "OracleStale";
        readonly msg: "Oracle price is stale (publish_time too old)";
    }, {
        readonly code: 6015;
        readonly name: "OracleConfidenceTooWide";
        readonly msg: "Oracle confidence interval too wide (>2% of price)";
    }, {
        readonly code: 6016;
        readonly name: "BenchmarkSlotMismatch";
        readonly msg: "Benchmark publish_time does not match market expiry";
    }, {
        readonly code: 6017;
        readonly name: "AdminSettleTooEarly";
        readonly msg: "Admin settle requires 1-hour delay after expiry";
    }, {
        readonly code: 6018;
        readonly name: "AlreadySettled";
        readonly msg: "Market is already settled";
    }];
    readonly types: readonly [{
        readonly name: "Side";
        readonly type: {
            readonly kind: "enum";
            readonly variants: readonly [{
                readonly name: "Bid";
            }, {
                readonly name: "Ask";
            }];
        };
    }, {
        readonly name: "BenchmarkPriceArgs";
        readonly type: {
            readonly kind: "struct";
            readonly fields: readonly [{
                readonly name: "feedId";
                readonly type: {
                    readonly array: readonly ["u8", 32];
                };
            }, {
                readonly name: "price";
                readonly type: "i64";
            }, {
                readonly name: "conf";
                readonly type: "u64";
            }, {
                readonly name: "exponent";
                readonly type: "i32";
            }, {
                readonly name: "publishTime";
                readonly type: "i64";
            }];
        };
    }, {
        readonly name: "Config";
        readonly type: {
            readonly kind: "struct";
            readonly fields: readonly [{
                readonly name: "admin";
                readonly type: "pubkey";
            }, {
                readonly name: "pythFeeds";
                readonly type: {
                    readonly array: readonly ["pubkey", 7];
                };
            }, {
                readonly name: "usdcMint";
                readonly type: "pubkey";
            }, {
                readonly name: "treasuryPda";
                readonly type: "pubkey";
            }, {
                readonly name: "paused";
                readonly type: "bool";
            }, {
                readonly name: "bump";
                readonly type: "u8";
            }];
        };
    }, {
        readonly name: "Market";
        readonly type: {
            readonly kind: "struct";
            readonly fields: readonly [{
                readonly name: "ticker";
                readonly type: {
                    readonly array: readonly ["u8", 8];
                };
            }, {
                readonly name: "strike";
                readonly type: "u64";
            }, {
                readonly name: "expiryTs";
                readonly type: "i64";
            }, {
                readonly name: "expirySlot";
                readonly type: "u64";
            }, {
                readonly name: "yesMint";
                readonly type: "pubkey";
            }, {
                readonly name: "noMint";
                readonly type: "pubkey";
            }, {
                readonly name: "vault";
                readonly type: "pubkey";
            }, {
                readonly name: "pythFeed";
                readonly type: "pubkey";
            }, {
                readonly name: "totalPairsMinted";
                readonly type: "u64";
            }, {
                readonly name: "settled";
                readonly type: "bool";
            }, {
                readonly name: "yesWins";
                readonly type: "bool";
            }, {
                readonly name: "settlementPrice";
                readonly type: "u64";
            }, {
                readonly name: "bump";
                readonly type: "u8";
            }, {
                readonly name: "vaultBump";
                readonly type: "u8";
            }];
        };
    }, {
        readonly name: "Order";
        readonly type: {
            readonly kind: "struct";
            readonly fields: readonly [{
                readonly name: "maker";
                readonly type: "pubkey";
            }, {
                readonly name: "escrowVault";
                readonly type: "pubkey";
            }, {
                readonly name: "price";
                readonly type: "u8";
            }, {
                readonly name: "size";
                readonly type: "u64";
            }, {
                readonly name: "timestamp";
                readonly type: "i64";
            }, {
                readonly name: "orderId";
                readonly type: "u64";
            }];
        };
    }, {
        readonly name: "OrderBook";
        readonly type: {
            readonly kind: "struct";
            readonly fields: readonly [{
                readonly name: "market";
                readonly type: "pubkey";
            }, {
                readonly name: "bids";
                readonly type: {
                    readonly array: readonly [{
                        readonly defined: {
                            readonly name: "Order";
                        };
                    }, 8];
                };
            }, {
                readonly name: "asks";
                readonly type: {
                    readonly array: readonly [{
                        readonly defined: {
                            readonly name: "Order";
                        };
                    }, 8];
                };
            }, {
                readonly name: "bidCount";
                readonly type: "u8";
            }, {
                readonly name: "askCount";
                readonly type: "u8";
            }, {
                readonly name: "nextOrderId";
                readonly type: "u64";
            }, {
                readonly name: "bump";
                readonly type: "u8";
            }];
        };
    }, {
        readonly name: "MakerRebateEntry";
        readonly type: {
            readonly kind: "struct";
            readonly fields: readonly [{
                readonly name: "maker";
                readonly type: "pubkey";
            }, {
                readonly name: "accumulated";
                readonly type: "u64";
            }];
        };
    }, {
        readonly name: "Treasury";
        readonly type: {
            readonly kind: "struct";
            readonly fields: readonly [{
                readonly name: "market";
                readonly type: "pubkey";
            }, {
                readonly name: "usdcVault";
                readonly type: "pubkey";
            }, {
                readonly name: "totalFeesCollected";
                readonly type: "u64";
            }, {
                readonly name: "makerRebates";
                readonly type: {
                    readonly array: readonly [{
                        readonly defined: {
                            readonly name: "MakerRebateEntry";
                        };
                    }, 32];
                };
            }, {
                readonly name: "rebateCount";
                readonly type: "u8";
            }, {
                readonly name: "bump";
                readonly type: "u8";
            }];
        };
    }, {
        readonly name: "Escrow";
        readonly type: {
            readonly kind: "struct";
            readonly fields: readonly [{
                readonly name: "market";
                readonly type: "pubkey";
            }, {
                readonly name: "maker";
                readonly type: "pubkey";
            }, {
                readonly name: "orderId";
                readonly type: "u64";
            }, {
                readonly name: "amount";
                readonly type: "u64";
            }, {
                readonly name: "mint";
                readonly type: "pubkey";
            }, {
                readonly name: "bump";
                readonly type: "u8";
            }];
        };
    }];
};
export type MeridianIdl = typeof MERIDIAN_IDL;
//# sourceMappingURL=index.d.ts.map