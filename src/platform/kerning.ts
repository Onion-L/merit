import type { TrueTypeFont } from "./truetype";

export interface Kerning {
  get(left: number, right: number): number;
}

const none: Kerning = { get: () => 0 };

const BITS = [0x1, 0x2, 0x4, 0x8, 0x10, 0x20, 0x40, 0x80];
const advanceIn = (format: number): number => BITS.filter((bit) => format & bit).indexOf(0x4);
const fields = (format: number): number => BITS.filter((bit) => format & bit).length;

type Pair = (left: number, right: number) => number;

export function kerningOf(font: TrueTypeFont): Kerning {
  const bytes = font.tableBytes("GPOS");
  if (!bytes) return none;
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  const u16 = (at: number) => view.getUint16(at);
  const i16 = (at: number) => view.getUint16(at) << 16 >> 16;
  const u32 = (at: number) => view.getUint32(at);

  function coverage(at: number): number[] {
    const count = u16(at + 2);
    if (u16(at) === 1) return Array.from({ length: count }, (_, n) => u16(at + 4 + n * 2));
    const out: number[] = [];
    for (let n = 0; n < count && u16(at) === 2; n++) {
      for (let glyph = u16(at + 4 + n * 6); glyph <= u16(at + 6 + n * 6); glyph++) out.push(glyph);
    }
    return out;
  }

  function classOf(at: number): (glyph: number) => number {
    const count = u16(at + 2);
    if (u16(at) === 1) {
      const start = u16(at + 4);
      return (glyph) => (glyph >= start && glyph < start + count ? u16(at + 6 + (glyph - start) * 2) : 0);
    }
    return (glyph) => {
      for (let n = 0; n < count; n++) {
        if (glyph >= u16(at + 4 + n * 6) && glyph <= u16(at + 6 + n * 6)) return u16(at + 8 + n * 6);
      }
      return 0;
    };
  }

  function pairTable(at: number): Pair {
    const format = u16(at);
    const covered = coverage(at + u16(at + 2));
    const advance = advanceIn(u16(at + 4));
    if (advance < 0 || covered.length === 0) return () => 0;
    const width = (fields(u16(at + 4)) + fields(u16(at + 6))) * 2;
    if (format === 1) {
      const sets = new Map<number, Map<number, number>>();
      for (let n = 0; n < covered.length; n++) {
        const setAt = at + u16(at + 10 + n * 2);
        const pairs = new Map<number, number>();
        for (let m = 0; m < u16(setAt); m++) pairs.set(u16(setAt + 2 + m * (2 + width)), i16(setAt + 4 + m * (2 + width) + advance * 2));
        sets.set(covered[n], pairs);
      }
      return (left, right) => sets.get(left)?.get(right) ?? 0;
    }
    if (format === 2) {
      const class1 = classOf(at + u16(at + 8));
      const class2 = classOf(at + u16(at + 10));
      const count1 = u16(at + 12);
      const count2 = u16(at + 14);
      const known = new Set(covered);
      return (left, right) => {
        if (!known.has(left)) return 0;
        const a = class1(left);
        const b = class2(right);
        if (a >= count1 || b >= count2) return 0;
        return i16(at + 16 + (a * count2 + b) * width + advance * 2);
      };
    }
    return () => 0;
  }

  const list = u16(8);
  const pairs: Pair[] = [];
  for (let n = 0; n < u16(list); n++) {
    const lookup = list + u16(list + 2 + n * 2);
    const type = u16(lookup);
    for (let s = 0; s < u16(lookup + 4); s++) {
      const subtable = lookup + u16(lookup + 6 + s * 2);
      if (type === 9) {
        if (u16(subtable + 2) === 2) pairs.push(pairTable(subtable + u32(subtable + 4)));
      } else if (type === 2) pairs.push(pairTable(subtable));
    }
  }
  if (pairs.length === 0) return none;
  return {
    get(left: number, right: number) {
      let sum = 0;
      for (const table of pairs) sum += table(left, right);
      return sum;
    },
  };
}
