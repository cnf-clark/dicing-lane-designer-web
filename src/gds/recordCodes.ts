export const RecordType = {
  HEADER: 0x00,
  BGNLIB: 0x01,
  LIBNAME: 0x02,
  UNITS: 0x03,
  ENDLIB: 0x04,
  BGNSTR: 0x05,
  STRNAME: 0x06,
  ENDSTR: 0x07,
  BOUNDARY: 0x08,
  LAYER: 0x0d,
  DATATYPE: 0x0e,
  XY: 0x10,
  ENDEL: 0x11,
} as const;

export const DataType = {
  NoData: 0x00,
  Int16: 0x02,
  Int32: 0x03,
  Real8: 0x05,
  Ascii: 0x06,
} as const;
