import { OffscreenCanvas } from "nsh";
import { deflateSync } from "zlib";
import { base64 } from "./files";
import type { Picture } from "./office";
import { pictureInDocx, pictureInPdf } from "./office";
import type { Pixels } from "./png";
import { crc32 } from "./zip";

const SIDE = 320;
const KEPT = 200 * 1024;

export async function portraitIn(name: string, bytes: Uint8Array): Promise<string | null> {
  const extension = name.toLowerCase().split(".").pop() ?? "";
  const picture = extension === "pdf" ? pictureInPdf(bytes) : extension === "docx" ? pictureInDocx(bytes) : null;
  return picture ? photoFrom(picture) : null;
}

export async function photoFrom(picture: Picture): Promise<string | null> {
  try {
    return await kept(picture);
  } catch {
    return null;
  }
}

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

async function redrawn(source: string, width: number, height: number): Promise<string | null> {
  if (!(await draws())) return null;
  const scale = Math.min(1, SIDE / Math.max(width, height));
  const board = new OffscreenCanvas(Math.max(1, Math.round(width * scale)), Math.max(1, Math.round(height * scale)));
  const cx = board.getContext("2d");
  cx.fillStyle = "#ffffff";
  cx.fillRect(0, 0, board.width, board.height);
  cx.drawImage(source, 0, 0, board.width, board.height);
  const blob = await board.convertToBlob({ type: "image/jpeg", scale: 1 });
  const type = blob.type || "image/jpeg";
  return /^image\/(?:jpeg|png)$/.test(type) ? `data:${type};base64,${await base64(new Uint8Array(await blob.arrayBuffer()))}` : null;
}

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

function png(image: Pixels): Uint8Array {
  const stride = image.width * 4;
  const raw = new Uint8Array((stride + 1) * image.height);
  for (let line = 0; line < image.height; line++) raw.set(image.rgba.subarray(line * stride, (line + 1) * stride), line * (stride + 1) + 1);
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

function sizeOf(picture: { bytes: Uint8Array }): { width: number; height: number } | null {
  const bytes = picture.bytes;
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  if (bytes[0] === 0x89 && bytes[1] === 0x50) return bytes.length >= 24 ? { width: view.getUint32(16), height: view.getUint32(20) } : null;
  if (bytes[0] !== 0xff || bytes[1] !== 0xd8) return null;
  for (let at = 2; at + 9 < bytes.length; ) {
    if (bytes[at] !== 0xff) return null;
    const marker = bytes[at + 1];
    if (marker === 0xff) at += 1;
    else if (marker === 0xd8 || marker === 0x01 || (marker >= 0xd0 && marker <= 0xd7)) at += 2;
    else {
      const frame = marker >= 0xc0 && marker <= 0xcf && marker !== 0xc4 && marker !== 0xc8 && marker !== 0xcc;
      if (frame) return { height: view.getUint16(at + 5), width: view.getUint16(at + 7) };
      at += 2 + view.getUint16(at + 2);
    }
  }
  return null;
}
