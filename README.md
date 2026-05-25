# @meridian/sdk

TypeScript SDK for the Meridian binary outcome markets protocol on Solana.

Meridian is a wallet-native stock-outcome market designed to make prediction
markets easier to understand for women bettors and newer market participants.
The SDK gives builders typed access to the same on-chain primitives used by the
Meridian app: market creation, Yes/No token minting, order-book trading,
settlement, redemption, maker rebates, and account subscriptions.

> Status: developer preview on Solana devnet. Interfaces may change before a
> mainnet release.

## Install

```bash
pnpm add @meridian/sdk
```

Until the package is published to npm, install from a local checkout:

```bash
pnpm add github:ghuang123/meridian-sdk

# Or build a local tarball:
git clone https://github.com/ghuang123/meridian-sdk.git
cd meridian-sdk
pnpm install
pnpm build
pnpm pack

# In the consuming app:
pnpm add /path/to/meridian-sdk/meridian-sdk-0.1.0.tgz
```

## Quick Start

```ts
import { AnchorProvider } from "@coral-xyz/anchor";
import { Connection } from "@solana/web3.js";
import { MeridianClient } from "@meridian/sdk";

const connection = new Connection(process.env.SOLANA_RPC_URL!, "confirmed");
const provider = new AnchorProvider(connection, wallet, {
  commitment: "confirmed",
});

const client = new MeridianClient({ provider });
console.log(client.getProgramId().toBase58());
```

## Core Concepts

- **Markets** represent a binary outcome, such as whether a stock closes above a
  strike at a specified expiry.
- **Yes and No tokens** are SPL tokens minted for each market.
- **Order books** hold resting limit orders. Takers fill against those orders.
- **Settlement** writes the final Yes/No result from a benchmark price.
- **Redemption** burns winning tokens for USDC after settlement.
- **Maker rebates** let liquidity providers claim their share of taker fees.

## Example: Derive a Market PDA

```ts
import { BN } from "@coral-xyz/anchor";
import { PublicKey } from "@solana/web3.js";
import { deriveMarketPda, encodeTicker } from "@meridian/sdk";

const programId = new PublicKey("2cBBgRxT9xU5QJnHtkUHoCXHWbug29HvH9XYYwFa4DuM");
const ticker = encodeTicker("META");
const strike = new BN(680_000_000); // $680.00 with 6 USDC decimals
const expirySlot = new BN(300_000_000);

const [marketPda] = deriveMarketPda(programId, ticker, strike, expirySlot);
```

## Example: Place a Limit Order

```ts
import { BN } from "@coral-xyz/anchor";
import { MeridianClient } from "@meridian/sdk";

const client = new MeridianClient({ provider });

const signature = await client.placeLimitOrder({
  marketPda,
  side: "Bid", // Bid = buy Yes; Ask = sell Yes
  price: 45, // cents
  size: new BN(3),
  userUsdc,
  userYesAta,
  yesMint,
  noMint,
});

console.log("limit order:", signature);
```

## Example: Fill Resting Orders

`takeOrders`, `buyNoAtomic`, and `sellNoAtomic` require `remainingAccounts`
for each resting order being filled:

```ts
const remainingAccounts = [
  { pubkey: escrowPda, isWritable: true, isSigner: false },
  { pubkey: escrowVaultPda, isWritable: true, isSigner: false },
  { pubkey: makerUsdcAta, isWritable: true, isSigner: false },
];

const signature = await client.takeOrders(
  {
    marketPda,
    side: "Bid",
    size: new BN(3),
    limitPrice: 60,
    userUsdc,
    userYesAta,
    yesMint,
    noMint,
  },
  remainingAccounts,
);
```

Use `deriveEscrowPda` and `deriveEscrowVaultPda` to derive the first two
accounts from a market PDA and order ID.

## API Surface

### `MeridianClient`

```ts
const client = new MeridianClient({
  provider, // AnchorProvider
  programId, // optional; defaults to the Meridian devnet deployment
});
```

### Transaction Methods

| Method                                  | Description                                       |
| --------------------------------------- | ------------------------------------------------- |
| `createMarket(args)`                    | Create a market plus Yes/No mints.                |
| `mintPair(args)`                        | Deposit USDC and receive equal Yes and No tokens. |
| `placeLimitOrder(args)`                 | Post a resting order to the market order book.    |
| `takeOrders(args, remainingAccounts)`   | Fill against resting orders.                      |
| `buyNoAtomic(args, remainingAccounts)`  | Acquire No exposure through one atomic flow.      |
| `sellNoAtomic(args, remainingAccounts)` | Sell No exposure through one atomic flow.         |
| `settleMarket(args)`                    | Settle a market from benchmark price data.        |
| `adminSettle(args)`                     | Admin fallback settlement path.                   |
| `pause()` / `unpause()`                 | Toggle protocol pause state.                      |
| `redeem(args)`                          | Burn winning tokens for USDC after settlement.    |
| `claimRebate(args)`                     | Claim maker rebates.                              |

### Subscription Methods

| Method                                    | Description                              |
| ----------------------------------------- | ---------------------------------------- |
| `subscribeOrderBook(marketPda, callback)` | Subscribe to order-book account changes. |
| `subscribeMarket(marketPda, callback)`    | Subscribe to market account changes.     |

### Utilities

```ts
encodeTicker(ticker);
decodeTicker(bytes);

deriveConfigPda(programId);
deriveMarketPda(programId, ticker, strike, expirySlot);
deriveVaultPda(programId, marketPda);
deriveOrderBookPda(programId, marketPda);
deriveTreasuryPda(programId, marketPda);
deriveEscrowPda(programId, marketPda, orderId);
deriveEscrowVaultPda(programId, marketPda, orderId);
```

## Development

```bash
pnpm install
pnpm build
pnpm test
pnpm pack:dry-run
```

The tests mock Anchor and do not broadcast transactions.

## Devnet Addresses

| Name                    | Address                                        |
| ----------------------- | ---------------------------------------------- |
| Program                 | `2cBBgRxT9xU5QJnHtkUHoCXHWbug29HvH9XYYwFa4DuM` |
| Meridian test USDC mint | `APp1n8Y8xSRJ89WtcGZHJ6cSeCqyoggfwg7oKdYavMpS` |

The devnet USDC mint is project-owned test collateral for demos and
development. It is not Circle's canonical devnet USDC mint.

## License

MIT. See [LICENSE](./LICENSE).
