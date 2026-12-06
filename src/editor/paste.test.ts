import { expect, test } from "nsh/test";
import { readPaste } from "./paste";

test("a paste of Markdown comes in as its words, with the `**` read as bold", () => {
  expect(readPaste({ text: "Ship **fast** and **clean**.", html: "" })).toEqual({ text: "Ship fast and clean.", bold: [[5, 9], [14, 19]] });
  expect(readPaste({ text: "三年**后端**经验", html: "" })).toEqual({ text: "三年后端经验", bold: [[2, 4]] });
  // An asterisk that marks nothing is a character, and a text with no mark in it is taken as it is.
  expect(readPaste({ text: "2*3 = 6", html: "" })).toEqual({ text: "2*3 = 6", bold: [] });
  expect(readPaste({ text: "**never closed", html: "" })).toEqual({ text: "**never closed", bold: [] });
  expect(readPaste({ text: "", html: "" })).toBeNull();
});

test("a paste of rich text comes in as its words, with what was bold kept bold", () => {
  // As a browser or an office suite copies it.
  expect(readPaste({ text: "not what the html says", html: "<p>Ship <b>fast</b> and <strong>clean</strong>.</p>" })).toEqual({ text: "Ship fast and clean.", bold: [[5, 9], [14, 19]] });
  // By a style, as a word processor writes it; in Chinese as in English.
  expect(readPaste({ text: "", html: '三年<span style="font-weight: bold; color: red">后端</span>经验' })).toEqual({ text: "三年后端经验", bold: [[2, 4]] });
  expect(readPaste({ text: "", html: '<span style="font-weight:700">Led</span> the team' })).toEqual({ text: "Led the team", bold: [[0, 3]] });
  // A weight that is not bold is not bold.
  expect(readPaste({ text: "", html: '<span style="font-weight: 500">Medium</span>' })).toBeNull();
  // Entities are the characters they stand for, a tag that closes nothing is forgotten, and a paste ends on its last word.
  expect(readPaste({ text: "", html: "<b>R&amp;D &#20013;&#x5fc3;</b> </strong></p>" })).toEqual({ text: "R&D 中心", bold: [[0, 6]] });
  // Space in the source is one space, as a browser reads it.
  expect(readPaste({ text: "", html: "<div>\n  <b>Led</b>\n  the team\n</div>" })).toEqual({ text: "Led the team", bold: [[0, 3]] });
});

test("lines of rich text stay lines, and what is not text of the page is left out", () => {
  const html = "<ul><li><b>First</b></li><li>Second</li></ul><div>Third<br/>Fourth</div><script>var <b>x</b>;</script><!-- <b>note</b> --><p>Fifth</p>";
  expect(readPaste({ text: "", html })).toEqual({ text: "First\nSecond\n\nThird\nFourth\n\nFifth", bold: [[0, 5]] });
  // An empty line between paragraphs, and one line between the items of a list.
  expect(readPaste({ text: "", html: "<p><b>a</b></p><p>b</p>" })).toEqual({ text: "a\n\nb", bold: [[0, 1]] });
  // …and one line between the items of a list, whatever space the source puts around them.
  expect(readPaste({ text: "", html: "<ul>\n  <li><b>a</b></li>\n  <li>b</li>\n</ul>" })).toEqual({ text: "a\nb", bold: [[0, 1]] });
});

test("rich text that says nothing of bold gives way to the plain text, read for Markdown", () => {
  // A page copied with formatting but nothing bold: its text is the plain text of the paste.
  expect(readPaste({ text: "Ship **fast**.", html: "<p>Ship <em>fast</em>.</p>" })).toEqual({ text: "Ship fast.", bold: [[5, 9]] });
  expect(readPaste({ text: "Plain words", html: '<span style="font-family: serif">Plain words</span>' })).toEqual({ text: "Plain words", bold: [] });
  // Rich text with bold in it is taken as it is, marks and all.
  expect(readPaste({ text: "**Fast**", html: "<b>**Fast**</b>" })).toEqual({ text: "**Fast**", bold: [[0, 8]] });
});
