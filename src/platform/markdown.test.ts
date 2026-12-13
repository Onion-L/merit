import { expect, test } from "nsh/test";
import { createSampleResume } from "../domain/sample";
import { isResumeEmpty } from "../domain/resume";
import type { CustomModule, OrderedModule, Resume, SectionKey } from "../domain/resume";
import { bulletRich, emptyRich, legacyRich, plainRich } from "../domain/rich";
import type { RichText } from "../domain/rich";
import { coerceResume, parseBackup, toBackup } from "../domain/backup";
import { DataError } from "../domain/backup";
import { parseMarkdown, periodIn, sectionOfHeading, toMarkdown, assertReadable } from "./markdown";
import { markdownRuns } from "./inline";
import { installTranslations } from "../i18n";

installTranslations();

/** A record as it reads, without the id each reading makes anew. */
const withoutId = <T extends { id: string }>(entry: T): Omit<T, "id"> => {
  const { id, ...rest } = entry;
  void id;
  return rest;
};

/** A module of the user's own as it reads, without the id each reading makes anew — the ids of its records with it. */
const ownWords = (module: CustomModule) => ({ kind: module.kind, title: module.title, content: module.content, records: module.records.map(withoutId) });

const round = (resume: Resume, language: "zh" | "en"): Resume => {
  const back = coerceResume({ ...parseMarkdown(toMarkdown(resume, language)), name: resume.name });
  expect(back).not.toBeNull();
  return back ?? resume;
};

test("a resume written as plain lines, as a text PDF writes it, is read into its sections and records", () => {
  // No marks at all: a section's name is a line of its own, and a record's name, what it was and when are one line, its parts apart.
  const plain = [
    "林小雨",
    "年龄：24 岁",
    "+86 138 0000 0000 · lin@example.com · https://example.com/lin-yu",
    "教育经历",
    "某某大学 · 计算机 · 本科 · 2020/09 - 2024/06",
    "第二大学 · 软件工程 · 硕士 · 2024/09 - 2026/06",
    "工作经验",
    "甲公司 · 工程师 · 2024/01 - 2024/12",
    "负责甲项目。",
    "乙公司 · 高级工程师 · 2025/01 - 至今",
    "负责乙项目。",
  ].join("\n");
  const back = coerceResume(parseMarkdown(plain));
  expect(back).not.toBeNull();
  expect(back?.basics.name).toBe("林小雨");
  expect(back?.basics.email).toBe("lin@example.com");
  expect(back?.basics.phone).toBe("+86 138 0000 0000");
  expect(back?.basics.website).toBe("https://example.com/lin-yu");
  // An age is not a title.
  expect(back?.basics.title).toBe("");
  expect(back?.education.length).toBe(2);
  expect(back?.education[0].school).toBe("某某大学");
  expect(back?.education[0].degree).toBe("计算机");
  expect(back?.education[0].field).toBe("本科");
  expect(back?.education[0].start).toBe("2020-09");
  expect(back?.education[1].school).toBe("第二大学");
  expect(back?.work.length).toBe(2);
  expect(back?.work[0].company).toBe("甲公司");
  expect(back?.work[0].role).toBe("工程师");
  expect(back?.work[0].description).toEqual(bulletRich(["负责甲项目。"]));
  expect(back?.work[1].company).toBe("乙公司");
  expect(back?.work[1].current).toBe(true);
  // An age is not a title; said on a line of its own it is an extra of the head, where it used to be only skipped.
  expect(back?.basics.title).toBe("");
  expect(back?.basics.extras.map((extra) => [extra.label, extra.value])).toEqual([["年龄", "24 岁"]]);
});

test("a school line the page wrapped reads whole: the word the column left out goes on the field, not a school of its own", () => {
  // A narrow page wraps a record's line between its field's words: the one word under it belongs to the field, where its
  // degree and its field are said and its time is kept.
  const plain = ["# Ann Lee", "## Education", "### Eastfield College, Bachelor, Software · Sep 2015 – Jun 2019", "Engineering"].join("\n");
  const back = coerceResume(parseMarkdown(plain));
  expect(back).not.toBeNull();
  expect(back?.education.length).toBe(1);
  expect(back?.education[0].school).toBe("Eastfield College");
  expect(back?.education[0].degree).toBe("Bachelor");
  expect(back?.education[0].field).toBe("Software Engineering");
  expect(back?.education[0].start).toBe("2015-09");
  expect(back?.education[0].end).toBe("2019-06");
});

test("a school's own name under a finished school starts the next school, whatever the record before it holds", () => {
  // A name of its own is not the words of the field: the next school's name stands under the record before it with its
  // own time under it again, which the words a column wrapped out of a field are never followed by.
  const plain = ["# Ann Lee", "## Education", "### Eastfield College, Bachelor, Software · Sep 2015 – Jun 2019", "Westfield Academy", "2019/09 - 2023/06"].join("\n");
  const back = coerceResume(parseMarkdown(plain));
  expect(back).not.toBeNull();
  expect(back?.education.length).toBe(2);
  expect(back?.education[0].field).toBe("Software");
  expect(back?.education[1].school).toBe("Westfield Academy");
  expect(back?.education[1].degree).toBe("");
  expect(back?.education[1].start).toBe("2019-09");
});

test("a school's name of its own in the resume's own language starts the next school too", () => {
  // A school's name in Chinese carries no space for the reader to tell it by: what it is owed is its time, and the line
  // under it says it — the name starts the school, and the record before it keeps its field whole.
  const plain = ["# 林小雨", "## 教育经历", "### 某某大学, Bachelor, 软件 · 2020/09 - 2024/06", "南山学院", "软件工程 · 硕士 · 2021/09 - 2023/06"].join("\n");
  const back = coerceResume(parseMarkdown(plain));
  expect(back).not.toBeNull();
  expect(back?.education.length).toBeGreaterThanOrEqual(2);
  expect(back?.education[0].school).toBe("某某大学");
  expect(back?.education[0].field).toBe("软件");
  expect(back?.education[1].school).toBe("南山学院");
});

