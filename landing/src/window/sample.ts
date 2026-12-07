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
  basics: { name: "Sam Taylor", title: "Product Engineer", email: "sam.taylor@example.com", phone: "+1 212 555 0147", location: "New York, USA", website: "example.com/sam-taylor", avatar: PORTRAIT, showAvatar: true, extras: [] },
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

export const SAMPLE_ZH: Resume = {
  name: "陈明远 — 简历",
  template: "classic",
  style: { ...DEFAULT_STYLE },
  basics: {
    name: "陈明远",
    title: "产品工程师",
    email: "mingyuan.chen@example.com",
    phone: "+86 138 0000 0147",
    location: "上海",
    website: "example.com/mingyuan",
    avatar: PORTRAIT,
    showAvatar: true,
    extras: [],
  },
  summary: plain("五年 Web 产品与前端工程经验，擅长设计工具与复杂工作台交互。关注界面细节、渲染性能与可维护的代码结构。"),
  work: [
    entry({
      id: "w1",
      company: "北风工坊",
      role: "产品工程师",
      location: "上海",
      start: "2023-03",
      end: "",
      current: true,
      description: bullets([
        "主导在线设计工具核心画布与检查器开发，月活跃用户超过 40,000 人。",
        "通过分包加载与边缘缓存，将首屏加载耗时从 3.2 秒优化至 1.1 秒。",
        "指导三名团队工程师并持续维护跨产品设计系统。",
      ]),
    }),
    entry({
      id: "w2",
      company: "方舟实验室",
      role: "前端工程师",
      location: "远程",
      start: "2021-06",
      end: "2023-02",
      current: false,
      description: bullets([
        "使用 React 与 TypeScript 搭建支付平台数据分析后台。",
        "引入端到端自动化测试，将用户反馈的线上回归问题减少一半。",
      ]),
    }),
  ],
  education: [
    entry({ id: "e1", school: "东江大学", degree: "硕士", field: "计算机科学", start: "2019-09", end: "2021-05", notes: [{ runs: [] }] }),
    entry({ id: "e2", school: "西溪学院", degree: "学士", field: "软件工程", start: "2015-09", end: "2019-06", notes: [{ runs: [] }] }),
  ],
  projects: [],
  skills: [
    entry({ id: "s1", name: "TypeScript、React、Node.js", level: "前端" }),
    entry({ id: "s2", name: "Python、FastAPI、PostgreSQL", level: "后端" }),
    entry({ id: "s3", name: "Figma、设计系统、无障碍", level: "设计" }),
    entry({ id: "s4", name: "Git、CI/CD、端到端测试", level: "工程" }),
  ],
  certificates: [
    entry({ id: "c1", name: "云原生应用开发认证", issuer: "示例云学院", date: "2024-06" }),
    entry({ id: "c2", name: "Web 无障碍专项认证", issuer: "示例标准研究院", date: "2023-11" }),
  ],
  languages: [
    entry({ id: "l1", name: "中文", proficiency: "native" }),
    entry({ id: "l2", name: "英语", proficiency: "professional" }),
  ],
  sectionOrder: [...ORDERED],
  hidden: [],
  sectionTitles: {},
};

export function getSample(lang: "zh" | "en"): Resume {
  return lang === "zh" ? SAMPLE_ZH : SAMPLE;
}
