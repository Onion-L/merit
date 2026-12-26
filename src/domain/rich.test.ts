import { expect, test } from "nsh/test";
import type { RichNodeJSON } from "nsh/base";
import { alignOf, bulletRich, deeperThanKept, docOf, emptyRich, legacyRich, levelOfPos, numbersOf, offsetOfPos, placeAfter, plainRich, posOfOffset, richEmpty, richOfDoc, richOfJson, runsBetween, safeLink, sameRich, selectionAfter, sizeOfMark, textOf, tidyRich } from "./rich";
import type { RichText } from "./rich";

test("a rich text is kept tidy: runs made the same way are one, nothing empty stays, and a bullet goes only one deep", () => {
  expect(tidyRich([{ runs: [{ text: "a", bold: true }, { text: "b", bold: true }, { text: "" }, { text: "c" }] }, { runs: [] }, { runs: [{ text: "d" }] }])).toEqual([{ runs: [{ text: "ab", bold: true }, { text: "c" }] }, { runs: [{ text: "d" }] }]);
  expect(sameRich([{ runs: [{ text: "a", bold: false }] }], [{ runs: [{ text: "a" }] }])).toBe(true);
  expect(sameRich([{ runs: [{ text: "a", bold: true }] }], [{ runs: [{ text: "a" }] }])).toBe(false);
  expect(tidyRich([])).toEqual([{ runs: [] }]);
  expect(tidyRich([{ runs: [] }])).toEqual(emptyRich());
  expect(richEmpty(emptyRich())).toBe(true);
  expect(richEmpty([{ runs: [{ text: "  " }] }])).toBe(true);
  expect(richEmpty(plainRich("a"))).toBe(false);
  const deep: RichText = [{ runs: [{ text: "a" }], list: "bullet", level: 1 }, { runs: [{ text: "b" }], list: "bullet", level: 1 }, { runs: [{ text: "c" }], list: "bullet", level: 5 }, { runs: [{ text: "d" }], list: "bullet", level: 1 }];
  expect(tidyRich(deep).map((block) => block.level)).toEqual([0, 1, 1, 1]);
  expect(tidyRich([{ runs: [{ text: "a" }], list: "bullet" }, { runs: [{ text: "b" }], list: "bullet", level: -1 }, { runs: [{ text: "c" }], list: "bullet", level: 2.7 }]).map((block) => block.level)).toEqual([0, 0, 1]);
});

test("a plain text and a list of lines are rich texts, and the words of a rich text are its text", () => {
  expect(plainRich("One\n\nTwo")).toEqual([{ runs: [{ text: "One" }] }, { runs: [] }, { runs: [{ text: "Two" }] }]);
  expect(textOf(plainRich("One\nTwo"))).toBe("One\nTwo");
  expect(textOf(bulletRich(["Lead", "Ship"]))).toBe("Lead\nShip");
  expect(bulletRich(["Lead"])).toEqual([{ runs: [{ text: "Lead" }], list: "bullet", level: 0 }]);
  expect(textOf([{ runs: [{ text: "One\nTwo", bold: true }] }])).toBe("One\nTwo");
});

const mixed: RichText = [
  { runs: [{ text: "One" }] },
  { runs: [{ text: "a", bold: true, link: "https://example.com" }, { text: "b", italic: true, underline: true }] },
  { runs: [{ text: "c" }], list: "bullet", level: 0 },
  { runs: [{ text: "d\n e" }], list: "bullet", level: 1 },
  { runs: [{ text: "f" }], list: "bullet", level: 0 },
  { runs: [{ text: "Last" }] },
];

test("a rich text is a document of paragraphs and of bullet lists, an item deep, and is read back as it was", () => {
  const doc = docOf(mixed);
  expect(doc).toEqual({
    type: "doc",
    content: [
      { type: "paragraph", content: [{ type: "text", text: "One" }] },
      { type: "paragraph", content: [{ type: "text", text: "a", marks: [{ type: "bold" }, { type: "link", attrs: { href: "https://example.com" } }] }, { type: "text", text: "b", marks: [{ type: "italic" }, { type: "underline" }] }] },
      {
        type: "bulletList",
        content: [
          {
            type: "listItem",
            content: [
              { type: "paragraph", content: [{ type: "text", text: "c" }] },
              { type: "bulletList", content: [{ type: "listItem", content: [{ type: "paragraph", content: [{ type: "text", text: "d" }, { type: "hardBreak" }, { type: "text", text: " e" }] }] }] },
            ],
          },
          { type: "listItem", content: [{ type: "paragraph", content: [{ type: "text", text: "f" }] }] },
        ],
      },
      { type: "paragraph", content: [{ type: "text", text: "Last" }] },
    ],
  });
  expect(richOfDoc(doc)).toEqual(mixed);
  expect(docOf(emptyRich())).toEqual({ type: "doc", content: [{ type: "paragraph", content: [] }] });
  expect(richOfDoc(docOf(emptyRich()))).toEqual([{ runs: [] }]);
});

