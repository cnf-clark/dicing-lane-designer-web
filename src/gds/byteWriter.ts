import { encodeGdsReal8 } from './real8.ts';

/**
 * Accumulates GDSII stream records. Every record is
 * `uint16BE length (incl. 4-byte header) | uint8 type | uint8 dataType | payload`,
 * with `length` always even.
 */
export class GdsByteWriter {
  private chunks: Uint8Array[] = [];

  writeEmpty(type: number): void {
    this.pushRecord(type, 0x00, new Uint8Array(0));
  }

  writeInt16(type: number, values: number[]): void {
    const payload = new Uint8Array(values.length * 2);
    const view = new DataView(payload.buffer);
    values.forEach((v, i) => view.setInt16(i * 2, v, false));
    this.pushRecord(type, 0x02, payload);
  }

  writeInt32(type: number, values: number[]): void {
    const payload = new Uint8Array(values.length * 4);
    const view = new DataView(payload.buffer);
    values.forEach((v, i) => view.setInt32(i * 4, v, false));
    this.pushRecord(type, 0x03, payload);
  }

  writeReal8(type: number, values: number[]): void {
    const payload = new Uint8Array(values.length * 8);
    values.forEach((v, i) => payload.set(encodeGdsReal8(v), i * 8));
    this.pushRecord(type, 0x05, payload);
  }

  writeString(type: number, value: string): void {
    const padded = value.length % 2 === 0 ? value : `${value}\0`;
    const payload = new TextEncoder().encode(padded);
    this.pushRecord(type, 0x06, payload);
  }

  toUint8Array(): Uint8Array<ArrayBuffer> {
    const total = this.chunks.reduce((sum, c) => sum + c.length, 0);
    const out = new Uint8Array(total);
    let offset = 0;
    for (const chunk of this.chunks) {
      out.set(chunk, offset);
      offset += chunk.length;
    }
    return out;
  }

  private pushRecord(type: number, dataType: number, payload: Uint8Array): void {
    const length = 4 + payload.length;
    if (length % 2 !== 0) {
      throw new Error(`GdsByteWriter: record length ${length} is not even (type 0x${type.toString(16)})`);
    }
    if (length > 0xffff) {
      throw new Error(`GdsByteWriter: record length ${length} exceeds the 16-bit length field`);
    }
    const record = new Uint8Array(length);
    const view = new DataView(record.buffer);
    view.setUint16(0, length, false);
    record[2] = type;
    record[3] = dataType;
    record.set(payload, 4);
    this.chunks.push(record);
  }
}
