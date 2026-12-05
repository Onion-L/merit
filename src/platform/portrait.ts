// The photo a resume keeps of its person, made from a picture a file holds.
// Kept as small as the picker keeps a photo — a resume shows a portrait at a
// few dozen points — and written as the app writes a photo, a data URL.
import { OffscreenCanvas } from "nsh";
import { deflateSync } from "zlib";
import { base64 } from "./files";
import type { Picture } from "./office";
import { pictureInDocx, pictureInPdf } from "./office";
import type { Pixels } from "./png";
import { crc32 } from "./zip";

/** The longest side a photo is kept at, as the picker keeps one. */
const SIDE = 320;
/** What a file's own picture may weigh, and how large it may be, to be kept as it is beside what a canvas makes of it. */
const KEPT = 200 * 1024;

/** The photo to keep from a file, as its name says what it is; null where the file shows no portrait, or none that can be read. */
export async function portraitIn(name: string, bytes: Uint8Array): Promise<string | null> {
  const extension = name.toLowerCase().split(".").pop() ?? "";
  const picture = extension === "pdf" ? pictureInPdf(bytes) : extension === "docx" ? pictureInDocx(bytes) : null;
  return picture ? photoFrom(picture) : null;
}

/** A picture as the photo a resume keeps: its longest side at `SIDE`, as a data URL. Null where the picture cannot be read. */
export async function photoFrom(picture: Picture): Promise<string | null> {
  try {
    return await kept(picture);
  } catch {
    // A picture that cannot be read is left out; what the file says is still imported.
    return null;
  }
}

/** Whether this host draws a canvas to an image, asked once: a headless test run does not. */
let canvas: Promise<boolean> | null = null;
function draws(): Promise<boolean> {
  canvas ??= (() => {
    try {
      return new OffscreenCanvas(1, 1)
        .convertToBlob({ type: "image/png" })
        .then((blob) => blob.size > 0, () => false);
    } catch {
      return Promise.resolve(false);
    }
  })();
  return canvas;
}

/** The photo as a data URL. Pixels — a PDF's picture read here — have no bytes a page can show, so they are written as a PNG no larger than a
 * photo is kept. A JPEG or a PNG the file holds is drawn small onto a canvas where one draws, and the smaller of that and the file's own bytes
 * is kept, where they are no bigger than a photo needs to be: a library keeps every photo it imports. */
async function kept(picture: Picture): Promise<string | null> {
  if (picture.kind === "pixels") {
    const small = shrunk(picture, SIDE);
    return `data:image/png;base64,${await base64(png(small))}`;
  }
  const size = sizeOf(picture);
  if (!size) return null;
  const own = `data:image/${picture.kind};base64,${await base64(picture.bytes)}`;
  const drawn = await redrawn(own, size.width, size.height);
  const small = Math.max(size.width, size.height) <= SIDE * 2 && picture.bytes.length <= KEPT ? own : null;
  return [drawn, small].filter((candidate): candidate is string => candidate !== null).sort((a, b) => a.length - b.length)[0] ?? null;
}

/** A picture drawn onto a canvas at the size the resume keeps it, and read back as the canvas writes an image: the way the app's own PDF renders a portrait. Null where no canvas draws. */
async function redrawn(source: string, width: number, height: number): Promise<string | null> {
  if (!(await draws())) return null;
  const scale = Math.min(1, SIDE / Math.max(width, height));
  const board = new OffscreenCanvas(Math.max(1, Math.round(width * scale)), Math.max(1, Math.round(height * scale)));
  const cx = board.getContext("2d");
  // White under it: a JPEG has no transparency, and a transparent page would come out black.
  cx.fillStyle = "#ffffff";
  cx.fillRect(0, 0, board.width, board.height);
  cx.drawImage(source, 0, 0, board.width, board.height);
  // One pixel to a point: a canvas left to itself draws at the screen's, two on a Retina display.
  const blob = await board.convertToBlob({ type: "image/jpeg", scale: 1 });
  // A host that encodes no JPEG gives a PNG, as a browser does: it is kept for what it is.
  const type = blob.type || "image/jpeg";
  return /^image\/(?:jpeg|png)$/.test(type) ? `data:${type};base64,${await base64(new Uint8Array(await blob.arrayBuffer()))}` : null;
}