test("a document the app would not have made is read for what it holds: each paragraph is a block, and a list in an item is one deeper", () => {
  const doc: RichNodeJSON = {
    type: "doc",
    content: [
      { type: "heading", attrs: { level: 2 }, content: [{ type: "text", text: "Title", marks: [{ type: "bold" }] }] },
      { type: "blockquote", content: [{ type: "paragraph", content: [{ type: "text", text: "Quoted", marks: [{ type: "italic" }, { type: "strike" }] }] }] },
      { type: "bulletList", content: [{ type: "listItem", content: [{ type: "paragraph", content: [] }, { type: "bulletList", content: [{ type: "listItem", content: [{ type: "paragraph", content: [{ type: "text", text: "Deep" }] }] }] }] }] },
    ],
  };
  expect(richOfDoc(doc)).toEqual([{ runs: [{ text: "Title", bold: true }] }, { runs: [{ text: "Quoted", italic: true }] }, { runs: [], list: "bullet", level: 0 }, { runs: [{ text: "Deep" }], list: "bullet", level: 1 }]);
  const item = (...content: RichNodeJSON[]): RichNodeJSON => ({ type: "listItem", content });
  const list = (...content: RichNodeJSON[]): RichNodeJSON => ({ type: "bulletList", content });
  const tooDeep: RichNodeJSON = { type: "doc", content: [list(item(para({ type: "text", text: "a" }), list(item(para({ type: "text", text: "b" }), list(item(para({ type: "text", text: "c" })))))))] };
  expect(deeperThanKept(tooDeep)).toBe(true);
  expect(deeperThanKept(doc)).toBe(false);
  expect(deeperThanKept(docOf(bulletRich(["a", "b"])))).toBe(false);
  expect(deeperThanKept(docOf(plainRich("a")))).toBe(false);
});

test("a place in a document is a place in its words, and back: a block a line, a hard break a character", () => {
  const doc = docOf(mixed);
  expect([1, 6, 12, 17, 27, 32].map((pos) => offsetOfPos(doc, pos).offset)).toEqual([0, 0, 0, 0, 0, 0]);
  expect([4, 8, 13, 21, 28, 36].map((pos) => offsetOfPos(doc, pos).offset)).toEqual([3, 2, 1, 4, 1, 4]);
  expect([1, 6, 12, 17, 27, 32].map((pos) => levelOfPos(doc, pos))).toEqual([0, 0, 0, 1, 0, 0]);
  expect(offsetOfPos(doc, 7)).toEqual({ block: 1, offset: 1, flat: 5 });
  expect(offsetOfPos(doc, 21)).toEqual({ block: 3, offset: 4, flat: 13 });
  const within = [1, 2, 3, 4, 6, 7, 8, 12, 13, 17, 18, 19, 20, 21, 27, 28, 32, 33, 34, 35, 36];
  for (const pos of within) {
    expect(posOfOffset(mixed, offsetOfPos(doc, pos).flat)).toBe(pos);
  }
  expect(posOfOffset(mixed, 999)).toBe(36);
});

const para = (...texts: RichNodeJSON[]): RichNodeJSON => ({ type: "paragraph", content: texts });

const gapped: RichNodeJSON = { type: "doc", content: [para(), para({ type: "text", text: "ab" }), para(), para({ type: "text", text: "cd" }), para()] };

