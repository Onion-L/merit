// The resume shown in the editor and on its paper: the design's sample.
// Made up like the rest: nobody in particular, reached at the addresses set aside for examples.

import type { ImageAsset } from "nsh";
import portrait from "../../assets/portrait.jpg";
import type { IconName } from "../ui/icon";

/** A way to reach the person, as the paper's head lists them. */
export interface Contact {
  icon: IconName;
  text: string;
}

export interface Education {
  school: string;
  degree: string;
  dates: string;
}

/** A skill group: its name and what it covers. */
export interface SkillGroup {
  heading: string;
  items: string[];
}

export interface Job {
  company: string;
  role: string;
  dates: string;
  bullets: string[];
}

export interface Resume {
  name: string;
  photo: ImageAsset;
  contacts: Contact[];
  education: Education[];
  skills: SkillGroup[];
  experience: Job[];
}


export const resume: Resume = {
  name: "Sam Taylor",
  photo: portrait,
  contacts: [
    { icon: "phone", text: "+1 212 555 0147" },
    { icon: "user", text: "New York, USA" },
    { icon: "mail", text: "sam.taylor@example.com" },
    { icon: "github", text: "example.com/sam-taylor" },
  ],
  education: [
    { school: "Northgate University", degree: "Computer Science · Master", dates: "2019/09 – 2021/05" },
    { school: "Eastfield College", degree: "Software Engineering · Bachelor", dates: "2015/09 – 2019/06" },
  ],
  skills: [
    {
      heading: "Frontend",
      items: [
        "TypeScript, React and Node.js: components, state and testing.",
        "Design systems and accessibility: shared tokens and reusable parts.",
      ],
    },
    {
      heading: "Backend & Delivery",
      items: [
        "Python and FastAPI services on PostgreSQL.",
        "Code splitting, caching and edge delivery for fast first loads.",
      ],
    },
  ],
  experience: [
    {
      company: "Northwind Studio",
      role: "Product Engineer",
      dates: "2023/03 – Present",
      bullets: [
        "Lead the frontend of a design tool used by 40,000 people every month.",
        "Cut first-load time from 3.2s to 1.1s with code splitting and edge caching.",
        "Mentor three engineers and keep the team's design system in good shape.",
      ],
    },
    {
      company: "Fabrikam Labs",
      role: "Frontend Engineer",
      dates: "2021/06 – 2023/02",
      bullets: [
        "Built the dashboard of a payments platform in React and TypeScript.",
        "Introduced end-to-end tests that halved the regressions users reported.",
      ],
    },
  ],
};
