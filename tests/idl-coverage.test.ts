/**
 * IDL Coverage smoke test — TDD guard for sdk/src/idl/index.ts completeness.
 *
 * Asserts:
 * 1. IDL has entries for all 9 transaction-method instructions by name
 * 2. MeridianClient can be instantiated against a mock provider
 * 3. Every transaction method builds without throwing (calls .transaction(),
 *    does NOT broadcast — connection.getAccountInfo is stubbed to return null
 *    so placeLimitOrder uses orderId=0 for escrow derivation)
 *
 * The 11 client methods include 2 subscription methods (subscribeOrderBook,
 * subscribeMarket) which are tested separately for IDL independence.
 */

import { describe, it, expect, vi, beforeEach } from "vitest";
import { PublicKey, Connection, Keypair } from "@solana/web3.js";
import { BN, Program } from "@coral-xyz/anchor";
import type { AnchorProvider } from "@coral-xyz/anchor";

import { MERIDIAN_IDL } from "../src/idl/index.js";
import { MeridianClient } from "../src/client.js";

// ─── Mock provider ────────────────────────────────────────────────────────────

/** Builds a minimal AnchorProvider-shaped object that satisfies the SDK. */
function buildMockProvider(): AnchorProvider {
  const wallet = Keypair.generate();

  // Mock connection: getAccountInfo returns null (orderbook not found → orderId=0)
  const connection = {
    getAccountInfo: vi.fn().mockResolvedValue(null),
    onAccountChange: vi.fn().mockReturnValue(0),
    removeAccountChangeListener: vi.fn().mockResolvedValue(undefined),
    getLatestBlockhash: vi.fn().mockResolvedValue({
      blockhash: "11111111111111111111111111111112",
      lastValidBlockHeight: 1000,
    }),
    rpcEndpoint: "http://localhost:8899",
  } as unknown as Connection;

  return {
    connection,
    wallet: {
      publicKey: wallet.publicKey,
      signTransaction: vi.fn(),
      signAllTransactions: vi.fn(),
    },
    publicKey: wallet.publicKey,
    opts: { commitment: "confirmed", preflightCommitment: "confirmed" },
    // Simulate that .rpc() / .send() do not throw — we only call .transaction()
    // but Anchor's Program.methods also uses sendAndConfirm internally on rpc()
    send: vi.fn(),
    sendAndConfirm: vi.fn(),
  } as unknown as AnchorProvider;
}

// ─── Helpers ─────────────────────────────────────────────────────────────────

const PK = (s: string): PublicKey =>
  new PublicKey(s || "11111111111111111111111111111111");

const anyPK = () => Keypair.generate().publicKey;
const anyBN = (n = 1) => new BN(n);

// ─── IDL structural assertions ────────────────────────────────────────────────

describe("MERIDIAN_IDL completeness", () => {
  const instructionNames = MERIDIAN_IDL.instructions.map((ix) => ix.name);

  const required9 = [
    "initializeConfig",
    "createStrikeMarket",
    "mintPair",
    "placeLimitOrder",
    "takeOrders",
    "buyNoAtomic",
    "sellNoAtomic",
    "settleMarket",
    "redeem",
    "claimMakerRebate",
  ];

  for (const name of required9) {
    it(`has instruction: ${name}`, () => {
      expect(instructionNames).toContain(name);
    });
  }

  it("settleMarket args contain benchmark of type BenchmarkPriceArgs", () => {
    const ix = MERIDIAN_IDL.instructions.find((i) => i.name === "settleMarket");
    expect(ix).toBeDefined();
    // Anchor 0.30.x uses defined.name for custom types in args
    const benchArg = (ix as any)?.args?.find(
      (a: { name: string }) => a.name === "benchmark",
    );
    expect(benchArg).toBeDefined();
  });

  it("placeLimitOrder args contain side, priceCents, size", () => {
    const ix = MERIDIAN_IDL.instructions.find(
      (i) => i.name === "placeLimitOrder",
    );
    const argNames = (ix as any)?.args?.map((a: { name: string }) => a.name);
    expect(argNames).toContain("side");
    expect(argNames).toContain("priceCents");
    expect(argNames).toContain("size");
  });

  it("types include Side enum and BenchmarkPriceArgs struct", () => {
    const typeNames = (MERIDIAN_IDL as any).types?.map(
      (t: { name: string }) => t.name,
    );
    expect(typeNames).toContain("Side");
    expect(typeNames).toContain("BenchmarkPriceArgs");
  });
});

// ─── MeridianClient transaction building ─────────────────────────────────────

