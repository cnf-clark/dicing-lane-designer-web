import { describe, expect, it } from 'vitest';
import { buildGdsFile } from './gdsExport.ts';
import { RecordType } from './recordCodes.ts';

interface Record_ {
  type: number;
}

function walkRecords(bytes: Uint8Array): Record_[] {
  const records: Record_[] = [];
  let offset = 0;
  while (offset < bytes.length) {
    const length = (bytes[offset] << 8) | bytes[offset + 1];
    expect(length % 2).toBe(0);
    expect(length).toBeGreaterThanOrEqual(4);
    records.push({ type: bytes[offset + 2] });
    offset += length;
  }
  expect(offset).toBe(bytes.length);
  return records;
}

describe('buildGdsFile', () => {
  it('emits a well-formed record stream: header, one lane rect, one wafer boundary, footer', () => {
    const bytes = buildGdsFile({
      laneRects: [{ x0: -10, y0: -10, x1: 10, y1: 10 }],
      waferOutline: [
        { x: -50, y: -50 },
        { x: 50, y: -50 },
        { x: 50, y: 50 },
        { x: -50, y: 50 },
      ],
      timestamp: new Date(2026, 0, 1, 12, 0, 0),
    });

    const records = walkRecords(bytes);
    const types = records.map((r) => r.type);

    expect(types.slice(0, 6)).toEqual([
      RecordType.HEADER,
      RecordType.BGNLIB,
      RecordType.LIBNAME,
      RecordType.UNITS,
      RecordType.BGNSTR,
      RecordType.STRNAME,
    ]);
    expect(types.slice(-2)).toEqual([RecordType.ENDSTR, RecordType.ENDLIB]);

    // One BOUNDARY/LAYER/DATATYPE/XY/ENDEL group per lane rect, plus one
    // more for the wafer outline.
    const boundaryCount = types.filter((t) => t === RecordType.BOUNDARY).length;
    expect(boundaryCount).toBe(2);
    expect(types.filter((t) => t === RecordType.ENDEL).length).toBe(2);
  });

  it('omits the wafer BOUNDARY entirely when no outline is given', () => {
    const bytes = buildGdsFile({ laneRects: [{ x0: 0, y0: 0, x1: 1, y1: 1 }], waferOutline: [] });
    const types = walkRecords(bytes).map((r) => r.type);
    expect(types.filter((t) => t === RecordType.BOUNDARY).length).toBe(1);
  });

  it('produces no lane/wafer elements at all for an empty design', () => {
    const bytes = buildGdsFile({ laneRects: [], waferOutline: [] });
    const types = walkRecords(bytes).map((r) => r.type);
    expect(types).toEqual([
      RecordType.HEADER,
      RecordType.BGNLIB,
      RecordType.LIBNAME,
      RecordType.UNITS,
      RecordType.BGNSTR,
      RecordType.STRNAME,
      RecordType.ENDSTR,
      RecordType.ENDLIB,
    ]);
  });
});