test("an empty paragraph is a place in the editor's document, though a rich text keeps none of it", () => {
  expect(richOfDoc(gapped)).toEqual([{ runs: [{ text: "ab" }] }, { runs: [{ text: "cd" }] }]);
  expect(offsetOfPos(gapped, 1)).toEqual({ block: 0, offset: 0, flat: 0 });
  expect(offsetOfPos(gapped, 4)).toEqual({ block: 0, offset: 1, flat: 1 });
  expect(offsetOfPos(gapped, 7)).toEqual({ block: 1, offset: 0, flat: 3 });
  expect(offsetOfPos(gapped, 10)).toEqual({ block: 2, offset: 1, flat: 5 });
  expect(offsetOfPos(gapped, 13)).toEqual({ block: 2, offset: 2, flat: 6 });
});

test("the selection of a document with empty paragraphs is placed by its words once they have changed, as an undo changes them", () => {
  const after = richOfDoc(gapped);
  expect(selectionAfter(gapped, after, 4, 4)).toEqual({ from: 2, to: 2 });
  expect(selectionAfter(gapped, after, 10, 10)).toEqual({ from: 6, to: 6 });
  expect(selectionAfter(gapped, after, 9, 11)).toEqual({ from: 5, to: 7 });
  expect(selectionAfter(gapped, after, 7, 7)).toEqual({ from: 5, to: 5 });
  expect(selectionAfter(gapped, after, 1, 1)).toEqual({ from: 1, to: 1 });
  expect(selectionAfter(gapped, after, 13, 13)).toEqual({ from: 7, to: 7 });
});

test("what the text between two places of a document is made of: each run as the document holds it, cut to the place on either side", () => {
  const doc = docOf(mixed);
  expect(runsBetween(doc, 6, 8)).toEqual(mixed[1].runs);
  expect(runsBetween(doc, 7, 8)).toEqual([{ text: "b", italic: true, underline: true }]);
  expect(runsBetween(doc, 4, 13)).toEqual([{ text: "a", bold: true, link: "https://example.com" }, { text: "b", italic: true, underline: true }, { text: "c" }]);
  expect(runsBetween(doc, 19, 21)).toEqual([{ text: " e" }]);
  expect(runsBetween(doc, 18, 19)).toEqual([{ text: "\n" }]);
  expect(runsBetween(doc, 20, 28)).toEqual([{ text: "e" }, { text: "f" }]);
  expect(runsBetween(doc, 4, 6)).toEqual([]);
  expect(runsBetween(doc, 2, 2)).toEqual([]);
  expect(runsBetween(gapped, 1, 3)).toEqual([]);
  expect(runsBetween(doc, 0, 999).map((run) => run.text)).toEqual(["One", "a", "b", "c", "d\n e", "f", "Last"]);
  expect(runsBetween(gapped, 0, 999)).toEqual([{ text: "ab" }, { text: "cd" }]);
});

test("a place in a text stands where it should once the text has changed", () => {
  expect(placeAfter("Led the team", "Led the teams", 4)).toBe(4);
  expect(placeAfter("I led the team", "Led the team", 14)).toBe(12);
  expect(placeAfter("Led the teams", "Led the team", 13)).toBe(12);
  expect(placeAfter("Led the", "Led the team", 7)).toBe(12);
  expect(placeAfter("Led team", "Led the team", 4)).toBe(8);
  expect(placeAfter("a😀b", "ab", 2)).toBe(1);
  expect(placeAfter("ab", "a😀b", 1)).toBe(3);
});

test("the selection of a document is the selection of the text an undo gives back", () => {
  const typed: RichText = [{ runs: [{ text: "Led the team" }] }];
  expect(selectionAfter(docOf(typed), [{ runs: [{ text: "Led the" }] }], 13, 13)).toEqual({ from: 8, to: 8 });
  expect(selectionAfter(docOf(typed), [{ runs: [{ text: "Led the" }] }], 99, 99)).toEqual({ from: 8, to: 8 });
  expect(selectionAfter(docOf([{ runs: [{ text: "Led the" }] }]), typed, 8, 8)).toEqual({ from: 13, to: 13 });
  expect(selectionAfter(docOf(typed), [{ runs: [{ text: "Led " }, { text: "the", bold: true }, { text: " team" }] }], 5, 8)).toEqual({ from: 5, to: 8 });
  const two: RichText = [{ runs: [{ text: "One" }] }, { runs: [{ text: "Two" }] }];
  expect(selectionAfter(docOf(two), [{ runs: [{ text: "Two" }] }], 9, 9)).toEqual({ from: 4, to: 4 });
  expect(selectionAfter(docOf(two), [{ runs: [{ text: "Zero" }] }, ...two], 9, 9)).toEqual({ from: 15, to: 15 });
  expect(selectionAfter(docOf(mixed), mixed, 21, 21)).toEqual({ from: 21, to: 21 });
  expect(selectionAfter(docOf(mixed), [{ runs: [{ text: "One" }] }, { runs: [{ text: "ab" }] }], 15, 15)).toEqual({ from: 8, to: 8 });
});

