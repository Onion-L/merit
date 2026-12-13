import { expect, test } from "nsh/test";
import { deflateSync } from "zlib";
import { DataError } from "../domain/backup";
import { templateIds } from "../domain/resume";
import { createSampleResume } from "../domain/sample";
import { textOf } from "../domain/rich";
import { installTranslations } from "../i18n";
import { layoutResume } from "../layout/compose";
import { Measurer } from "../layout/measure";
import { bytesOf, deflated, imageOf, pageWith, pdfOf } from "../testing/files";
import { docxToMarkdown, meritInPdf, pdfEnvelopeOf, pdfToMarkdown, pictureInDocx, pictureInPdf } from "./office";
import { importBytes } from "./importer";
import { exportPdf } from "./pdf";
import { zipFiles } from "./zip";

installTranslations();

/** A text's words, whatever lines the page broke them into. */
const words = (text: Parameters<typeof textOf>[0]) => textOf(text).replace(/\s+/g, " ").trim();

/** A composite font that writes "Hello" in five codes, and its way back to characters. */
const HELLO = "<00010002000300040005> Tj";
const TO_UNICODE = "/CIDInit /ProcSet findresource begin 12 dict begin begincmap /CMapName /X def 1 begincodespacerange <0000> <FFFF> endcodespacerange 5 beginbfchar <0001> <0048> <0002> <0065> <0003> <006C> <0004> <006C> <0005> <006F> endbfchar endcmap CMapName currentdict /CMap defineresource pop end end";
const HELLO_FONT = "<< /Type /Font /Subtype /Type0 /BaseFont /AAAAAA+Inter /Encoding /Identity-H /ToUnicode 7 0 R >>";

test("a PDF whose objects are packed in an object stream is still read", () => {
  // Everything but the streams sits inside object 8, as a PDF 1.5 or later writes it.
  const packed = [
    { number: 1, body: "<< /Type /Catalog /Pages 2 0 R >>" },
    { number: 2, body: "<< /Type /Pages /Kids [3 0 R] /Count 1 >>" },
    { number: 3, body: "<< /Type /Page /Parent 2 0 R /MediaBox [0 0 595 842] /Contents 4 0 R /Resources 5 0 R >>" },
    { number: 5, body: "<< /Font << /F1 6 0 R >> >>" },
    { number: 6, body: HELLO_FONT },
  ];
  let offset = 0;
  const pairs = packed.map((object) => {
    const pair = `${object.number} ${offset}`;
    offset += object.body.length + 1;
    return pair;
  });
  const header = `${pairs.join(" ")} `;
  const objects = `${header}${packed.map((object) => `${object.body}\n`).join("")}`;
  const packedStream = deflated(objects);
  const content = deflated(`BT /F1 12 Tf 72 700 Td ${HELLO} ET`);
  const cmap = deflated(TO_UNICODE);
  const file = pdfOf([
    { number: 4, dict: `<< /Length ${content.length} /Filter /FlateDecode >>`, stream: content },
    { number: 7, dict: `<< /Length ${cmap.length} /Filter /FlateDecode >>`, stream: cmap },
    { number: 8, dict: `<< /Type /ObjStm /N ${packed.length} /First ${header.length} /Length ${packedStream.length} /Filter /FlateDecode >>`, stream: packedStream },
  ]);
  expect(pdfToMarkdown(file)).toContain("Hello");
});

test("a PDF that draws its text in a form is still read", () => {
  // The page draws one form, and the form's text uses the page's font.
  const content = deflated("q 1 0 0 1 0 0 cm /Fm1 Do Q");
  const form = deflated(`BT /F1 12 Tf 72 700 Td ${HELLO} ET`);
  const cmap = deflated(TO_UNICODE);
  const file = pdfOf([
    { number: 1, dict: "<< /Type /Catalog /Pages 2 0 R >>" },
    { number: 2, dict: "<< /Type /Pages /Kids [3 0 R] /Count 1 >>" },
    { number: 3, dict: "<< /Type /Page /Parent 2 0 R /MediaBox [0 0 595 842] /Contents 4 0 R /Resources 5 0 R >>" },
    { number: 4, dict: `<< /Length ${content.length} /Filter /FlateDecode >>`, stream: content },
    { number: 5, dict: "<< /Font << /F1 6 0 R >> /XObject << /Fm1 9 0 R >> >>" },
    { number: 6, dict: HELLO_FONT },
    { number: 7, dict: `<< /Length ${cmap.length} /Filter /FlateDecode >>`, stream: cmap },
    { number: 9, dict: `<< /Type /XObject /Subtype /Form /BBox [0 0 595 842] /Length ${form.length} /Filter /FlateDecode >>`, stream: form },
  ]);
  expect(pdfToMarkdown(file)).toContain("Hello");
});

