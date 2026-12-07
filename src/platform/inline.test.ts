// The inline marks of Markdown on their own: read into runs, and written back
// as what reads the same.
import { expect, test } from "nsh/test";
import { blockAsMarkdown, markdownRuns } from "./inline";
import type { RichRun, RichText } from "../domain/rich";

test("the marks of a line are read as they are made", () => {
  expect(markdownRuns("plain words")).toEqual([{ text: "plain words" }]);
  expect(markdownRuns("**bold** and *italic* and ***both***")).toEqual([{ text: "bold", bold: true }, { text: " and " }, { text: "italic", italic: true }, { text: " and " }, { text: "both", bold: true, italic: true }]);
  expect(markdownRuns("<u>under</u> and [**the words**](https://e.com/a) and <https://e.com/b>")).toEqual([
    { text: "under", underline: true },
    { text: " and " },
    { text: "the words", bold: true, link: "https://e.com/a" },
    { text: " and " },
    { text: "https://e.com/b", link: "https://e.com/b" },
  ]);
  // What a run is made of around a link is made of its words too.
  expect(markdownRuns("*see [this](https://e.com)*")).toEqual([{ text: "see ", italic: true }, { text: "this", italic: true, link: "https://e.com" }]);
  // A character written after a backslash is the character.
  expect(markdownRuns("\\* not a mark, \\[not a link] (x), a backslash \\\\")).toEqual([{ text: "* not a mark, [not a link] (x), a backslash \\" }]);
  // A mark that nothing closed is no mark: its characters are the text's own, where they stood.
  expect(markdownRuns("a *b** c")).toEqual([{ text: "a *b** c" }]);
  expect(markdownRuns("**bold *and*** more")).toEqual([{ text: "bold ", bold: true }, { text: "and", bold: true, italic: true }, { text: " more" }]);
  expect(markdownRuns("x </u> <u>y")).toEqual([{ text: "x </u> <u>y" }]);
  // A link is kept only where the app opens it, in an address of its own inside the destination's brackets as in a bare one.
  expect(markdownRuns("[x](javascript:alert(1))")).toEqual([{ text: "[x](javascript:alert(1))" }]);
  expect(markdownRuns("[x](<javascript:alert(1)>)")).toEqual([{ text: "[x](<javascript:alert(1)>)" }]);
  // An address in brackets keeps the brackets of a pair a bare one would be ended by, and what is written after a backslash in it is the character.
  expect(markdownRuns("[a wiki](<https://en.wikipedia.org/wiki/Foo_(bar)>) and [odd](<https://e.com/a\\<b\\>>)")).toEqual([
    { text: "a wiki", link: "https://en.wikipedia.org/wiki/Foo_(bar)" },
    { text: " and " },
    { text: "odd", link: "https://e.com/a<b>" },
  ]);
  expect(markdownRuns("me@example.com stays words")).toEqual([{ text: "me@example.com stays words" }]);
});

test("a block is written as Markdown that reads back as it", () => {
  const written = (runs: RichText[0]["runs"]) => blockAsMarkdown({ runs });
  expect(written([{ text: "plain words" }])).toBe("plain words");
  expect(written([{ text: "Led " }, { text: "the team", bold: true, italic: true }, { text: " that " }, { text: "rebuilt", underline: true }, { text: " " }, { text: "支付平台", italic: true }, { text: ", see " }, { text: "the write-up", link: "https://example.com/post" }])).toBe(
    "Led ***the team*** that <u>rebuilt</u> *支付平台*, see [the write-up](https://example.com/post)",
  );
  // Space stays outside the marks, as Markdown reads no mark that opens or closes in space.
  expect(written([{ text: "a " }, { text: " run ", bold: true }, { text: " b" }])).toBe("a  **run**  b");
  // A character Markdown would read as a mark of its own is written after a backslash.
  expect(written([{ text: "2*3 = 6, a \\ backslash, [in brackets], <u>not an underline</u>, <https://e.com>" }])).toBe("2\\*3 = 6, a \\\\ backslash, \\[in brackets\\], \\<u>not an underline\\</u>, \\<https://e.com>");
  // A line that starts as a heading, a quote or a list item starts after a backslash, its own spaces kept before it.
  for (const line of ["# a heading", "> quoted", "- a dash", "* a star", "+ a plus", "1. a number", "1) another", "  - a dash again", "  1. a number again", "---", "==="]) {
    const out = written([{ text: line }]);
    expect(out === line ? `${line} is written as it is` : "written apart").toBe("written apart");
    // What comes back is the line as it was, and it is written again as it was written.
    expect(markdownRuns(out)).toEqual([{ text: line }]);
    expect(written(markdownRuns(out))).toBe(out);
  }
  expect(written([{ text: "1. a number" }])).toBe("1\\. a number");
  // A number sign or a digit that makes no heading and no list item is written as it is.
  expect(written([{ text: "#1 in sales, and 1.5 billion" }])).toBe("#1 in sales, and 1.5 billion");
  // An address is written inside the destination's brackets where a bracket of a pair would end it early, and there its backslash and its
  // brackets are written after a backslash; every address the app keeps reads back as it was written.
  expect(written([{ text: "a wiki", link: "https://en.wikipedia.org/wiki/Foo_(bar)" }])).toBe("[a wiki](<https://en.wikipedia.org/wiki/Foo_(bar)>)");
  expect(written([{ text: "odd", link: "https://e.com/a\\<b>" }])).toBe("[odd](<https://e.com/a\\\\\\<b\\>>)");
  for (const link of [
    "https://example.com/post",
    "https://en.wikipedia.org/wiki/Foo_(bar)",
    "https://en.wikipedia.org/wiki/A_(b_(c))",
    "http://example.com/a)",
    "https://example.com/search?q=(a",
    "https://example.com/<b>c",
    "https://example.com/a\\b",
    "https://example.com/a\\(b",
    "mailto:me@example.com",
    "https://例え.jp/道",
  ]) {
    const out = written([{ text: "x", link }]);
    expect(markdownRuns(out)).toEqual([{ text: "x", link }]);
    expect(written(markdownRuns(out))).toBe(out);
  }
  // Every line of runs reads back as the same runs.
  const runs: RichText[0]["runs"] = [{ text: "Led " }, { text: "the team", bold: true, italic: true, underline: true }, { text: " that " }, { text: "rebuilt 支付平台", link: "https://example.com/a?b=c" }, { text: ", * see [1] <u>" }];
  expect(markdownRuns(written(runs))).toEqual(runs);
});