test("a link is kept where it leads somewhere the app opens, and nowhere else", () => {
  expect(safeLink("https://example.com/a?b=c")).toBe("https://example.com/a?b=c");
  expect(safeLink("  mailto:me@example.com ")).toBe("mailto:me@example.com");
  expect(safeLink("example.com/post")).toBe("https://example.com/post");
  expect(safeLink("me@example.com")).toBe("mailto:me@example.com");
  expect(safeLink("tel:+15550100")).toBeUndefined();
  expect(safeLink("javascript:alert(1)")).toBeUndefined();
  expect(safeLink("example")).toBeUndefined();
  expect(safeLink(42)).toBeUndefined();
});

test("a rich text is read from what a file holds, and from what a file from before held", () => {
  expect(richOfJson([{ runs: [{ text: "a" }, { text: "b", bold: "yes" }, "x"], list: "bullet", level: 1.7 }, { runs: [] }, { runs: [{ text: "c" }], list: "bullet", level: 1.7 }])).toEqual([
    { runs: [{ text: "ab" }], list: "bullet", level: 0 },
    { runs: [{ text: "c" }], list: "bullet", level: 1 },
  ]);
  expect(richOfJson([{ runs: [{ text: "ok", italic: true, underline: true, link: "example.com" }, { text: "no", bold: 1, link: "ftp://x.y/z" }] }])).toEqual([{ runs: [{ text: "ok", italic: true, underline: true, link: "https://example.com" }, { text: "no" }] }]);
  expect(richOfJson("summary")).toBeNull();
  expect(richOfJson([])).toEqual(emptyRich());
  expect(legacyRich("", [])).toEqual(emptyRich());
  expect(legacyRich("one\ntwo", [[0, 7]])).toEqual([{ runs: [{ text: "one", bold: true }] }, { runs: [{ text: "two", bold: true }] }]);
});

test("a text with nothing in it opens as a paragraph, and a list is the writer's to make", () => {
  expect(docOf(emptyRich())).toEqual({ type: "doc", content: [{ type: "paragraph", content: [] }] });
  expect(sameRich(richOfDoc(docOf(emptyRich())), emptyRich())).toBe(true);
  expect(docOf(bulletRich(["One"]))).toEqual({ type: "doc", content: [{ type: "bulletList", content: [{ type: "listItem", content: [{ type: "paragraph", content: [{ type: "text", text: "One" }] }] }] }] });
  expect(docOf(plainRich("One"))).toEqual({ type: "doc", content: [{ type: "paragraph", content: [{ type: "text", text: "One" }] }] });
  expect(bulletRich(["One", "Two\nThree", ""])).toEqual([
    { runs: [{ text: "One" }], list: "bullet", level: 0 },
    { runs: [{ text: "Two\nThree" }], list: "bullet", level: 0 },
    { runs: [], list: "bullet", level: 0 },
  ]);
});

test("a numbered list numbers its items, a list in an item numbers its own from 1 again, and a list ends where a block of another kind or no list stands", () => {
  const numbered: RichText = [
    { runs: [{ text: "One" }], list: "ordered", level: 0 },
    { runs: [{ text: "Two" }], list: "ordered", level: 0 },
    { runs: [{ text: "Two and a half" }], list: "ordered", level: 1 },
    { runs: [{ text: "Two and three quarters" }], list: "ordered", level: 1 },
    { runs: [{ text: "Three" }], list: "ordered", level: 0 },
    { runs: [{ text: "A bullet" }], list: "bullet", level: 0 },
    { runs: [{ text: "Four" }], list: "ordered", level: 0 },
    { runs: [{ text: "A line" }] },
    { runs: [{ text: "Again" }], list: "ordered", level: 0 },
  ];
  expect(numbersOf(numbered)).toEqual([1, 2, 1, 2, 3, null, 1, null, 1]);
  expect(numbersOf([
    { runs: [{ text: "One" }], list: "ordered", level: 0 },
    { runs: [{ text: "Deep" }], list: "ordered", level: 1 },
    { runs: [{ text: "A bullet" }], list: "bullet", level: 0 },
    { runs: [{ text: "Deep again" }], list: "ordered", level: 1 },
  ])).toEqual([1, 1, null, 1]);
  expect(numbersOf(plainRich("a"))).toEqual([null]);
  expect(numbersOf(bulletRich(["a", "b"]))).toEqual([null, null]);
});