describe("MeridianClient.transaction() builds without throwing", () => {
  let client: MeridianClient;
  let provider: AnchorProvider;

  beforeEach(() => {
    provider = buildMockProvider();
    client = new MeridianClient({ provider });

    // Stub the internal program.methods calls to return a transaction()-able chain
    // We need to spy on Program.prototype to intercept .methods.X().accounts().transaction()
    // instead, we directly monkey-patch the private `methods` field via the constructor.
    //
    // Approach: override client's private `methods` with a Proxy that intercepts all
    // method calls and returns a chain ending in a resolved transaction().
    const fakeTx = { instructions: [], recentBlockhash: "abc", feePayer: null };
    const chainObj = {
      accounts: () => chainObj,
      signers: () => chainObj,
      remainingAccounts: () => chainObj,
      rpc: () => Promise.resolve("fakesig"),
      transaction: () => Promise.resolve(fakeTx),
      instruction: () => Promise.resolve({ keys: [], programId: anyPK() }),
    };
    const methodsProxy = new Proxy(
      {},
      {
        get: (_target, _prop) => () => chainObj,
      },
    );
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    (client as any).methods = methodsProxy;
    // Also stub connection.getAccountInfo for placeLimitOrder's nextOrderId fetch
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    (client as any).connection = {
      getAccountInfo: vi.fn().mockResolvedValue(null),
      onAccountChange: vi.fn().mockReturnValue(0),
      removeAccountChangeListener: vi.fn().mockResolvedValue(undefined),
    };
  });

  it("createMarket builds transaction", async () => {
    const yesMintKeypair = Keypair.generate();
    const noMintKeypair = Keypair.generate();
    await expect(
      client.createMarket({
        ticker: Buffer.from("META\0\0\0\0"),
        strike: anyBN(680_000_000),
        expiryTs: anyBN(1_700_000_000),
        expirySlot: anyBN(12345),
        pythFeed: anyPK(),
        yesMintKeypair,
        noMintKeypair,
      }),
    ).resolves.toBeDefined();
  });

  it("mintPair builds transaction", async () => {
    await expect(
      client.mintPair({
        marketPda: anyPK(),
        pairs: anyBN(10),
        userUsdc: anyPK(),
        userYesAta: anyPK(),
        userNoAta: anyPK(),
        yesMint: anyPK(),
        noMint: anyPK(),
      }),
    ).resolves.toBeDefined();
  });

  it("placeLimitOrder builds transaction", async () => {
    await expect(
      client.placeLimitOrder({
        marketPda: anyPK(),
        side: "Bid",
        price: 55,
        size: anyBN(100),
        userYesAta: anyPK(),
        userUsdc: anyPK(),
        yesMint: anyPK(),
        noMint: anyPK(),
      }),
    ).resolves.toBeDefined();
  });

  it("takeOrders builds transaction", async () => {
    await expect(
      client.takeOrders({
        marketPda: anyPK(),
        side: "Bid",
        size: anyBN(100),
        limitPrice: 55,
        userUsdc: anyPK(),
        userYesAta: anyPK(),
        yesMint: anyPK(),
        noMint: anyPK(),
      }),
    ).resolves.toBeDefined();
  });

  it("buyNoAtomic builds transaction", async () => {
    await expect(
      client.buyNoAtomic({
        marketPda: anyPK(),
        pairs: anyBN(10),
        maxYesResidual: anyBN(5),
        minYesSalePrice: 45,
        userUsdc: anyPK(),
        userYesAta: anyPK(),
        userNoAta: anyPK(),
        yesMint: anyPK(),
        noMint: anyPK(),
      }),
    ).resolves.toBeDefined();
  });

  it("sellNoAtomic builds transaction", async () => {
    await expect(
      client.sellNoAtomic({
        marketPda: anyPK(),
        pairs: anyBN(10),
        maxYesBuyPrice: 60,
        userUsdc: anyPK(),
        userYesAta: anyPK(),
        userNoAta: anyPK(),
        yesMint: anyPK(),
        noMint: anyPK(),
      }),
    ).resolves.toBeDefined();
  });

  it("settleMarket builds transaction", async () => {
    await expect(
      client.settleMarket({
        marketPda: anyPK(),
        benchmark: {
          feedId: Array(32).fill(0),
          price: anyBN(680_000_000),
          conf: anyBN(1_000),
          exponent: -8,
          publishTime: anyBN(1_700_000_000),
        },
      }),
    ).resolves.toBeDefined();
  });

  it("redeem builds transaction", async () => {
    await expect(
      client.redeem({
        marketPda: anyPK(),
        amount: anyBN(100),
        userWinningAta: anyPK(),
        winningMint: anyPK(),
        userUsdc: anyPK(),
      }),
    ).resolves.toBeDefined();
  });

  it("claimRebate builds transaction", async () => {
    await expect(
      client.claimRebate({
        marketPda: anyPK(),
        makerUsdc: anyPK(),
      }),
    ).resolves.toBeDefined();
  });
});
