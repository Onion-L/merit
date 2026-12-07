/* The sample résumé the animation writes: the app's own sample (src/domain/sample.ts), as the landing reads it.
   It is fictional, and stays so (the app's D9). */
import { DEFAULT_STYLE, ORDERED } from "./layout";
import { entry } from "./types";
import type { Resume, RichBlock, RichText } from "./types";

/** The sample's portrait, as the page shows it. */
export const PORTRAIT = "/portrait.png";

const plain = (text: string): RichText => text.split("\n").map((line) => ({ runs: line === "" ? [] : [{ text: line }] }));
const bullets = (lines: string[]): RichBlock[] => lines.map((line) => ({ runs: [{ text: line }], bullet: true, level: 0 }));

export const SAMPLE: Resume = {
  name: "Sam Taylor — Resume",
  template: "classic",
  style: { ...DEFAULT_STYLE },
  basics: { name: "Sam Taylor", title: "Product Engineer", email: "sam.taylor@example.com", phone: "+1 212 555 0147", location: "New York, USA", website: "example.com/sam-taylor", avatar: PORTRAIT },
  summary: plain("Product engineer with five years of experience building web tools that people enjoy using. I care about small details, fast interfaces and clear code."),
  work: [
    entry({ id: "w1", company: "Northwind Studio", role: "Product Engineer", location: "New York, USA", start: "2023-03", end: "", current: true, description: bullets(["Lead the frontend of a design tool used by 40,000 people every month.", "Cut first-load time from 3.2s to 1.1s with code splitting and edge caching.", "Mentor three engineers and keep the team's design system in good shape."]) }),
    entry({ id: "w2", company: "Fabrikam Labs", role: "Frontend Engineer", location: "Remote", start: "2021-06", end: "2023-02", current: false, description: bullets(["Built the dashboard of a payments platform in React and TypeScript.", "Introduced end-to-end tests that halved the regressions users reported."]) }),
  ],
  education: [
    entry({ id: "e1", school: "Northgate University", degree: "Master", field: "Computer Science", start: "2019-09", end: "2021-05", notes: [{ runs: [] }] }),
    entry({ id: "e2", school: "Eastfield College", degree: "Bachelor", field: "Software Engineering", start: "2015-09", end: "2019-06", notes: [{ runs: [] }] }),
  ],
  projects: [],
  skills: [
    entry({ id: "s1", name: "TypeScript, React, Node.js", level: "Frontend" }),
    entry({ id: "s2", name: "Python, FastAPI, PostgreSQL", level: "Backend" }),
    entry({ id: "s3", name: "Figma, design systems, accessibility", level: "Design" }),
    entry({ id: "s4", name: "Git, CI/CD, end-to-end testing", level: "Tooling" }),
  ],
  certificates: [
    entry({ id: "c1", name: "Cloud Developer Certificate", issuer: "Example Cloud", date: "2024-06" }),
    entry({ id: "c2", name: "Accessibility Specialist", issuer: "Example Institute", date: "2023-11" }),
  ],
  languages: [
    entry({ id: "l1", name: "English", proficiency: "native" }),
    entry({ id: "l2", name: "Spanish", proficiency: "professional" }),
  ],
  sectionOrder: [...ORDERED],
  hidden: [],
  sectionTitles: {},
};
