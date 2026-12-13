import { expect, test } from "nsh/test";
import { DataError, coerceResume, parseBackup, toBackup } from "./backup";
import { createResume, customModuleOf, dateStyleOf, defaultStyle, densityIds, densityOf, densityPresets, emptyBasics, emptyCustomRecord, EXTRAS_LIMIT, fileStem, formatMonth, hasDensityPreset, isEmail, isEntryEmpty, isHidden, isModuleEmpty, isProficiency, isResumeEmpty, isUrl, orderedModules, PT_PER_MM, readabilityLimits, sectionOrderOf, showsSection, styleLimits, templateDefaults, toUrl, uid } from "./resume";
import type { CustomModule, DensityStyle, OrderedModule, Resume, SectionKey } from "./resume";
import { bulletRich, emptyRich, plainRich } from "./rich";
import { createSampleResume } from "./sample";

/** A module of the user's own with a line of words in it. */
const ownText = (id: string, title: string, words: string): CustomModule => ({ id, kind: "text", title, content: [{ runs: [{ text: words }] }], records: [] });

/** A module of the user's own with one record in it, dated like a project's. */
const ownList = (id: string, title: string, name: string, description = emptyRich()): CustomModule => ({
  id,
  kind: "list",
  title,
  content: emptyRich(),
  records: [{ id: `${id}-r1`, name, role: "一等奖", start: "2023-09", end: "", current: false, description }],
});

test("a new resume is empty, in its template's own style", () => {
  for (const template of ["classic", "serif", "twocolumn"] as const) {
    const resume = createResume({ name: "Mine", template, now: 1000 });
    expect(isResumeEmpty(resume)).toBe(true);
    expect(resume.template).toBe(template);
    expect(resume.style.accent).toBe(createResume({ name: "", template }).style.accent);
    expect(resume.createdAt).toBe(1000);
  }
  expect(uid()).not.toBe(uid());
});

test("a module counts as empty until it has something to show", () => {
  const resume = createResume({ name: "", template: "classic" });
  expect(isModuleEmpty(resume, "basics")).toBe(true);
  const basics = { ...resume, basics: { ...resume.basics, name: "  " } };
  expect(isModuleEmpty(basics, "basics")).toBe(true);
  const named = { ...resume, basics: { ...resume.basics, name: "Sam" } };
  expect(isModuleEmpty(named, "basics")).toBe(false);
  const ghost = { ...resume, work: [{ id: "1", company: " ", role: "", location: "", start: "", end: "", current: false, description: emptyRich() }] };
  expect(isModuleEmpty(ghost, "work")).toBe(true);
  // A record is something to show by what it says, as by its name: a text of points is asked by its words, not as a list of strings.
  const said = { ...ghost, work: [{ ...ghost.work[0], description: bulletRich(["Built things"]) }] };
  expect(isModuleEmpty(said, "work")).toBe(false);
  const schooled = { ...ghost, education: [{ id: "2", school: "", degree: "", field: "", start: "", end: "", notes: plainRich("Thesis on parsers") }] };
  expect(isModuleEmpty(schooled, "education")).toBe(false);
  const hired = { ...ghost, work: [{ ...ghost.work[0], company: "Acme" }] };
  expect(isModuleEmpty(hired, "work")).toBe(false);
  expect(isResumeEmpty(hired)).toBe(false);
});

test("the head carries up to four extras of the user's, and emptiness and the language read them", () => {
  const resume = createResume({ name: "", template: "classic" });
  expect(resume.basics.extras).toEqual([]);
  expect(emptyBasics().extras).toEqual([]);
  /** A pair as a test writes it. */
  const pair = (id: string, label: string, value: string) => ({ id, label, value });
  // Only a pair with something in its label and its value is something to show; a half-written one is nothing on the page.
  const said = { ...resume, basics: { ...resume.basics, extras: [pair("x1", "微信", "wx_12345")] } };
  expect(isModuleEmpty(said, "basics")).toBe(false);
  expect(isResumeEmpty(said)).toBe(false);
  const half = { ...resume, basics: { ...resume.basics, extras: [pair("x1", "微信", "")] } };
  expect(isModuleEmpty(half, "basics")).toBe(true);
  expect(isResumeEmpty(half)).toBe(true);
  const blank = { ...resume, basics: { ...resume.basics, extras: [pair("x1", "", ""), pair("x2", " ", " ")] } };
  expect(isModuleEmpty(blank, "basics")).toBe(true);
  // The extras' words say the language as a section's words do: a Chinese label makes the dates Chinese.
  expect(dateStyleOf({ ...resume, basics: { ...resume.basics, extras: [pair("x1", "微信", "wx_12345")] } })).toBe("zh");
  expect(dateStyleOf(resume)).toBe("en");
});

