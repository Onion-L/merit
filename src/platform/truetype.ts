// A TrueType font taken apart, and put back together with only the
// characters one document uses: what a PDF embeds. Reads the tables a font
// needs to be drawn by, and writes a smaller font that keeps the same
// outlines under new glyph numbers.
//
// Only what is drawn is kept: the tables that position pairs of letters or
// swap in alternates are left out, as a PDF viewer does not read them from
// an embedded font.

const NOTDEF = 0;

/** A TrueType font, read. */
export class TrueTypeFont {
  readonly unitsPerEm: number;
  readonly glyphCount: number;
  /** The font's bounds in font units: the least x, the least y, the most x, the most y. */
  readonly bounds: [number, number, number, number];
  readonly ascent: number;
  readonly descent: number;
  readonly capHeight: number;
  readonly italicAngle: number;
  /** Whether the font says it is bold or italic. */
  readonly bold: boolean;
  readonly italic: boolean;

  private readonly view: DataView;
  private readonly tables = new Map<string, { offset: number; length: number }>();
  private readonly longLoca: boolean;
  private readonly metrics: number;
  private readonly cmapAt: number;
  private readonly cmapFormat: number;

  constructor(readonly bytes: Uint8Array) {
    this.view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
    const kind = this.u32(0);
    if (kind !== 0x00010000 && kind !== 0x74727565) throw new Error("The font is not a TrueType font with outlines that can be read.");
    const count = this.u16(4);
    for (let n = 0; n < count; n++) {
      const at = 12 + n * 16;
      let tag = "";
      for (let c = 0; c < 4; c++) tag += String.fromCharCode(this.u8(at + c));
      this.tables.set(tag, { offset: this.u32(at + 8), length: this.u32(at + 12) });
    }
    const head = this.table("head");
    this.unitsPerEm = this.u16(head + 18);
    this.bounds = [this.i16(head + 36), this.i16(head + 38), this.i16(head + 40), this.i16(head + 42)];
    const style = this.u16(head + 44);
    this.longLoca = this.i16(head + 50) === 1;
    const maxp = this.table("maxp");
    this.glyphCount = this.u16(maxp + 4);
    const hhea = this.table("hhea");
    this.ascent = this.i16(hhea + 4);
    this.descent = this.i16(hhea + 6);
    this.metrics = this.u16(hhea + 34);
    const os2 = this.tables.get("OS/2");
    const os2At = os2?.offset ?? -1;
    const selection = os2At >= 0 ? this.u16(os2At + 62) : 0;
    const version = os2At >= 0 ? this.u16(os2At) : 0;
    const capHeight = os2At >= 0 && version >= 2 && os2!.length >= 90 ? this.i16(os2At + 88) : 0;
    this.capHeight = capHeight || Math.round(this.ascent * 0.7);
    const post = this.tables.get("post");
    this.italicAngle = post ? this.i32(post.offset + 4) / 65536 : 0;
    this.bold = (style & 1) !== 0 || (selection & (1 << 5)) !== 0;
    this.italic = (style & 2) !== 0 || (selection & 1) !== 0;

    // The table from characters to glyphs: the one that covers every character (Windows' full Unicode) first,
    // then the one for characters of the first plane, in the two formats read here.
    let chosen = -1;
    const cmap = this.tables.has("cmap") ? this.table("cmap") : -1;
    for (const wants of [(platform: number, encoding: number) => platform === 3 && encoding === 10, (platform: number) => platform === 0, (platform: number) => platform === 3]) {
      for (let n = 0; cmap >= 0 && chosen < 0 && n < this.u16(cmap + 2); n++) {
        const at = cmap + 4 + n * 8;
        const format = this.u16(cmap + this.u32(at + 4));
        if ((format === 4 || format === 12) && wants(this.u16(at), this.u16(at + 2))) chosen = cmap + this.u32(at + 4);
      }
      if (chosen >= 0) break;
    }
    // Without a table, no character has a glyph of the font: what is written to a PDF is asked by glyph, never by character.
    this.cmapAt = chosen;
    this.cmapFormat = this.u16(chosen);
  }

