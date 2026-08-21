/**
 * Encodes a positive finite number into GDSII's 8-byte excess-64, base-16
 * REAL8 format (not IEEE754). Intentionally scoped to positive values only --
 * this app only ever encodes the two UNITS constants (0.001, 1e-9), so
 * negative/zero/NaN/Infinity handling is deliberately unsupported.
 *
 * Byte 0: sign bit (0, always positive here) | (exponent + 64).
 * Bytes 1-7: 56-bit mantissa fraction, big-endian, mantissa in [1/16, 1).
 *
 * The mantissa is extracted one hex digit at a time via repeated
 * multiply-by-16, accumulating into a BigInt -- a direct
 * `Math.round(mantissa * 2**56)` would exceed Number.MAX_SAFE_INTEGER (2^53)
 * and silently lose precision in the low bits.
 */
export function encodeGdsReal8(value: number): Uint8Array {
  if (!Number.isFinite(value) || value <= 0) {
    throw new Error(`encodeGdsReal8: value must be a positive finite number, got ${value}`);
  }

  let mantissa = value;
  let exponent = 0;
  while (mantissa >= 1) {
    mantissa /= 16;
    exponent++;
  }
  while (mantissa < 1 / 16) {
    mantissa *= 16;
    exponent--;
  }

  let mantissaBits = 0n;
  let remainder = mantissa;
  for (let i = 0; i < 14; i++) {
    remainder *= 16;
    const digit = Math.min(15, Math.floor(remainder));
    mantissaBits = (mantissaBits << 4n) | BigInt(digit);
    remainder -= digit;
  }
  if (remainder >= 0.5) {
    mantissaBits += 1n;
  }
  if (mantissaBits >= 1n << 56n) {
    // Rounded all the way up to a mantissa overflow: renormalize.
    mantissaBits >>= 4n;
    exponent += 1;
  }

  const biasedExponent = exponent + 64;
  if (biasedExponent < 0 || biasedExponent > 127) {
    throw new Error(`encodeGdsReal8: exponent out of range for value ${value}`);
  }

  const bytes = new Uint8Array(8);
  bytes[0] = biasedExponent;
  for (let i = 0; i < 7; i++) {
    bytes[7 - i] = Number((mantissaBits >> BigInt(i * 8)) & 0xffn);
  }
  return bytes;
}