test("a backup keeps the extras of the head, and a damaged one or an older one reads as it can", () => {
  const sample = createSampleResume();
  const kept = { ...sample, basics: { ...sample.basics, extras: [{ id: "x1", label: "微信", value: "wx_12345" }, { id: "x2", label: "求职状态", value: "随时到岗" }] } };
  expect(parseBackup(toBackup(kept))).toEqual(kept);
  // A damaged file keeps what it says: junk that is no object is left out, a broken object is an empty pair, ids are made
  // whole where it lost them or says them twice, what is no string is nothing, and more than the head may carry is cut.
  const rough = coerceResume({
    basics: {
      extras: ["junk", { label: "微信", value: "wx_12345" }, { id: "dup", label: "一" }, { id: "dup", label: "二" }, { id: "kept", value: 7 }, { label: "三", value: "3" }, { label: "四", value: "4" }],
    },
  });
  expect(rough !== null).toBe(true);
  if (!rough) return;
  expect(rough.basics.extras.map((extra) => [extra.label, extra.value])).toEqual([["微信", "wx_12345"], ["一", ""], ["二", ""], ["", ""]]);
  expect(new Set(rough.basics.extras.map((extra) => extra.id)).size).toBe(4);
  // A file from before the head had extras has none.
  expect(coerceResume({ basics: { name: "Ann" } })?.basics.extras).toEqual([]);
  // Five pairs are four.
  const five = coerceResume({ basics: { extras: Array.from({ length: 5 }, (_, at) => ({ id: `x${at}`, label: `${at}`, value: `${at}` })) } });
  expect(five?.basics.extras.map((extra) => extra.id)).toEqual(["x0", "x1", "x2", "x3"]);
  expect(EXTRAS_LIMIT).toBe(4);
});

test("the head's photo shows until its resume hides it, and a file from before the switch reads as shown", () => {
  // A resume starts with its photo shown, as does a fresh head.
  expect(emptyBasics().showAvatar).toBe(true);
  expect(createResume({ name: "", template: "classic" }).basics.showAvatar).toBe(true);
  // A backup keeps the switch: hiding keeps the photo beside it, so turning it back on brings the photo with it.
  const sample = createSampleResume();
  const hidden = { ...sample, basics: { ...sample.basics, showAvatar: false } };
  const back = parseBackup(toBackup(hidden));
  expect(back.basics.showAvatar).toBe(false);
  expect(back.basics.avatar).toBe(sample.basics.avatar);
  // A file from before the head knew of the switch reads as shown, and what is no boolean reads as shown too.
  expect(coerceResume({ basics: { name: "Ann", avatar: "data:image/png;base64,x" } })?.basics.showAvatar).toBe(true);
  expect(coerceResume({ basics: { showAvatar: "no" } })?.basics.showAvatar).toBe(true);
  expect(coerceResume({ basics: { showAvatar: null } })?.basics.showAvatar).toBe(true);
  expect(coerceResume({ basics: { showAvatar: false } })?.basics.showAvatar).toBe(false);
});

test("a backup reads back as the resume it was written from", () => {
  const sample = createSampleResume();
  const back = parseBackup(toBackup(sample));
  expect(back).toEqual(sample);
  expect(back.basics.avatar?.startsWith("data:image/png;base64,")).toBe(true);
});

