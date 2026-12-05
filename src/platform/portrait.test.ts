// What becomes of a picture a file holds, as the photo a resume keeps it.
import { expect, test } from "nsh/test";
import { bytesOf, imageOf, pageWith } from "../testing/files";
import type { Picture } from "./office";
import { decodePng } from "./png";
import { photoFrom, portraitIn } from "./portrait";

/** The bytes a data URL of base64 carries. */
const carried = (url: string) => Uint8Array.from(atob(url.slice(url.indexOf(",") + 1)), (char) => char.charCodeAt(0));

test("a picture's pixels become a photo the size the picker keeps, its colours averaged and its transparency kept", async () => {
  // 640 by 480: one colour to each quarter, and the top left corner transparent.
  const rgba = new Uint8Array(640 * 480 * 4);
  for (let y = 0; y < 480; y++) {
    for (let x = 0; x < 640; x++) rgba.set([x < 320 ? 200 : 40, y < 240 ? 100 : 20, 160, x < 2 && y < 2 ? 0 : 255], (y * 640 + x) * 4);
  }
  const url = await photoFrom({ kind: "pixels", width: 640, height: 480, rgba });
  // A test run draws no canvas, so the photo is the pixels as a PNG, which reads back.
  expect(url?.startsWith("data:image/png;base64,")).toBe(true);
  if (!url) return;
  const back = decodePng(carried(url));
  // Each new pixel is the mean of the four it covers; the corner's were transparent, and so is it.
  expect([back.width, back.height]).toEqual([320, 240]);
  expect(Array.from(back.rgba.slice(0, 8))).toEqual([0, 0, 0, 0, 200, 100, 160, 255]);
  expect(Array.from(back.rgba.slice((150 * 320 + 200) * 4, (150 * 320 + 200) * 4 + 4))).toEqual([40, 20, 160, 255]);
  // A picture already the size kept is copied as it is.
  const small: Extract<Picture, { kind: "pixels" }> = { kind: "pixels", width: 2, height: 1, rgba: Uint8Array.of(10, 20, 30, 40, 50, 60, 70, 80) };
  const same = decodePng(carried((await photoFrom(small)) ?? ""));
  expect([same.width, same.height, Array.from(same.rgba)]).toEqual([2, 1, [10, 20, 30, 40, 50, 60, 70, 80]]);
});

test("a JPEG a file holds is kept as it is where it is small, and left out where it cannot be read or kept", async () => {
  // A JPEG's opening: its marker, then a frame's header, which says its size.
  const jpeg = (width: number, height: number, length: number) => {
    const bytes = new Uint8Array(length);
    bytes.set([0xff, 0xd8, 0xff, 0xc0, 0, 17, 8, height >> 8, height & 255, width >> 8, width & 255]);
    return bytes;
  };
  // A test run redraws nothing: a JPEG goes in as the file holds it.
  expect(await photoFrom({ kind: "jpeg", bytes: jpeg(400, 300, 1000) })).toMatch(/^data:image\/jpeg;base64,/);
  expect(await photoFrom({ kind: "jpeg", bytes: jpeg(5000, 4000, 300_000) })).toBeNull();
  // Bytes that say no size of themselves.
  expect(await photoFrom({ kind: "png", bytes: Uint8Array.of(1, 2, 3) })).toBeNull();
  expect(await photoFrom({ kind: "jpeg", bytes: new Uint8Array(0) })).toBeNull();
});

test("a file's photo is found for a PDF that shows a portrait, and for a file that shows none it is none", async () => {
  const pdf = pageWith(imageOf(5, 6, 8, (x, y) => [40 * x, 30 * y, 120]));
  expect(await portraitIn("Ada.pdf", pdf)).toMatch(/^data:image\//);
  // A file that is not read for a portrait, one that is not a PDF, and one with no page in it.
  expect(await portraitIn("Ada.txt", pdf)).toBeNull();
  expect(await portraitIn("broken.pdf", Uint8Array.of(1, 2, 3))).toBeNull();
  expect(await portraitIn("scan.pdf", bytesOf("%PDF-1.4\n1 0 obj\n<< /Type /Catalog >>\nendobj\n%%EOF"))).toBeNull();
});
