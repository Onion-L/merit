/* A résumé's page as markup, for the site itself: the templates it shows outside the window. The app's own layout and
   the window's own drawing, without what the editor adds over a page (the lit parts, the zoom). In a page only. */
import { appFonts } from "./fonts";
import { layoutResume, TEMPLATE_DEFAULTS } from "./layout";
import { pageMarkup } from "./render";
import { TEMPLATE_IDS } from "./templates";
import { SAMPLE } from "./sample";
import type { Resume, TemplateId } from "./types";

/** The sample résumé in a template, as the app opens it there: the template's font, and its accent unless one is given. */
export function sampleIn(id: TemplateId, accent?: string): Resume {
  return { ...SAMPLE, template: id, style: { ...SAMPLE.style, ...TEMPLATE_DEFAULTS[id]!, ...(accent ? { accent } : {}) } };
}

/** The first page of a résumé, as the app lays it out. Once the app's font is there (`templatePages` has resolved). */
export function resumePage(resume: Resume): string {
  return pageMarkup(layoutResume(resume).pages[0]!);
}

/** What each template's page holds, once the app's font is there to measure with. */
export async function templatePages(): Promise<Record<TemplateId, string>> {
  await appFonts();
  const pages = {} as Record<TemplateId, string>;
  for (const id of TEMPLATE_IDS) pages[id] = resumePage(sampleIn(id));
  return pages;
}