  private u8(at: number): number {
    return this.view.getUint8(at);
  }

  private u16(at: number): number {
    return this.view.getUint16(at);
  }

  private i16(at: number): number {
    return this.view.getInt16(at);
  }

  private u32(at: number): number {
    return this.view.getUint32(at);
  }

  private i32(at: number): number {
    return this.view.getInt32(at);
  }

  private table(tag: string): number {
    const table = this.tables.get(tag);
    if (!table) throw new Error(`The font has no ${tag} table.`);
    return table.offset;
  }

  /** The glyph of a character, or 0 when the font has none. */
  glyph(code: number): number {
    if (this.cmapAt < 0) return 0;
    if (this.cmapFormat === 12) {
      const groups = this.u32(this.cmapAt + 12);
      let low = 0;
      let high = groups;
      while (low < high) {
        const mid = (low + high) >>> 1;
        const at = this.cmapAt + 16 + mid * 12;
        if (code < this.u32(at)) high = mid;
        else if (code > this.u32(at + 4)) low = mid + 1;
        else return this.u32(at + 8) + (code - this.u32(at));
      }
      return 0;
    }
    const segments = this.u16(this.cmapAt + 6) / 2;
    const ends = this.cmapAt + 14;
    const starts = ends + segments * 2 + 2;
    const deltas = starts + segments * 2;
    const ranges = deltas + segments * 2;
    for (let n = 0; n < segments; n++) {
      if (code < this.u16(starts + n * 2) || code > this.u16(ends + n * 2)) continue;
      const range = this.u16(ranges + n * 2);
      const delta = this.i16(deltas + n * 2);
      if (range === 0) return (code + delta) & 0xffff;
      const glyph = this.u16(ranges + n * 2 + range + (code - this.u16(starts + n * 2)) * 2);
      return glyph === 0 ? 0 : (glyph + delta) & 0xffff;
    }
    return 0;
  }

  /** A glyph's advance, in font units. */
  advance(glyph: number): number {
    const hmtx = this.table("hmtx");
    return this.u16(hmtx + Math.min(glyph, this.metrics - 1) * 4);
  }

  private loca(glyph: number): number {
    const table = this.tables.get("loca");
    if (!table) throw new Error("The font has no loca table.");
    return this.longLoca ? this.u32(table.offset + glyph * 4) : this.u16(table.offset + glyph * 2) * 2;
  }

  /** The bytes of a glyph's outline, in the font's `glyf` table; empty for a glyph with no outline. */
  private outline(glyph: number): Uint8Array {
    const from = this.loca(glyph);
    const to = this.loca(glyph + 1);
    if (to <= from) return new Uint8Array();
    const glyf = this.table("glyf");
    return this.bytes.subarray(glyf + from, glyf + to);
  }

  /** The numbers of the glyphs a glyph is made of, when it is made of others; nothing for a glyph with outlines of its own. */
  parts(glyph: number): number[] {
    const data = this.outline(glyph);
    const out: number[] = [];
    // A glyph made of other glyphs says so with a count of its own contours that is negative.
    if (data.length < 10 || contoursOf(data) >= 0) return out;
    const view = new DataView(data.buffer, data.byteOffset, data.byteLength);
    let at = 10;
    for (let more = true; more; ) {
      const flags = view.getUint16(at);
      out.push(view.getUint16(at + 2));
      at += 4 + (flags & 1 ? 4 : 2) + (flags & 8 ? 2 : flags & 0x40 ? 4 : flags & 0x80 ? 8 : 0);
      more = (flags & 0x20) !== 0;
    }
    return out;
  }

