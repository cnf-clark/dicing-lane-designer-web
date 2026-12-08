/**
 * Turns a design into a 1-bit BMP of its dicing lanes: the raster
 * counterpart of gds/gdsExport.ts, covering exactly the same layer-0 lane
 * geometry over exactly the same extent (the full outer rectangle, see
 * model/designParams.ts). The wafer outline is deliberately not drawn --
 * it is a reference annotation on GDS layer 2, not part of the pattern a
 * writer should expose.
 *
 * Resolution is the user's choice in microns per pixel, because the
 * sensible values span orders of magnitude and the file size is quadratic
 * in it: a 100 mm wafer is 100,000 um across, so 10 um/px gives a ~10k x
 * 10k image (~12 MB at 1 bit/px) while 1 um/px would give ~1.2 GB. Hence
 * `planBmpExport`, which reports the resulting dimensions and size up
 * front and refuses anything past MAX_BMP_BYTES rather than letting the
 * tab die on a failed allocation.
 */

import {
  outerHeight,
  outerWidth,
  outerXMax,
  outerXMin,
  outerYMax,
  outerYMin,
  type DesignParams,
} from '../model/designParams.ts';
import type { Rect } from '../geometry/rect.ts';
import { formatG } from '../format.ts';
import { encodeBmp1Bit, BMP_PIXEL_DATA_OFFSET, type LanePolarity } from './bmpEncoder.ts';
import { rasterizeLanes, rowStrideBytes } from './raster.ts';

export type { LanePolarity } from './bmpEncoder.ts';

/** Hard ceiling on the encoded file, to keep the single allocation survivable. */
export const MAX_BMP_BYTES = 256 * 1024 * 1024;
/** Above this the export still runs, but is worth flagging as slow/large. */
const WARN_BMP_BYTES = 32 * 1024 * 1024;

export const DEFAULT_UM_PER_PX = '10';
export const DEFAULT_POLARITY: LanePolarity = 'lanes-black';

export interface BmpPlan {
  /** Parsed resolution, or 0 when the raw input is unusable. */
  umPerPx: number;
  widthPx: number;
  heightPx: number;
  strideBytes: number;
  fileSizeBytes: number;
  /** Set when the export cannot run; dimensions are 0 in that case. */
  error: string | null;
  /** Set when the export can run but the result may not be what's wanted. */
  warning: string | null;
}

const NO_PLAN = { umPerPx: 0, widthPx: 0, heightPx: 0, strideBytes: 0, fileSizeBytes: 0, warning: null } as const;

/**
 * Pixels spanning `sizeUm`, rounded up. The tolerance keeps an exact
 * multiple (e.g. 100000 um at 10 um/px) from gaining a spurious extra
 * pixel when the division lands a hair above the integer.
 */
function ceilPx(sizeUm: number, umPerPx: number): number {
  const exact = sizeUm / umPerPx;
  return Math.max(1, Math.ceil(exact - Math.max(1e-9, exact * 1e-12)));
}

/**
 * Resolves a raw resolution string against a design, reporting the
 * resulting image dimensions and file size (or why there aren't any).
 */
export function planBmpExport(params: DesignParams, rawUmPerPx: string): BmpPlan {
  // Strict parse: the whole (trimmed) string must be a number, so "10abc"
  // is rejected instead of silently becoming 10 (parseFloat would accept it).
  const trimmed = rawUmPerPx.trim();
  const umPerPx = trimmed === '' ? Number.NaN : Number(trimmed);
  if (!Number.isFinite(umPerPx) || umPerPx <= 0) {
    return { ...NO_PLAN, error: 'Resolution must be greater than 0.' };
  }

  const widthPx = ceilPx(outerWidth(params), umPerPx);
  const heightPx = ceilPx(outerHeight(params), umPerPx);
  const strideBytes = rowStrideBytes(widthPx);
  const fileSizeBytes = BMP_PIXEL_DATA_OFFSET + strideBytes * heightPx;

  if (fileSizeBytes > MAX_BMP_BYTES) {
    return {
      ...NO_PLAN,
      umPerPx,
      error:
        `${widthPx} x ${heightPx} px would be ${formatBytes(fileSizeBytes)}, over the ` +
        `${formatBytes(MAX_BMP_BYTES)} limit. Use a coarser resolution (larger um/px).`,
    };
  }

  return {
    umPerPx,
    widthPx,
    heightPx,
    strideBytes,
    fileSizeBytes,
    error: null,
    warning: planWarning(params, umPerPx, fileSizeBytes),
  };
}

function planWarning(params: DesignParams, umPerPx: number, fileSizeBytes: number): string | null {
  // Streets thinner than about two pixels alias badly under the hard
  // center-sampling threshold: they land on one pixel or none at all
  // depending on where each one falls relative to the pixel grid.
  if (umPerPx * 2 > params.streetWidthUm) {
    const lanePx = params.streetWidthUm / umPerPx;
    return (
      `Streets are ${formatG(params.streetWidthUm)} um wide, only ${formatG(lanePx)} px at this ` +
      `resolution; they may render unevenly or vanish. Use ${formatG(params.streetWidthUm / 2)} um/px or finer.`
    );
  }
  if (fileSizeBytes > WARN_BMP_BYTES) {
    return `${formatBytes(fileSizeBytes)} is a large file; encoding may take a few seconds.`;
  }
  return null;
}

export interface BmpExportInput {
  params: DesignParams;
  laneRects: readonly Rect[];
  plan: BmpPlan;
  polarity: LanePolarity;
}

export function buildBmpFile({ params, laneRects, plan, polarity }: BmpExportInput): Uint8Array<ArrayBuffer> {
  if (plan.error !== null) throw new Error(`buildBmpFile: ${plan.error}`);

  const raster = rasterizeLanes(laneRects, {
    xMinUm: outerXMin(params),
    yMinUm: outerYMin(params),
    xMaxUm: outerXMax(params),
    yMaxUm: outerYMax(params),
    widthPx: plan.widthPx,
    heightPx: plan.heightPx,
    umPerPx: plan.umPerPx,
  });

  return encodeBmp1Bit(raster, { polarity, pixelsPerMeter: 1e6 / plan.umPerPx });
}

/** Rounded binary-prefix size, e.g. "12.6 MB". */
export function formatBytes(bytes: number): string {
  const units = ['B', 'KB', 'MB', 'GB'];
  let value = bytes;
  let unit = 0;
  while (value >= 1024 && unit < units.length - 1) {
    value /= 1024;
    unit++;
  }
  return `${unit === 0 ? value : value.toFixed(1)} ${units[unit]}`;
}
