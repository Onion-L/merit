import { expect, test } from "nsh/test";
import interLicense from "../../assets/fonts/LICENSE?url";
import gelasioLicense from "../../assets/fonts/pdf/Gelasio-OFL.txt?url";
import notoLicense from "../../assets/fonts/pdf/NotoSansSC-OFL.txt?url";
import tinosLicense from "../../assets/fonts/pdf/Tinos-OFL.txt?url";
import { installTranslations } from "../i18n";
import { createSampleResume } from "../domain/sample";
import { templateDefaults } from "../domain/resume";
import type { Resume, TemplateId } from "../domain/resume";
import { legacyRich, plainRich } from "../domain/rich";
import { layoutResume } from "../layout/compose";
import { Measurer } from "../layout/measure";
import { exportPdf } from "./pdf";
import { pdfToMarkdown } from "./office";
import { deflateSync, inflateSync } from "zlib";
import { TrueTypeFont } from "./truetype";

installTranslations();
const measurer = new Measurer();

test("the bundled font licenses contain their copyright and license text", async () => {
  for (const [url, owner] of [
    [interLicense, "The Inter Project Authors"],
    [gelasioLicense, "The Gelasio Project Authors"],
    [notoLicense, "Adobe"],
    [tinosLicense, "The Tinos Project Authors"],
  ] as const) {
    const response = await fetch(url);
    expect(response.ok).toBe(true);
    const license = await response.text();
    expect(license.split("\n")[0]).toContain(owner);
    expect(license).toContain("SIL OPEN FONT LICENSE");
    expect(license).toContain("PERMISSION & CONDITIONS");
  }
});

test("the PDF writer reports a missing canvas instead of dropping a character outside its fonts", async () => {
  const failure = await fileOf("classic", (resume) => {
    resume.summary = plainRich("𝄞");
  }).then(() => null, (error: unknown) => error as { code?: string });
  expect(failure?.code).toBe("ERR_FEATURE_UNAVAILABLE_ON_PLATFORM");
});

/** The objects of a PDF by their number, with any stream inflated. */
function objectsOf(file: Uint8Array): Map<number, { dict: string; data: Uint8Array }> {
  let text = "";
  for (let at = 0; at < file.length; at += 0x8000) text += String.fromCharCode(...file.subarray(at, at + 0x8000));
  const out = new Map<number, { dict: string; data: Uint8Array }>();
  for (const match of text.matchAll(/(\d+) 0 obj\n/g)) {
    const bodyAt = match.index + match[0].length;
    const body = text.slice(bodyAt, text.indexOf("\nendobj\n", bodyAt));
    const stream = body.indexOf("\nstream\n");
    if (stream < 0) {
      out.set(Number(match[1]), { dict: body, data: new Uint8Array() });
      continue;
    }
    const dict = body.slice(0, stream);
    const start = bodyAt + stream + 8;
    const data = file.subarray(start, start + Number(/\/Length (\d+)/.exec(dict)![1]));
    out.set(Number(match[1]), { dict, data: /FlateDecode/.test(dict) ? new Uint8Array(inflateSync(data)) : data });
  }
  return out;
}

/** Where each object starts, as the file's table says it does. */
function startsOf(file: Uint8Array): number[] {
  let text = "";
  for (let at = 0; at < file.length; at += 0x8000) text += String.fromCharCode(...file.subarray(at, at + 0x8000));
  const xref = Number(/startxref\n(\d+)/.exec(text)?.[1]);
  const table = /xref\n0 (\d+)\n/.exec(text.slice(xref))!;
  const first = xref + table.index + table[0].length;
  return Array.from({ length: Number(table[1]) }, (_, n) => Number(text.slice(first + n * 20, first + n * 20 + 10)));
}

async function fileOf(template: TemplateId, change?: (resume: Resume) => void): Promise<{ file: Uint8Array; pages: number }> {
  const resume = createSampleResume();
  resume.template = template;
  // A portrait needs a canvas to draw it, which a headless run does not have.
  resume.basics.avatar = "";
  change?.(resume);
  const { document } = layoutResume(resume, measurer);
  return { file: await exportPdf(document.pages, measurer, resume.name), pages: document.pages.length };
}