test("the head's extras are written as lines of their own and come back whole, whatever their value says", () => {
  const resume: Resume = {
    ...createSampleResume(),
    basics: {
      ...createSampleResume().basics,
      extras: [
        { id: "x1", label: "博客", value: "https://blog.example.com" },
        { id: "x2", label: "备用电话", value: "+86 138 0000 0000" },
        { id: "x3", label: "WeChat", value: "wx-12345" },
      ],
    },
  };
  const text = toMarkdown(resume, "zh");
  // A line a pair, said as the resume's language says a label and its value, after the line of the ways to reach the person.
  expect(text).toContain("博客：https://blog.example.com");
  expect(text).toContain("备用电话：+86 138 0000 0000");
  expect(text).toContain("WeChat：wx-12345");
  expect(text.indexOf("WeChat：wx-12345")).toBeGreaterThan(text.indexOf("example.com/sam-taylor"));
  // The same resume asked in English says its pairs with the English colon.
  expect(toMarkdown(resume, "en")).toContain("WeChat: wx-12345");
  const back = round(resume, "zh");
  // The values an address or a phone would read as come back as the words they were, in the order they stood.
  expect(back.basics.extras.map((extra) => [extra.label, extra.value])).toEqual([["博客", "https://blog.example.com"], ["备用电话", "+86 138 0000 0000"], ["WeChat", "wx-12345"]]);
  expect(back.basics.title).toBe("Product Engineer");
  // A pair with a side empty is written nowhere, as it is rendered nowhere.
  const half = { ...resume, basics: { ...resume.basics, extras: [{ id: "h1", label: "半条", value: "" }] } };
  expect(toMarkdown(half, "zh")).not.toContain("半条");
});

test("a labeled line before the first section is an extra of the head; a bullet, a mixed line and a bare address are not", () => {
  const read = parseMarkdown(["林小雨", "- 微信：wx_12345", "lin@example.com · 年龄：24 岁", "Website: https://example.com/x", "https://plain.example.com", "微信：wx_12345"].join("\n"));
  // The bullet belongs to no one yet, and the mixed line reads by its pieces, as before; the labeled lines are extras now —
  // 「Website: …」 among them, where the address used to be taken for the website field — while a bare address on its own
  // line reaches the website as it did.
  expect(read.basics?.extras.map((extra) => [extra.label, extra.value])).toEqual([["Website", "https://example.com/x"], ["微信", "wx_12345"]]);
  expect(read.basics?.email).toBe("lin@example.com");
  expect(read.basics?.website).toBe("https://plain.example.com");
  expect(read.basics?.title).toBe("");
});

test("a file with nothing but extra lines is still no resume", () => {
  expect(() => assertReadable(parseMarkdown("微信：wx_12345\n求职状态：随时到岗"))).toThrow(DataError);
});

test("the sample resume survives a trip through Markdown", () => {
  const sample = createSampleResume();
  const back = round(sample, "en");
  expect(back.basics.name).toBe("Sam Taylor");
  expect(back.basics.title).toBe("Product Engineer");
  expect(back.basics.email).toBe(sample.basics.email);
  expect(back.basics.phone).toBe(sample.basics.phone);
  expect(back.basics.location).toBe(sample.basics.location);
  expect(back.basics.website).toBe(sample.basics.website);
  expect(back.work.length).toBe(sample.work.length);
  expect(withoutId(back.work[0])).toEqual(withoutId(sample.work[0]));
  expect(back.work[1].company).toBe("Fabrikam Labs");
  expect(back.work[1].description).toEqual(sample.work[1].description);
  expect(withoutId(back.education[0])).toEqual(withoutId(sample.education[0]));
  expect(back.education[1].school).toBe("Eastfield College");
  // Skills is one text: its lines come back as the paragraphs they were written as.
  expect(back.skills).toEqual(sample.skills);
  // A job still held reads as held: no end, and the present mark.
  expect(back.work[0].current).toBe(true);
  expect(back.work[0].end).toBe("");
  expect(withoutId(back.languages[0])).toEqual(withoutId(sample.languages[0]));
});

test("a skills line stays whole when it is read, a point of the text as it was written", () => {
  const read = parseMarkdown(
    "## Skills\n\n- Git, CI/CD, end-to-end testing — Tooling\n- Figma — Advanced\n\n## Languages\n\n- Chinese, Mandarin — Native\n\n## Certificates\n\n- Cloud Developer Certificate, Example Cloud (Jun 2024)\n- First Aid — Red Cross\n",
  );
  expect(read.skills).toEqual(bulletRich(["Git, CI/CD, end-to-end testing — Tooling", "Figma — Advanced"]));
  // A level as the page prints it reads back as the level the fields keep.
  expect(read.languages?.map(withoutId)).toEqual([{ name: "Chinese, Mandarin", proficiency: "native" }]);
  expect(read.certificates?.map(withoutId)).toEqual([
    { name: "Cloud Developer Certificate", issuer: "Example Cloud", date: "2024-06" },
    { name: "First Aid", issuer: "Red Cross", date: "" },
  ]);
});

