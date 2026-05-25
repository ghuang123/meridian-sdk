/**
 * ata-resolution.test.ts — verify MeridianClient auto-resolves ATAs.
 *
 * Two assertions per method:
 * 1. When no ATA override is provided (null/undefined), the SDK computes the
 *    correct ATA matching getAssociatedTokenAddress(mint, wallet.publicKey).
 * 2. When an explicit override is provided, the SDK uses it verbatim.
 *
 * Strategy: mock the Anchor provider so no RPC is required, then inspect the
 * `.accounts(...)` call made to the Anchor methods-chain builder by capturing
 * the final transaction accounts object.
 */

import { describe, it, expect, vi, beforeEach } from "vitest";
import { Keypair, PublicKey } from "@solana/web3.js";
import { getAssociatedTokenAddress } from "@solana/spl-token";
import { BN } from "@coral-xyz/anchor";

// ---------------------------------------------------------------------------
// Minimal mock of the Anchor program + provider
// ---------------------------------------------------------------------------

/** Captures the accounts object passed into .accounts() */
let capturedAccounts: Record<string, PublicKey> = {};

/**
 * Build a mock Anchor methods-chain object that records accounts and resolves
 * .rpc() without hitting a real cluster.
 */
function makeMockMethodsChain() {
  const chain = {
    accounts(a: Record<string, unknown>) {
      capturedAccounts = a as Record<string, PublicKey>;
      return chain;
    },
    remainingAccounts(_r: unknown) {
      return chain;
    },
    async rpc() {
      return "mock-sig";
    },
  };
  return chain;
}

/** Returns a fake program whose .methods.<name>() always returns a chain. */
function makeMockProgram() {
  const methodsProxy = new Proxy(
    {},
    {
      get() {
        return () => makeMockMethodsChain();
      },
    },
  );
  return {
    methods: methodsProxy,
  };
}

// ---------------------------------------------------------------------------
// Mock the Anchor Program constructor so MeridianClient uses our fake program.
// We import client.ts AFTER setting up the mock.
// ---------------------------------------------------------------------------
vi.mock("@coral-xyz/anchor", async (importOriginal) => {
  const actual = await importOriginal<typeof import("@coral-xyz/anchor")>();
  return {
    ...actual,
    Program: vi.fn().mockImplementation(() => makeMockProgram()),
  };
});

// Import client AFTER vi.mock so the mock is in effect
import { MeridianClient } from "../src/client.js";

// ---------------------------------------------------------------------------
// Shared test fixtures
// ---------------------------------------------------------------------------

const walletKeypair = Keypair.generate();
const yesMintKeypair = Keypair.generate();
const noMintKeypair = Keypair.generate();
const yesMint = yesMintKeypair.publicKey;
const noMint = noMintKeypair.publicKey;
// Must match sdk/src/client.ts DEFAULT_USDC_MINT — Block A consolidated to the
// Meridian-controlled devnet mint. If this drifts, the SDK ATA derivation
// tests will silently mis-assert ownership against a stale Circle-USDC address.
const usdcMint = new PublicKey("APp1n8Y8xSRJ89WtcGZHJ6cSeCqyoggfwg7oKdYavMpS");

/** Derive the market PDA deterministically for tests */
function fakeMarketPda(): PublicKey {
  return Keypair.generate().publicKey;
}

function makeClient(): MeridianClient {
  const fakeProvider = {
    wallet: {
      publicKey: walletKeypair.publicKey,
      signTransaction: vi.fn(),
      signAllTransactions: vi.fn(),
    },
    connection: {
      getAccountInfo: vi.fn().mockResolvedValue(null),
    },
  } as unknown as import("@coral-xyz/anchor").AnchorProvider;

  return new MeridianClient({ provider: fakeProvider });
}

// ---------------------------------------------------------------------------
// Helpers to derive expected ATAs
// ---------------------------------------------------------------------------

async function expectedUsdc(owner: PublicKey) {
  return getAssociatedTokenAddress(usdcMint, owner, false);
}
async function expectedYes(owner: PublicKey) {
  return getAssociatedTokenAddress(yesMint, owner, false);
}
async function expectedNo(owner: PublicKey) {
  return getAssociatedTokenAddress(noMint, owner, false);
}

// ---------------------------------------------------------------------------
// mintPair tests
// ---------------------------------------------------------------------------