/** The first page's content, and what it writes with each font, read back through the table that gives a font's glyphs their characters. */
function writtenBy(file: Uint8Array): { contents: string; said: Map<string, string> } {
  const objects = objectsOf(file);
  const page = [...objects.values()].find((object) => /\/Type \/Page\b/.test(object.dict))!;
  const contents = new TextDecoder().decode(objects.get(Number(/\/Contents (\d+) 0 R/.exec(page.dict)![1]))!.data);
  const resources = objects.get(Number(/\/Resources (\d+) 0 R/.exec(page.dict)![1]))!.dict;
  const said = new Map<string, string>();
  const add = (font: string, text: string) => said.set(font, `${said.get(font) ?? ""}${text}`);
  let font = "";
  let back = new Map<string, string>();
  for (const line of contents.split("\n")) {
    const chosen = /^\/(F\d+) [\d.]+ Tf$/.exec(line);
    if (chosen) {
      const ref = Number(new RegExp(`/${chosen[1]} (\\d+) 0 R`).exec(resources)![1]);
      const object = objects.get(ref)!.dict;
      const table = new TextDecoder().decode(objects.get(Number(/\/ToUnicode (\d+) 0 R/.exec(object)![1]))!.data);
      back = new Map([...table.matchAll(/<([0-9a-f]{4})> <([0-9a-f]{4})>/g)].map((pair) => [pair[1], String.fromCharCode(parseInt(pair[2], 16))]));
      font = /\/BaseFont \/MERIT[A-Z]\+([^\s/]+)/.exec(object)![1];
      add(font, "");
      continue;
    }
    const shown = /^\[(.*)\] TJ$/.exec(line);
    // A run's codes come several to a tag, and a tag each where a kern sits between them.
    if (shown && font) {
      for (const tag of shown[1].matchAll(/<([0-9a-f]+)>/g)) {
        for (let at = 0; at + 4 <= tag[1].length; at += 4) add(font, back.get(tag[1].slice(at, at + 4)) ?? "");
      }
    }
  }
  return { contents, said };
}

test("a PDF is a file every reader finds its way around", async () => {
  const { file, pages } = await fileOf("classic");
  expect(String.fromCharCode(...file.subarray(0, 8))).toBe("%PDF-1.7");
  expect(String.fromCharCode(...file.subarray(file.length - 6))).toBe("%%EOF\n");
  // Every object starts where the table says it does.
  for (const [n, start] of startsOf(file).entries()) {
    if (n === 0) continue;
    expect(String.fromCharCode(...file.subarray(start, start + `${n} 0 obj`.length))).toBe(`${n} 0 obj`);
  }
  const objects = objectsOf(file);
  const kids = /\/Kids \[([^\]]*)\]/.exec(objects.get(2)!.dict)![1];
  expect(kids.match(/\d+ 0 R/g)?.length).toBe(pages);
  expect(objects.get(1)!.dict).toContain("/Type /Catalog");
  expect(objects.get(3)!.dict).toContain("/Title <FEFF");
  // Each font says what it is as a PDF reads it: symbolic (its glyphs are chosen by number), and not italic, which is the flag's fifth bit.
  const descriptors = [...objects.values()].filter((object) => /\/Type \/FontDescriptor/.test(object.dict));
  expect(descriptors.length).toBeGreaterThan(0);
  for (const descriptor of descriptors) expect(descriptor.dict).toMatch(/\/Flags 4 /);
});

