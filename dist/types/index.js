/**
 * @meridian/sdk — TypeScript types
 *
 * Typed args and return types for all 11 MeridianClient methods.
 * Uses BN for u64 (Anchor convention), PublicKey for keys.
 */
// ─────────────────────────────────────────────────────────────────────────────
// Utility
// ─────────────────────────────────────────────────────────────────────────────
/**
 * Encode a ticker string (e.g. "META") to a null-padded 8-byte Buffer.
 * Matches the on-chain ticker encoding in PDA seeds.
 */
export function encodeTicker(ticker) {
    const buf = Buffer.alloc(8, 0);
    Buffer.from(ticker.slice(0, 8), "ascii").copy(buf);
    return buf;
}
/**
 * Decode a null-padded 8-byte ticker back to a string (e.g. "META").
 */
export function decodeTicker(arr) {
    return Buffer.from(arr).toString("ascii").replace(/\0/g, "").trim();
}
//# sourceMappingURL=index.js.map