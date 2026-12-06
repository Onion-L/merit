// What a file's bytes become, asked of the importer directly: the way in for
// a file that is not in the encoding the app writes.
import { expect, test } from "nsh/test";
import { installTranslations } from "../i18n";
import { importBytes } from "./importer";
import { bulletRich } from "../domain/rich";

installTranslations();

/** A text as UTF-16 writes it, its mark first and then two bytes a character, the least significant of them first or last. */
const utf16 = (text: string, little: boolean): Uint8Array => {
  const out = new Uint8Array(2 + text.length * 2);
  out.set(little ? [0xff, 0xfe] : [0xfe, 0xff]);
  for (let at = 0; at < text.length; at++) {
    const code = text.charCodeAt(at);
    out[2 + at * 2] = little ? code & 0xff : code >> 8;
    out[3 + at * 2] = little ? code >> 8 : code & 0xff;
  }
  return out;
};

test("a text file written in UTF-16, as Windows writes it, is read as its text from either side", () => {
  const text = "# 王小明\n\n产品设计师 · 北京 · xm@example.com\n\n## 工作经历\n\n### 某公司 · 产品经理\n2020.01 – 至今\n- 做了三年产品\n";
  for (const little of [true, false]) {
    const resume = importBytes("resume.md", utf16(text, little));
    expect(resume.basics.name).toBe("王小明");
    expect(resume.basics.title).toBe("产品设计师");
    expect(resume.work[0].company).toBe("某公司");
    expect(resume.work[0].description).toEqual(bulletRich(["做了三年产品"]));
  }
  // The same text as the app writes it.
  const utf8 = importBytes("resume.md", new TextEncoder().encode(text));
  expect(utf8.work[0].company).toBe("某公司");
});