test("a backup carries everything a resume of today holds, and reads back as it was", () => {
  const sample = createSampleResume();
  const campus = ownText("own-campus", "校园经历", "Led the photography club");
  const awards = ownList("own-awards", "获奖荣誉", "国奖", bulletRich(["全国大学生数学建模一等奖"]));
  const resume: Resume = {
    ...sample,
    summary: [{ runs: [{ text: "Led " }, { text: "the team", bold: true, italic: true, underline: true, link: "https://example.com/post" }] }, { runs: [{ text: "More." }] }],
    work: [{ ...sample.work[0], description: [{ runs: [{ text: "Led " }, { text: "the team", bold: true }], list: "bullet", level: 0 }, { runs: [{ text: "Deeper", underline: true }], list: "bullet", level: 1 }] }],
    education: [{ ...sample.education[0], notes: [{ runs: [{ text: "Honours", italic: true }] }] }],
    basics: {
      ...sample.basics,
      showAvatar: false,
      extras: [
        { id: "x1", label: "微信", value: "wx_12345" },
        { id: "x2", label: "求职状态", value: "随时到岗" },
        { id: "x3", label: "年龄", value: "24 岁" },
        { id: "x4", label: "期望城市", value: "杭州" },
      ],
    },
    custom: [campus, awards],
    style: { ...sample.style, ...densityPresets.compact },
    sectionOrder: [campus.id as SectionKey, ...sample.sectionOrder, awards.id],
    hidden: [awards.id],
    sectionTitles: { work: "工作经历" },
  };
  expect(parseBackup(toBackup(resume))).toEqual(resume);
});

test("a damaged or foreign file says what is wrong with it", () => {
  expect(() => parseBackup("{not json")).toThrow(DataError);
  expect(() => parseBackup("[1,2,3]")).toThrow(DataError);
  expect(() => parseBackup('{"format":"something-else","resume":{}}')).toThrow(DataError);
  expect(() => parseBackup("42")).toThrow(DataError);
});

test("a resume with missing or bad fields keeps what can be read", () => {
  const resume = coerceResume({
    id: "r1",
    name: "Kept",
    template: "nope",
    basics: { name: "Ann", email: 5, avatar: "javascript:alert(1)" },
    work: [{ company: "Acme", description: ["Built things", "Shipped them\nlate", 7] }, "junk"],
    education: [{ school: "Somewhere", notes: "Honours\nClass of 2020" }, { school: "Elsewhere", notes: [7, null] }],
    skills: "not a list",
    style: { fontSize: 99, lineHeight: "x", accent: "red", font: "georgia" },
  });
  expect(resume !== null).toBe(true);
  if (resume === null) return;
  expect(resume.id).toBe("r1");
  expect(resume.template).toBe("classic");
  expect(resume.basics).toEqual({ name: "Ann", title: "", email: "", phone: "", location: "", website: "", avatar: null, showAvatar: true, extras: [] });
  expect(resume.work.length).toBe(1);
  // A description from before, a list of strings, is read as points: a string a point, as the page set each, a break in the string and all.
  expect(resume.work[0].description).toEqual(bulletRich(["Built things", "Shipped them\nlate"]));
  // A note from before is one string, and one point, as the page set it: its lines were breaks in the point. One that is nothing but what is not a string is nothing.
  expect(resume.education[0].notes).toEqual([{ runs: [{ text: "Honours\nClass of 2020" }], list: "bullet", level: 0 }]);
  expect(resume.education[1].notes).toEqual(emptyRich());
  expect(resume.work[0].id.length > 0).toBe(true);
  // Skills that are not records are read as the text they say.
  expect(resume.skills).toEqual([{ runs: [{ text: "not a list" }] }]);
  expect(resume.style.fontSize).toBe(14);
  expect(resume.style.lineHeight).toBe(1.4);
  expect(resume.style.accent).toBe("#1F1F1F");
  expect(resume.style.font).toBe("georgia");
  expect(coerceResume(null)).toBeNull();
  expect(coerceResume("text")).toBeNull();
});

test("a resume set in one of the general-purpose templates reads back as it is", () => {
  for (const template of ["compact-career", "modern-header", "asymmetric-sidebar"] as const) {
    const resume = coerceResume({ template, name: "Mine" });
    expect(resume?.template).toBe(template);
    // The template's own style is the resume's starting style, as any resume's is (D5).
    expect(resume?.style.font).toBe(templateDefaults[template].font);
    expect(resume?.style.accent).toBe(templateDefaults[template].accent);
  }
});