/** A picture's pixels made smaller the plain way: each new pixel the mean of the old ones it covers, under their transparency. */
function shrunk(image: Pixels, side: number): Pixels {
  const scale = Math.min(1, side / Math.max(image.width, image.height));
  const width = Math.max(1, Math.round(image.width * scale));
  const height = Math.max(1, Math.round(image.height * scale));
  const rgba = new Uint8Array(width * height * 4);
  if (scale === 1) rgba.set(image.rgba);
  else {
    for (let line = 0; line < height; line++) {
      const fromY = Math.floor((line * image.height) / height);
      const toY = Math.max(fromY + 1, Math.floor(((line + 1) * image.height) / height));
      for (let column = 0; column < width; column++) {
        const fromX = Math.floor((column * image.width) / width);
        const toX = Math.max(fromX + 1, Math.floor(((column + 1) * image.width) / width));
        let red = 0;
        let green = 0;
        let blue = 0;
        let weighed = 0;
        for (let y = fromY; y < toY; y++) {
          for (let x = fromX; x < toX; x++) {
            const at = (y * image.width + x) * 4;
            const alpha = image.rgba[at + 3];
            red += image.rgba[at] * alpha;
            green += image.rgba[at + 1] * alpha;
            blue += image.rgba[at + 2] * alpha;
            weighed += alpha;
          }
        }
        const at = (line * width + column) * 4;
        if (weighed > 0) rgba.set([Math.round(red / weighed), Math.round(green / weighed), Math.round(blue / weighed)], at);
        rgba[at + 3] = Math.round(weighed / ((toX - fromX) * (toY - fromY)));
      }
    }
  }
  return { width, height, rgba };
}

/** Pixels as a PNG: eight bits a sample, a row at a time, no row filtered — what `decodePng` reads back. */
function png(image: Pixels): Uint8Array {
  const stride = image.width * 4;
  const raw = new Uint8Array((stride + 1) * image.height);
  for (let line = 0; line < image.height; line++) raw.set(image.rgba.subarray(line * stride, (line + 1) * stride), line * (stride + 1) + 1);
  /** A chunk of a PNG file: what it holds, between its length and its check sum. */
  const chunk = (type: string, body: Uint8Array): Uint8Array => {
    const out = new Uint8Array(12 + body.length);
    const view = new DataView(out.buffer);
    view.setUint32(0, body.length);
    view.setUint32(4, Number.parseInt(type, 16));
    out.set(body, 8);
    view.setUint32(8 + body.length, crc32(out.subarray(4, 8 + body.length)));
    return out;
  };
  const header = new Uint8Array(13);
  const view = new DataView(header.buffer);
  view.setUint32(0, image.width);
  view.setUint32(4, image.height);
  header.set([8, 6, 0, 0, 0], 8);
  const parts = [Uint8Array.of(0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a), chunk("49484452", header), chunk("49444154", new Uint8Array(deflateSync(raw))), chunk("49454e44", new Uint8Array())];
  let at = 0;
  for (const part of parts) at += part.length;
  const out = new Uint8Array(at);
  at = 0;
  for (const part of parts) {
    out.set(part, at);
    at += part.length;
  }
  return out;
}

/** A JPEG's or a PNG's size, from what its bytes say of themselves; null where they say nothing. */
function sizeOf(picture: { bytes: Uint8Array }): { width: number; height: number } | null {
  const bytes = picture.bytes;
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  if (bytes[0] === 0x89 && bytes[1] === 0x50) return bytes.length >= 24 ? { width: view.getUint32(16), height: view.getUint32(20) } : null;
  // A JPEG: from marker to marker until the one that opens a frame and says its size.
  if (bytes[0] !== 0xff || bytes[1] !== 0xd8) return null;
  for (let at = 2; at + 9 < bytes.length; ) {
    if (bytes[at] !== 0xff) return null;
    const marker = bytes[at + 1];
    if (marker === 0xff) at += 1;
    else if (marker === 0xd8 || marker === 0x01 || (marker >= 0xd0 && marker <= 0xd7)) at += 2;
    else {
      const frame = marker >= 0xc0 && marker <= 0xcf && marker !== 0xc4 && marker !== 0xc8 && marker !== 0xcc;
      // Two bytes the marker's own, two its length, one its samples' depth: then the height and the width.
      if (frame) return { height: view.getUint16(at + 5), width: view.getUint16(at + 7) };
      at += 2 + view.getUint16(at + 2);
    }
  }
  return null;
}