test("a break in a block is written as Markdown writes one, a backslash at the line's end, and reads back as a break in the same words", () => {
  const block = (text: string, marks: Partial<RichRun> = {}, indent = "") => blockAsMarkdown({ runs: [{ text, ...marks }] }, indent);
  // The line under a break stands as far in as the block's words do in a list, the rest of its room being its own. A break with nothing after it is not written.
  expect(block("Led the team:\n  the design system", {}, "  ")).toBe("Led the team:\\\n    the design system");
  expect(block("a\n\nb")).toBe("a\\\n\\\nb");
  expect(block("a\n")).toBe("a");
  expect(block("a\n \n")).toBe("a");
  expect(block("\na")).toBe("\\\na");
  // A mark is made and closed on one line: a stretch is made in its marks between two breaks.
  expect(block("a\nb", { bold: true })).toBe("**a**\\\n**b**");
  expect(block("a\nb", { bold: true }, "    ")).toBe("**a**\\\n    **b**");
  expect(block("a\n", { bold: true })).toBe("**a**");
  // On a line a break starts, what would make a block of the line is written after a backslash as on the first.
  expect(block("One\n- two\n# three\n1. four\n---\n  + five")).toBe("One\\\n\\- two\\\n\\# three\\\n1\\. four\\\n\\---\\\n  \\+ five");
  // A break written outside the marks that part a run of the words comes back at the start of the words after it, made of nothing, and where words
  // come before it is made as they are. So it stands in the run it stood in when it was written; at the start of the words it is made of nothing.
  expect(markdownRuns("**a**\n**b**")).toEqual([{ text: "a\nb", bold: true }]);
  expect(markdownRuns("**a**\nb")).toEqual([{ text: "a\n", bold: true }, { text: "b" }]);
  expect(markdownRuns("\n**b**")).toEqual([{ text: "\n" }, { text: "b", bold: true }]);
  expect(markdownRuns("<u>a</u>\n<u>b</u> and \nmore")).toEqual([{ text: "a\nb", underline: true }, { text: " and \nmore" }]);
  expect(markdownRuns("[x](https://e.com)\n[y](https://e.com)")).toEqual([{ text: "x\ny", link: "https://e.com" }]);
  // The space beside the break is written outside the marks as the break is, and comes back the same way: made as the words before the break are.
  expect(markdownRuns("**a** \n b")).toEqual([{ text: "a \n ", bold: true }, { text: "b" }]);
  expect(markdownRuns("**a** \n **b**")).toEqual([{ text: "a \n b", bold: true }]);
  // A backslash before the end of a line that nothing continues is a character of the text.
  expect(markdownRuns("C:\\")).toEqual([{ text: "C:\\" }]);
  // What is written of a block reads back as the block, its breaks where they were.
  const blocks: RichText[0]["runs"][] = [
    [{ text: "Led the team:\nthe design system" }],
    [{ text: "a\nb", bold: true }],
    [{ text: "a\n", bold: true }, { text: "b" }],
    [{ text: "x\ny\n", link: "https://en.wikipedia.org/wiki/Foo_(bar)" }, { text: "z" }],
    [{ text: "One\n\nTwo\n  three\n- four" }],
  ];
  for (const runs of blocks) {
    const out = blockAsMarkdown({ runs }, "  ");
    expect(markdownRuns(out.replace(/\\\n {0,2}/g, "\n"))).toEqual(runs);
  }
});