test("two records that share an id are two, and a font the app does not have gives way to the template's own", () => {
  const resume = coerceResume({ work: [{ id: "twice", company: "Acme" }, { id: "twice", company: "Ink" }, { company: "No id of its own" }, { id: "twice", company: "Globex" }], style: { font: "comic-sans" } });
  expect(resume !== null).toBe(true);
  if (!resume) return;
  // Edited, moved and lit up by their ids, records with one id between them would be one record.
  expect(resume.work.map((entry) => entry.company)).toEqual(["Acme", "Ink", "No id of its own", "Globex"]);
  expect(resume.work[0].id).toBe("twice");
  expect(new Set(resume.work.map((entry) => entry.id)).size).toBe(4);
  expect(resume.style.font).toBe("inter");
  expect(coerceResume({ template: "serif", style: { font: "nope" } })?.style.font).toBe("georgia");
  expect(isProficiency("native")).toBe(true);
  expect(isProficiency("expert")).toBe(false);
});

test("fields are checked and written the way the resume shows them", () => {
  expect(isEmail("a@b.co")).toBe(true);
  expect(isEmail("a@b")).toBe(false);
  expect(isEmail("a b@c.co")).toBe(false);
  expect(isUrl("https://example.com/x")).toBe(true);
  expect(isUrl("example.com")).toBe(true);
  expect(isUrl("not a link")).toBe(false);
  expect(toUrl("example.com")).toBe("https://example.com");
  expect(toUrl("http://example.com")).toBe("http://example.com");
  expect(formatMonth("2024-06", "en")).toBe("Jun 2024");
  expect(formatMonth("2024-06", "zh")).toBe("2024年6月");
  expect(formatMonth("2024-06", "en", "numeric")).toBe("6/2024");
  expect(formatMonth("2024-13", "en")).toBe("2024-13");
  expect(formatMonth("now", "en")).toBe("now");
  expect(fileStem('My/CV: "final"?')).toBe("My CV final");
  expect(fileStem("   ")).toBe("resume");
});

test("the sections come in the resume's order, and what the order leaves out follows where a resume starts it", () => {
  expect(sectionOrderOf(createSampleResume())).toEqual([...orderedModules]);
  // A file from before the order was the user's.
  expect(sectionOrderOf({ sectionOrder: [], custom: [] })).toEqual([...orderedModules]);
  // One that names a section twice, and one that names what is no section.
  const rough = ["skills", "summary", "skills", "basics", "nope"] as OrderedModule[];
  expect(sectionOrderOf({ sectionOrder: rough, custom: [] })).toEqual(["skills", "summary", "work", "education", "projects", "certificates", "languages"]);
});

test("a hidden section reaches neither the page nor an export, whatever it holds, and the head is never hidden", () => {
  const sample = createSampleResume();
  expect(showsSection(sample, "work")).toBe(true);
  const hidden = { ...sample, hidden: ["work" as const] };
  expect(showsSection(hidden, "work")).toBe(false);
  expect(showsSection(hidden, "education")).toBe(true);
  // What has nothing in it is off the page as before.
  expect(showsSection({ ...sample, skills: emptyRich() }, "skills")).toBe(false);
  expect(isHidden(hidden, "basics")).toBe(false);
});

test("a backup keeps the order, the hiding and the names a resume gives its sections, and one from before them has a resume's own", () => {
  const sample = createSampleResume();
  const own = { ...sample, sectionOrder: ["skills" as const, ...sample.sectionOrder.filter((section) => section !== "skills")], hidden: ["skills" as const], sectionTitles: { work: "实习经历" } };
  expect(parseBackup(toBackup(own))).toEqual(own);
  const { sectionOrder, hidden, sectionTitles, ...before } = sample;
  void sectionOrder;
  void hidden;
  void sectionTitles;
  const read = coerceResume(before);
  expect(read?.sectionOrder).toEqual([...orderedModules]);
  expect(read?.hidden).toEqual([]);
  expect(read?.sectionTitles).toEqual({});
  // What is no section, or named twice, is not kept, and a name that is nothing but space is none.
  const rough = coerceResume({ sectionOrder: ["skills", "skills", "nope"], hidden: ["nope", "skills", "skills"], sectionTitles: { work: "  ", skills: "工具", nope: "x", basics: "x" } });
  expect(rough?.sectionOrder).toEqual(["skills", "summary", "work", "education", "projects", "certificates", "languages"]);
  expect(rough?.hidden).toEqual(["skills"]);
  expect(rough?.sectionTitles).toEqual({ skills: "工具" });
});

