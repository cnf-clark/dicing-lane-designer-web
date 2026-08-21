import { describe, expect, it } from 'vitest';
import { GdsByteWriter } from './byteWriter.ts';
import { RecordType } from './recordCodes.ts';

describe('GdsByteWriter', () => {
  it('writes an int16 record with the correct byte layout', () => {
    const w = new GdsByteWriter();
    w.writeInt16(RecordType.LAYER, [1]);
    expect(Array.from(w.toUint8Array())).toEqual([0, 6, 0x0d, 0x02, 0, 1]);
  });

  it('writes multiple int16 values in one record', () => {
    const w = new GdsByteWriter();
    w.writeInt16(RecordType.HEADER, [600]);
    // 600 = 0x0258
    expect(Array.from(w.toUint8Array())).toEqual([0, 6, 0x00, 0x02, 0x02, 0x58]);
  });

  it('writes an int32 record with the correct byte layout', () => {
    const w = new GdsByteWriter();
    w.writeInt32(RecordType.XY, [1, -1]);
    // length = 4 + 8 = 12; 1 => 00000001, -1 => FFFFFFFF
    expect(Array.from(w.toUint8Array())).toEqual([
      0, 12, 0x10, 0x03,
      0x00, 0x00, 0x00, 0x01,
      0xff, 0xff, 0xff, 0xff,
    ]);
  });

  it('writes an empty (no-data) record', () => {
    const w = new GdsByteWriter();
    w.writeEmpty(RecordType.ENDEL);
    expect(Array.from(w.toUint8Array())).toEqual([0, 4, 0x11, 0x00]);
  });

  it('writes an ASCII string padded to even length with a null byte', () => {
    const w = new GdsByteWriter();
    w.writeString(RecordType.STRNAME, 'TOP');
    expect(Array.from(w.toUint8Array())).toEqual([0, 8, 0x06, 0x06, 0x54, 0x4f, 0x50, 0x00]);
  });

  it('leaves an already-even-length string unpadded', () => {
    const w = new GdsByteWriter();
    w.writeString(RecordType.LIBNAME, 'LIB1');
    expect(Array.from(w.toUint8Array())).toEqual([0, 8, 0x02, 0x06, 0x4c, 0x49, 0x42, 0x31]);
  });

  it('produces record lengths that are always even', () => {
    const w = new GdsByteWriter();
    w.writeString(RecordType.LIBNAME, 'ODD');
    w.writeInt16(RecordType.LAYER, [5]);
    w.writeInt32(RecordType.XY, [1, 2, 3]);
    const bytes = w.toUint8Array();
    let offset = 0;
    while (offset < bytes.length) {
      const length = (bytes[offset] << 8) | bytes[offset + 1];
      expect(length % 2).toBe(0);
      offset += length;
    }
    expect(offset).toBe(bytes.length);
  });

  it('concatenates multiple records in order', () => {
    const w = new GdsByteWriter();
    w.writeEmpty(RecordType.BOUNDARY);
    w.writeInt16(RecordType.LAYER, [2]);
    const bytes = Array.from(w.toUint8Array());
    expect(bytes).toEqual([0, 4, 0x08, 0x00, 0, 6, 0x0d, 0x02, 0, 2]);
  });
});