describe("mintPair — auto-ATA resolution", () => {
  let client: MeridianClient;
  beforeEach(() => {
    capturedAccounts = {};
    client = makeClient();
  });

  it("computes correct ATAs when args are null/undefined", async () => {
    const owner = walletKeypair.publicKey;
    const marketPda = fakeMarketPda();

    // Pass undefined for all three ATA fields
    await client.mintPair({
      marketPda,
      pairs: new BN(1),
      userUsdc: undefined as unknown as PublicKey,
      userYesAta: undefined as unknown as PublicKey,
      userNoAta: undefined as unknown as PublicKey,
      yesMint,
      noMint,
    });

    expect(capturedAccounts.userUsdc?.toBase58()).toBe(
      (await expectedUsdc(owner)).toBase58(),
    );
    expect(capturedAccounts.userYesAta?.toBase58()).toBe(
      (await expectedYes(owner)).toBase58(),
    );
    expect(capturedAccounts.userNoAta?.toBase58()).toBe(
      (await expectedNo(owner)).toBase58(),
    );
  });

  it("uses explicit override when provided", async () => {
    const explicitUsdc = Keypair.generate().publicKey;
    const explicitYes = Keypair.generate().publicKey;
    const explicitNo = Keypair.generate().publicKey;
    const marketPda = fakeMarketPda();

    await client.mintPair({
      marketPda,
      pairs: new BN(1),
      userUsdc: explicitUsdc,
      userYesAta: explicitYes,
      userNoAta: explicitNo,
      yesMint,
      noMint,
    });

    expect(capturedAccounts.userUsdc?.toBase58()).toBe(explicitUsdc.toBase58());
    expect(capturedAccounts.userYesAta?.toBase58()).toBe(
      explicitYes.toBase58(),
    );
    expect(capturedAccounts.userNoAta?.toBase58()).toBe(explicitNo.toBase58());
  });

  it("resolves ATA when wallet.publicKey placeholder is passed", async () => {
    const owner = walletKeypair.publicKey;
    const marketPda = fakeMarketPda();

    // The broken-placeholder pattern: passing wallet.publicKey directly
    await client.mintPair({
      marketPda,
      pairs: new BN(1),
      userUsdc: owner,
      userYesAta: owner,
      userNoAta: owner,
      yesMint,
      noMint,
    });

    // SDK should detect wallet.publicKey placeholder and resolve to correct ATA
    expect(capturedAccounts.userUsdc?.toBase58()).toBe(
      (await expectedUsdc(owner)).toBase58(),
    );
    expect(capturedAccounts.userYesAta?.toBase58()).toBe(
      (await expectedYes(owner)).toBase58(),
    );
    expect(capturedAccounts.userNoAta?.toBase58()).toBe(
      (await expectedNo(owner)).toBase58(),
    );
  });
});

// ---------------------------------------------------------------------------
// placeLimitOrder tests
// ---------------------------------------------------------------------------

describe("placeLimitOrder — auto-ATA resolution", () => {
  let client: MeridianClient;
  beforeEach(() => {
    capturedAccounts = {};
    client = makeClient();
  });

  it("computes correct USDC ATA for Bid side when undefined", async () => {
    const owner = walletKeypair.publicKey;
    const marketPda = fakeMarketPda();

    await client.placeLimitOrder({
      marketPda,
      side: "Bid",
      price: 50,
      size: new BN(1_000_000),
      userYesAta: undefined as unknown as PublicKey,
      userUsdc: undefined as unknown as PublicKey,
      yesMint,
      noMint,
    });

    // Bid side uses USDC as collateral
    expect(capturedAccounts.makerCollateralAta?.toBase58()).toBe(
      (await expectedUsdc(owner)).toBase58(),
    );
  });

  it("computes correct Yes ATA for Ask side when undefined", async () => {
    const owner = walletKeypair.publicKey;
    const marketPda = fakeMarketPda();

    await client.placeLimitOrder({
      marketPda,
      side: "Ask",
      price: 50,
      size: new BN(1_000_000),
      userYesAta: undefined as unknown as PublicKey,
      userUsdc: undefined as unknown as PublicKey,
      yesMint,
      noMint,
    });

    // Ask side uses Yes-token as collateral
    expect(capturedAccounts.makerCollateralAta?.toBase58()).toBe(
      (await expectedYes(owner)).toBase58(),
    );
  });

  it("uses explicit override for Bid side", async () => {
    const explicitUsdc = Keypair.generate().publicKey;
    const marketPda = fakeMarketPda();

    await client.placeLimitOrder({
      marketPda,
      side: "Bid",
      price: 50,
      size: new BN(1_000_000),
      userYesAta: Keypair.generate().publicKey,
      userUsdc: explicitUsdc,
      yesMint,
      noMint,
    });

    expect(capturedAccounts.makerCollateralAta?.toBase58()).toBe(
      explicitUsdc.toBase58(),
    );
  });
});