test("sectionOrderOf and isHidden handle undefined sectionOrder and hidden", () => {
  const custom = [{ id: "own-campus", kind: "text" as const, title: "校园经历", content: emptyRich(), records: [] }];
  // sectionOrderOf with undefined sectionOrder
  expect(sectionOrderOf({ sectionOrder: undefined as unknown as SectionKey[], custom })).toEqual(["summary", "work", "education", "projects", "skills", "certificates", "languages", "own-campus"]);
  // sectionOrderOf with null sectionOrder
  expect(sectionOrderOf({ sectionOrder: null as unknown as SectionKey[], custom })).toEqual(["summary", "work", "education", "projects", "skills", "certificates", "languages", "own-campus"]);
  // isHidden with undefined hidden
  expect(isHidden({ hidden: undefined as unknown as SectionKey[] }, "work")).toBe(false);
  // isHidden with null hidden
  expect(isHidden({ hidden: null as unknown as SectionKey[] }, "work")).toBe(false);
  // showsSection with undefined hidden
  const resume: Resume = {
    ...createSampleResume(),
    work: [],
  };
  expect(showsSection({ ...resume, hidden: undefined as unknown as SectionKey[] }, "work")).toBe(false);
});

test("a backup keeps the summary as it was made, and one from before the summary was a rich text reads as it meant", () => {
  const made: Resume = {
    ...createSampleResume(),
    summary: [{ runs: [{ text: "Led " }, { text: "the team", bold: true, italic: true, underline: true, link: "https://example.com" }] }, { runs: [{ text: "More." }] }],
  };
  expect(parseBackup(toBackup(made))).toEqual(made);
  // Before: one string, with what it set in bold beside it.
  expect(coerceResume({ summary: "Led the team", summaryBold: [[0, 3]] })?.summary).toEqual([{ runs: [{ text: "Led", bold: true }, { text: " the team" }] }]);
  // A run is two whole numbers: what is not that is no run. One that reaches past the text ends where the text does, and ones that touch are one.
  expect(coerceResume({ summary: "abcdef", summaryBold: [[3, 99], [1], ["a", 2], [2.5, 4], [0, 1], [1, 2], "x", null] })?.summary).toEqual([{ runs: [{ text: "ab", bold: true }, { text: "c" }, { text: "def", bold: true }] }]);
  expect(coerceResume({ summary: "abc", summaryBold: "bold" })?.summary).toEqual([{ runs: [{ text: "abc" }] }]);
  // A run is told in the characters of the string, the line break among them.
  expect(coerceResume({ summary: "ab\ncd", summaryBold: [[1, 4]] })?.summary).toEqual([{ runs: [{ text: "a" }, { text: "b", bold: true }] }, { runs: [{ text: "c", bold: true }, { text: "d" }] }]);
  // What the file holds that is no block, and no run, is left out; a link that leads where the app does not open is no link, and one written bare gets its scheme.
  expect(
    coerceResume({ summary: [{ runs: [{ text: "ok" }, "x", { text: 3 }, { text: "site", link: "javascript:alert(1)" }, { text: "mail", link: "me@example.com" }] }, "no", { list: "bullet", level: 99 }] })?.summary,
  ).toEqual([{ runs: [{ text: "oksite" }, { text: "mail", link: "mailto:me@example.com" }] }]);
  // A summary that is nothing at all is the empty rich text, not nothing.
  expect(coerceResume({})?.summary).toEqual([{ runs: [] }]);
});