test("a certificate keeps its issuer and its date apart, however the line divides them", () => {
  // The app's own line; a PDF's, where the parts come apart with a dot; a date in brackets; a date alone; a Chinese year; a bold line, which reads as a heading.
  const read = parseMarkdown(
    "## Certificates\n\n- Cloud Developer Certificate · Example Cloud, Jun 2024\n- AWS Certified Solutions Architect · Associate\n- First Aid — Red Cross\n- PMP · 2021 年\n### Accessibility Specialist, Example Institute, Nov 2023\n- Food Handler\n",
  );
  expect(read.certificates?.map(withoutId)).toEqual([
    { name: "Cloud Developer Certificate", issuer: "Example Cloud", date: "2024-06" },
    { name: "AWS Certified Solutions Architect", issuer: "Associate", date: "" },
    { name: "First Aid", issuer: "Red Cross", date: "" },
    { name: "PMP", issuer: "", date: "2021" },
    { name: "Accessibility Specialist", issuer: "Example Institute", date: "2023-11" },
    { name: "Food Handler", issuer: "", date: "" },
  ]);
});

test("the lines a text PDF writes a record in are read as the records they name", () => {
  // Bold lines come out of the reader as headings; a record's name, what the person was there and when are on one line, its place on the next.
  const pdf = [
    "## Work Experience",
    "### Northwind Studio, Product Engineer · Mar 2023 – Present",
    "New York, USA · Mar 2023 – Present",
    "- Led the design system work.",
    "### Cloud Lab · Jan 2022 – Mar 2023",
    "Senior Engineer",
    "Austin, USA",
    "- Shipped the usage dashboards.",
    "### Acme, Inc. · 2019 – 2021",
    "- Kept the lights on.",
    "Acme Inc., Senior Engineer · 2018 – 2019",
    "- Wrote the first commit.",
    "Fabrikam Labs, Frontend Engineer · Jun 2021 – Feb 2023",
    "Remote · Jun 2021 – Feb 2023",
    "- Built the dashboard.",
    "## Education",
    "### Northgate University, Master, Computer Science · Sep 2019 – May 2021",
    "Eastfield College, Bachelor, Software Engineering · Sep 2015 – Jun 2019",
    "### University of California, Berkeley · 2012 – 2014",
    "## Projects",
    "### Planboard — Lead Developer · 2021 – 2022",
    "### Map Maker, Designer · 2020 – 2021",
    "## Certificates",
    "### Cloud Developer Certificate, Example Cloud · Jun 2024",
    "Accessibility Specialist, Example Institute · Nov 2023",
  ].join("\n");
  const back = coerceResume(parseMarkdown(pdf));
  expect(back?.work.map((job) => [job.company, job.role, job.location, job.start, job.end, job.current, job.description.length])).toEqual([
    ["Northwind Studio", "Product Engineer", "New York, USA", "2023-03", "", true, 1],
    ["Cloud Lab", "Senior Engineer", "Austin, USA", "2022-01", "2023-03", false, 1],
    ["Acme, Inc.", "", "", "2019", "2021", false, 1],
    ["Acme Inc.", "Senior Engineer", "", "2018", "2019", false, 1],
    ["Fabrikam Labs", "Frontend Engineer", "Remote", "2021-06", "2023-02", false, 1],
  ]);
  // A school's name keeps its comma where what follows is not called as a degree is.
  expect(back?.education.map((school) => [school.school, school.degree, school.field, school.start, school.end])).toEqual([
    ["Northgate University", "Master", "Computer Science", "2019-09", "2021-05"],
    ["Eastfield College", "Bachelor", "Software Engineering", "2015-09", "2019-06"],
    ["University of California, Berkeley", "", "", "2012", "2014"],
  ]);
  expect(back?.projects.map((project) => [project.name, project.role, project.start, project.end])).toEqual([
    ["Planboard", "Lead Developer", "2021", "2022"],
    ["Map Maker", "Designer", "2020", "2021"],
  ]);
  expect(back?.certificates.map(withoutId)).toEqual([
    { name: "Cloud Developer Certificate", issuer: "Example Cloud", date: "2024-06" },
    { name: "Accessibility Specialist", issuer: "Example Institute", date: "2023-11" },
  ]);
});

test("a record with only a start is read as written, and a year only said is not its time", () => {
  // The app writes a project with one date as "link · Jan 2023"; a text PDF writes a Chinese school's line and a project's line with commas.
  const read = coerceResume(
    parseMarkdown(
      [
        "## 项目经历",
        "",
        "### 指标中心 — 产品负责人",
        "example.com/metrics · 2023.1",
        "- 统一指标口径",
        "",
        "### 看板",
        "2020",
        "",
        "指标中心, 产品负责人 · 2023.1",
        "",
        "## 教育经历",
        "",
        "江北大学, 硕士, 软件工程 · 2017.9 – 2019.6",
        "南山学院, 学士, 信息管理 · 2013.9 – 2017.6",
        "### University of California, Berkeley",
        "Class of 2014",
        "",
        "## Work Experience",
        "",
        "### Northwind Studio — Product Engineer",
        "*Remote · Mar 2023 – Present*",
        "Won an award · 2020",
        "Acme Inc., Senior Engineer · 2018",
      ].join("\n"),
    ),
  );
  expect(read?.projects.map((project) => [project.name, project.role, project.link, project.start, project.end])).toEqual([
    ["指标中心", "产品负责人", "example.com/metrics", "2023-01", ""],
    ["看板", "", "", "2020", ""],
    ["指标中心", "产品负责人", "", "2023-01", ""],
  ]);
  // A school's name keeps its comma where what follows is not called as a degree is; a year said under it is only said.
  expect(read?.education.map((school) => [school.school, school.degree, school.field, school.start, school.end, school.notes])).toEqual([
    ["江北大学", "硕士", "软件工程", "2017-09", "2019-06", emptyRich()],
    ["南山学院", "学士", "信息管理", "2013-09", "2017-06", emptyRich()],
    ["University of California, Berkeley", "", "", "", "", bulletRich(["Class of 2014"])],
  ]);
  // A year said under a job that has its time is a point of it; the next job's line, in one date, is a job of its own.
  expect(read?.work.map((job) => [job.company, job.role, job.start, job.end, job.description])).toEqual([
    ["Northwind Studio", "Product Engineer", "2023-03", "", bulletRich(["Won an award · 2020"])],
    ["Acme Inc.", "Senior Engineer", "2018", "", emptyRich()],
  ]);
  // What the app writes for a project with one date reads back as it was.
  const resume = createSampleResume();
  resume.projects.push({ id: "planboard", name: "Planboard", role: "Lead Developer", link: "example.com/planboard", start: "2023-01", end: "", description: bulletRich(["Made the timetable."]) });
  expect(round(resume, "en").projects.map((project) => [project.name, project.role, project.link, project.start, project.end, project.description])).toEqual([
    ["Planboard", "Lead Developer", "example.com/planboard", "2023-01", "", bulletRich(["Made the timetable."])],
  ]);
});

