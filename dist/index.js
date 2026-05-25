/**
 * @meridian/sdk — TypeScript SDK for the Meridian binary outcome markets protocol
 *
 * Meridian ships the SDK alongside the app so builders can embed the full
 * instruction surface without re-implementing PDA derivation, account layout,
 * or Anchor method wiring.
 *
 * Install:
 *   pnpm install @meridian/sdk
 *   # or (if npm scope unavailable):
 *   npm install file:./sdk
 *
 * Usage:
 *   import { MeridianClient, encodeTicker } from '@meridian/sdk';
 *   import { AnchorProvider } from '@coral-xyz/anchor';
 *   import BN from 'bn.js';
 *
 *   const provider = new AnchorProvider(connection, wallet, {});
 *   const client = new MeridianClient({ provider });
 *
 *   // Create a market
 *   const yesMint = Keypair.generate();
 *   const noMint = Keypair.generate();
 *   const sig = await client.createMarket({
 *     ticker: encodeTicker('META'),
 *     strike: new BN(680_000_000),  // $680 in 6-dec USDC
 *     expiryTs: new BN(Math.floor(Date.now() / 1000) + 3600),
 *     expirySlot: new BN(300_000_000),
 *     pythFeed: new PublicKey('...'),
 *     yesMintKeypair: yesMint,
 *     noMintKeypair: noMint,
 *   });
 *
 * Public client surface wrapping the Meridian protocol instructions.
 */
export { MeridianClient } from "./client.js";
// PDA helpers (useful for embedders who need to derive addresses independently)
export { deriveConfigPda, deriveMarketPda, deriveVaultPda, deriveOrderBookPda, deriveTreasuryPda, deriveEscrowPda, deriveEscrowVaultPda, } from "./client.js";
// Utility functions
export { encodeTicker, decodeTicker } from "./types/index.js";
// IDL (for advanced users who want to construct custom programs)
export { MERIDIAN_IDL } from "./idl/index.js";
//# sourceMappingURL=index.js.map