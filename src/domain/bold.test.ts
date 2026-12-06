import { expect, test } from "nsh/test";
import { anyBold, asMarkdown, fromMarkdown, holdsMark, isBold, piecesOf, runsOf, spansAfterEdit, toggleBold, tidySpans, whereCompositionStands, within, withMark } from "./bold";
import type { MarkedText } from "./bold";
import type { Span } from "./resume";

test("bold runs are kept in order, none touching or inside another, and none past the text", () => {
  const text = "abcdef";
  expect(tidySpans(text, [[4, 6], [0, 1], [1, 2], [2, 9], [3, 4]])).toEqual([[0, 6]]);
  expect(tidySpans(text, [[5, 5], [6, 4], [-2, 2]])).toEqual([[0, 2]]);
  expect(tidySpans(text, [[NaN, 2], [1.5, 3], [2, Infinity]])).toEqual([]);
  expect(tidySpans("", [[0, 1]])).toEqual([]);
  expect(isBold([[2, 4]], 2)).toBe(true);
  expect(isBold([[2, 4]], 3)).toBe(true);
  // The end of a run is the first plain character.
  expect(isBold([[2, 4]], 4)).toBe(false);
  expect(isBold([[2, 4]], 1)).toBe(false);
  expect(anyBold([[2, 4]], 4, 6)).toBe(false);
  expect(anyBold([[2, 4]], 3, 6)).toBe(true);
});

test("bold is switched over a selection: all of it bold where nothing was, and all of it plain where anything was", () => {
  const text = "Built the parser, twice";
  const first = toggleBold(text, [], 0, 5);
  expect(first).toEqual([[0, 5]]);
  // A second run stands on its own.
  const second = toggleBold(text, first, 11, 17);
  expect(second).toEqual([[0, 5], [11, 17]]);
  expect(anyBold(second, 0, 5)).toBe(true);
  expect(anyBold(second, 6, 10)).toBe(false);
  // A selection with one bold character in it is all set plain, and only inside the selection.
  expect(toggleBold(text, second, 3, 13)).toEqual([[0, 3], [13, 17]]);
  expect(toggleBold(text, [[0, 5]], 2, 5)).toEqual([[0, 2]]);
  expect(toggleBold(text, [[0, 5]], 0, 5)).toEqual([]);
  // A caret changes nothing; the ends are read in either order.
  expect(toggleBold(text, second, 3, 3)).toEqual(second);
  expect(toggleBold(text, second, 5, 0)).toEqual([[11, 17]]);
  expect(toggleBold(text, [], 9, 900)).toEqual([[9, 23]]);
});

test("bold follows the text as it is edited", () => {
  // Typed before a bold word: the word moves.
  expect(spansAfterEdit("x a b", [[4, 5]], "y x a b")).toEqual([[6, 7]]);
  expect(spansAfterEdit("a bold", [[2, 6]], "a Xbold")).toEqual([[3, 7]]);
  // Typed at the end of a bold word: it grows. Typed at the very start of the text: it takes the weight of what follows.
  expect(spansAfterEdit("bold", [[0, 4]], "bolds")).toEqual([[0, 5]]);
  expect(spansAfterEdit("bold", [[0, 4]], "Xbold")).toEqual([[0, 5]]);
  // Deleted: what is left of a run is what was not deleted.
  expect(spansAfterEdit("abcdef", [[2, 4]], "abcf")).toEqual([[2, 3]]);
  expect(spansAfterEdit("abcdef", [[2, 4]], "abef")).toEqual([]);
  // What replaces a selection takes the weight of the selection's first character.
  expect(spansAfterEdit("abcdef", [[2, 4]], "cd")).toEqual([]);
  expect(spansAfterEdit("abc", [[0, 1]], "X")).toEqual([[0, 1]]);
  expect(spansAfterEdit("abc", [[1, 2]], "X")).toEqual([]);
  expect(spansAfterEdit("abc", [], "X")).toEqual([]);
  // A run that reaches both sides of what changed keeps both sides.
  expect(spansAfterEdit("aXb", [[0, 3]], "aYb")).toEqual([[0, 3]]);
  expect(spansAfterEdit("ab", [[0, 2]], "a b")).toEqual([[0, 3]]);
  expect(spansAfterEdit("ab", [], "ab ")).toEqual([]);
  expect(spansAfterEdit("日本語", [[1, 2]], "日本語!")).toEqual([[1, 2]]);
  // One character in two units: a change of its second half is a change of the whole character.
  expect(spansAfterEdit("a😀b", [[1, 3]], "a😂b")).toEqual([[1, 3]]);
  expect(spansAfterEdit("a😀b", [], "a😂b")).toEqual([]);
});

