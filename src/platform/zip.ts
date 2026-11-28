// Several files as one, for the browser: it asks before it downloads more
// than one file at a time, so the pages of a resume go out together.
import { deflateRawSync } from "zlib";
import type { MadeFile } from "./files";

const encoder = new TextEncoder();

/** `files` as one ZIP archive, their names kept, each compressed. */
export function zipFiles(files: readonly MadeFile[], name: string): MadeFile {
  const locals: Uint8Array[] = [];
  const directory: Uint8Array[] = [];
  let size = 0;
  const now = new Date();
  const time = (now.getHours() << 11) | (now.getMinutes() << 5) | (now.getSeconds() >> 1);
  const date = ((now.getFullYear() - 1980) << 9) | ((now.getMonth() + 1) << 5) | now.getDate();
  for (const file of files) {
    const nameBytes = encoder.encode(file.name);
    const packed = deflateRawSync(file.bytes);
    const sum = crc32(file.bytes);
    const local = new Uint8Array(30 + nameBytes.length);
    const head = new DataView(local.buffer);
    head.setUint32(0, 0x04034b50);
    head.setUint16(4, 20);
    // The names are written as UTF-8, which the eleventh flag says.
    head.setUint16(6, 0x0800);
    head.setUint16(8, 8);
    head.setUint16(10, time);
    head.setUint16(12, date);
    head.setUint32(14, sum);
    head.setUint32(18, packed.length);
    head.setUint32(22, file.bytes.length);
    head.setUint16(26, nameBytes.length);
    local.set(nameBytes, 30);
    const entry = new Uint8Array(46 + nameBytes.length);
    const center = new DataView(entry.buffer);
    center.setUint32(0, 0x02014b50);
    center.setUint16(4, 20);
    center.setUint16(6, 20);
    center.setUint16(8, 0x0800);
    center.setUint16(10, 8);
    center.setUint16(12, time);
    center.setUint16(14, date);
    center.setUint32(16, sum);
    center.setUint32(20, packed.length);
    center.setUint32(24, file.bytes.length);
    center.setUint16(28, nameBytes.length);
    center.setUint32(42, size);
    entry.set(nameBytes, 46);
    locals.push(local, packed);
    directory.push(entry);
    size += local.length + packed.length;
  }
  const listing = directory.reduce((sum, entry) => sum + entry.length, 0);
  const end = new Uint8Array(22);
  const tail = new DataView(end.buffer);
  tail.setUint32(0, 0x06054b50);
  tail.setUint16(8, files.length);
  tail.setUint16(10, files.length);
  tail.setUint32(12, listing);
  tail.setUint32(16, size);
  const out = new Uint8Array(size + listing + end.length);
  let at = 0;
  for (const part of [...locals, ...directory, end]) {
    out.set(part, at);
    at += part.length;
  }
  return { name, type: "application/zip", bytes: out };
}

/** The sum a ZIP keeps of a file's bytes, to find when one is damaged. */
function crc32(bytes: Uint8Array): number {
  let sum = 0xffffffff;
  for (const byte of bytes) {
    sum ^= byte;
    for (let n = 0; n < 8; n++) sum = (sum >>> 1) ^ (0xedb88320 & -(sum & 1));
  }
  return (sum ^ 0xffffffff) >>> 0;
}