test("Markdown in English and in Chinese is read into the right sections", () => {
  const english = parseMarkdown(`
# Ada Lovelace
**Analytical Engine pioneer** · ada@example.com · +44 20 7946 0958 · London · github.com/ada

## Summary
First programmer.

## Experience
### Babbage Lab — Mathematician
*London · Jan 1843 – Present*
- Wrote the first algorithm.
- Notes on the Analytical Engine.

## Education
### University of Somewhere
BA, Mathematics · 1832 – 1836
- Honours

## Projects
### Notes
https://example.com/notes
- Translated the memoir.

## Skills
- Algorithms — advanced
- Mathematics

## Certificates
- Founder's Medal, Royal Society (Jun 1843)

## Languages
- English — Native
`);
  expect(english.basics?.name).toBe("Ada Lovelace");
  expect(english.basics?.title).toBe("Analytical Engine pioneer");
  expect(english.basics?.email).toBe("ada@example.com");
  expect(english.basics?.phone).toBe("+44 20 7946 0958");
  expect(english.basics?.location).toBe("London");
  expect(english.basics?.website).toBe("github.com/ada");
  expect(english.summary).toEqual(plainRich("First programmer."));
  expect(english.work?.[0]).toMatchObject({ company: "Babbage Lab", role: "Mathematician", location: "London", start: "1843-01", end: "", current: true });
  expect(english.work?.[0].description).toEqual(bulletRich(["Wrote the first algorithm.", "Notes on the Analytical Engine."]));
  expect(english.education?.[0]).toMatchObject({ school: "University of Somewhere", degree: "BA", field: "Mathematics", start: "1832", end: "1836", notes: bulletRich(["Honours"]) });
  expect(english.projects?.[0]).toMatchObject({ name: "Notes", link: "https://example.com/notes", description: bulletRich(["Translated the memoir."]) });
  expect(english.skills).toEqual(bulletRich(["Algorithms — advanced", "Mathematics"]));
  expect(english.certificates?.[0]).toMatchObject({ name: "Founder's Medal", issuer: "Royal Society", date: "1843-06" });
  expect(english.languages?.[0]).toMatchObject({ name: "English", proficiency: "native" });

  const chinese = parseMarkdown(`
# 王小明

后端工程师 | 北京 | xm@example.com | 138 0000 0000

## 个人简介
五年后端经验。

## 工作经历
### 某某公司 — 高级后端工程师
北京 · 2021.03 – 至今
- 负责订单系统重构
- 带领 5 人团队

### 上一家公司：后端工程师
*上海 · 2019.07 - 2021.02*
- 维护支付服务

## 教育经历
### 某某大学
本科，计算机科学 · 2015.09 – 2019.06
- 保研资格

## 技能
- Go — 精通
- MySQL

## 证书
- 软件设计师，工信部 (2020.11)

## 语言能力
- 英语 — 流利
`);
  expect(chinese.basics?.name).toBe("王小明");
  expect(chinese.basics?.title).toBe("后端工程师");
  expect(chinese.basics?.location).toBe("北京");
  expect(chinese.basics?.email).toBe("xm@example.com");
  expect(chinese.basics?.phone).toBe("138 0000 0000");
  expect(chinese.summary).toEqual(plainRich("五年后端经验。"));
  expect(chinese.work?.length).toBe(2);
  expect(chinese.work?.[0]).toMatchObject({ company: "某某公司", role: "高级后端工程师", location: "北京", start: "2021-03", end: "", current: true });
  expect(chinese.work?.[0].description).toEqual(bulletRich(["负责订单系统重构", "带领 5 人团队"]));
  expect(chinese.work?.[1]).toMatchObject({ company: "上一家公司", role: "后端工程师", location: "上海", start: "2019-07", end: "2021-02", current: false });
  expect(chinese.education?.[0]).toMatchObject({ school: "某某大学", degree: "本科", field: "计算机科学", start: "2015-09", end: "2019-06", notes: bulletRich(["保研资格"]) });
  expect(chinese.skills).toEqual(bulletRich(["Go — 精通", "MySQL"]));
  expect(chinese.certificates?.[0]).toMatchObject({ name: "软件设计师", issuer: "工信部", date: "2020-11" });
  expect(chinese.languages?.[0]).toMatchObject({ name: "英语", proficiency: "fluent" });
  expect(chinese.style?.font).toBe("system");
});

test("a span of time is found in each of the ways it is written", () => {
  expect(periodIn("Jan 1843 – Present")).toEqual({ start: "1843-01", end: "", current: true });
  expect(periodIn("Berlin, Germany · Dec 2025 – Aug 2026")).toEqual({ start: "2025-12", end: "2026-08", current: false });
  expect(periodIn("上海 · 2021.03 – 至今")).toEqual({ start: "2021-03", end: "", current: true });
  expect(periodIn("London · 2019.07 - 2021.02")).toEqual({ start: "2019-07", end: "2021-02", current: false });
  expect(periodIn("2015.09 – 2019.06")).toEqual({ start: "2015-09", end: "2019-06", current: false });
  expect(periodIn("2020年3月 至 2021年5月")).toEqual({ start: "2020-03", end: "2021-05", current: false });
  expect(periodIn("BA, Mathematics · 1832 – 1836")).toEqual({ start: "1832", end: "1836", current: false });
  expect(periodIn("Jun 1843")).toBeNull();
  expect(periodIn("Version 2 of the 2019 – 2021 plan")).toEqual({ start: "2019", end: "2021", current: false });
});