test("the text of the pages is written in fonts that hold only its characters", async () => {
  const { file } = await fileOf("classic");
  const objects = objectsOf(file);
  const fonts = [...objects.values()].filter((object) => /\/Subtype \/Type0/.test(object.dict));
  expect(fonts.length).toBeGreaterThan(0);
  const fontsSeen: TrueTypeFont[] = [];
  for (const font of fonts) {
    const name = /\/BaseFont \/([^\s/]+)/.exec(font.dict)![1];
    expect(name).toMatch(/^MERIT[A-Z]\+(Inter|Gelasio|Tinos|NotoSansSC)-/);
    expect(font.dict).toContain("/Encoding /Identity-H");
    expect(font.dict).toContain("/ToUnicode");
    const descendant = Number(/\/DescendantFonts \[(\d+) 0 R\]/.exec(font.dict)![1]);
    const descriptor = Number(/\/FontDescriptor (\d+) 0 R/.exec(objects.get(descendant)!.dict)![1]);
    const embedded = Number(/\/FontFile2 (\d+) 0 R/.exec(objects.get(descriptor)!.dict)![1]);
    const data = objects.get(embedded)!.data;
    expect(data.length).toBe(Number(/\/Length1 (\d+)/.exec(objects.get(embedded)!.dict)![1]));
    // A TrueType font in its own right, with the glyphs the widths list.
    const parsed = new TrueTypeFont(data);
    const widths = /\/W \[1 \[([^\]]*)\]\]/.exec(objects.get(descendant)!.dict)![1];
    expect(parsed.glyphCount).toBe(widths.split(" ").length + 1);
    expect(parsed.glyphCount).toBeLessThan(400);
    // One of them holds the letter the pages start with.
    fontsSeen.push(parsed);
    // Each glyph's width in the PDF is the glyph's own: a list off by one letter sets every letter over its neighbor.
    const widthsOf = widths.trim().split(/\s+/).map(Number);
    widthsOf.forEach((width, n) => expect(width).toBe(Math.round((parsed.advance(n + 1) * 1000) / parsed.unitsPerEm)));
    // A letter made of other letters (an `i` is a stem and a dot) keeps its parts in the font.
    for (let glyph = 0; glyph < parsed.glyphCount; glyph++) for (const part of parsed.parts(glyph)) expect(part).toBeLessThan(parsed.glyphCount);
    // Every character the pages write has a glyph, and every glyph has its way back.
    const table = objects.get(Number(/\/ToUnicode (\d+) 0 R/.exec(font.dict)![1]))!.data;
    const mapped = new TextDecoder().decode(table).match(/<([0-9a-f]{4})> <([0-9a-f]{4})>/g) ?? [];
    // Each character's glyph has its way back; the parts a glyph is made of have none.
    expect(mapped.length).toBeLessThanOrEqual(widths.split(" ").length);
    expect(mapped.length).toBeGreaterThan(0);
    expect(new TextDecoder().decode(table)).toContain("<0001> <00");
  }
  expect(fontsSeen.some((seen) => seen.glyph("A".codePointAt(0)!) > 0)).toBe(true);
  // The text comes back out: the reader of PDFs finds the name that went in.
  const text = pdfToMarkdown(file);
  expect(text).toContain("Sam Taylor");
  expect(text).toContain("Product Engineer");
});

test("Chinese is set in the font that holds it, and keeps its characters", async () => {
  const { file } = await fileOf("classic", (resume) => {
    resume.basics.name = "王小明";
    resume.basics.title = "产品设计师";
    resume.summary = plainRich("十年产品设计经验，擅长从零到一打造产品。");
  });
  const objects = objectsOf(file);
  const names = [...objects.values()].map((object) => /\/BaseFont \/MERIT[A-Z]\+([^\s/]+)/.exec(object.dict)?.[1]).filter(Boolean);
  expect(names).toContain("NotoSansSC-Regular");
  const text = pdfToMarkdown(file);
  expect(text).toContain("王小明");
  expect(text).toContain("产品设计师");
  expect(text).toContain("十年产品设计经验");
});

test("each template is written with its own font", async () => {
  const names = (file: Uint8Array) => [...objectsOf(file).values()].map((object) => /MERIT[A-Z]\+([^\s/]+)/.exec(object.dict)?.[1]).filter((name) => name?.includes("-"));
  const serif = await fileOf("serif", (resume) => {
    resume.style.font = "georgia";
  });
  const times = await fileOf("serif", (resume) => {
    resume.style.font = "times";
  });
  expect(names(times.file)).toContain("Tinos-Regular");
  expect(names(serif.file)).toContain("Gelasio-Regular");
  const two = await fileOf("twocolumn");
  expect(names(two.file)).toContain("Inter-Regular");
  expect(pdfToMarkdown(two.file)).toContain("Sam Taylor");
  // The band behind the side column is a faint tint: drawn see-through, by a graphics state the page names.
  const objects = objectsOf(two.file);
  const states = [...objects.values()].filter((object) => /\/Type \/ExtGState \/ca 0\./.test(object.dict));
  expect(states.length).toBeGreaterThan(0);
  const page = [...objects.values()].find((object) => /\/Type \/Page\b/.test(object.dict))!;
  const contents = new TextDecoder().decode(objects.get(Number(/\/Contents (\d+) 0 R/.exec(page.dict)![1]))!.data);
  expect(contents).toMatch(/^q\n\/GS1 gs\n[\d.]+ [\d.]+ [\d.]+ rg\n[\d.]+ [\d.]+ [\d.]+ [\d.]+ re f\nQ/);
  expect(page.dict).toMatch(/\/Resources \d+ 0 R/);
  const resources = objects.get(Number(/\/Resources (\d+) 0 R/.exec(page.dict)![1]))!.dict;
  expect(resources).toContain(`/ExtGState << /GS1 ${[...objects.entries()].find(([number, object]) => /\/Type \/ExtGState/.test(object.dict))![0]} 0 R >>`);
  // The general-purpose templates start in faces the app embeds already (Avenir stands in as Inter does): each writes its pages, and the text reads back.
  for (const template of ["compact-career", "modern-header", "asymmetric-sidebar"] as const) {
    const general = await fileOf(template, (resume) => {
      resume.style.font = templateDefaults[template].font;
      resume.style.accent = templateDefaults[template].accent;
    });
    expect(names(general.file)).toContain("Inter-Regular");
    expect(pdfToMarkdown(general.file)).toContain("Sam Taylor");
  }
});