test("a resume from before the new fields reads back whole, needing no hand on it", () => {
  // As a file of the first version was written: points lists of strings, a note one string, the bold kept beside the summary's
  // words, and none of what came after — the head's extras, the photo's switch, the modules of the user's own, an order.
  const v1 = {
    format: "merit-resume",
    version: 1,
    resume: {
      id: "r1",
      name: "旧简历",
      createdAt: 1700000000000,
      updatedAt: 1700000000000,
      template: "twocolumn",
      style: { font: "inter", fontSize: 10.5, accent: "#2563EB", lineHeight: 1.4, sectionGap: 14, margin: 48 },
      basics: { name: "张小三", title: "前端工程师", email: "zhang.san@example.com", phone: "+1 212 555 0147", location: "北京", website: "example.com/zhang-san", avatar: "data:image/png;base64,x" },
      summary: "认真做事。\n团队协作。",
      summaryBold: [[0, 2]],
      work: [{ id: "w1", company: "示例公司", role: "实习生", location: "北京", start: "2023-07", end: "2024-06", current: false, description: ["做过一些事", "学过一些东西"] }],
      education: [{ id: "e1", school: "南山学院", degree: "学士", field: "软件工程", start: "2019-09", end: "2023-06", notes: "光荣榜\n2023届" }],
      projects: [{ id: "p1", name: "示例项目", role: "", link: "", start: "2024-01", end: "2024-05", description: ["一个人做的"] }],
      skills: [{ id: "s1", name: "TypeScript", level: "熟练" }],
      certificates: [{ id: "c1", name: "示例证书", issuer: "示例机构", date: "2024-06" }],
      languages: [{ id: "l1", name: "中文", proficiency: "native" }],
    },
  };
  const back = parseBackup(JSON.stringify(v1));
  expect(back.id).toBe("r1");
  expect(back.name).toBe("旧简历");
  expect(back.template).toBe("twocolumn");
  expect(back.style).toEqual(v1.resume.style);
  // What the head of that day held is kept; what it could not have had is read as a resume of today starts with.
  expect(back.basics).toEqual({ ...v1.resume.basics, showAvatar: true, extras: [] });
  // The bold it kept beside the words is in the words now, a list of strings a point a line, a note one point with its breaks in it.
  expect(back.summary).toEqual([{ runs: [{ text: "认真", bold: true }, { text: "做事。" }] }, { runs: [{ text: "团队协作。" }] }]);
  expect(back.work[0].description).toEqual(bulletRich(["做过一些事", "学过一些东西"]));
  expect(back.education[0].notes).toEqual([{ runs: [{ text: "光荣榜\n2023届" }], list: "bullet", level: 0 }]);
  expect(back.projects[0].description).toEqual(bulletRich(["一个人做的"]));
  // Skills from before were records of a name and a level: one line each, the level after a dash.
  expect(back.skills).toEqual(bulletRich(["TypeScript — 熟练"]));
  // The resume starts its sections as one starts them, nothing of its own to order or to hide.
  expect(back.custom).toEqual([]);
  expect(back.sectionOrder).toEqual([...orderedModules]);
  expect(back.hidden).toEqual([]);
  expect(back.sectionTitles).toEqual({});
});

test("a style reads as the density whose numbers it has, or has each less than 15% off its own: between two densities as the nearer, and with one number 15% off as none", () => {
  // Each density reads as itself, whatever the font and the accent: a density sets numbers alone.
  for (const density of densityIds) expect(densityOf({ ...defaultStyle, font: "georgia", accent: "#2F5D50", ...densityPresets[density] })).toBe(density);
  // A new resume starts within the standard density, though its 48pt margin is not yet the exact 18mm preset.
  expect(densityOf(createSampleResume().style)).toBe("standard");
  const loose = { ...defaultStyle, ...densityPresets.loose };
  /** The loose numbers with `key` set to `value`. */
  const withNumber = (key: keyof DensityStyle, value: number) => ({ ...loose, [key]: value });
  /** A margin as the inspector takes it typed, in millimeters. */
  const typed = (mm: number) => Number((mm * PT_PER_MM).toFixed(2));
  // Each number on its own, a tenth off the density's, and then nearly the tolerance off, is still the density's.
  for (const [key, value] of [
    ["fontSize", 13.2],
    ["lineHeight", 1.65],
    ["sectionGap", 22],
    ["margin", typed(21.3)],
  ] as const) {
    const reads = densityOf(withNumber(key, value));
    expect(reads === "loose" ? reads : `${key} at ${value} reads as ${reads}`).toBe("loose");
  }
  // Each number on its own, 15% off — the step the inspector's numbers take past that — is off the density, and none other is near: nothing is lit.
  for (const [key, value] of [
    ["fontSize", 13.8],
    ["lineHeight", 1.725],
    ["sectionGap", 23],
    ["sectionGap", 17],
    ["margin", typed(21.25)],
  ] as const) {
    const reads = densityOf(withNumber(key, value));
    expect(reads === null ? "none" : `${key} at ${value} reads as ${reads}`).toBe("none");
  }
  // Between two densities, each within the tolerance, the nearer is the one that reads.
  const standard = { ...defaultStyle, ...densityPresets.standard };
  expect(densityOf({ ...standard, fontSize: 10.2 })).toBe("standard");
  expect(densityOf({ ...defaultStyle, ...densityPresets.compact, fontSize: 10.2, lineHeight: 1.35 })).toBe("compact");
  // `hasDensityPreset` is exact across the four numbers (ignoring font and accent), unlike `densityOf`.
  for (const density of densityIds) {
    expect(hasDensityPreset({ ...defaultStyle, font: "georgia", accent: "#2F5D50", ...densityPresets[density] }, density)).toBe(true);
  }
  expect(hasDensityPreset(createSampleResume().style, "standard")).toBe(false);
  expect(hasDensityPreset(withNumber("sectionGap", 21), "loose")).toBe(false);
});