test("a paste brings its own bold, and only where what went in is what it brought", () => {
  const pasted: MarkedText = { text: "key result", bold: [[0, 3]] };
  expect(spansAfterEdit("a  b", [], "a key result b", pasted)).toEqual([[2, 5]]);
  // Inside a bold run, the pasted text keeps its own weights, and the run goes on after it.
  expect(spansAfterEdit("abcd", [[0, 4]], "abkey resultcd", pasted)).toEqual([[0, 5], [12, 14]]);
  // What went in is not what was brought: the paste is not believed.
  expect(spansAfterEdit("a", [], "a key", pasted)).toEqual([]);
  expect(spansAfterEdit("a", [], "a key result", null)).toEqual([]);
});

test("a text is told as the runs that follow one another in it", () => {
  expect(runsOf("Built the parser", [])).toEqual([{ text: "Built the parser", bold: false }]);
  expect(runsOf("Built the parser", [[0, 5], [10, 16]])).toEqual([
    { text: "Built", bold: true },
    { text: " the ", bold: false },
    { text: "parser", bold: true },
  ]);
  expect(runsOf("", [])).toEqual([{ text: "", bold: false }]);
  expect(runsOf("a **b** c", [[2, 7]])).toEqual([
    { text: "a ", bold: false },
    { text: "**b**", bold: true },
    { text: " c", bold: false },
  ]);
  // What a part of the text sets in bold, told as runs of that part.
  expect(within([[4, 9]], 0, 6)).toEqual([[4, 6]]);
  expect(within([[4, 9]], 7, 12)).toEqual([[0, 2]]);
  expect(within([[4, 9]], 0, 4)).toEqual([]);
});

test("the bold of a text is written as Markdown's asterisks, and read back as it was", () => {
  const cases: [string, Span[]][] = [
    ["Led the team.", [[0, 3]]],
    ["三年后端经验", [[2, 4]]],
    ["Built the parser, twice", [[0, 5], [11, 17]]],
    ["a **b** c", [[2, 7]]],
    ["2*3 = 6", []],
    ["path\\to **file**", [[10, 14]]],
    ["", []],
  ];
  for (const [text, bold] of cases) {
    const marked = asMarkdown(text, bold);
    expect(marked.includes("**")).toBe(bold.length > 0);
    expect(fromMarkdown(marked)).toEqual({ text, bold });
  }
  expect(asMarkdown("三年后端经验", [[2, 4]])).toBe("三年**后端**经验");
  // An asterisk of the text's own is kept from standing for a mark.
  expect(asMarkdown("2*3 = **6**", [[8, 9]])).toBe("2\\*3 = \\*\\***6**\\*\\*");
  expect(fromMarkdown("2\\*3 = \\*\\***6**\\*\\*")).toEqual({ text: "2*3 = **6**", bold: [[8, 9]] });
  // Markdown reads no bold in a run that begins or ends in space: the space stands outside.
  expect(asMarkdown("a  b", [[2, 4]])).toBe("a  **b**");
  expect(asMarkdown(" ", [[0, 1]])).toBe(" ");
  // An opening that nothing closed, and a lone asterisk, are characters of the text.
  expect(fromMarkdown("a **b *c")).toEqual({ text: "a **b *c", bold: [] });
  expect(fromMarkdown("**a** and **b**")).toEqual({ text: "a and b", bold: [[0, 1], [6, 7]] });
  expect(fromMarkdown("a\\b")).toEqual({ text: "a\\b", bold: [] });
});