// ---------------------------------------------------------------------------
// takeOrders tests
// ---------------------------------------------------------------------------

describe("takeOrders — auto-ATA resolution", () => {
  let client: MeridianClient;
  beforeEach(() => {
    capturedAccounts = {};
    client = makeClient();
  });

  it("computes correct ATAs when undefined", async () => {
    const owner = walletKeypair.publicKey;
    const marketPda = fakeMarketPda();

    await client.takeOrders({
      marketPda,
      side: "Bid",
      size: new BN(1_000_000),
      limitPrice: 50,
      userUsdc: undefined as unknown as PublicKey,
      userYesAta: undefined as unknown as PublicKey,
      yesMint,
      noMint,
    });

    expect(capturedAccounts.takerUsdc?.toBase58()).toBe(
      (await expectedUsdc(owner)).toBase58(),
    );
    expect(capturedAccounts.takerYesAta?.toBase58()).toBe(
      (await expectedYes(owner)).toBase58(),
    );
  });

  it("uses explicit override", async () => {
    const explicitUsdc = Keypair.generate().publicKey;
    const explicitYes = Keypair.generate().publicKey;
    const marketPda = fakeMarketPda();

    await client.takeOrders({
      marketPda,
      side: "Bid",
      size: new BN(1_000_000),
      limitPrice: 50,
      userUsdc: explicitUsdc,
      userYesAta: explicitYes,
      yesMint,
      noMint,
    });

    expect(capturedAccounts.takerUsdc?.toBase58()).toBe(
      explicitUsdc.toBase58(),
    );
    expect(capturedAccounts.takerYesAta?.toBase58()).toBe(
      explicitYes.toBase58(),
    );
  });
});

// ---------------------------------------------------------------------------
// redeem tests
// ---------------------------------------------------------------------------

describe("redeem — auto-ATA resolution", () => {
  let client: MeridianClient;
  beforeEach(() => {
    capturedAccounts = {};
    client = makeClient();
  });

  it("computes USDC ATA when undefined", async () => {
    const owner = walletKeypair.publicKey;
    const marketPda = fakeMarketPda();
    const explicitWinningAta = Keypair.generate().publicKey;

    await client.redeem({
      marketPda,
      amount: new BN(1_000_000),
      userWinningAta: explicitWinningAta,
      winningMint: yesMint,
      userUsdc: undefined as unknown as PublicKey,
    });

    expect(capturedAccounts.userUsdc?.toBase58()).toBe(
      (await expectedUsdc(owner)).toBase58(),
    );
    // Explicitly passed winning ATA is preserved
    expect(capturedAccounts.userWinningAta?.toBase58()).toBe(
      explicitWinningAta.toBase58(),
    );
  });
});

// ---------------------------------------------------------------------------
// claimRebate tests
// ---------------------------------------------------------------------------

describe("claimRebate — auto-ATA resolution", () => {
  let client: MeridianClient;
  beforeEach(() => {
    capturedAccounts = {};
    client = makeClient();
  });

  it("computes USDC ATA when undefined", async () => {
    const owner = walletKeypair.publicKey;
    const marketPda = fakeMarketPda();

    await client.claimRebate({
      marketPda,
      makerUsdc: undefined as unknown as PublicKey,
    });

    expect(capturedAccounts.makerUsdc?.toBase58()).toBe(
      (await expectedUsdc(owner)).toBase58(),
    );
  });

  it("uses explicit USDC override", async () => {
    const explicitUsdc = Keypair.generate().publicKey;
    const marketPda = fakeMarketPda();

    await client.claimRebate({
      marketPda,
      makerUsdc: explicitUsdc,
    });

    expect(capturedAccounts.makerUsdc?.toBase58()).toBe(
      explicitUsdc.toBase58(),
    );
  });
});