test("a numbered list is a list of the editor's, and the document holds its numbers apart: an item of another list is another list", () => {
  const numbered: RichText = [
    { runs: [{ text: "One" }], list: "ordered", level: 0 },
    { runs: [{ text: "Deeper" }], list: "ordered", level: 1 },
    { runs: [{ text: "Two" }], list: "ordered", level: 0 },
    { runs: [{ text: "A bullet" }], list: "bullet", level: 0 },
    { runs: [{ text: "Three" }], list: "ordered", level: 0 },
  ];
  const items = (text: string): RichNodeJSON => ({ type: "listItem", content: [{ type: "paragraph", content: [{ type: "text", text }] }] });
  expect(docOf(numbered)).toEqual({
    type: "doc",
    content: [
      {
        type: "orderedList",
        content: [
          { type: "listItem", content: [{ type: "paragraph", content: [{ type: "text", text: "One" }] }, { type: "orderedList", content: [items("Deeper")] }] },
          items("Two"),
        ],
      },
      { type: "bulletList", content: [items("A bullet")] },
      { type: "orderedList", content: [items("Three")] },
    ],
  });
  expect(richOfDoc(docOf(numbered))).toEqual(numbered);
  const nested: RichNodeJSON = { type: "doc", content: [{ type: "orderedList", content: [{ type: "listItem", content: [{ type: "paragraph", content: [{ type: "text", text: "a" }] }, { type: "bulletList", content: [items("b")] }] }] }] };
  expect(richOfDoc(nested)).toEqual([{ runs: [{ text: "a" }], list: "ordered", level: 0 }, { runs: [{ text: "b" }], list: "bullet", level: 1 }]);
});

test("a file's list is read as the list it says: a bullet from before the numbered list, a number, or no list at all", () => {
  expect(richOfJson([{ runs: [{ text: "a" }], bullet: true, level: 0 }])).toEqual([{ runs: [{ text: "a" }], list: "bullet", level: 0 }]);
  expect(richOfJson([{ runs: [{ text: "a" }], list: "ordered", level: 1 }])).toEqual([{ runs: [{ text: "a" }], list: "ordered", level: 0 }]);
  expect(richOfJson([{ runs: [{ text: "a" }], list: "dashed", level: 0 }])).toEqual([{ runs: [{ text: "a" }] }]);
});

test("a run's size is written as the points it is printed in, and a place a block stands is the paragraph's", () => {
  const sized: RichText = [{ runs: [{ text: "Big " }, { text: "words", size: 14, bold: true }, { text: " small", size: 9 }], align: "center" }];
  expect(docOf(sized)).toEqual({
    type: "doc",
    content: [
      {
        type: "paragraph",
        attrs: { textAlign: "center" },
        content: [
          { type: "text", text: "Big " },
          { type: "text", text: "words", marks: [{ type: "bold" }, { type: "textStyle", attrs: { fontSize: "14pt" } }] },
          { type: "text", text: " small", marks: [{ type: "textStyle", attrs: { fontSize: "9pt" } }] },
        ],
      },
    ],
  });
  expect(richOfDoc(docOf(sized))).toEqual(sized);
  expect(alignOf("justify")).toBe("justify");
  expect(alignOf("middle")).toBeUndefined();
  expect(richOfDoc(docOf([{ runs: [{ text: "a" }], align: "justify" }]))).toEqual([{ runs: [{ text: "a" }], align: "justify" }]);
  expect(sizeOfMark("16px")).toBe(12);
  expect(sizeOfMark("12pt")).toBe(12);
  expect(sizeOfMark("13pt")).toBeUndefined();
  expect(sizeOfMark("huge")).toBeUndefined();
  const read = richOfJson([{ runs: [{ text: "a", size: 14 }, { text: "b", size: 13 }], align: "right" }, { runs: [{ text: "c" }], align: "middle" }]);
  expect(read).toEqual([{ runs: [{ text: "a", size: 14 }, { text: "b" }], align: "right" }, { runs: [{ text: "c" }] }]);
});