test("what the summary sets in bold is set in the bold face's own glyphs, and reads back as the same words", async () => {
  const summary = "Led the team that rebuilt 支付平台 and cut latency.";
  const bold: [number, number][] = ["rebuilt", "支付平台"].map((word) => {
    const at = summary.indexOf(word);
    return [at, at + word.length];
  });
  const { file } = await fileOf("classic", (resume) => {
    // As a file from before the summary was a rich text kept it.
    resume.summary = legacyRich(summary, bold);
  });
  const { contents, said } = writtenBy(file);
  // A bold word in Latin is written with the bold font file's own glyphs, and the plain words beside it with the regular ones.
  expect(said.get("Inter-Bold")).toContain("rebuilt");
  expect(said.get("Inter-Regular")).toContain("team that");
  // Chinese comes in one font file: its bold is the same glyphs, stroked as well as filled, so the text is still the text.
  expect(said.get("NotoSansSC-Regular")).toContain("支付平台");
  expect(contents).toMatch(/\n2 Tr\n[\d.]+ w\n[\d.]+ [\d.]+ [\d.]+ RG\n\/F\d+ [\d.]+ Tf\n[\d.]+ Tz\n[^\n]+\n\[<[0-9a-f]+>\] TJ\n0 Tr\n/);
  // Where the text engine measures Chinese in a font that has it (a headless run has none, and falls back on a narrow box), the page's width is the
  // PDF's own to within a few percent: a stroke adds nothing to how far a character reaches.
  const measured = measurer.width("支付平台", { family: "Inter, sans-serif", size: 10.5, weight: 700 });
  if (measured > 37) {
    const scale = Number(/\n2 Tr\n[\d.]+ w\n[^\n]+\n\/F\d+ [\d.]+ Tf\n([\d.]+) Tz/.exec(contents)?.[1] ?? 0);
    expect(Math.abs(scale - 100) < 3 ? "as measured" : `${measured} measured, set at ${scale} Tz`).toBe("as measured");
  }
  // A reader of PDFs gets the sentence back, bold words and all.
  const text = pdfToMarkdown(file);
  expect(text).toContain(summary);
});

test("an English word set in bold between Chinese words is the bold face's own glyphs there, and nothing around it is made bold", async () => {
  // A selection's mark is its own: the Chinese on either side of the word is not stroked for the word's being bold.
  const summary = "当时我在其中负责一个project里的session";
  const { file } = await fileOf("classic", (resume) => {
    resume.summary = [{ runs: [{ text: "当时我在其中负责一个" }, { text: "project", bold: true }, { text: "里的session" }] }];
  });
  const { contents, said } = writtenBy(file);
  expect(said.get("Inter-Bold")).toContain("project");
  expect(said.get("Inter-Regular")).toContain("session");
  expect(said.get("NotoSansSC-Regular")).toContain("当时我在其中负责一个");
  expect(said.get("NotoSansSC-Regular")).toContain("里的");
  // Chinese in bold is the same glyphs, stroked as well as filled: no stroke is written on the page, for no Chinese is in bold.
  expect(contents).not.toMatch(/\n[1-9]\d* Tr\n/);
  expect(pdfToMarkdown(file)).toContain(summary);
});

