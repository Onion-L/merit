import type { Locale } from "../i18n";
import type { TemplateId } from "./types";

export const TEMPLATE_IDS: TemplateId[] = ["classic", "serif", "twocolumn", "swiss", "minimal", "timeline", "compact-career", "modern-header", "asymmetric-sidebar"];

export const TEMPLATE_NAMES: Record<Locale, Record<TemplateId, string>> = {
  zh: { classic: "经典专业", serif: "简约衬线", twocolumn: "双栏现代", swiss: "瑞士网格", minimal: "极简留白", timeline: "时间线", "compact-career": "紧凑校招", "modern-header": "现代页眉", "asymmetric-sidebar": "非对称侧栏" },
  en: { classic: "Classic", serif: "Minimal Serif", twocolumn: "Two-Column", swiss: "Swiss", minimal: "Minimal", timeline: "Timeline", "compact-career": "Compact Career", "modern-header": "Modern Header", "asymmetric-sidebar": "Asymmetric" },
};

export const TEMPLATE_NAME: Record<TemplateId, string> = TEMPLATE_NAMES.zh;

export const ACCENTS: [string, string][] = [["ink", "#1F1F1F"], ["graphite", "#4B5563"], ["slate", "#334155"], ["blue", "#2563EB"], ["indigo", "#4F46E5"], ["violet", "#7C3AED"], ["teal", "#0F766E"], ["green", "#2F5D50"], ["orange", "#C2410C"], ["rose", "#BE123C"], ["plum", "#86198F"], ["brown", "#78350F"], ["navy", "#1E3A8A"], ["steel", "#0369A1"]];
