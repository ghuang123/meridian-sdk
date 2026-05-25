/**
 * @meridian/sdk — embedding example
 *
 * Standalone runnable example showing how a third-party Next.js app
 * embeds Meridian: create an AnchorProvider, instantiate the client,
 * derive protocol accounts, and listen for account updates.
 *
 * To run after `pnpm install` and `pnpm build`:
 *   pnpm tsx sdk/examples/embedding.ts
 *
 * Note: live transactions require a funded devnet wallet at WALLET_KEYPAIR_PATH
 * and a Solana devnet RPC. Unit tests mock Anchor and do not hit devnet.
 */

import {
  MeridianClient,
  encodeTicker,
  decodeTicker,
  deriveMarketPda,
  deriveOrderBookPda,
} from "../dist/index.js";
import { AnchorProvider, BN } from "@coral-xyz/anchor";
import { Connection, Keypair, PublicKey } from "@solana/web3.js";
import { readFileSync } from "fs";

// ─────────────────────────────────────────────────────────────────────────────
// Config
// ─────────────────────────────────────────────────────────────────────────────

const RPC_URL = process.env.SOLANA_RPC_URL ?? "https://api.devnet.solana.com";
const KEYPAIR_PATH =
  process.env.WALLET_KEYPAIR_PATH ??
  `${process.env.HOME}/.config/solana/automation.json`;
const PROGRAM_ID = new PublicKey(
  "2cBBgRxT9xU5QJnHtkUHoCXHWbug29HvH9XYYwFa4DuM",
);
const MERIDIAN_DEVNET_USDC = new PublicKey(
  "APp1n8Y8xSRJ89WtcGZHJ6cSeCqyoggfwg7oKdYavMpS",
);

// ─────────────────────────────────────────────────────────────────────────────
// Wallet setup
// ─────────────────────────────────────────────────────────────────────────────

function loadWallet(path: string): Keypair {
  try {
    const raw = readFileSync(path, "utf-8");
    return Keypair.fromSecretKey(Uint8Array.from(JSON.parse(raw) as number[]));
  } catch {
    console.log(`No keypair at ${path} — generating ephemeral key for demo`);
    return Keypair.generate();
  }
}

// ─────────────────────────────────────────────────────────────────────────────
// Build AnchorProvider from a Keypair (server-side / Node.js pattern)
// In a Next.js app, this would use @solana/wallet-adapter-react's useAnchorWallet()
// ─────────────────────────────────────────────────────────────────────────────

function buildProvider(
  connection: Connection,
  keypair: Keypair,
): AnchorProvider {
  const wallet = {
    publicKey: keypair.publicKey,
    signTransaction: async <T extends { sign?: (signers: Keypair[]) => void }>(
      tx: T,
    ) => {
      if (tx.sign) tx.sign([keypair]);
      return tx;
    },
    signAllTransactions: async <
      T extends { sign?: (signers: Keypair[]) => void },
    >(
      txs: T[],
    ) => {
      txs.forEach((tx) => {
        if (tx.sign) tx.sign([keypair]);
      });
      return txs;
    },
  };
  return new AnchorProvider(connection, wallet as never, {
    commitment: "confirmed",
  });
}

// ─────────────────────────────────────────────────────────────────────────────
// Main demo
// ─────────────────────────────────────────────────────────────────────────────

async function main() {
  console.log("=== @meridian/sdk embedding example ===");
  console.log(`RPC: ${RPC_URL}`);
  console.log(`Meridian devnet USDC: ${MERIDIAN_DEVNET_USDC.toBase58()}`);

  const connection = new Connection(RPC_URL, "confirmed");
  const keypair = loadWallet(KEYPAIR_PATH);
  const provider = buildProvider(connection, keypair);
  console.log(`Wallet: ${keypair.publicKey.toBase58()}`);

  const client = new MeridianClient({ provider });
  console.log(`Program ID: ${client.getProgramId()}`);

  // ─── PDA derivation demo ───────────────────────────────────────────────

  const ticker = encodeTicker("META");
  const strike = new BN(680_000_000); // $680
  const expirySlot = new BN(300_000_000);

  const [marketPda] = deriveMarketPda(PROGRAM_ID, ticker, strike, expirySlot);
  const [bookPda] = deriveOrderBookPda(PROGRAM_ID, marketPda);

  console.log("\n--- PDAs derived ---");
  console.log(`Market PDA (META $680): ${marketPda.toBase58()}`);
  console.log(`OrderBook PDA:          ${bookPda.toBase58()}`);
  console.log(`Ticker decode check:    ${decodeTicker(Array.from(ticker))}`);

  // ─── Subscribe to order book ───────────────────────────────────────────

  console.log("\n--- Subscribing to order book (3s demo) ---");
  const unsubscribeBook = client.subscribeOrderBook(marketPda, (book) => {
    console.log(
      `[OrderBook update] bids=${book.bidCount} asks=${book.askCount}`,
    );
    if (book.bids.length > 0) {
      console.log(`  Top bid: ${book.bids[0].price}¢ × ${book.bids[0].size}`);
    }
    if (book.asks.length > 0) {
      console.log(`  Top ask: ${book.asks[0].price}¢ × ${book.asks[0].size}`);
    }
  });

  // Subscribe to market state (settlement detection)
  const unsubscribeMarket = client.subscribeMarket(marketPda, (market) => {
    if (market.settled) {
      console.log(
        `[Market settled] yes_wins=${market.yesWins} price=${market.settlementPrice}`,
      );
    }
  });

  // Wait 3 seconds to receive any live events (market may not exist on devnet yet)
  await new Promise((resolve) => setTimeout(resolve, 3000));

  unsubscribeBook();
  unsubscribeMarket();
  console.log("Subscriptions cleaned up.");

  // ─── Market creation demo (dry-run: shows what args look like) ─────────

  console.log(
    "\n--- Market creation args (would send to devnet if wallet funded) ---",
  );
  const yesMint = Keypair.generate();
  const noMint = Keypair.generate();

  console.log("createMarket args:", {
    ticker: `Buffer [${Array.from(ticker).join(",")}]  (= "${decodeTicker(ticker)}")`,
    strike: `${strike.toString()} (= $680.00 at 6-dec USDC)`,
    expirySlot: expirySlot.toString(),
    yesMint: yesMint.publicKey.toBase58(),
    noMint: noMint.publicKey.toBase58(),
    pythFeed: "(META Pyth feed pubkey)",
  });

  // ─── Next.js app integration note ─────────────────────────────────────

  console.log(`
--- Next.js integration pattern ---
In a Next.js app, replace loadWallet + buildProvider with:

  import { useAnchorWallet, useConnection } from '@solana/wallet-adapter-react';
  import { AnchorProvider } from '@coral-xyz/anchor';

  const { connection } = useConnection();
  const anchorWallet = useAnchorWallet();
  const provider = new AnchorProvider(connection, anchorWallet!, { commitment: 'confirmed' });
  const client = new MeridianClient({ provider });

Then call client.createMarket(), client.mintPair(), etc. as async handlers.
`);

  console.log("=== Demo complete ===");
}

main().catch(console.error);