test("a resume set in a density, written as a backup and read back, reads as that density still", () => {
  const sample = createSampleResume();
  for (const density of densityIds) {
    const set = { ...sample, style: { ...sample.style, ...densityPresets[density] } };
    const back = parseBackup(toBackup(set));
    // Each number is one the app lets a user set, so the reader clamps none of it.
    expect(back.style).toEqual(set.style);
    expect(densityOf(back.style)).toBe(density);
  }
});

test("density presets sit inside style limits, stay ordered, and never cross-trigger on single-axis edits", () => {
  const keys = ["fontSize", "lineHeight", "sectionGap", "margin"] as const;
  for (const density of densityIds) {
    const preset = densityPresets[density];
    for (const key of keys) {
      expect(preset[key] > styleLimits[key].min).toBe(true);
      expect(preset[key] < styleLimits[key].max).toBe(true);
    }
  }
  for (const key of keys) {
    expect(densityPresets.loose[key] > densityPresets.standard[key]).toBe(true);
    expect(densityPresets.standard[key] > densityPresets.compact[key]).toBe(true);
  }
  for (const from of densityIds) {
    for (const to of densityIds) {
      if (from === to) continue;
      for (const key of keys) {
        const edited = { ...defaultStyle, ...densityPresets[from], [key]: densityPresets[to][key] };
        const matched = densityOf(edited);
        expect(matched === null || matched === from).toBe(true);
      }
    }
  }
  for (const key of keys) {
    expect(readabilityLimits[key] >= styleLimits[key].min).toBe(true);
    expect(readabilityLimits[key] <= styleLimits[key].max).toBe(true);
    expect(readabilityLimits[key] < densityPresets.compact[key]).toBe(true);
  }
});

test("a module of the user's own is a section like the others: it rides the resume's order and hiding, and one that names nothing shows nothing", () => {
  const sample = createSampleResume();
  const campus = ownText("own-campus", "校园经历", "Led the photography club");
  const withOwn = { ...sample, custom: [campus], sectionOrder: [campus.id as SectionKey, ...sample.sectionOrder] };
  // The order keeps the id where the resume put it, ahead of the built-ins, and a module left out of the order follows the ones it names.
  expect(sectionOrderOf(withOwn)).toEqual([campus.id, ...orderedModules]);
  expect(sectionOrderOf({ ...withOwn, sectionOrder: [] })).toEqual([...orderedModules, campus.id]);
  // A ghost id, one that names no module, stands nowhere.
  expect(sectionOrderOf({ ...withOwn, sectionOrder: ["ghost", campus.id, "ghost"] })).toEqual([campus.id, ...orderedModules]);
  expect(customModuleOf(withOwn, campus.id)?.title).toBe("校园经历");
  expect(customModuleOf(withOwn, "ghost")).toBeUndefined();
  expect(isModuleEmpty(withOwn, campus.id)).toBe(false);
  expect(showsSection(withOwn, campus.id)).toBe(true);
  const hidden = { ...withOwn, hidden: [campus.id] };
  expect(isHidden(hidden, campus.id)).toBe(true);
  expect(showsSection(hidden, campus.id)).toBe(false);
  expect(isHidden(hidden, "basics")).toBe(false);
  // An empty module of the user's own is nothing to show: a list's blank records are nothing, a text's blank words are nothing.
  const blank = { id: "own-blank", kind: "list" as const, title: "获奖荣誉", content: emptyRich(), records: [emptyCustomRecord()] };
  const sparse = { ...sample, custom: [blank], sectionOrder: [...sample.sectionOrder, blank.id] };
  expect(isEntryEmpty(null, blank.records[0])).toBe(true);
  expect(isModuleEmpty(sparse, blank.id)).toBe(true);
  expect(showsSection(sparse, blank.id)).toBe(false);
});