test("headings are matched by what they mean, and nothing read means nothing to import", () => {
  expect(sectionOfHeading("Work Experience")).toBe("work");
  expect(sectionOfHeading("## 专业技能")).toBe("skills");
  expect(sectionOfHeading("Certifications & Awards")).toBe("certificates");
  expect(sectionOfHeading("Hobbies")).toBeNull();
  expect(() => assertReadable(parseMarkdown("- a\n- b"))).toThrow(DataError);
  expect(() => assertReadable(parseMarkdown("# Name\n\n## Experience\n- did things"))).not.toThrow();
  // A line of text with no section under it is a name: a text PDF's first line.
  expect(parseMarkdown("林小雨").basics?.name).toBe("林小雨");
  // A section's name in the singular is the same section; a word that merely starts like one is no section.
  for (const [heading, section] of [["Skill", "skills"], ["Work Experiences", "work"], ["Professional Experiences", "work"], ["Language", "languages"], ["Certification", "certificates"], ["Award", "certificates"]] as const) {
    expect(`${heading}: ${sectionOfHeading(heading)}`).toBe(`${heading}: ${section}`);
  }
  expect(sectionOfHeading("Experienced Python Developer")).toBeNull();
});

test("what is empty is left out of the Markdown, as it is off the page", () => {
  const resume = createSampleResume();
  resume.work.push({ id: "nothing", company: " ", role: "", location: "", start: "", end: "", current: false, description: bulletRich(["", " "]) });
  resume.skills = emptyRich();
  resume.basics.name = "   ";
  const text = toMarkdown(resume);
  // No empty heading, no empty point: nothing a reader would take for a record.
  for (const line of text.split("\n")) expect(line.trim() === "###" || line.trim() === "-" ? `an empty record: "${line}"` : "a line with something in it").toBe("a line with something in it");
  // A resume not yet named is not given a word in its place.
  expect(text).not.toMatch(/^# (Resume|简历)$/m);
});

test("the Markdown is written in the resume's own language, whichever the app shows", () => {
  const english = createSampleResume();
  expect(toMarkdown(english)).toContain("## Experience");
  expect(toMarkdown(english)).toContain("Mar 2023 – Present");
  const chinese = { ...createSampleResume(), basics: { ...createSampleResume().basics, name: "王小明" } };
  expect(toMarkdown(chinese)).toContain("## 工作经历");
  expect(toMarkdown(chinese)).toContain("2023年3月 – 至今");
  // Asked for in another language, it is written in that one.
  expect(toMarkdown(chinese, "en")).toContain("## Experience");
});

test("the Markdown follows the resume's order, leaves out what is hidden, and names a section as its user does", () => {
  const sample = createSampleResume();
  const sectionOrder: OrderedModule[] = ["skills", "work", "summary", "education", "projects", "certificates", "languages"];
  const resume: Resume = { ...sample, projects: [{ id: "orbit", name: "Orbit Tracker", role: "Lead", link: "", start: "2022-01", end: "2022-06", description: bulletRich(["Built a tracker."]) }], sectionOrder, hidden: ["languages"], sectionTitles: { work: "Building things" } };
  const text = toMarkdown(resume, "en");
  expect(
    text
      .split("\n")
      .filter((line) => line.startsWith("## "))
      .map((line) => line.slice(3)),
  ).toEqual(["Skills", "Building things", "Summary", "Education", "Projects", "Certificates"]);
  // The hidden section's records are nowhere in the file, and a moved one's are.
  expect(text).not.toContain("Spanish");
  expect(text).toContain("Orbit Tracker");
  expect(text).not.toContain("Experience");
});

test("what the summary makes of its words is written in Markdown's marks, and read back as it was", () => {
  // As a file from before the summary was a rich text kept it.
  const words = "Led the team that rebuilt 支付平台.\n\nA line of its own, with a * mark.";
  const summary = legacyRich(words, ["the team", "支付平台", "* mark"].map((needle): [number, number] => [words.indexOf(needle), words.indexOf(needle) + needle.length]));
  const resume: Resume = { ...createSampleResume(), summary };
  const text = toMarkdown(resume, "en");
  expect(text).toContain("Led **the team** that rebuilt **支付平台**.");
  // An asterisk of the text's own is kept from standing for a mark, inside a bold run as outside one.
  expect(text).toContain("A line of its own, with a **\\* mark**.");
  expect(round(resume, "en").summary).toEqual(summary);
  // A summary with nothing made of its words is written as it was, and read as it was.
  const plain = plainRich("A line of its own, with a * mark.");
  expect(round({ ...resume, summary: plain }, "en").summary).toEqual(plain);
  expect(toMarkdown({ ...resume, summary: plain }, "en")).toContain("with a \\* mark.");
  // Italic is between single asterisks, bold in italic between three, underline inside `<u>`, a link as its words and its address.
  const made: RichText = [
    {
      runs: [{ text: "Led " }, { text: "the team", bold: true, italic: true }, { text: " that " }, { text: "rebuilt", underline: true }, { text: " " }, { text: "支付平台", italic: true }, { text: ", see " }, { text: "the write-up", link: "https://example.com/post" }, { text: " [draft] <u>x</u>." }],
    },
  ];
  expect(toMarkdown({ ...resume, summary: made }, "en")).toContain("Led ***the team*** that <u>rebuilt</u> *支付平台*, see [the write-up](https://example.com/post) \\[draft\\] \\<u>x\\</u>.");
  expect(round({ ...resume, summary: made }, "en").summary).toEqual(made);
  // A paragraph that starts as a heading, a quote or a list item is read back as the paragraph it is.
  const starts = plainRich("# a heading\n> quoted\n- a dash\n1. a number\n1) another");
  expect(toMarkdown({ ...resume, summary: starts }, "en")).toContain("\\# a heading\n\n\\> quoted\n\n\\- a dash\n\n1\\. a number\n\n1\\) another");
  expect(round({ ...resume, summary: starts }, "en").summary).toEqual(starts);
  // What another tool writes is read the same way: on a line, as a bullet, or under a deeper heading.
  const read = coerceResume(parseMarkdown(["## Summary", "", "**Ship** fast: 3 years **后端**经验.", "", "2*3 is six, and **this never closes."].join("\n")));
  expect(read?.summary).toEqual([
    { runs: [{ text: "Ship", bold: true }, { text: " fast: 3 years " }, { text: "后端", bold: true }, { text: "经验." }] },
    { runs: [{ text: "2*3 is six, and **this never closes." }] },
  ]);
  const headed = coerceResume(parseMarkdown(["## 个人简介", "### **重点**在这里", "- **第二条** with marks"].join("\n")));
  expect(headed?.summary).toEqual([{ runs: [{ text: "重点", bold: true }, { text: "在这里" }] }, { runs: [{ text: "第二条", bold: true }, { text: " with marks" }] }]);
});

test("a record's points keep their marks and their levels through Markdown, and a school's notes too; a bullet written two spaces in is read a level deep", () => {
  const resume = createSampleResume();
  resume.work[0].description = [
    // As Markdown keeps it, a space at the edge of what is marked stays outside the marks, so it is its own run.
    { runs: [{ text: "Led " }, { text: "the team", bold: true, italic: true }, { text: " " }, { text: "with care", underline: true }, { text: " and wrote " }, { text: "about it", link: "https://example.com/post" }], list: "bullet", level: 0 },
    { runs: [{ text: "A deeper point" }], list: "bullet", level: 1 },
  ];
  resume.education[0].notes = bulletRich(["Honours", "Class of 2021"]);
  const text = toMarkdown(resume, "en");
  expect(text).toContain("- Led ***the team*** <u>with care</u> and wrote [about it](https://example.com/post)");
  expect(text).toContain("\n  - A deeper point");
  expect(text).toContain("- Honours\n- Class of 2021");
  const back = round(resume, "en");
  expect(withoutId(back.work[0])).toEqual(withoutId(resume.work[0]));
  expect(withoutId(back.education[0])).toEqual(withoutId(resume.education[0]));
  // From elsewhere: a bullet two spaces or more under a bullet is a level deeper, and a third level is the second; a line with no mark is a point.
  const read = coerceResume(
    parseMarkdown(["## Experience", "### Acme — Engineer · 2020 – 2022", "- First", "  - Deeper", "    - Deeper still", "A line with no mark at all, long enough to be only a point."].join("\n")),
  );
  expect(read?.work[0].description).toEqual([
    { runs: [{ text: "First" }], list: "bullet", level: 0 },
    { runs: [{ text: "Deeper" }], list: "bullet", level: 1 },
    { runs: [{ text: "Deeper still" }], list: "bullet", level: 1 },
    { runs: [{ text: "A line with no mark at all, long enough to be only a point." }], list: "bullet", level: 0 },
  ]);
  // A line of points that is not a bullet is written as one: on the way back in nothing else would be read as a point.
  const loose = createSampleResume();
  loose.work[0].description = [{ runs: [{ text: "Only a line." }] }];
  expect(toMarkdown(loose, "en")).toContain("- Only a line.");
  // A link whose address has a bracket of a pair is written inside the destination's brackets, where the bracket does not end it, and reads back as it was.
  const linked = createSampleResume();
  linked.work[0].description = [{ runs: [{ text: "See " }, { text: "the wiki", link: "https://en.wikipedia.org/wiki/Foo_(bar)" }], list: "bullet", level: 0 }];
  expect(toMarkdown(linked, "en")).toContain("- See [the wiki](<https://en.wikipedia.org/wiki/Foo_(bar)>)");
  expect(round(linked, "en").work[0].description).toEqual(linked.work[0].description);
});

test("a size and a place are the page's, not Markdown's: the words are written, and what is read back is a text of the résumé's own size where its place puts it", () => {
  const resume = createSampleResume();
  resume.summary = [{ runs: [{ text: "Big " }, { text: "words", size: 18 }], align: "center" }];
  const text = toMarkdown(resume, "en");
  expect(text).toContain("Big words");
  expect(text).not.toContain("size");
  // Nothing of it is kept on the way back: a Markdown has no size and no place of its own.
  expect(round(resume, "en").summary).toEqual([{ runs: [{ text: "Big words" }] }]);
});

test("a numbered list is written under its numbers and read back as one: a number is the list's, a bullet's is not", () => {
  const resume = createSampleResume();
  resume.work[0].description = [
    { runs: [{ text: "Design" }], list: "ordered", level: 0 },
    { runs: [{ text: "Build" }], list: "ordered", level: 0 },
    { runs: [{ text: "Test" }], list: "ordered", level: 1 },
  ];
  resume.skills = [
    { runs: [{ text: "A line" }] },
    { runs: [{ text: "TypeScript" }], list: "ordered", level: 0 },
  ];
  const text = toMarkdown(resume, "en");
  expect(text).toContain("1. Design\n2. Build");
  expect(text).toContain("\n  1. Test");
  // A text's line is a paragraph, and a number of its own is a list's: what is read back is what was written.
  expect(text).toContain("A line\n\n1. TypeScript");
  const back = round(resume, "en");
  expect(withoutId(back.work[0])).toEqual(withoutId(resume.work[0]));
  expect(back.skills).toEqual(resume.skills);
  // From elsewhere: `1.` and `2)` number a list, a line two spaces under its item is one level deep, and a line with no mark is a point of the list's own.
  const read = coerceResume(parseMarkdown(["## Experience", "### Acme — Engineer · 2020 – 2022", "1. First", "2) Second", "  1. Deeper", "A line with no mark at all, long enough to be only a point."].join("\n")));
  expect(read?.work[0].description).toEqual([
    { runs: [{ text: "First" }], list: "ordered", level: 0 },
    { runs: [{ text: "Second" }], list: "ordered", level: 0 },
    { runs: [{ text: "Deeper" }], list: "ordered", level: 1 },
    { runs: [{ text: "A line with no mark at all, long enough to be only a point." }], list: "bullet", level: 0 },
  ]);
});

test("a break in a point or in a paragraph is written as Markdown writes one, and reads back as a break in the same words: the line under it is no line of the record and no point of its own", () => {
  const resume = createSampleResume();
  resume.work[0].description = [
    // A break between plain words, one inside a marked stretch, one where the marks end, two together, and one before a line that reads as a list item.
    { runs: [{ text: "Led the team:\nthe design system" }, { text: "and \nshipped it\n", bold: true }, { text: "wrote docs\n\nand more\n- a line that reads as a list item\n1. a number" }], list: "bullet", level: 0 },
    { runs: [{ text: "A deeper point\n", underline: true }, { text: "its second line" }], list: "bullet", level: 1 },
  ];
  resume.summary = [{ runs: [{ text: "First line\nsecond line" }] }, { runs: [{ text: "Another paragraph" }] }];
  const text = toMarkdown(resume, "en");
  expect(text).toContain(
    [
      "- Led the team:\\",
      "  the design system**and** \\",
      "  **shipped it**\\",
      "  wrote docs\\",
      "  \\",
      "  and more\\",
      "  \\- a line that reads as a list item\\",
      "  1\\. a number",
      "  - <u>A deeper point</u>\\",
      "    its second line",
    ].join("\n"),
  );
  expect(text).toContain("First line\\\nsecond line\n\nAnother paragraph");
  const back = round(resume, "en");
  expect(withoutId(back.work[0])).toEqual(withoutId(resume.work[0]));
  expect(back.summary).toEqual(resume.summary);
  // A break with nothing after it is not written, and does not come back: Markdown has no line left to say it on.
  const trailing = createSampleResume();
  trailing.work[0].description = [...resume.work[0].description, { runs: [{ text: "Ends in a break\n" }], list: "bullet", level: 0 }];
  expect(toMarkdown(trailing, "en")).toContain("\n- Ends in a break\n");
  expect(round(trailing, "en").work[0].description).toEqual([...resume.work[0].description, { runs: [{ text: "Ends in a break" }], list: "bullet", level: 0 }]);
});

test("a break as another tool writes it, a backslash at a line's end, is read into the same point; a backslash that no line goes on from is a character", () => {
  const read = coerceResume(
    parseMarkdown(
      ["## Experience", "### Acme — Engineer · 2020 – 2022", "- Built\\", "  the thing", "  - and the other\\", "    too", "- Then\\", "  - a list under it", "- C:\\", "- Ends in one\\", "", "## Education"].join("\n"),
    ),
  );
  // A line that opens a block of its own, here a list, continues nothing; nor does a blank line under a backslash.
  expect(read?.work[0].description).toEqual([
    { runs: [{ text: "Built\nthe thing" }], list: "bullet", level: 0 },
    { runs: [{ text: "and the other\ntoo" }], list: "bullet", level: 1 },
    { runs: [{ text: "Then\\" }], list: "bullet", level: 0 },
    { runs: [{ text: "a list under it" }], list: "bullet", level: 1 },
    { runs: [{ text: "C:\\" }], list: "bullet", level: 0 },
    { runs: [{ text: "Ends in one\\" }], list: "bullet", level: 0 },
  ]);
});

test("a damaged file's point asked to lie below the first level is read as one of the list's own, and its Markdown is written", () => {
  const file = JSON.parse(toBackup(createSampleResume()));
  file.resume.education[0].notes = [{ runs: [{ text: "Honours" }], list: "bullet", level: 0 }, { runs: [{ text: "Class of 2021" }], list: "bullet", level: -1 }];
  const resume = parseBackup(JSON.stringify(file));
  expect(resume.education[0].notes).toEqual(bulletRich(["Honours", "Class of 2021"]));
  expect(toMarkdown(resume, "en")).toContain("- Honours\n- Class of 2021");
});

/** A text module of the user's own, one of its words set in bold. */
const campus: CustomModule = {
  id: "own-campus",
  kind: "text",
  title: "校园经历",
  content: [{ runs: [{ text: "Led the " }, { text: "photography club", bold: true }, { text: " for two years." }] }],
  records: [],
};

/** A list module of the user's own, its record dated and said of itself in a point. */
const awards: CustomModule = {
  id: "own-awards",
  kind: "list",
  title: "获奖荣誉",
  content: emptyRich(),
  records: [{ id: "award-1", name: "国奖", role: "一等奖", start: "2023-09", end: "", current: false, description: bulletRich(["全国大学生数学建模一等奖"]) }],
};

test("a module of the user's own is written where its resume puts it, named as its user named it, and read back as it was", () => {
  const sample = createSampleResume();
  const resume: Resume = {
    ...sample,
    custom: [campus, awards],
    sectionOrder: ["own-campus" as SectionKey, ...sample.sectionOrder, "own-awards" as SectionKey],
  };
  const text = toMarkdown(resume, "en");
  // In the order the resume shows its sections, each under the name its user gave it — never the id it is kept under.
  // (The sample has no project: an empty section is written no more than an empty module of the user's own is.)
  expect(
    text
      .split("\n")
      .filter((line) => line.startsWith("## "))
      .map((line) => line.slice(3)),
  ).toEqual(["校园经历", "Summary", "Experience", "Education", "Skills", "Certificates", "Languages", "获奖荣誉"]);
  expect(text).not.toContain("own-campus");
  expect(text).not.toContain("own-awards");
  // The text module's paragraphs are lines of their own, the bold words in Markdown's marks.
  expect(text).toContain("## 校园经历\n\nLed the **photography club** for two years.");
  // The list's record is a record: its name and its role under one heading, its time said beside it, its point a bullet.
  expect(text).toContain("### 国奖 — 一等奖");
  expect(text).toContain("*Sep 2023*");
  expect(text).toContain("- 全国大学生数学建模一等奖");
  // The marks it writes are the marks Markdown reads: what comes back of the text module's line is the rich text it was.
  expect(markdownRuns("Led the **photography club** for two years.")).toEqual(campus.content[0].runs);
  // The way back in: the file reads back as the modules it was written from, each under the name its user gave it.
  const back = round(resume, "en");
  expect(back.custom.map(ownWords)).toEqual([campus, awards].map(ownWords));
  // The reader keeps no section order (D19): what the file wrote of the user's own follows the built-ins, in the order the file wrote it.
  expect(back.sectionOrder.slice(-2)).toEqual(back.custom.map((module) => module.id));
});

test("an empty or hidden module of the user's own is left out of the Markdown, as it is off the page", () => {
  const sample = createSampleResume();
  const blankText: CustomModule = { id: "own-blank", kind: "text", title: "自我评价", content: emptyRich(), records: [] };
  const blankList: CustomModule = { id: "own-blank-list", kind: "list", title: "获奖荣誉", content: emptyRich(), records: [{ id: "award-blank", name: " ", role: "", start: "", end: "", current: false, description: emptyRich() }] };
  const hiddenModule: CustomModule = { id: "own-hidden", kind: "text", title: "获奖经历", content: [{ runs: [{ text: "A whole line of words, kept off the page." }] }], records: [] };
  const resume: Resume = {
    ...sample,
    custom: [blankText, blankList, hiddenModule],
    sectionOrder: [...sample.sectionOrder, blankText.id, blankList.id, hiddenModule.id],
    hidden: [hiddenModule.id],
  };
  const text = toMarkdown(resume, "en");
  for (const words of ["自我评价", "获奖荣誉", "获奖经历", "kept off the page"]) expect(text).not.toContain(words);
});

test("a section named as no built-in is kept as a module of the user's own, and none of its lines reach the head", () => {
  const text = ["# 张小三", "wx_12345", "", "## 校园经历", "带领**摄影社**两年。", "- 组织迎新晚会", "", "## 工作经历", "### 示例公司 — 实习生 · 2023-07 – 2024-06", "- 做过一些事"].join("\n");
  const read = coerceResume({ ...parseMarkdown(text), name: "校园" });
  expect(read !== null).toBe(true);
  if (!read) return;
  // The section the app has no name for is kept whole: its title, its words with their marks, its bullets as lines of their own.
  expect(read.custom.map(ownWords)).toEqual([
    { kind: "text", title: "校园经历", content: [{ runs: [{ text: "带领" }, { text: "摄影社", bold: true }, { text: "两年。" }] }, { runs: [{ text: "组织迎新晚会" }] }], records: [] },
  ]);
  // Not one of its lines is taken for the person or a way to reach them: the head holds what the file said of the head, no more.
  expect(read.basics).toEqual({ name: "张小三", title: "wx_12345", email: "", phone: "", location: "", website: "", avatar: null, showAvatar: true, extras: [] });
  // A section whose name the app knows is read as it was, beside the one it does not.
  expect(read.work.map((entry) => [entry.company, entry.role, entry.start, entry.end])).toEqual([["示例公司", "实习生", "2023-07", "2024-06"]]);
});

test("the records under a section of the user's own are read back as a list module", () => {
  const text = ["## 获奖荣誉", "### 国奖 — 一等奖", "*2023年9月*", "- 全国大学生数学建模一等奖", "### 挑战杯 — 二等奖", "- 二等奖，2024年10月"].join("\n");
  const read = coerceResume({ ...parseMarkdown(text), name: "获奖" });
  expect(read !== null).toBe(true);
  if (!read) return;
  // A deeper heading starts a record, as a project's does: what it says apart is the name and what the person was, the line under
  // it the time, the bullets its points. A record no line dates keeps no time.
  expect(read.custom.map(ownWords)).toEqual([
    {
      kind: "list",
      title: "获奖荣誉",
      content: [{ runs: [] }],
      records: [
        { name: "国奖", role: "一等奖", start: "2023-09", end: "", current: false, description: bulletRich(["全国大学生数学建模一等奖"]) },
        { name: "挑战杯", role: "二等奖", start: "", end: "", current: false, description: bulletRich(["二等奖，2024年10月"]) },
      ],
    },
  ]);
});

test("a file whose only words are in a section of the user's own is still a resume", () => {
  const draft = parseMarkdown("## 兴趣爱好\n- 业余摄影\n- 城市骑行");
  // Its sections are its words; there is nothing left to refuse the file for.
  expect(() => assertReadable(draft)).not.toThrow();
  const read = coerceResume({ ...draft, name: "兴趣" });
  expect(read !== null).toBe(true);
  if (!read) return;
  expect(isResumeEmpty(read)).toBe(false);
  expect(read.custom.map(ownWords)).toEqual([
    { kind: "text", title: "兴趣爱好", content: [{ runs: [{ text: "业余摄影" }] }, { runs: [{ text: "城市骑行" }] }], records: [] },
  ]);
});
