import { appFonts } from "./fonts";
import { layoutResume, TEMPLATE_DEFAULTS } from "./layout";
import { pageMarkup } from "./render";
import { TEMPLATE_IDS } from "./templates";
import { getSample } from "./sample";
import type { Resume, TemplateId } from "./types";

export function sampleIn(id: TemplateId, accent?: string, sampleLang: "zh" | "en" = "en"): Resume {
  const sample = getSample(sampleLang);
  return { ...sample, template: id, style: { ...sample.style, ...TEMPLATE_DEFAULTS[id]!, ...(accent ? { accent } : {}) } };
}

export function resumePage(resume: Resume): string {
  return pageMarkup(layoutResume(resume).pages[0]!);
}

export async function templatePages(sampleLang: "zh" | "en" = "en"): Promise<Record<TemplateId, string>> {
  await appFonts();
  const pages = {} as Record<TemplateId, string>;
  for (const id of TEMPLATE_IDS) pages[id] = resumePage(sampleIn(id, undefined, sampleLang));
  return pages;
}
