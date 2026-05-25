/**
 * admin-methods.test.ts — smoke tests for adminSettle SDK method.
 *
 * Asserts that `.adminSettle(...).transaction()` (via .rpc()) resolves without
 * throwing when the Anchor program is mocked. Does NOT broadcast to any cluster.
 *
 * Mirrors the pattern in ata-resolution.test.ts — mock Program so no RPC needed.
 */

import { describe, it, expect, vi, beforeEach } from "vitest";
import { Keypair, PublicKey } from "@solana/web3.js";
import { BN } from "@coral-xyz/anchor";

// ---------------------------------------------------------------------------
// Mock Anchor program (same pattern as ata-resolution.test.ts)
// ---------------------------------------------------------------------------

/** Captures accounts + args for assertions */
let capturedAccounts: Record<string, PublicKey> = {};
let capturedArgs: unknown[] = [];

function makeMockMethodsChain() {
  const chain = {
    accounts(a: Record<string, unknown>) {
      capturedAccounts = a as Record<string, PublicKey>;
      return chain;
    },
    async rpc() {
      return "mock-sig";
    },
  };
  return chain;
}

function makeMockProgram() {
  const methodsProxy = new Proxy(
    {},
    {
      get() {
        return (...args: unknown[]) => {
          capturedArgs = args;
          return makeMockMethodsChain();
        };
      },
    },
  );
  return { methods: methodsProxy };
}

vi.mock("@coral-xyz/anchor", async (importOriginal) => {
  const actual = await importOriginal<typeof import("@coral-xyz/anchor")>();
  return {
    ...actual,
    Program: vi.fn().mockImplementation(() => makeMockProgram()),
  };
});

// Import AFTER vi.mock
import { MeridianClient, deriveConfigPda } from "../src/client.js";

// ---------------------------------------------------------------------------
// Fixtures
// ---------------------------------------------------------------------------

const walletKeypair = Keypair.generate();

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
// adminSettle smoke tests
// ---------------------------------------------------------------------------

describe("adminSettle", () => {
  let client: MeridianClient;

  beforeEach(() => {
    capturedAccounts = {};
    capturedArgs = [];
    client = makeClient();
  });

  it("builds a transaction without throwing (yes_wins=true)", async () => {
    const marketPda = Keypair.generate().publicKey;

    // Should resolve — mock returns "mock-sig"
    const sig = await client.adminSettle({
      marketPda,
      yesWins: true,
      settlementPrice: new BN(680_000_000), // $680 in 6-dec USDC units
    });

    expect(sig).toBe("mock-sig");
  });

  it("builds a transaction without throwing (yes_wins=false)", async () => {
    const marketPda = Keypair.generate().publicKey;

    const sig = await client.adminSettle({
      marketPda,
      yesWins: false,
      settlementPrice: new BN(500_000_000),
    });

    expect(sig).toBe("mock-sig");
  });

  it("passes admin = wallet.publicKey in accounts", async () => {
    const marketPda = Keypair.generate().publicKey;

    await client.adminSettle({
      marketPda,
      yesWins: true,
      settlementPrice: new BN(1),
    });

    expect(capturedAccounts.admin?.toBase58()).toBe(
      walletKeypair.publicKey.toBase58(),
    );
  });

  it("passes correct config PDA in accounts", async () => {
    const programId = new PublicKey(
      "2cBBgRxT9xU5QJnHtkUHoCXHWbug29HvH9XYYwFa4DuM",
    );
    const [expectedConfig] = deriveConfigPda(programId);
    const marketPda = Keypair.generate().publicKey;

    await client.adminSettle({
      marketPda,
      yesWins: true,
      settlementPrice: new BN(1),
    });

    expect(capturedAccounts.config?.toBase58()).toBe(expectedConfig.toBase58());
  });

  it("passes market PDA verbatim in accounts", async () => {
    const marketPda = Keypair.generate().publicKey;

    await client.adminSettle({
      marketPda,
      yesWins: true,
      settlementPrice: new BN(1),
    });

    expect(capturedAccounts.market?.toBase58()).toBe(marketPda.toBase58());
  });

  it("passes yesWins and settlementPrice as first two args", async () => {
    const marketPda = Keypair.generate().publicKey;
    const price = new BN(999_000_000);

    await client.adminSettle({
      marketPda,
      yesWins: false,
      settlementPrice: price,
    });

    // capturedArgs[0] = yesWins, capturedArgs[1] = settlementPrice (BN)
    expect(capturedArgs[0]).toBe(false);
    expect((capturedArgs[1] as BN).toString()).toBe(price.toString());
  });
});

// ---------------------------------------------------------------------------
// pause / unpause smoke tests
// ---------------------------------------------------------------------------

describe("pause", () => {
  let client: MeridianClient;

  beforeEach(() => {
    capturedAccounts = {};
    capturedArgs = [];
    client = makeClient();
  });

  it("builds a pause transaction without throwing", async () => {
    const sig = await client.pause();
    expect(sig).toBe("mock-sig");
  });

  it("pause passes admin = wallet.publicKey and correct config PDA", async () => {
    const programId = new PublicKey(
      "2cBBgRxT9xU5QJnHtkUHoCXHWbug29HvH9XYYwFa4DuM",
    );
    const [expectedConfig] = deriveConfigPda(programId);

    await client.pause();

    expect(capturedAccounts.admin?.toBase58()).toBe(
      walletKeypair.publicKey.toBase58(),
    );
    expect(capturedAccounts.config?.toBase58()).toBe(expectedConfig.toBase58());
  });
});

describe("unpause", () => {
  let client: MeridianClient;

  beforeEach(() => {
    capturedAccounts = {};
    capturedArgs = [];
    client = makeClient();
  });

  it("builds an unpause transaction without throwing", async () => {
    const sig = await client.unpause();
    expect(sig).toBe("mock-sig");
  });

  it("unpause passes admin = wallet.publicKey and correct config PDA", async () => {
    const programId = new PublicKey(
      "2cBBgRxT9xU5QJnHtkUHoCXHWbug29HvH9XYYwFa4DuM",
    );
    const [expectedConfig] = deriveConfigPda(programId);

    await client.unpause();

    expect(capturedAccounts.admin?.toBase58()).toBe(
      walletKeypair.publicKey.toBase58(),
    );
    expect(capturedAccounts.config?.toBase58()).toBe(expectedConfig.toBase58());
  });
});
