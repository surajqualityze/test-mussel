// MOCK RUNTIME: UI emulation only. The authoritative implementation is the database (Phase 1B).
//
// Seeded randomness for demo data: the same seed always gives the same data, so screenshots and
// tests are stable (FRONTEND-DATA-STRATEGY §4). Never use this for anything secret: demo QR tokens
// look real but are predictable.

/** mulberry32: small, fast, good enough for fixtures. */
export function createRng(seed: number) {
  let a = seed >>> 0;
  const next = () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  const int = (min: number, max: number) => min + Math.floor(next() * (max - min + 1));
  const bytes = (n: number) => Array.from({ length: n }, () => int(0, 255));
  return {
    next,
    /** Inclusive range. */
    int,
    pick: <T>(items: readonly T[]): T => items[int(0, items.length - 1)],
    chance: (p: number) => next() < p,
    bytes,
    /** RFC 4122 version 4 layout. */
    uuid: () => {
      const b = bytes(16);
      b[6] = (b[6] & 0x0f) | 0x40;
      b[8] = (b[8] & 0x3f) | 0x80;
      const h = b.map((x) => x.toString(16).padStart(2, "0")).join("");
      return `${h.slice(0, 8)}-${h.slice(8, 12)}-${h.slice(12, 16)}-${h.slice(16, 20)}-${h.slice(20)}`;
    },
  };
}
export type Rng = ReturnType<typeof createRng>;

const B64URL = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-_";

/** Unpadded base64url. 32 bytes → 43 characters. */
export function base64url(bytes: readonly number[]): string {
  let out = "";
  for (let i = 0; i < bytes.length; i += 3) {
    const [x, y, z] = [bytes[i], bytes[i + 1], bytes[i + 2]];
    const n = (x << 16) | ((y ?? 0) << 8) | (z ?? 0);
    out += B64URL[(n >> 18) & 63] + B64URL[(n >> 12) & 63];
    if (y !== undefined) out += B64URL[(n >> 6) & 63];
    if (z !== undefined) out += B64URL[n & 63];
  }
  return out;
}

/** A demo QR token in the real format: `mh1_` + base64url(32 bytes) (DATABASE-SCHEMA §4). */
export const demoQrToken = (rng: Rng) => `mh1_${base64url(rng.bytes(32))}`;
