// The inline marks of Markdown on their own: read into runs, and written back
// as what reads the same.
import { expect, test } from "nsh/test";
import { blockAsMarkdown, markdownRuns } from "./inline";
import type { RichText } from "../domain/rich";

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
  // A link is kept only where the app opens it.
  expect(markdownRuns("[x](javascript:alert(1))")).toEqual([{ text: "[x](javascript:alert(1))" }]);
  expect(markdownRuns("me@example.com stays words")).toEqual([{ text: "me@example.com stays words" }]);
});

test("a block is written as the line that reads back as it", () => {
  const written = (runs: RichText[0]["runs"]) => blockAsMarkdown({ runs });
  expect(written([{ text: "plain words" }])).toBe("plain words");
  expect(written([{ text: "Led " }, { text: "the team", bold: true, italic: true }, { text: " that " }, { text: "rebuilt", underline: true }, { text: " " }, { text: "支付平台", italic: true }, { text: ", see " }, { text: "the write-up", link: "https://example.com/post" }])).toBe(
    "Led ***the team*** that <u>rebuilt</u> *支付平台*, see [the write-up](https://example.com/post)",
  );
  // Space stays outside the marks, as Markdown reads no mark that opens or closes in space.
  expect(written([{ text: "a " }, { text: " run ", bold: true }, { text: " b" }])).toBe("a  **run**  b");
  // A character Markdown would read as a mark of its own is written after a backslash.
  expect(written([{ text: "2*3 = 6, a \\ backslash, [in brackets], <u>not an underline</u>, <https://e.com>" }])).toBe("2\\*3 = 6, a \\\\ backslash, \\[in brackets\\], \\<u>not an underline\\</u>, \\<https://e.com>");
  // A line that starts as a heading, a quote or a list item starts after a backslash.
  for (const line of ["# a heading", "> quoted", "- a dash", "* a star", "+ a plus", "1. a number", "1) another"]) {
    const out = written([{ text: line }]);
    expect(out === line ? `${line} is written as it is` : "written apart").toBe("written apart");
    // What comes back is the line as it was, which is written again as it was written.
    expect(markdownRuns(out)).toEqual([{ text: line }]);
    expect(written(markdownRuns(out))).toBe(out);
  }
  expect(written([{ text: "1. a number" }])).toBe("1\\. a number");
  // A number sign or a digit that makes no heading and no list item is written as it is.
  expect(written([{ text: "#1 in sales, and 1.5 billion" }])).toBe("#1 in sales, and 1.5 billion");
  // Every line of runs reads back as the same runs.
  const runs: RichText[0]["runs"] = [{ text: "Led " }, { text: "the team", bold: true, italic: true, underline: true }, { text: " that " }, { text: "rebuilt 支付平台", link: "https://example.com/a?b=c" }, { text: ", * see [1] <u>" }];
  expect(markdownRuns(written(runs))).toEqual(runs);
});
