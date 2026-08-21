/**
 * Minimal 1-bit-per-pixel BMP (Windows V3 / BITMAPINFOHEADER) encoder --
 * the raster counterpart to gds/byteWriter.ts, and likewise dependency-free
 * and byte-exact so the output is reproducible and testable.
 *
 * 1-bit monochrome is the format mask/laser writers expect, and it is 24x
 * smaller than 24-bit RGB, which matters here: a 100 mm wafer at 10 um/px
 * is a ~10k x 10k image.
 *
 * Layout written (all multi-byte fields little-endian, as BMP requires):
 *
 *   offset  size  BITMAPFILEHEADER
 *        0     2  "BM"
 *        2     4  file size in bytes
 *        6     4  reserved (0)
 *       10     4  offset to pixel data (62 = 14 + 40 + 8)
 *   offset  size  BITMAPINFOHEADER
 *       14     4  header size (40)
 *       18     4  width in pixels
 *       22     4  height in pixels (positive => rows stored bottom-up)
 *       26     2  color planes (1)
 *       28     2  bits per pixel (1)
 *       30     4  compression (0 = BI_RGB, uncompressed)
 *       34     4  pixel data size in bytes
 *       38     8  horizontal/vertical resolution in pixels per meter
 *       46     8  palette entries used (2) / important (2)
 *       54     8  palette: index 0 black, index 1 white (BGRA)
 *       62        pixel rows, bottom-up, each padded to 4 bytes
 *
 * The palette is left in its conventional 0=black/1=white order and
 * polarity is applied by inverting the pixel bytes instead, since some
 * consumers of 1-bit BMPs assume that palette order rather than reading it.
 */

import type { Raster1Bit } from './raster.ts';

/** What the lane (street) geometry is rendered as; the dies get the other color. */
export type LanePolarity = 'lanes-black' | 'lanes-white';

const FILE_HEADER_BYTES = 14;
const INFO_HEADER_BYTES = 40;
const PALETTE_BYTES = 8;
export const BMP_PIXEL_DATA_OFFSET = FILE_HEADER_BYTES + INFO_HEADER_BYTES + PALETTE_BYTES;

export interface BmpEncodeOptions {
  polarity: LanePolarity;
  /** Physical scale recorded in the header; 0 leaves it unspecified. */
  pixelsPerMeter?: number;
}

export function encodeBmp1Bit(raster: Raster1Bit, { polarity, pixelsPerMeter = 0 }: BmpEncodeOptions): Uint8Array<ArrayBuffer> {
  if (raster.widthPx <= 0 || raster.heightPx <= 0) {
    throw new Error(`encodeBmp1Bit: image must be at least 1x1 (got ${raster.widthPx}x${raster.heightPx})`);
  }

  const pixelBytes = raster.strideBytes * raster.heightPx;
  const fileSize = BMP_PIXEL_DATA_OFFSET + pixelBytes;
  const out = new Uint8Array(fileSize);
  const view = new DataView(out.buffer);

  out[0] = 0x42; // 'B'
  out[1] = 0x4d; // 'M'
  view.setUint32(2, fileSize, true);
  view.setUint32(10, BMP_PIXEL_DATA_OFFSET, true);

  view.setUint32(14, INFO_HEADER_BYTES, true);
  view.setInt32(18, raster.widthPx, true);
  view.setInt32(22, raster.heightPx, true);
  view.setUint16(26, 1, true);
  view.setUint16(28, 1, true);
  view.setUint32(30, 0, true);
  view.setUint32(34, pixelBytes, true);
  const ppm = Math.round(pixelsPerMeter);
  view.setInt32(38, ppm, true);
  view.setInt32(42, ppm, true);
  view.setUint32(46, 2, true);
  view.setUint32(50, 2, true);

  // Palette index 0 = black, index 1 = white (B, G, R, reserved).
  out.set([0x00, 0x00, 0x00, 0x00], 54);
  out.set([0xff, 0xff, 0xff, 0x00], 58);

  // A set raster bit is a lane pixel. "lanes-white" maps it to palette
  // index 1 directly; "lanes-black" needs the complement, which also flips
  // the unset die bits (and each row's pad bits) to white.
  if (polarity === 'lanes-white') {
    out.set(raster.data, BMP_PIXEL_DATA_OFFSET);
  } else {
    for (let i = 0; i < pixelBytes; i++) {
      out[BMP_PIXEL_DATA_OFFSET + i] = ~raster.data[i] & 0xff;
    }
  }

  return out;
}