test("what an input method is still making is shown where it stands, once, whether the platform reports it as typed or holds it back", () => {
  // macOS: the text is its own until the composition is committed, and what is being made is set in where the composition stands.
  expect(withMark("one two three", [[0, 3]], { text: "zhong", from: 4, to: 4 })).toEqual({ text: "one zhongtwo three", bold: [[0, 3]], marked: [4, 9] });
  // Over a selection, it stands in place of what was selected, and takes the weight of the first character it replaced.
  expect(withMark("one two three", [[4, 7]], { text: "中", from: 4, to: 7 })).toEqual({ text: "one 中 three", bold: [[4, 5]], marked: [4, 5] });
  // A caret told past the end is read as the end.
  expect(withMark("ab", [], { text: "中", from: 9, to: 9 })).toEqual({ text: "ab中", bold: [], marked: [2, 3] });
  // A browser: each step of the composition is reported as typed, so the text already holds it where it stands, and it is only marked.
  expect(withMark("one ztwo", [[0, 3]], { text: "z", from: 4, to: 4 })).toEqual({ text: "one ztwo", bold: [[0, 3]], marked: [4, 5] });
  expect(withMark("one zhongtwo", [[0, 3]], { text: "zhong", from: 4, to: 4 })).toEqual({ text: "one zhongtwo", bold: [[0, 3]], marked: [4, 9] });
  expect(holdsMark("one ztwo", { text: "s", from: 4, to: 4 })).toBe(false);
  // Nothing being made is no mark.
  expect(withMark("one two", [], null)).toEqual({ text: "one two", bold: [], marked: null });
  expect(withMark("one two", [], { text: "", from: 4, to: 4 })).toEqual({ text: "one two", bold: [], marked: null });
  // Where a composition stands. macOS moves the caret on to the end of what it composes, and tells of that together
  // with the composition, two tenths of a millisecond later: the caret after "one ", as the probes on the macOS target
  // told of it.
  expect(whereCompositionStands({ from: 9, to: 9, at: 2461.97 }, { from: 4, to: 4, at: 2200 }, 5, 13, 2462.14)).toEqual({ from: 4, to: 4 });
  // ... over "two", which it replaces.
  expect(whereCompositionStands({ from: 9, to: 9, at: 2461.97 }, { from: 4, to: 7, at: 2200 }, 5, 13, 2462.14)).toEqual({ from: 4, to: 7 });
  // ... at the start of the text, and on its second line.
  expect(whereCompositionStands({ from: 5, to: 5, at: 10 }, { from: 0, to: 0, at: -500 }, 5, 13, 10.2)).toEqual({ from: 0, to: 0 });
  expect(whereCompositionStands({ from: 10, to: 10, at: 10 }, { from: 5, to: 5, at: -500 }, 5, 7, 10.2)).toEqual({ from: 5, to: 5 });
  // A caret that moved by another number of characters was not moved by the composition.
  expect(whereCompositionStands({ from: 9, to: 9, at: 2461.97 }, { from: 4, to: 4, at: 2200 }, 3, 13, 2462.14)).toEqual({ from: 9, to: 9 });
  // A selection told before the composition, as a user left it: the headless engine tells of the composition long after
  // the typing moved the caret on by one character.
  expect(whereCompositionStands({ from: 13, to: 13, at: 841.3 }, { from: 12, to: 12, at: 835.9 }, 1, 13, 1197.8)).toEqual({ from: 13, to: 13 });
  expect(whereCompositionStands({ from: 13, to: 13, at: 841.3 }, null, 5, 13, 1197.8)).toEqual({ from: 13, to: 13 });
  expect(whereCompositionStands({ from: 9, to: 9, at: 1000 }, { from: 4, to: 4, at: 900 }, 5, 13, 1500)).toEqual({ from: 9, to: 9 });
  // A browser tells of the composition before there is anything in it.
  expect(whereCompositionStands({ from: 4, to: 7, at: 2900 }, { from: 13, to: 13, at: 2800 }, 0, 13, 3000)).toEqual({ from: 4, to: 7 });
  // The text is cut where its weight changes and where the mark begins and ends.
  expect(piecesOf("abcDEFghi", [[3, 6]], [5, 8])).toEqual([
    { text: "abc", bold: false, marked: false },
    { text: "DE", bold: true, marked: false },
    { text: "F", bold: true, marked: true },
    { text: "gh", bold: false, marked: true },
    { text: "i", bold: false, marked: false },
  ]);
  expect(piecesOf("abcd", [[1, 3]], null)).toEqual([
    { text: "a", bold: false, marked: false },
    { text: "bc", bold: true, marked: false },
    { text: "d", bold: false, marked: false },
  ]);
});
