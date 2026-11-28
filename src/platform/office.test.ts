import { expect, test } from "nsh/test";
import { docxToMarkdown } from "./office";
import { zipFiles } from "./zip";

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