test("a resume whose words are only in its own modules is not blank, and its dates follow its words", () => {
  const blank = createResume({ name: "", template: "classic" });
  expect(isResumeEmpty(blank)).toBe(true);
  const chinese = { ...blank, custom: [ownText("own-about", "自我评价", "做事认真，上手快。")] };
  expect(isResumeEmpty(chinese)).toBe(false);
  expect(dateStyleOf(chinese)).toBe("zh");
  const english = { ...blank, custom: [ownText("own-about", "About me", "Hard working and quick to learn.")] };
  expect(isResumeEmpty(english)).toBe(false);
  expect(dateStyleOf(english)).toBe("en");
  // A list's records are asked by their words too.
  const listed = { ...blank, custom: [ownList("own-awards", "获奖荣誉", "国奖", bulletRich(["全国大学生数学建模一等奖"]))] };
  expect(isResumeEmpty(listed)).toBe(false);
});

test("a backup keeps the modules of the user's own, and a file from before them has none", () => {
  const sample = createSampleResume();
  const campus = ownText("own-campus", "校园经历", "Led the photography club");
  const awards = ownList("own-awards", "获奖荣誉", "国奖", bulletRich(["全国大学生数学建模一等奖"]));
  // The resume as the app keeps it: every section, its own among them, stands in the order once.
  const own = { ...sample, custom: [campus, awards], sectionOrder: [campus.id as SectionKey, ...sample.sectionOrder, awards.id], hidden: [awards.id] };
  expect(parseBackup(toBackup(own))).toEqual(own);
  const { custom, sectionOrder, hidden, ...before } = sample;
  void custom;
  void sectionOrder;
  void hidden;
  const read = coerceResume(before);
  expect(read?.custom).toEqual([]);
  expect(read?.sectionOrder).toEqual([...orderedModules]);
  expect(read?.hidden).toEqual([]);
  // A damaged file keeps what it says: ids made whole where it lost them or says them twice, a kind that is no kind read as a text, records that are no records left out.
  const rough = coerceResume({
    custom: [
      { id: "own-a", kind: "list", title: "获奖", content: "not rich", records: [{ id: "dup", name: "One" }, { id: "dup", name: "Two" }, { name: "No id" }, "junk"] },
      { id: "own-a", kind: "diary", title: "两份同名", records: "not a list" },
      "junk",
    ],
    sectionOrder: ["own-a", "own-a", "ghost"],
    hidden: ["ghost", "own-a"],
  });
  expect(rough !== null).toBe(true);
  if (!rough) return;
  expect(rough.custom.length).toBe(2);
  expect(new Set(rough.custom.map((module) => module.id)).size).toBe(2);
  expect(rough.custom[0].kind).toBe("list");
  expect(rough.custom[0].content).toEqual([{ runs: [{ text: "not rich" }] }]);
  expect(rough.custom[0].records.map((record) => record.name)).toEqual(["One", "Two", "No id"]);
  expect(new Set(rough.custom[0].records.map((record) => record.id)).size).toBe(3);
  expect(rough.custom[1].kind).toBe("text");
  expect(rough.custom[1].records).toEqual([]);
  // The order keeps the id it names once and drops the ghost; a module it leaves out follows the ones it names.
  expect(sectionOrderOf(rough)).toEqual(["own-a", ...orderedModules, rough.custom[1].id]);
  expect(rough.hidden).toEqual(["own-a"]);
});
