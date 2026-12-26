import { inflateSync } from "zlib";

type AnyBytes = Uint8Array<ArrayBufferLike>;

export interface Pixels {
  width: number;
  height: number;
  rgba: Uint8Array;
}

const CHANNELS: Record<number, number> = { 0: 1, 2: 3, 3: 1, 4: 2, 6: 4 };

const PASSES: [number, number, number, number][] = [
  [0, 0, 8, 8],
  [4, 0, 8, 8],
  [0, 4, 4, 8],
  [2, 0, 4, 4],
  [0, 2, 2, 4],
  [1, 0, 2, 2],
  [0, 1, 1, 2],
];

export function decodePng(bytes: Uint8Array, upTo?: number): Pixels {
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  if (bytes.length < 24 || view.getUint32(0) !== 0x89504e47 || view.getUint32(4) !== 0x0d0a1a0a) throw new Error("Not a PNG image.");
  let width = 0;
  let height = 0;
  let depth = 8;
  let colorType = 6;
  let interlace = 0;
  let palette: AnyBytes = new Uint8Array();
  let transparency: AnyBytes = new Uint8Array();
  const data: AnyBytes[] = [];
  for (let at = 8; at + 12 <= bytes.length; ) {
    const length = view.getUint32(at);
    const type = view.getUint32(at + 4);
    const body = bytes.subarray(at + 8, at + 8 + length);
    if (type === 0x49484452) {
      width = view.getUint32(at + 8);
      height = view.getUint32(at + 12);
      depth = bytes[at + 16];
      colorType = bytes[at + 17];
      interlace = bytes[at + 20];
    } else if (type === 0x504c5445) palette = body;
    else if (type === 0x74524e53) transparency = body;
    else if (type === 0x49444154) data.push(body);
    else if (type === 0x49454e44) break;
    at += 12 + length;
  }
  const channels = CHANNELS[colorType];
  if (!width || !height || ![1, 2, 4, 8, 16].includes(depth) || !channels) throw new Error("The PNG image is of a kind that cannot be read.");

  const packed = new Uint8Array(data.reduce((sum, part) => sum + part.length, 0));
  let filled = 0;
  for (const part of data) {
    packed.set(part, filled);
    filled += part.length;
  }
  const rows: AnyBytes = inflateSync(packed);
  const rgba = new Uint8Array(width * height * 4);
  const back = Math.max(1, (channels * depth) >> 3);
  const mask = (1 << depth) - 1;
  let read = 0;

  const sample = (row: Uint8Array, index: number, n: number): number => {
    if (depth === 8) return row[index * channels + n];
    if (depth === 16) return row[(index * channels + n) * 2];
    const offset = index * depth;
    return (row[offset >> 3] >> (8 - depth - (offset & 7))) & mask;
  };

  const pass = (columns: number, lines: number, x0: number, y0: number, dx: number, dy: number): void => {
    const stride = Math.ceil((columns * channels * depth) / 8);
    let previous: AnyBytes = new Uint8Array(stride);
    for (let line = 0; line < lines; line++) {
      const row = unfilter(rows.subarray(read + 1, read + 1 + stride), rows[read], previous, back);
      read += 1 + stride;
      for (let column = 0; column < columns; column++) {
        const first = sample(row, column, 0);
        const second = sample(row, column, 1);
        const third = sample(row, column, 2);
        const alpha = colorType === 6 ? sample(row, column, 3) : colorType === 4 ? second : colorType === 3 ? (transparency[first] ?? 255) : 255;
        const at = ((y0 + line * dy) * width + x0 + column * dx) * 4;
        if (colorType === 3) {
          rgba[at] = palette[first * 3];
          rgba[at + 1] = palette[first * 3 + 1];
          rgba[at + 2] = palette[first * 3 + 2];
        } else {
          const gray = depth < 8 ? Math.round((first * 255) / mask) : first;
          rgba[at] = gray;
          rgba[at + 1] = colorType === 2 || colorType === 6 ? second : gray;
          rgba[at + 2] = colorType === 2 || colorType === 6 ? third : gray;
        }
        rgba[at + 3] = alpha;
      }
      if (limit !== undefined && y0 + line * dy >= limit) return;
      previous = row;
    }
  };

  const limit = interlace === 0 && upTo !== undefined ? Math.max(1, Math.ceil(upTo * height)) : undefined;
  if (interlace === 0) pass(width, height, 0, 0, 1, 1);
  else {
    for (const [x0, y0, dx, dy] of PASSES) {
      const columns = Math.ceil((width - x0) / dx);
      const lines = Math.ceil((height - y0) / dy);
      if (columns > 0 && lines > 0) pass(columns, lines, x0, y0, dx, dy);
    }
  }
  return { width, height, rgba };
}

export function unfilter(data: AnyBytes, filter: number, previous: AnyBytes, back: number): AnyBytes {
  const out = new Uint8Array(data.length);
  for (let n = 0; n < data.length; n++) {
    const a = n >= back ? out[n - back] : 0;
    const b = previous[n] ?? 0;
    const c = n >= back ? (previous[n - back] ?? 0) : 0;
    const x = data[n];
    out[n] = filter === 1 ? x + a : filter === 2 ? x + b : filter === 3 ? x + ((a + b) >> 1) : filter === 4 ? x + paeth(a, b, c) : x;
  }
  return out;
}

function paeth(a: number, b: number, c: number): number {
  const p = a + b - c;
  const pa = Math.abs(p - a);
  const pb = Math.abs(p - b);
  const pc = Math.abs(p - c);
  return pa <= pb && pa <= pc ? a : pb <= pc ? b : c;
}