  /**
   * A font with only the glyphs given, and those they are made of, each
   * under a new number in the order given (glyph 0 stays the missing glyph).
   * `codes` are the characters the glyphs were chosen for, for the font's
   * table from characters to glyphs; a part of a composite has none.
   *
   * Besides the file, gives the order written: for each glyph kept, its
   * number in the new font. A composite's parts take numbers of their own
   * right after it, so a glyph's new number is not the place it was given in.
   */
  subset(glyphs: readonly number[], codes: readonly number[] = []): { file: Uint8Array; numbers: ReadonlyMap<number, number> } {
    const kept = [NOTDEF];
    const index = new Map<number, number>([[NOTDEF, 0]]);
    const entries: [number, number][] = [];
    const add = (glyph: number, code = 0) => {
      if (index.has(glyph) || glyph <= NOTDEF || glyph >= this.glyphCount) return;
      index.set(glyph, kept.length);
      kept.push(glyph);
      if (code) entries.push([code, kept.length - 1]);
      this.parts(glyph).forEach((part) => add(part));
    };
    glyphs.forEach((glyph, n) => add(glyph, codes[n]));

    // The outlines, with their hinting left out (a viewer of the PDF does not need it) and composites renumbered.
    const glyf = new Bytes();
    const loca = new Bytes();
    for (const glyph of kept) {
      loca.u32(glyf.length);
      const data = this.outline(glyph);
      if (data.length === 0) continue;
      if (contoursOf(data) >= 0) {
        // A simple glyph: its header, the ends of its contours, and no instructions.
        const points = 10 + contoursOf(data) * 2;
        glyf.bytes(data.subarray(0, points));
        glyf.u16(0);
        const instructions = (data[points] << 8) | data[points + 1];
        glyf.bytes(data.subarray(points + 2 + instructions));
      } else {
        // A composite glyph: each part's number is the part's new one.
        const view = new DataView(data.buffer, data.byteOffset, data.byteLength);
        glyf.bytes(data.subarray(0, 10));
        let at = 10;
        for (let last = false; !last; ) {
          const flags = view.getUint16(at);
          const size = 4 + (flags & 1 ? 4 : 2) + (flags & 8 ? 2 : flags & 0x40 ? 4 : flags & 0x80 ? 8 : 0);
          last = (flags & 0x20) === 0;
          // The instructions that may follow the last part are left out, and so is the flag that says they come.
          glyf.u16(last ? flags & ~0x100 : flags);
          glyf.u16(index.get(view.getUint16(at + 2)) ?? 0);
          glyf.bytes(data.subarray(at + 4, at + size));
          at += size;
        }
      }
      glyf.pad(4);
    }
    loca.u32(glyf.length);

    // The tables that count the glyphs are written again for the fewer there are.
    const hmtx = new Bytes();
    const metrics = this.table("hmtx");
    for (const glyph of kept) {
      hmtx.u16(this.u16(metrics + Math.min(glyph, this.metrics - 1) * 4));
      hmtx.i16(this.i16(metrics + Math.min(glyph, this.metrics - 1) * 4 + 2));
    }
    const head = Uint8Array.from(this.bytes.subarray(this.table("head"), this.table("head") + 54));
    new DataView(head.buffer).setUint16(50, 1);
    const hhea = Uint8Array.from(this.bytes.subarray(this.table("hhea"), this.table("hhea") + 36));
    new DataView(hhea.buffer).setUint16(34, kept.length);
    const maxp = Uint8Array.from(this.bytes.subarray(this.table("maxp"), this.table("maxp") + this.tables.get("maxp")!.length));
    new DataView(maxp.buffer).setUint16(4, kept.length);
    // The names of the glyphs are not kept, so the table that holds them says so.
    const post = new Bytes();
    if (this.tables.has("post")) {
      const at = this.tables.get("post")!.offset;
      post.bytes(this.bytes.subarray(at, at + 32));
      post.patch32(0, 0x00030000);
    } else {
      post.u32(0x00030000);
      post.i32(Math.round(this.italicAngle * 65536));
      post.i16(-100);
      post.i16(50);
      post.i32(0);
      post.i32(0);
      post.i32(0);
      post.i32(0);
      post.i32(0);
    }

    const tables: [string, Uint8Array][] = [
      ["OS/2", this.whole("OS/2")],
      ["cmap", cmapTable(entries)],
      ["head", head],
      ["hhea", hhea],
      ["maxp", maxp],
      ["hmtx", hmtx.take()],
      ["loca", loca.take()],
      ["glyf", glyf.take()],
      ["name", this.whole("name")],
      ["post", post.take()],
    ].filter((entry): entry is [string, Uint8Array] => entry[1].length > 0);
    tables.sort((a, b) => (a[0] < b[0] ? -1 : a[0] > b[0] ? 1 : 0));

    // The file: its directory, then the tables, each starting on a fourth byte.
    const file = new Bytes();
    const largest = Math.floor(Math.log2(tables.length));
    file.u32(0x00010000);
    file.u16(tables.length);
    file.u16(16 * (1 << largest));
    file.u16(largest);
    file.u16(16 * tables.length - 16 * (1 << largest));
    const directory = file.length;
    file.zero(16 * tables.length);
    const offsets: number[] = [];
    for (const [, data] of tables) {
      offsets.push(file.length);
      file.bytes(data);
      file.pad(4);
    }
    const whole = file.take();
    const view = new DataView(whole.buffer);
    tables.forEach(([tag, data], n) => {
      for (let c = 0; c < 4; c++) view.setUint8(directory + n * 16 + c, tag.charCodeAt(c));
      view.setUint32(directory + n * 16 + 4, checksum(data));
      view.setUint32(directory + n * 16 + 8, offsets[n]);
      view.setUint32(directory + n * 16 + 12, data.length);
    });
    // `head` holds a sum of the whole file, which changes when it is written: set last.
    const headAt = offsets[tables.findIndex(([tag]) => tag === "head")];
    view.setUint32(headAt + 8, 0);
    const adjusted = new DataView(whole.buffer, whole.byteOffset, whole.byteLength);
    adjusted.setUint32(headAt + 8, (0xb1b0afba - checksum(whole)) >>> 0);
    return { file: whole, numbers: new Map(kept.map((glyph, at) => [glyph, at])) };
  }