test("what the summary makes of its words is written so in the PDF: bold in italic, italic under a line, a link to open", async () => {
  const { file } = await fileOf("classic", (resume) => {
    resume.summary = [
      {
        runs: [{ text: "Led " }, { text: "the team", bold: true, italic: true }, { text: " that rebuilt " }, { text: "支付平台", italic: true, underline: true }, { text: " and wrote " }, { text: "about it", link: "https://example.com/post" }, { text: "." }],
      },
    ];
  });
  const objects = objectsOf(file);
  const page = [...objects.values()].find((object) => /\/Type \/Page\b/.test(object.dict))!;
  const contents = new TextDecoder().decode(objects.get(Number(/\/Contents (\d+) 0 R/.exec(page.dict)![1]))!.data);
  const { said } = writtenBy(file);
  // Bold in italic is the bold face's own glyphs, and what is only italic the body's, in English as in Chinese.
  expect(said.get("Inter-Bold")).toContain("team");
  expect(said.get("Inter-Regular")).toContain("that rebuilt");
  expect(said.get("NotoSansSC-Regular")).toContain("支付平台");
  // An italic is the same glyphs, slanted by the matrix that sets them: each italic run is set with a slant, and no other is.
  const slants = [...contents.matchAll(/\n1 0 ([\d.-]+) 1 [\d.-]+ [\d.-]+ Tm\n/g)].map((found) => Number(found[1]));
  expect(slants.filter((slant) => slant !== 0).length >= 2 ? "slanted" : `${slants.filter((slant) => slant !== 0).length} slanted`).toBe("slanted");
  // What is underlined has a line drawn under it, as thick as the face makes one.
  expect(contents).toMatch(/\n[\d.-]+ [\d.-]+ [\d.-]+ 0\.75 re f\n/);
  // A link is an annotation of the page's, over the words that open it and only over them, with the address it opens.
  const annots = /\/Annots \[([\s\S]*?)\]\s*>>/.exec(page.dict);
  expect(annots ? "annotations" : "no annotations on the page").toBe("annotations");
  const links = annots![1].split(/<<\s*\/Type \/Annot/).slice(1);
  const mine = links.find((link) => link.includes("/URI (https://example.com/post)"));
  expect(mine ? "the link" : annots![1]).toBe("the link");
  expect(mine).toContain("/Subtype /Link");
  // Over the words that open it and only over them: a rectangle as wide as "about it" and no more.
  const [left, bottom, right, top] = /\/Rect \[([\d.-]+) ([\d.-]+) ([\d.-]+) ([\d.-]+)\]/.exec(mine!)!.slice(1).map(Number);
  const words = [...said.keys()].length;
  void words;
  expect(right - left > 20 && right - left < 80 && top - bottom < 20 ? "over its words" : `${right - left} by ${top - bottom}`).toBe("over its words");
  // A reader of PDFs gets the sentence back, as it was written.
  const text = pdfToMarkdown(file);
  expect(text).toContain("Led the team that rebuilt 支付平台 and wrote about it.");
});

/** A PNG from its pixels' rows, as they would be before filtering. */
function pngOf(width: number, height: number, rows: Uint8Array): Uint8Array {
  const crc = (bytes: Uint8Array) => {
    let value = 0xffffffff;
    for (const byte of bytes) {
      value ^= byte;
      for (let n = 0; n < 8; n++) value = (value >>> 1) ^ (0xedb88320 & -(value & 1));
    }
    return (value ^ 0xffffffff) >>> 0;
  };
  const chunk = (type: string, body: Uint8Array) => {
    const out = new Uint8Array(12 + body.length);
    const view = new DataView(out.buffer);
    view.setUint32(0, body.length);
    for (let n = 0; n < 4; n++) out[4 + n] = type.charCodeAt(n);
    out.set(body, 8);
    view.setUint32(8 + body.length, crc(out.subarray(4, 8 + body.length)));
    return out;
  };
  const header = new Uint8Array(13);
  const view = new DataView(header.buffer);
  view.setUint32(0, width);
  view.setUint32(4, height);
  header[8] = 8;
  header[9] = 6;
  const signature = Uint8Array.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
  const out = [signature, chunk("IHDR", header), chunk("IDAT", deflateSync(rows)), chunk("IEND", new Uint8Array())];
  const file = new Uint8Array(out.reduce((sum, part) => sum + part.length, 0));
  let at = 0;
  for (const part of out) {
    file.set(part, at);
    at += part.length;
  }
  return file;
}

test("what a record's points make of their words is written so in the PDF, with a link to open among them and a deeper point under its own", async () => {
  const { file } = await fileOf("classic", (resume) => {
    resume.work[0].description = [
      { runs: [{ text: "Led " }, { text: "the team", bold: true, italic: true }, { text: " and wrote " }, { text: "about it", link: "https://example.com/point" }], list: "bullet", level: 0 },
      { runs: [{ text: "A deeper point", underline: true }], list: "bullet", level: 1 },
    ];
  });
  const { said } = writtenBy(file);
  expect(said.get("Inter-Bold")).toContain("team");
  // The link is an annotation of the page's, with the address it opens.
  const objects = objectsOf(file);
  const page = [...objects.values()].find((object) => /\/Type \/Page\b/.test(object.dict))!;
  expect(page.dict).toContain("/URI (https://example.com/point)");
  // A reader of PDFs gets the points back, each by itself.
  const text = pdfToMarkdown(file);
  expect(text).toContain("Led the team and wrote about it");
  expect(text).toContain("A deeper point");
});
