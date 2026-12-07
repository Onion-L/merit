// The resume the library starts with, so a new user sees what the app makes
// before writing a word of their own.
//
// Everything in it is made up, and meant to stay that way: the person is
// nobody in particular, the companies and schools are not real ones, and the
// ways to reach them are the ones set aside for examples — the domain
// `example.com`, and the 555 numbers that are never given to a phone.
import { createResume, templateDefaults, uid } from "./resume";
import { bulletRich, emptyRich, plainRich } from "./rich";
import type { Resume, TemplateId } from "./resume";
import { samplePortrait } from "./samplePortrait";

export const sampleResumeName = "Sam Taylor — Resume";

/** The sample resume set in a template's own style (its font and accent): what a resume in that template looks like once written. */
export function sampleIn(template: TemplateId): Resume {
  const sample = createSampleResume();
  return { ...sample, template, style: { ...sample.style, ...templateDefaults[template] } };
}

/** The sample resume, freshly made: a new one each time, never the caller's to share. */
export function createSampleResume(now = Date.now()): Resume {
  const resume = createResume({ name: sampleResumeName, template: "classic", now });
  const entry = <T extends object>(fields: T) => ({ id: uid(), ...fields });
  return {
    ...resume,
    basics: {
      name: "Sam Taylor",
      title: "Product Engineer",
      email: "sam.taylor@example.com",
      phone: "+1 212 555 0147",
      location: "New York, USA",
      website: "example.com/sam-taylor",
      avatar: samplePortrait,
      showAvatar: true,
      extras: [],
    },
    summary: plainRich("Product engineer with five years of experience building web tools that people enjoy using. I care about small details, fast interfaces and clear code."),
    work: [
      entry({
        company: "Northwind Studio",
        role: "Product Engineer",
        location: "New York, USA",
        start: "2023-03",
        end: "",
        current: true,
        description: bulletRich([
          "Lead the frontend of a design tool used by 40,000 people every month.",
          "Cut first-load time from 3.2s to 1.1s with code splitting and edge caching.",
          "Mentor three engineers and keep the team's design system in good shape.",
        ]),
      }),
      entry({
        company: "Fabrikam Labs",
        role: "Frontend Engineer",
        location: "Remote",
        start: "2021-06",
        end: "2023-02",
        current: false,
        description: bulletRich([
          "Built the dashboard of a payments platform in React and TypeScript.",
          "Introduced end-to-end tests that halved the regressions users reported.",
        ]),
      }),
    ],
    education: [
      entry({ school: "Northgate University", degree: "Master", field: "Computer Science", start: "2019-09", end: "2021-05", notes: emptyRich() }),
      entry({ school: "Eastfield College", degree: "Bachelor", field: "Software Engineering", start: "2015-09", end: "2019-06", notes: emptyRich() }),
    ],
    projects: [],
    skills: [
      entry({ name: "TypeScript, React, Node.js", level: "Frontend" }),
      entry({ name: "Python, FastAPI, PostgreSQL", level: "Backend" }),
      entry({ name: "Figma, design systems, accessibility", level: "Design" }),
      entry({ name: "Git, CI/CD, end-to-end testing", level: "Tooling" }),
    ],
    certificates: [
      entry({ name: "Cloud Developer Certificate", issuer: "Example Cloud", date: "2024-06" }),
      entry({ name: "Accessibility Specialist", issuer: "Example Institute", date: "2023-11" }),
    ],
    languages: [
      entry({ name: "English", proficiency: "native" }),
      entry({ name: "Spanish", proficiency: "professional" }),
    ],
  };
}
