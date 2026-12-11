// The picture an image item draws, read from data URLs a test makes by hand:
// a head of a few bytes apiece, saying only which shape the picture is.
import { expect, test } from "nsh/test";
import { coverIn, pictureSize } from "./picture";

/** A data URL of a picture whose head is `head`, as the resumes keep a photo. */
const pictureOf = (kind: "png" | "jpeg", head: number[]): string => `data:image/${kind};base64,${btoa(String.fromCharCode(...head))}`;

/** A PNG's head: its signature, its first chunk's length and type, then its width and its height. */
const pngHead = (width: number, height: number): number[] => [
  0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0, 0, 0, 13, 0x49, 0x48, 0x44, 0x52,
  (width >> 24) & 255, (width >> 16) & 255, (width >> 8) & 255, width & 255,
  (height >> 24) & 255, (height >> 16) & 255, (height >> 8) & 255, height & 255,
  8, 6, 0, 0, 0, 0, 0, 0, 0,
];

/** A JPEG's head: its start of image, then the frame marker that says its height and its width. */
const jpegHead = (width: number, height: number): number[] => [
  0xff, 0xd8, 0xff, 0xc0, 0, 17, 8,
  (height >> 8) & 255, height & 255,
  (width >> 8) & 255, width & 255,
  3, 1, 0x22, 0, 2, 0x11, 1, 3, 0x11, 1,
];

test("a picture fills its box with the centered piece its shorter side bounds, however the two shapes differ", () => {
  // A wide picture over a square box: the sides fall away evenly, the height fills the box.
  expect(coverIn(pictureOf("png", pngHead(8, 4)), 64, 64)).toEqual({ x: 2, y: 0, width: 4, height: 4 });
  // A tall one, as a JPEG says it: centered the other way.
  expect(coverIn(pictureOf("jpeg", jpegHead(4, 8)), 64, 64)).toEqual({ x: 0, y: 2, width: 4, height: 4 });
  // One of the box's own shape is taken whole.
  expect(coverIn(pictureOf("png", pngHead(8, 8)), 64, 64)).toEqual({ x: 0, y: 0, width: 8, height: 8 });
  // The box's shape leads: a wide box keeps the whole height, a tall one the whole width.
  expect(coverIn(pictureOf("png", pngHead(8, 4)), 64, 32)).toEqual({ x: 0, y: 0, width: 8, height: 4 });
  expect(coverIn(pictureOf("png", pngHead(8, 4)), 32, 64)).toEqual({ x: 3, y: 0, width: 2, height: 4 });
});

test("a picture whose head says nothing gives no piece, and the box is drawn as it was", () => {
  // The shape a picture's head gives: a card's box follows it, so the picture is not cut square.
  expect(pictureSize(pictureOf("png", pngHead(60, 80)))).toEqual({ width: 60, height: 80 });
  expect(pictureSize(pictureOf("jpeg", jpegHead(60, 80)))).toEqual({ width: 60, height: 80 });
  // A format the app does not size from its head — the reader of files keeps GIFs, WebPs and SVGs out of the resumes only by their mark.
  expect(coverIn("data:image/gif;base64,R0lGODlhAQABAAAAACw=", 64, 64)).toBeNull();
  // A head that stops short of the width, a URL that is no data URL, base64 that is none.
  expect(coverIn(pictureOf("png", pngHead(8, 4).slice(0, 20)), 64, 64)).toBeNull();
  expect(coverIn("data:image/png;base64,", 64, 64)).toBeNull();
  expect(coverIn("photo.jpg", 64, 64)).toBeNull();
  expect(coverIn("data:image/png;base64,!!!!", 64, 64)).toBeNull();
});
