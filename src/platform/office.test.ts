import { expect, test } from "nsh/test";
import { deflateSync } from "zlib";
import { DataError } from "../domain/backup";
import { docxToMarkdown, pdfToMarkdown } from "./office";
import { zipFiles } from "./zip";

/** Bytes of a text, as a file holds it. */
const bytesOf = (text: string) => new TextEncoder().encode(text);

/** A PDF written from the objects given, each with its stream where it has one. The reader only walks the objects. */
function pdfOf(objects: { number: number; dict: string; stream?: Uint8Array }[]): Uint8Array {
  const chunks: Uint8Array[] = [bytesOf("%PDF-1.7\n")];
  for (const object of objects) {
    chunks.push(bytesOf(`${object.number} 0 obj\n${object.dict}\n`));
    if (object.stream) chunks.push(bytesOf("stream\n"), object.stream, bytesOf("\nendstream\n"));
    chunks.push(bytesOf("endobj\n"));
  }
  chunks.push(bytesOf("trailer\n<< /Root 1 0 R >>\n%%EOF\n"));
  const out = new Uint8Array(chunks.reduce((sum, chunk) => sum + chunk.length, 0));
  let at = 0;
  for (const chunk of chunks) {
    out.set(chunk, at);
    at += chunk.length;
  }
  return out;
}

/** The compressed form of a stream, as PDFs write their text. */
const deflated = (text: string) => new Uint8Array(deflateSync(bytesOf(text)));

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

test("runs drawn apart on one line come back as its parts", () => {
  // A company at the left, what the person did with room between them, then when: three runs on one line.
  const content = deflated("BT /F1 12 Tf 1 0 0 -1 72 700 Tm <0001> Tj 10 0 Td <0002> Tj ET BT /F1 12 Tf 1 0 0 -1 400 700 Tm <0003> Tj ET BT /F1 12 Tf 1 0 0 -1 72 730 Tm <0004> Tj 10 0 Td <0005> Tj ET");
  const cmap = deflated(TO_UNICODE);
  const file = pdfOf([
    { number: 1, dict: "<< /Type /Catalog /Pages 2 0 R >>" },
    { number: 2, dict: "<< /Type /Pages /Kids [3 0 R] /Count 1 >>" },
    { number: 3, dict: "<< /Type /Page /Parent 2 0 R /MediaBox [0 0 595 842] /Contents 4 0 R /Resources 5 0 R >>" },
    { number: 4, dict: `<< /Length ${content.length} /Filter /FlateDecode >>`, stream: content },
    { number: 5, dict: "<< /Font << /F1 6 0 R >> >>" },
    { number: 6, dict: HELLO_FONT },
    { number: 7, dict: `<< /Length ${cmap.length} /Filter /FlateDecode >>`, stream: cmap },
  ]);
  const markdown = pdfToMarkdown(file);
  // The run far to the right is another part of the line; the next line is a line of its own.
  expect(markdown).toContain("He · l");
  expect(markdown.split("\n").filter((line) => line.replace(/^#+\s*/, "").trim() === "lo").length).toBe(1);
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

test("a file that is not a Word file says so", () => {
  expect(() => docxToMarkdown(new TextEncoder().encode("plain text"))).toThrow();
  expect(() => docxToMarkdown(new TextEncoder().encode("PK\u0003\u0004 not a zip"))).toThrow();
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
