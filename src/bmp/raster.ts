/**
 * Rasterizes the lane rectangles (the same layer-0 geometry the GDS export
 * writes, see gds/gdsExport.ts) into a packed 1-bit-per-pixel bitmap.
 *
 * Input is the plain `Rect[]` from geometry/lanes.ts rather than the
 * structural row/column parameters, so the raster and the GDS stream are
 * guaranteed to describe the same silhouette -- there is no second copy of
 * the lane-layout rules to keep in sync.
 *
 * Layout matches what BMP wants directly (see bmpEncoder.ts): rows are
 * bottom-up (row 0 is the yMin edge), each row padded out to a multiple of
 * 4 bytes, and within a row the leftmost pixel is the most significant bit
 * of the first byte. A set bit means "lane"; a clear bit means "die".
 * Mapping that to black/white is the encoder's job, since polarity is a
 * palette/inversion concern, not a geometry one.
 *
 * Sampling is by pixel center with a hard threshold (no anti-aliasing): a
 * pixel is a lane pixel iff its center falls inside a lane rectangle. Lane
 * rectangles tile the outer field without overlapping, so no coverage
 * accumulation is needed -- each pixel is decided by whichever rectangle
 * contains it.
 */

import type { Rect } from '../geometry/rect.ts';

const EPS_UM = 1e-9;

export interface RasterWindow {
  /** Micron coordinate of the left edge of pixel column 0. */
  xMinUm: number;
  /** Micron coordinate of the bottom edge of pixel row 0. */
  yMinUm: number;
  /**
   * Micron coordinates of the geometry's far edges. The pixel grid is
   * rounded up to whole pixels, so the last column/row can straddle these;
   * rectangles reaching them are extended to the image edge (see below).
   */
  xMaxUm: number;
  yMaxUm: number;
  widthPx: number;
  heightPx: number;
  umPerPx: number;
}

export interface Raster1Bit {
  widthPx: number;
  heightPx: number;
  /** Bytes per row, including the pad to a 4-byte boundary. */
  strideBytes: number;
  /** `strideBytes * heightPx` bytes, bottom-up. Set bit = lane pixel. */
  data: Uint8Array<ArrayBuffer>;
}

/** Bytes needed for one `widthPx`-wide 1-bit row, padded to 4 bytes as BMP requires. */
export function rowStrideBytes(widthPx: number): number {
  return ((widthPx + 31) >> 5) * 4;
}

/**
 * Inclusive pixel index range whose centers fall in `[minUm, maxUm)`,
 * clamped to `[0, countPx)`; null when empty.
 *
 * A rectangle flush against the window's far edge (`maxUm >= limitUm`) is
 * extended to the last pixel: the pixel grid is a whole number of pixels
 * and so generally overhangs the geometry slightly, and that final pixel's
 * center can land just past the outer boundary. Deciding it by center
 * alone would draw a one-pixel die-colored line along the top/right of an
 * otherwise lane-bounded image, so the boundary rectangle claims it.
 */
function centerSpan(
  minUm: number,
  maxUm: number,
  originUm: number,
  limitUm: number,
  umPerPx: number,
  countPx: number,
): [number, number] | null {
  const first = Math.max(0, Math.ceil((minUm - originUm) / umPerPx - 0.5));
  const last =
    maxUm >= limitUm - EPS_UM
      ? countPx - 1
      : Math.min(countPx - 1, Math.ceil((maxUm - originUm) / umPerPx - 0.5) - 1);
  return first > last ? null : [first, last];
}

/** Sets bits `[firstCol, lastCol]` of the row starting at `rowOffset`. */
function setSpan(data: Uint8Array, rowOffset: number, firstCol: number, lastCol: number): void {
  const firstByte = rowOffset + (firstCol >> 3);
  const lastByte = rowOffset + (lastCol >> 3);
  // 0xff >> n keeps the low 8-n bits, i.e. the pixels at and to the right
  // of column n within the byte; complementing keeps those to its left.
  const headMask = 0xff >> (firstCol & 7);
  const tailMask = ~(0xff >> ((lastCol & 7) + 1)) & 0xff;

  if (firstByte === lastByte) {
    data[firstByte] |= headMask & tailMask;
    return;
  }
  data[firstByte] |= headMask;
  if (lastByte > firstByte + 1) data.fill(0xff, firstByte + 1, lastByte);
  data[lastByte] |= tailMask;
}

export function rasterizeLanes(rects: readonly Rect[], win: RasterWindow): Raster1Bit {
  const strideBytes = rowStrideBytes(win.widthPx);
  const data = new Uint8Array(strideBytes * win.heightPx);

  for (const rect of rects) {
    const cols = centerSpan(rect.x0, rect.x1, win.xMinUm, win.xMaxUm, win.umPerPx, win.widthPx);
    if (cols === null) continue;
    const rows = centerSpan(rect.y0, rect.y1, win.yMinUm, win.yMaxUm, win.umPerPx, win.heightPx);
    if (rows === null) continue;

    for (let row = rows[0]; row <= rows[1]; row++) {
      setSpan(data, row * strideBytes, cols[0], cols[1]);
    }
  }

  return { widthPx: win.widthPx, heightPx: win.heightPx, strideBytes, data };
}