  /** A whole table as it is, or null when the font has none. */
  tableBytes(tag: string): Uint8Array | null {
    const table = this.tables.get(tag);
    return table ? this.bytes.subarray(table.offset, table.offset + table.length) : null;
  }

  /** A whole table as it is, or nothing when the font has none. */
  private whole(tag: string): Uint8Array {
    const table = this.tables.get(tag);
    return table ? this.bytes.subarray(table.offset, table.offset + table.length) : new Uint8Array();
  }
}

/** How many contours a glyph's outline has of its own, as a signed number: negative for a glyph made of other glyphs. */
function contoursOf(data: Uint8Array): number {
  return (((data[0] << 8) | data[1]) << 16) >> 16;
}

/**
 * The table from characters to glyphs of a written font: each character
 * (`code`) and the glyph that writes it (`glyph`, the glyph's number in the
 * written font). In the format for characters of the first plane, or in the
 * one for every plane when a character is beyond it.
 */
function cmapTable(entries: readonly [number, number][]): Uint8Array {
  const sorted = [...new Map(entries).entries()].sort((a, b) => a[0] - b[0]);
  const out = new Bytes();
  // One subtable, for Windows' characters, is what every reader looks for first.
  out.u16(0);
  out.u16(1);
  out.u16(3);
  out.u16(1);
  out.u32(12);
  if (sorted.length > 0 && sorted[sorted.length - 1][0] >= 0xffff) {
    // Format 12: runs of characters, each with its glyphs one after the other.
    const groups: [number, number, number][] = [];
    for (const [code, glyph] of sorted) {
      const last = groups[groups.length - 1];
      if (last && last[1] + 1 === code && last[1] - last[0] + last[2] === glyph) last[1] = code;
      else groups.push([code, code, glyph]);
    }
    out.u16(12);
    out.u16(0);
    out.u32(16 + groups.length * 12);
    out.u32(0);
    out.u32(groups.length);
    for (const [start, end, glyph] of groups) {
      out.u32(start);
      out.u32(end);
      out.u32(glyph);
    }
    return out.take();
  }
  // Format 4: runs of characters, with the glyphs of each run spelled out after them.
  const ranges: [number, number][] = [];
  for (const [code] of sorted) {
    const last = ranges[ranges.length - 1];
    if (last && last[1] + 1 === code) last[1] = code;
    else ranges.push([code, code]);
  }
  // The format ends with a run holding the last character, which writes no glyph.
  ranges.push([0xffff, 0xffff]);
  const segments = ranges.length;
  const largest = 2 ** Math.floor(Math.log2(segments));
  out.u16(4);
  out.u16(16 + segments * 8 + sorted.length * 2);
  out.u16(0);
  out.u16(segments * 2);
  out.u16(largest * 2);
  out.u16(Math.log2(largest));
  out.u16(segments * 2 - largest * 2);
  for (const [, end] of ranges) out.u16(end);
  out.u16(0);
  for (const [start] of ranges) out.u16(start);
  for (const [start] of ranges) out.i16(start === 0xffff ? 1 : 0);
  // Each run says how far its first glyph is from its entry here: past the entries left, then past the glyphs of the runs before.
  let before = 0;
  ranges.forEach(([start, end], n) => {
    out.u16(start === 0xffff ? 0 : (segments - n) * 2 + before * 2);
    before += end - start + 1;
  });
  for (const [, glyph] of sorted) out.u16(glyph);
  return out.take();
}

