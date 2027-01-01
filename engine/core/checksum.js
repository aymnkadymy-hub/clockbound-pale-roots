// Deterministic 64-bit FNV-1a checksum over quantised numbers (port of Kawn's replay.py).
// Floats are quantised to 1e-4 so the hash ignores last-ULP noise but catches any real
// divergence. Returned as a 16-hex-digit string so it is JSON-friendly.

const OFFSET = 0xCBF29CE484222325n;
const PRIME = 0x100000001B3n;
const MASK = (1n << 64n) - 1n;

function fold(h, x) {
  let q = BigInt(Math.round(x * 10000));
  if (q < 0n) q &= MASK; // two's complement view of negatives
  for (let i = 0; i < 8; i++) {
    h ^= q & 0xFFn;
    h = (h * PRIME) & MASK;
    q >>= 8n;
  }
  return h;
}

/** @param {Iterable<number>} values */
export function checksum(values) {
  let h = OFFSET;
  for (const v of values) h = fold(h, Number(v) || 0);
  return h.toString(16).padStart(16, '0');
}

/** Flatten a plain object/array tree of numbers, booleans and strings into numbers (stable key order). */
export function* flatten(value) {
  if (typeof value === 'number') yield value;
  else if (typeof value === 'boolean') yield value ? 1 : 0;
  else if (typeof value === 'string') { for (let i = 0; i < value.length; i++) yield value.charCodeAt(i); yield -1; }
  else if (Array.isArray(value)) { for (const v of value) yield* flatten(v); yield -2; }
  else if (value && typeof value === 'object') {
    for (const k of Object.keys(value).sort()) { yield* flatten(k); yield* flatten(value[k]); }
    yield -3;
  }
}