test("a PDF that wraps its dictionaries and places each glyph along the line is read as lines", () => {
  // A browser's PDF: the font dictionary is written across lines, and each glyph is moved along the line with `Td`.
  const content = deflated("BT /F1 12 Tf 72 700 Td <0001> Tj 9 0 Td <0002> Tj 7 0 Td <0003> Tj 5 0 Td <0004> Tj 5 0 Td <0005> Tj ET");
  const cmap = deflated(TO_UNICODE);
  const file = pdfOf([
    { number: 1, dict: "<< /Type /Catalog /Pages 2 0 R >>" },
    { number: 2, dict: "<< /Type /Pages /Kids [3 0 R] /Count 1 >>" },
    { number: 3, dict: "<< /Type /Page /Parent 2 0 R /MediaBox [0 0 595 842] /Contents 4 0 R /Resources 5 0 R >>" },
    { number: 4, dict: `<< /Length ${content.length} /Filter /FlateDecode >>`, stream: content },
    { number: 5, dict: "<< /Font <<\n  /F1 6 0 R\n>> >>" },
    { number: 6, dict: HELLO_FONT },
    { number: 7, dict: `<< /Length ${cmap.length} /Filter /FlateDecode >>`, stream: cmap },
  ]);
  const markdown = pdfToMarkdown(file);
  // The five glyphs of one line are one word on one line, not five lines.
  expect(markdown.split("\n").some((line) => line.replace(/^#+\s*/, "").trim() === "Hello")).toBe(true);
});

test("runs drawn apart on one line come back as its parts, by the room the last one's glyphs left", () => {
  // A word at the left with a run touching it, then a run far to the right; then a line of two touching runs; then two with a word's
  // room between them. The font says how wide its glyphs are — H 722, e 556, l 222, o 556, each a thousandth of an em — in the three
  // ways `/W` writes them.
  const content = deflated("BT /F1 12 Tf 1 0 0 -1 72 700 Tm <0001> Tj 8.664 0 Td <0002> Tj ET BT /F1 12 Tf 1 0 0 -1 400 700 Tm <0003> Tj ET BT /F1 12 Tf 1 0 0 -1 72 730 Tm <0004> Tj 2.664 0 Td <0005> Tj ET BT /F1 12 Tf 1 0 0 -1 72 760 Tm <0001> Tj 14.664 0 Td <0002> Tj ET");
  const cmap = deflated(TO_UNICODE);
  const file = pdfOf([
    { number: 1, dict: "<< /Type /Catalog /Pages 2 0 R >>" },
    { number: 2, dict: "<< /Type /Pages /Kids [3 0 R] /Count 1 >>" },
    { number: 3, dict: "<< /Type /Page /Parent 2 0 R /MediaBox [0 0 595 842] /Contents 4 0 R /Resources 5 0 R >>" },
    { number: 4, dict: `<< /Length ${content.length} /Filter /FlateDecode >>`, stream: content },
    { number: 5, dict: "<< /Font << /F1 6 0 R >> >>" },
    { number: 6, dict: HELLO_FONT },
    { number: 7, dict: `<< /Length ${cmap.length} /Filter /FlateDecode >>`, stream: cmap },
    { number: 8, dict: "<< /Type /Font /Subtype /CIDFontType2 /BaseFont /AAAAAA+Inter /DW 1000 /W [1 [722] 2 [556] 3 4 222 5 556] >>" },
  ]);
  // Two runs that touch are one word, and two with a word's room between them are two; the run far to the right is another part of its line.
  expect(pdfToMarkdown(file)).toBe("# He · l\nlo\nH e\n");
});

test("a line is read in the size and weight of its first run, not of the run that follows it", () => {
  // The name, a point in the body's size and weight, then a heading in a larger bold face.
  const content = deflated("BT /F1 22 Tf 1 0 0 -1 72 700 Tm <0001> Tj ET BT /F1 12 Tf 1 0 0 -1 72 720 Tm <0004> Tj <0005> Tj ET BT /F2 14 Tf 1 0 0 -1 72 740 Tm <0001> Tj <0003> Tj ET");
  const cmap = deflated(TO_UNICODE);
  const file = pdfOf([
    { number: 1, dict: "<< /Type /Catalog /Pages 2 0 R >>" },
    { number: 2, dict: "<< /Type /Pages /Kids [3 0 R] /Count 1 >>" },
    { number: 3, dict: "<< /Type /Page /Parent 2 0 R /MediaBox [0 0 595 842] /Contents 4 0 R /Resources 5 0 R >>" },
    { number: 4, dict: `<< /Length ${content.length} /Filter /FlateDecode >>`, stream: content },
    { number: 5, dict: "<< /Font << /F1 6 0 R /F2 8 0 R >> >>" },
    { number: 6, dict: HELLO_FONT },
    { number: 7, dict: `<< /Length ${cmap.length} /Filter /FlateDecode >>`, stream: cmap },
    { number: 8, dict: HELLO_FONT.replace("AAAAAA+Inter", "AAAAAA+Inter-Bold") },
  ]);
  // The point stays a point: the bold run that opens the next line does not make it a heading.
  expect(pdfToMarkdown(file)).toBe("# H\nlo\n### Hl\n");
});

test("a line the page wrapped is read on with the line under it, and a word set a letter at a time is a word", () => {
  // A page whose text runs from 48, in a font whose every glyph is half an em: a line of 99 characters at 10 points ends at 543.
  const font = `<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica /FirstChar 32 /Widths [${new Array(96).fill(500).join(" ")}] >>`;
  // A line of 99 characters that ends as `tail` ends, padded with a word that is no date and no mark.
  const packed = (head: string, tail = "") => `${head}${" lo".repeat(60)}`.slice(0, 99 - tail.length).replace(/\s*l?$/, (rest) => "x".repeat(rest.length)) + tail;
  const at = (size: number, x: number, y: number, shown: string) => `BT /F1 ${size} Tf 1 0 0 1 ${x} ${y} Tm ${shown} ET\n`;
  const content = deflated(
    at(20, 48, 790, "(Sam Taylor) Tj") +
      at(10, 48, 775, "(S) Tj 7.5 0 Td (u) Tj 7.5 0 Td (m) Tj 7.5 0 Td (m) Tj 7.5 0 Td (a) Tj 7.5 0 Td (r) Tj 7.5 0 Td (y) Tj") +
      at(10, 48, 760, `(${packed("Product engineer with five years of experience building web tools")}) Tj`) +
      at(10, 48, 750, "(using. I care about small details.) Tj") +
      at(10, 48, 735, `(${packed("- Cut first-load time from 3.2s to 1.1s")}) Tj`) +
      at(10, 58, 725, "(with code splitting and edge caching.) Tj") +
      at(10, 48, 710, `(${packed("- Mentor three engineers and keep the team design system", " shape.")}) Tj`) +
      // The last two marks are a dash and a bullet as a font that is not embedded writes them, in the Windows way.
      at(10, 48, 700, "<96> Tj ( Introduced end-to-end tests) Tj") +
      at(10, 48, 690, "<95> Tj ( Shipped the dashboards.) Tj"),
  );
  const file = pdfOf([
    { number: 1, dict: "<< /Type /Catalog /Pages 2 0 R >>" },
    { number: 2, dict: "<< /Type /Pages /Kids [3 0 R] /Count 1 >>" },
    { number: 3, dict: "<< /Type /Page /Parent 2 0 R /MediaBox [0 0 595 842] /Contents 4 0 R /Resources << /Font << /F1 5 0 R >> >> >>" },
    { number: 4, dict: `<< /Length ${content.length} /Filter /FlateDecode >>`, stream: content },
    { number: 5, dict: font },
  ]);
  // A paragraph and a point that the page wrapped are one line each; a point that ran to the edge and ended its sentence is not
  // lengthened by what follows; whatever mark a point carries, and however a heading's letters are spaced, they read as themselves.
  expect(pdfToMarkdown(file)).toBe(
    [
      "# Sam Taylor",
      "## Summary",
      `${packed("Product engineer with five years of experience building web tools")} using. I care about small details.`,
      `- ${packed("- Cut first-load time from 3.2s to 1.1s").slice(2)} with code splitting and edge caching.`,
      `- ${packed("- Mentor three engineers and keep the team design system", " shape.").slice(2)}`,
      "- Introduced end-to-end tests",
      "- Shipped the dashboards.",
      "",
    ].join("\n"),
  );
});

test("the PDF the app writes reads back as the resume it was written from", async () => {
  const measurer = new Measurer();
  for (const template of templateIds) {
    const resume = createSampleResume();
    resume.template = template;
    // A portrait needs a canvas to draw it, which a headless run does not have.
    resume.basics.avatar = "";
    const { document } = layoutResume(resume, measurer);
    const file = await exportPdf(document.pages, measurer, resume.name, pdfEnvelopeOf(resume));
    const back = importBytes("resume.pdf", file);
    // What the pages cannot say of the resume — its template and its style — the file says beside them (D32).
    expect(back.template).toBe(template);
    expect(back.style).toEqual(resume.style);
    for (const module of ["work", "education", "projects", "certificates", "languages"] as const) {
      const fields = ({ id, ...rest }: { id: string }) => rest;
      expect(back?.[module].map(fields)).toEqual(resume[module].map(fields));
    }
    // Skills is one text: the page breaks its lines where its column must, and the words come back whole.
    expect(words(back?.skills ?? [])).toBe(words(resume.skills));
    // What a reading keeps of a photo is nothing; the rest of the header comes as it was.
    const { avatar, ...basics } = resume.basics;
    void avatar;
    expect(back.basics).toEqual({ ...basics, avatar: null });
    expect(back.summary).toEqual(resume.summary);
  }
});

test("the envelope carries the sections' order, the hiding and the photo's switch back, and says nothing where it is not the app's", async () => {
  const measurer = new Measurer();
  const resume = createSampleResume();
  resume.template = "twocolumn";
  // A portrait needs a canvas to draw it, which a headless run does not have.
  resume.basics.avatar = "";
  resume.basics.showAvatar = false;
  resume.sectionOrder = ["skills", "work", "summary", "education", "projects", "certificates", "languages"];
  resume.hidden = ["languages"];
  const { document } = layoutResume(resume, measurer);
  const file = await exportPdf(document.pages, measurer, resume.name, pdfEnvelopeOf(resume));
  expect(meritInPdf(file)).not.toBeNull();
  const back = importBytes("resume.pdf", file);
  expect(back.template).toBe("twocolumn");
  expect(back.sectionOrder).toEqual(resume.sectionOrder);
  expect(back.hidden).toEqual(["languages"]);
  expect(back.basics.showAvatar).toBe(false);
  // What the hiding kept off the page is in no words: the module comes back empty, and stays hidden.
  expect(back.languages).toEqual([]);
  for (const module of ["work", "education", "projects", "certificates"] as const) {
    const fields = ({ id, ...rest }: { id: string }) => rest;
    expect(back[module].map(fields)).toEqual(resume[module].map(fields));
  }
  expect(words(back.skills)).toBe(words(resume.skills));
  // A file that is not a PDF says nothing; nor one whose envelope is not the app's.
  expect(meritInPdf(new Uint8Array([0, 1, 2, 3]))).toBeNull();
  const stranger = (object: unknown) => JSON.stringify(object).split("").map((char) => char.charCodeAt(0).toString(16).padStart(2, "0")).join("");
  expect(
    meritInPdf(pdfOf([{ number: 1, dict: `<< /Producer (merit) /Merit <${stranger({ format: "someone-else", version: 1 })}> >>` }])),
  ).toBeNull();
  // An envelope that cannot be read as its JSON says nothing either: the bytes of `\{`.
  expect(meritInPdf(pdfOf([{ number: 1, dict: "/Producer (merit) /Merit <5c7b> >>" }]))).toBeNull();
});

test("the portrait of a PDF is the largest nearly square picture at the head of its first page", () => {
  // A page with a picture for its whole background, an icon, a band, a code of two colours and a turned picture — and the portrait,
  // drawn through a form that has a matrix and resources of its own. A second page shows a picture bigger than any of them.
  const face = (x: number, y: number) => [40 * x, 30 * y, 120];
  const code = (x: number, y: number) => ((x + y) % 2 ? [0, 0, 0] : [255, 255, 255]);
  const content = deflated("q 595 0 0 842 0 0 cm /Back Do Q q 12 0 0 12 500 800 cm /Icon Do Q q 300 0 0 30 48 780 cm /Band Do Q q 90 0 0 90 460 720 cm /Code Do Q q 0 60 -80 0 480 640 cm /Side Do Q q 1 0 0 1 0 20 cm /Card Do Q");
  const form = deflated("q 60 0 0 80 0 0 cm /Face Do Q");
  const later = deflated("q 200 0 0 240 48 560 cm /Huge Do Q");
  const picture = pictureInPdf(
    pdfOf([
      { number: 1, dict: "<< /Type /Catalog /Pages 2 0 R >>" },
      // The first page is the first in the tree, whatever number its object has.
      { number: 2, dict: "<< /Type /Pages /Count 2 /Kids [20 0 R 13 0 R] >>" },
      { number: 4, dict: `<< /Length ${content.length} /Filter /FlateDecode >>`, stream: content },
      imageOf(5, 8, 10, face),
      imageOf(6, 2, 2, () => [200, 0, 0]),
      imageOf(7, 4, 1, () => [0, 200, 0]),
      imageOf(8, 3, 3, code),
      {
        number: 9,
        dict: `<< /Type /XObject /Subtype /Form /BBox [0 0 60 80] /Matrix [1 0 0 1 48 700] /Resources << /XObject << /Face 12 0 R >> >> /Length ${form.length} /Filter /FlateDecode >>`,
        stream: form,
      },
      { number: 10, dict: "<< /XObject << /Back 5 0 R /Icon 6 0 R /Band 7 0 R /Code 8 0 R /Card 9 0 R /Side 11 0 R >> >>" },
      imageOf(11, 2, 2, () => [0, 0, 200]),
      imageOf(12, 6, 8, face),
      { number: 13, dict: "<< /Type /Page /Parent 2 0 R /MediaBox [0 0 595 842] /Contents 14 0 R /Resources << /XObject << /Huge 15 0 R >> >> >>" },
      { number: 14, dict: `<< /Length ${later.length} /Filter /FlateDecode >>`, stream: later },
      imageOf(15, 20, 24, () => [250, 250, 250]),
      { number: 20, dict: "<< /Type /Page /Parent 2 0 R /MediaBox [0 0 595 842] /Contents 4 0 R /Resources 10 0 R >>" },
    ]),
  );
  // The portrait's own pixels.
  expect(picture?.kind).toBe("pixels");
  if (picture?.kind !== "pixels") return;
  expect([picture.width, picture.height]).toEqual([6, 8]);
  expect(Array.from(picture.rgba.slice(0, 4))).toEqual([0, 0, 120, 255]);
  expect(Array.from(picture.rgba.slice((7 * 6 + 5) * 4, (7 * 6 + 5) * 4 + 4))).toEqual([200, 210, 120, 255]);
  // A file that is no PDF, and one with nothing shown as a portrait, give none.
  expect(pictureInPdf(bytesOf("not a PDF"))).toBeNull();
  expect(pictureInPdf(pageWith({ number: 5, dict: "<< /Type /XObject /Subtype /Image /Width 4 /Height 3 /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /JPXDecode /Length 3 >>", stream: Uint8Array.of(1, 2, 3) }))).toBeNull();
});

test("a picture's rows are read back from the ways a PDF predicts them, with its colours and its transparency", () => {
  /** What the portrait of a page comes back as: its pixels, four bytes each; null where nothing could be read. */
  const read = (picture: { number: number; dict: string; stream?: Uint8Array }, others: { number: number; dict: string; stream?: Uint8Array }[] = []) => {
    const found = pictureInPdf(pageWith(picture, others));
    return found?.kind === "pixels" ? Array.from(found.rgba) : null;
  };
  /** A row of a picture's pixels, three bytes each, as it comes back: four bytes each, opaque. */
  const opaque = (row: number[]) => row.flatMap((value, at) => (at % 3 === 2 ? [value, 255] : [value]));
  // Four pixels a row and three rows — red, gold, green, blue — each row behind PNG's "up" filter: the row's difference from the one above.
  const row = [255, 0, 0, 255, 215, 0, 0, 128, 0, 0, 0, 255];
  const up = new Uint8Array(39);
  up[0] = 2;
  up.set(row, 1);
  for (let line = 1; line < 3; line++) up[line * 13] = 2;
  const upData = new Uint8Array(deflateSync(up));
  expect(read({ number: 5, dict: `<< /Type /XObject /Subtype /Image /Width 4 /Height 3 /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /FlateDecode /DecodeParms << /Predictor 12 /Colors 3 /Columns 4 >> /Length ${upData.length} >>`, stream: upData })).toEqual([...opaque(row), ...opaque(row), ...opaque(row)]);
  // Two pixels a row, two rows, three components of four bits, each sample behind the TIFF way: its difference from the one before it.
  const tiff = deflated(Uint8Array.of(0x11, 0x11, 0x01, 0x12, 0x21, 0x01));
  expect(
    read({ number: 5, dict: `<< /Type /XObject /Subtype /Image /Width 2 /Height 2 /ColorSpace /DeviceRGB /BitsPerComponent 4 /Length ${tiff.length} /Filter /FlateDecode /DecodeParms << /Predictor 2 /Colors 3 /BitsPerComponent 4 /Columns 2 >> >>`, stream: tiff }),
  ).toEqual([17, 17, 17, 255, 34, 17, 34, 255, 17, 34, 34, 255, 34, 34, 51, 255]);
  // Shades of gray turned around by `/Decode`.
  expect(read({ number: 5, dict: "<< /Type /XObject /Subtype /Image /Width 3 /Height 1 /ColorSpace /DeviceGray /BitsPerComponent 8 /Decode [1 0] /Length 3 >>", stream: Uint8Array.of(0, 128, 255) })).toEqual([255, 255, 255, 255, 127, 127, 127, 255, 0, 0, 0, 255]);
  // An index into a table of colours.
  expect(
    read({ number: 5, dict: "<< /Type /XObject /Subtype /Image /Width 6 /Height 1 /ColorSpace [/Indexed /DeviceRGB 2 <FF000000FF000000FF>] /BitsPerComponent 8 /Length 6 >>", stream: Uint8Array.of(0, 1, 2, 2, 1, 0) }),
  ).toEqual([255, 0, 0, 255, 0, 255, 0, 255, 0, 0, 255, 255, 0, 0, 255, 255, 0, 255, 0, 255, 255, 0, 0, 255]);
  // Transparency: a mask of its own, two pixels wide for a picture four wide, is stretched to it.
  const mask = { number: 7, dict: "<< /Type /XObject /Subtype /Image /Width 2 /Height 1 /ColorSpace /DeviceGray /BitsPerComponent 8 /Length 2 >>", stream: Uint8Array.of(255, 0) };
  const colours = imageOf(5, 4, 1, (x) => [[255, 0, 0], [0, 255, 0], [0, 0, 255], [255, 255, 0]][x], "/SMask 7 0 R ");
  expect(read(colours, [mask])).toEqual([255, 0, 0, 255, 0, 255, 0, 255, 0, 0, 255, 0, 255, 255, 0, 0]);
  // A JPEG the file keeps whole is kept whole.
  const jpeg = Uint8Array.of(0xff, 0xd8, 0xff, 0xe0, 0, 16, 74, 70, 73, 70, 0, 1, 1, 0, 0, 1, 0, 1, 0, 0, 0xff, 0xd9);
  const kept = pictureInPdf(pageWith({ number: 5, dict: `<< /Type /XObject /Subtype /Image /Width 4 /Height 3 /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length ${jpeg.length} >>`, stream: jpeg }));
  expect(kept?.kind).toBe("jpeg");
  if (kept?.kind === "jpeg") expect(Array.from(kept.bytes)).toEqual(Array.from(jpeg));
});

test("a Word file's paragraphs come out as the Markdown a resume is read from", () => {
  // A document as Word writes it: a title, headings, a bulleted list, a table, and plain paragraphs.
  const document = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<w:document xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main">
<w:body>
<w:p><w:pPr><w:pStyle w:val="Title"/></w:pPr><w:r><w:t>Grace Hopper</w:t></w:r></w:p>
<w:p><w:r><w:t>glc@example.com | +1 202 555 0100 · New York</w:t></w:r></w:p>
<w:p><w:pPr><w:pStyle w:val="Heading1"/></w:pPr><w:r><w:t>Experience</w:t></w:r></w:p>
<w:p><w:r><w:rPr><w:b/></w:rPr><w:t>US Navy</w:t></w:r><w:r><w:t> — Rear Admiral</w:t></w:r></w:p>
<w:p><w:pPr><w:numPr><w:numId w:val="1"/></w:numPr></w:pPr><w:r><w:t>Wrote the first compiler.</w:t></w:r></w:p>
<w:p><w:pPr><w:numPr><w:numId w:val="1"/></w:numPr></w:pPr><w:r><w:t>Coined “debugging”.</w:t></w:r></w:p>
<w:p><w:pPr><w:pStyle w:val="Heading1"/></w:pPr><w:r><w:t>Skills</w:t></w:r></w:p>
<w:tbl><w:tr><w:tc><w:p><w:r><w:t>COBOL</w:t></w:r></w:p></w:tc><w:tc><w:p><w:r><w:t>Expert</w:t></w:r></w:p></w:tc></w:tr></w:tbl>
</w:body>
</w:document>`;
  const file = zipFiles(
    [
      { name: "[Content_Types].xml", type: "application/xml", bytes: new TextEncoder().encode("<Types/>") },
      { name: "word/document.xml", type: "application/xml", bytes: new TextEncoder().encode(document) },
    ],
    "grace.docx",
  );
  const markdown = docxToMarkdown(file.bytes);
  expect(markdown).toContain("# Grace Hopper");
  expect(markdown).toContain("## Experience");
  expect(markdown).toContain("### US Navy");
  expect(markdown).toContain("- Wrote the first compiler.");
  expect(markdown).toContain("- Coined “debugging”.");
  expect(markdown).toContain("## Skills");
  expect(markdown).toContain("COBOL · Expert");
  // Entities and tabs survive.
  const withMarks = `<?xml version="1.0"?><w:document xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main"><w:body>
<w:p><w:r><w:t>R &amp; D · caf&#233;	second</w:t></w:r></w:p>
</w:body></w:document>`;
  const again = docxToMarkdown(zipFiles([{ name: "word/document.xml", type: "application/xml", bytes: new TextEncoder().encode(withMarks) }], "x.docx").bytes);
  expect(again).toContain("R & D · café second");
});

test("a Word file's numbered list comes out under numbers, and its bulleted list under marks: the file's numbering says which is which", () => {
  const wrap = (body: string, numId: string) => `<w:p><w:pPr><w:numPr><w:ilvl w:val="0"/><w:numId w:val="${numId}"/></w:numPr></w:pPr><w:r><w:t>${body}</w:t></w:r></w:p>`;
  const document = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<w:document xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main"><w:body>
${wrap("First", "1")}
${wrap("Second", "1")}
${wrap("A point", "2")}
</w:body></w:document>`;
  const numbering = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<w:numbering xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main">
<w:abstractNum w:abstractNumId="0"><w:lvl w:ilvl="0"><w:numFmt w:val="decimal"/></w:lvl></w:abstractNum>
<w:abstractNum w:abstractNumId="1"><w:lvl w:ilvl="0"><w:numFmt w:val="bullet"/></w:lvl></w:abstractNum>
<w:num w:numId="1"><w:abstractNumId w:val="0"/></w:num>
<w:num w:numId="2"><w:abstractNumId w:val="1"/></w:num>
</w:numbering>`;
  const file = zipFiles(
    [
      { name: "word/document.xml", type: "application/xml", bytes: new TextEncoder().encode(document) },
      { name: "word/numbering.xml", type: "application/xml", bytes: new TextEncoder().encode(numbering) },
    ],
    "numbered.docx",
  );
  const markdown = docxToMarkdown(file.bytes);
  expect(markdown).toContain("1. First");
  expect(markdown).toContain("1. Second");
  expect(markdown).toContain("- A point");
});

test("a file that is not a Word file says so", () => {
  expect(() => docxToMarkdown(new TextEncoder().encode("plain text"))).toThrow();
  expect(() => docxToMarkdown(new TextEncoder().encode("PK\u0003\u0004 not a zip"))).toThrow();
});

test("the portrait of a Word file is the first picture in its document that is the size a portrait is printed in", () => {
  // A document with an icon and a banner before its portrait, and one more picture after; each is found through the document's relationships.
  const drawing = (id: string, across: number, down: number) => `<w:drawing><wp:inline><wp:extent cx="${across}" cy="${down}"/><a:graphic><a:blip r:embed="${id}"/></a:graphic></wp:inline></w:drawing>`;
  // Sizes in the document's units, 12,700 to a point: 12 points, 432 by 36, 120 by 150, and 120 by 150 again.
  const document = `<w:document xmlns:w="w" xmlns:wp="wp" xmlns:a="a" xmlns:r="r"><w:body><w:p><w:r>${drawing("rId9", 152400, 152400)}${drawing("rId10", 5486400, 457200)}</w:r></w:p><w:p><w:r><w:t>Grace Hopper</w:t></w:r></w:p><w:p><w:r>${drawing("rId11", 1524000, 1905000)}${drawing("rId12", 1524000, 1905000)}</w:r></w:p></w:body></w:document>`;
  const relationships =
    '<?xml version="1.0"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId9" Type="image" Target="media/icon.png"/><Relationship Id="rId10" Type="image" Target="media/banner.png"/><Relationship Id="rId11" Type="image" Target="media/grace.jpg"/><Relationship Id="rId12" Type="image" Target="/word/media/late.png"/></Relationships>';
  const part = (name: string, type: string, text: string) => ({ name, type, bytes: bytesOf(text) });
  const photo = "the photo's bytes, as the file holds them";
  const file = zipFiles(
    [part("word/document.xml", "application/xml", document), part("word/_rels/document.xml.rels", "application/xml", relationships), part("word/media/grace.jpg", "image/jpeg", photo)],
    "grace.docx",
  );
  const picture = pictureInDocx(file.bytes);
  expect(picture?.kind).toBe("jpeg");
  if (picture?.kind === "jpeg") expect(new TextDecoder().decode(picture.bytes)).toBe(photo);
  // A document with no picture has none to give, and a file that is no Word file neither.
  expect(pictureInDocx(zipFiles([part("word/document.xml", "application/xml", document.replace(/<w:drawing>[\s\S]*?<\/w:drawing>/g, ""))], "x.docx").bytes)).toBeNull();
  expect(pictureInDocx(bytesOf("not a zip"))).toBeNull();
});

/** A stream far larger than any a resume holds, in a few dozen kilobytes: made to exhaust a reader's memory. */
const bomb = new Uint8Array(deflateSync(new Uint8Array(34 * 1024 * 1024)));

/** A ZIP holding one deflated entry, written straight through: the reader does not check the entry's sum. */
function zipped(name: string, data: Uint8Array): Uint8Array {
  const nameBytes = bytesOf(name);
  const local = new Uint8Array(30 + nameBytes.length);
  const head = new DataView(local.buffer);
  head.setUint32(0, 0x04034b50, true);
  head.setUint16(8, 8, true);
  head.setUint32(18, data.length, true);
  head.setUint16(26, nameBytes.length, true);
  local.set(nameBytes, 30);
  const center = new Uint8Array(46 + nameBytes.length);
  const entry = new DataView(center.buffer);
  entry.setUint32(0, 0x02014b50, true);
  entry.setUint16(10, 8, true);
  entry.setUint32(20, data.length, true);
  entry.setUint16(28, nameBytes.length, true);
  center.set(nameBytes, 46);
  const end = new Uint8Array(22);
  const tail = new DataView(end.buffer);
  tail.setUint32(0, 0x06054b50, true);
  tail.setUint16(8, 1, true);
  tail.setUint16(10, 1, true);
  tail.setUint32(12, center.length, true);
  tail.setUint32(16, local.length + data.length, true);
  const out = new Uint8Array(local.length + data.length + center.length + end.length);
  out.set(local);
  out.set(data, local.length);
  out.set(center, local.length + data.length);
  out.set(end, local.length + data.length + center.length);
  return out;
}

test("a compressed stream is not opened out beyond what a resume needs: a Word file made that way is refused, a PDF keeps its other text", () => {
  const packed = zipped("word/document.xml", bomb);
  expect(packed.length).toBeLessThan(100_000);
  expect(() => docxToMarkdown(packed)).toThrow(DataError);
  const font = { number: 5, dict: "<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>" };
  const page = (contents: number, number: number) => ({ number, dict: `<< /Type /Page /Contents ${contents} 0 R /Resources << /Font << /F1 5 0 R >> >>` });
  const stream = (number: number, data: Uint8Array) => ({ number, dict: `<< /Length ${data.length} /Filter /FlateDecode >>`, stream: data });
  // A PDF that holds only such a stream has no text to read.
  expect(() => pdfToMarkdown(pdfOf([{ number: 1, dict: "<< /Type /Catalog >>" }, page(3, 2), stream(3, bomb), font]))).toThrow(DataError);
  // In a PDF with text besides it, the text is read and the stream passed over.
  const text = deflated("BT /F1 12 Tf (Sam Taylor) Tj ET");
  expect(pdfToMarkdown(pdfOf([{ number: 1, dict: "<< /Type /Catalog >>" }, page(4, 2), stream(3, bomb), stream(4, text), font]))).toContain("Sam Taylor");
});
