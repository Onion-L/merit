import { expect, test } from "nsh/test";
import { coverIn, pictureSize } from "./picture";

const pictureOf = (kind: "png" | "jpeg", head: number[]): string => `data:image/${kind};base64,${btoa(String.fromCharCode(...head))}`;

const pngHead = (width: number, height: number): number[] => [
  0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0, 0, 0, 13, 0x49, 0x48, 0x44, 0x52,
  (width >> 24) & 255, (width >> 16) & 255, (width >> 8) & 255, width & 255,
  (height >> 24) & 255, (height >> 16) & 255, (height >> 8) & 255, height & 255,
  8, 6, 0, 0, 0, 0, 0, 0, 0,
];

const jpegHead = (width: number, height: number): number[] => [
  0xff, 0xd8, 0xff, 0xc0, 0, 17, 8,
  (height >> 8) & 255, height & 255,
  (width >> 8) & 255, width & 255,
  3, 1, 0x22, 0, 2, 0x11, 1, 3, 0x11, 1,
];

test("a picture fills its box with the centered piece its shorter side bounds, however the two shapes differ", () => {
  expect(coverIn(pictureOf("png", pngHead(8, 4)), 64, 64)).toEqual({ x: 2, y: 0, width: 4, height: 4 });
  expect(coverIn(pictureOf("jpeg", jpegHead(4, 8)), 64, 64)).toEqual({ x: 0, y: 2, width: 4, height: 4 });
  expect(coverIn(pictureOf("png", pngHead(8, 8)), 64, 64)).toEqual({ x: 0, y: 0, width: 8, height: 8 });
  expect(coverIn(pictureOf("png", pngHead(8, 4)), 64, 32)).toEqual({ x: 0, y: 0, width: 8, height: 4 });
  expect(coverIn(pictureOf("png", pngHead(8, 4)), 32, 64)).toEqual({ x: 3, y: 0, width: 2, height: 4 });
});

test("a picture whose head says nothing gives no piece, and the box is drawn as it was", () => {
  expect(pictureSize(pictureOf("png", pngHead(60, 80)))).toEqual({ width: 60, height: 80 });
  expect(pictureSize(pictureOf("jpeg", jpegHead(60, 80)))).toEqual({ width: 60, height: 80 });
  expect(coverIn("data:image/gif;base64,R0lGODlhAQABAAAAACw=", 64, 64)).toBeNull();
  expect(coverIn(pictureOf("png", pngHead(8, 4).slice(0, 20)), 64, 64)).toBeNull();
  expect(coverIn("data:image/png;base64,", 64, 64)).toBeNull();
  expect(coverIn("photo.jpg", 64, 64)).toBeNull();
  expect(coverIn("data:image/png;base64,!!!!", 64, 64)).toBeNull();
});
