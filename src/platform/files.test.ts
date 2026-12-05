import { expect, test } from "nsh/test";
import { crc32, zipFiles } from "./zip";
import { readZip } from "./office";
import { uniqueFileName, uniqueFileNames } from "./files";
import type { MadeFile } from "./files";

const file = (name: string): MadeFile => ({ name, type: "", bytes: new Uint8Array() });

test("a file is never named as one already in the folder, and a set is numbered in step", () => {
  expect(uniqueFileName("Resume.pdf", ["Other.pdf"])).toBe("Resume.pdf");
  expect(uniqueFileName("Resume.pdf", ["Resume.pdf"])).toBe("Resume 2.pdf");
  expect(uniqueFileName("Resume.pdf", ["Resume.pdf", "Resume 2.pdf"])).toBe("Resume 3.pdf");
  expect(uniqueFileName("Resume", ["Resume"])).toBe("Resume 2");
  expect(uniqueFileName(".hidden", [".hidden"])).toBe(".hidden 2");
  const pages = [file("Resume-1.png"), file("Resume-2.png")];
  const names = (named: MadeFile[]) => named.map((entry) => entry.name);
  expect(names(uniqueFileNames(pages, ["Resume-1.png", "Resume-2.png", "Resume-3.png"]))).toEqual(["Resume-1 2.png", "Resume-2 2.png"]);
  // The pages before them are left as they are, and each set keeps its own number on every page.
  expect(names(uniqueFileNames(pages, ["Resume-1 2.png", "Resume-2.png"]))).toEqual(["Resume-1 3.png", "Resume-2 3.png"]);
  expect(names(uniqueFileNames(pages, []))).toEqual(["Resume-1.png", "Resume-2.png"]);
});

test("an archive of pages opens again with the same names and bytes, and carries the sum a reader checks", () => {
  const pages: MadeFile[] = [
    { name: "简历-1.png", type: "image/png", bytes: new TextEncoder().encode("first page") },
    { name: "简历-2.png", type: "image/png", bytes: new TextEncoder().encode("second page") },
  ];
  const zip = zipFiles(pages, "简历.zip");
  const back = readZip(zip.bytes);
  expect([...back.keys()]).toEqual(["简历-1.png", "简历-2.png"]);
  expect(new TextDecoder().decode(back.get("简历-1.png"))).toBe("first page");
  // The sum of the digits 1 to 9, as every CRC-32 gives it.
  expect(crc32(new TextEncoder().encode("123456789"))).toBe(0xcbf43926);
  expect(new DataView(zip.bytes.buffer, zip.bytes.byteOffset).getUint32(14, true)).toBe(crc32(pages[0].bytes));
});