/** The sum of a font's bytes as its header keeps it: 32 bits at a time, big-endian, the end padded with zeros. */
function checksum(bytes: Uint8Array): number {
  let sum = 0;
  for (let at = 0; at < bytes.length; ) {
    let word = 0;
    for (let n = 0; n < 4; n++, at++) word = (((word << 8) | (at < bytes.length ? bytes[at] : 0)) >>> 0);
    sum = (sum + word) >>> 0;
  }
  return sum >>> 0;
}

/** Bytes as they are written, in the order of a font's and a PDF's formats. */
export class Bytes {
  private buffer = new Uint8Array(1024);
  private filled = 0;

  /** How many bytes so far. */
  get length(): number {
    return this.filled;
  }

  private room(extra: number): void {
    if (this.filled + extra <= this.buffer.length) return;
    let size = this.buffer.length * 2;
    while (size < this.filled + extra) size *= 2;
    const grown = new Uint8Array(size);
    grown.set(this.buffer.subarray(0, this.filled));
    this.buffer = grown;
  }

  private write(at: number, value: number, width: number): void {
    this.room(width);
    // The most significant byte first, as fonts and PDFs write their numbers.
    for (let n = 0; n < width; n++) this.buffer[this.filled + at + n] = (value >>> ((width - 1 - n) * 8)) & 0xff;
  }

  u8(value: number): void {
    this.room(1);
    this.buffer[this.filled++] = value & 0xff;
  }

  u16(value: number): void {
    this.write(0, value, 2);
    this.filled += 2;
  }

  /** A signed 16-bit number. */
  i16(value: number): void {
    this.u16(value < 0 ? value + 0x10000 : value);
  }

  u32(value: number): void {
    this.write(0, value, 4);
    this.filled += 4;
  }

  /** A signed 32-bit number, as a two's complement. */
  i32(value: number): void {
    this.u32(value < 0 ? value + 0x100000000 : value);
  }

  /** Text in ASCII; characters beyond it are written as `?`. */
  ascii(text: string): void {
    this.bytes(Uint8Array.from(text, (char) => (char.charCodeAt(0) < 128 ? char.charCodeAt(0) : 0x3f)));
  }

  bytes(data: Uint8Array): void {
    this.room(data.length);
    this.buffer.set(data, this.filled);
    this.filled += data.length;
  }

  /** Zeros, `count` of them. */
  zero(count: number): void {
    this.room(count);
    this.filled += count;
  }

  /** Zeros to the next multiple of `size`. */
  pad(size: number): void {
    this.zero((size - (this.filled % size)) % size);
  }

  /** Takes back the last `count` bytes. */
  back(count: number): void {
    this.filled -= count;
  }

  /** Changes four bytes already written at `at`. */
  patch32(at: number, value: number): void {
    for (let n = 0; n < 4; n++) this.buffer[at + n] = (value >>> ((3 - n) * 8)) & 0xff;
  }

  /** What was written. */
  take(): Uint8Array {
    return this.buffer.slice(0, this.filled);
  }
}
