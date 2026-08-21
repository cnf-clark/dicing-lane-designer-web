/**
 * Orchestrates lane rectangles (layer 0) + wafer outline (layer 2) into a
 * GDSII byte stream, using the salvaged low-level writer (byteWriter.ts,
 * real8.ts, units.ts, recordCodes.ts). Cell/library names and layer
 * assignment match the Python app's fixed constants (geometry.py,
 * wafer.py) exactly -- they aren't user-configurable, same as upstream.
 */

import type { Point } from '../geometry/point.ts';
import type { Rect } from '../geometry/rect.ts';
import { GdsByteWriter } from './byteWriter.ts';
import { RecordType } from './recordCodes.ts';
import { umToDbu } from './units.ts';

const LIB_NAME = 'DICING_LANES';
const STRUCT_NAME = 'TOP';
const LANE_LAYER = 0;
const LANE_DATATYPE = 0;
const WAFER_LAYER = 2;
const WAFER_DATATYPE = 0;

export interface GdsExportInput {
  laneRects: Rect[];
  waferOutline: Point[];
  /** Injectable for deterministic tests; defaults to the export time. */
  timestamp?: Date;
}

function timestampFields(date: Date): number[] {
  return [date.getFullYear(), date.getMonth() + 1, date.getDate(), date.getHours(), date.getMinutes(), date.getSeconds()];
}

function writeRectBoundary(w: GdsByteWriter, rect: Rect): void {
  const xMin = umToDbu(rect.x0);
  const yMin = umToDbu(rect.y0);
  const xMax = umToDbu(rect.x1);
  const yMax = umToDbu(rect.y1);
  w.writeEmpty(RecordType.BOUNDARY);
  w.writeInt16(RecordType.LAYER, [LANE_LAYER]);
  w.writeInt16(RecordType.DATATYPE, [LANE_DATATYPE]);
  w.writeInt32(RecordType.XY, [xMin, yMin, xMax, yMin, xMax, yMax, xMin, yMax, xMin, yMin]);
  w.writeEmpty(RecordType.ENDEL);
}

function writeWaferBoundary(w: GdsByteWriter, polygon: Point[]): void {
  const xy: number[] = [];
  for (const p of polygon) xy.push(umToDbu(p.x), umToDbu(p.y));
  xy.push(umToDbu(polygon[0].x), umToDbu(polygon[0].y)); // close the ring
  w.writeEmpty(RecordType.BOUNDARY);
  w.writeInt16(RecordType.LAYER, [WAFER_LAYER]);
  w.writeInt16(RecordType.DATATYPE, [WAFER_DATATYPE]);
  w.writeInt32(RecordType.XY, xy);
  w.writeEmpty(RecordType.ENDEL);
}

export function buildGdsFile({ laneRects, waferOutline, timestamp = new Date() }: GdsExportInput): Uint8Array<ArrayBuffer> {
  const w = new GdsByteWriter();
  const stamp = timestampFields(timestamp);

  w.writeInt16(RecordType.HEADER, [600]);
  w.writeInt16(RecordType.BGNLIB, [...stamp, ...stamp]);
  w.writeString(RecordType.LIBNAME, LIB_NAME);
  w.writeReal8(RecordType.UNITS, [0.001, 1e-9]);

  w.writeInt16(RecordType.BGNSTR, [...stamp, ...stamp]);
  w.writeString(RecordType.STRNAME, STRUCT_NAME);

  for (const rect of laneRects) writeRectBoundary(w, rect);
  if (waferOutline.length > 0) writeWaferBoundary(w, waferOutline);

  w.writeEmpty(RecordType.ENDSTR);
  w.writeEmpty(RecordType.ENDLIB);

  return w.toUint8Array();
}
