// Several files as one, for the browser: it asks before it downloads more
// than one file at a time, so the pages of a resume go out together.
import { deflateRawSync } from "zlib";
import type { MadeFile } from "./files";

const encoder = new TextEncoder();

// Every field of a ZIP is little-endian, whatever the machine writes.
const little = true;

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
    head.setUint32(0, 0x04034b50, true);
    head.setUint16(4, 20, true);
    // The names are written as UTF-8, which the eleventh flag says.
    head.setUint16(6, 0x0800, true);
    head.setUint16(8, 8, true);
    head.setUint16(10, time, true);
    head.setUint16(12, date, true);
    head.setUint32(14, sum, true);
    head.setUint32(18, packed.length, true);
    head.setUint32(22, file.bytes.length, true);
    head.setUint16(26, nameBytes.length, true);
    local.set(nameBytes, 30);
    const entry = new Uint8Array(46 + nameBytes.length);
    const center = new DataView(entry.buffer);
    center.setUint32(0, 0x02014b50, true);
    center.setUint16(4, 20, true);
    center.setUint16(6, 20, true);
    center.setUint16(8, 0x0800, true);
    center.setUint16(10, 8, true);
    center.setUint16(12, time, true);
    center.setUint16(14, date, true);
    center.setUint32(16, sum, true);
    center.setUint32(20, packed.length, true);
    center.setUint32(24, file.bytes.length, true);
    center.setUint16(28, nameBytes.length, true);
    center.setUint32(42, size, true);
    entry.set(nameBytes, 46);
    locals.push(local, packed);
    directory.push(entry);
    size += local.length + packed.length;
  }
  const listing = directory.reduce((sum, entry) => sum + entry.length, 0);
  const end = new Uint8Array(22);
  const tail = new DataView(end.buffer);
  tail.setUint32(0, 0x06054b50, true);
  tail.setUint16(8, files.length, true);
  tail.setUint16(10, files.length, true);
  tail.setUint32(12, listing, true);
  tail.setUint32(16, size, true);
  const out = new Uint8Array(size + listing + end.length);
  let at = 0;
  for (const part of [...locals, ...directory, end]) {
    out.set(part, at);
    at += part.length;
  }
  return { name, type: "application/zip", bytes: out };
}

/** What each byte adds to the sum, by the eight bits summed before it: the CRC-32 polynomial, worked out once. */
const SUMS = Uint32Array.from({ length: 256 }, (_, byte) => {
  let sum = byte;
  for (let n = 0; n < 8; n++) sum = (sum >>> 1) ^ (0xedb88320 & -(sum & 1));
  return sum;
});

/** The sum a ZIP keeps of a file's bytes, to find when one is damaged. */
export function crc32(bytes: Uint8Array): number {
  let sum = 0xffffffff;
  for (let at = 0; at < bytes.length; at++) sum = (sum >>> 8) ^ SUMS[(sum ^ bytes[at]) & 0xff];
  return (sum ^ 0xffffffff) >>> 0;
}
