// The files a resume leaves the app as, one way of exporting at a time:
// all made of the pages the preview shows, so what goes out is what was on
// screen.
import { fileStem } from "../domain/resume";
import type { Resume } from "../domain/resume";
import { toBackup } from "../domain/backup";
import { layoutResume } from "../layout/compose";
import { measurer } from "../layout/measure";
import { pageToPng } from "../layout/paint";
import type { MadeFile } from "./files";
import { pdfEnvelopeOf } from "./office";
import { toMarkdown } from "./markdown";
import { exportPdf } from "./pdf";

export type ExportFormat = "pdf" | "png" | "markdown" | "json";

/** The ways a resume goes out, in the order they are offered. */
export const exportFormats: readonly ExportFormat[] = ["pdf", "png", "markdown", "json"];

/** The files a resume is exported as, in the way asked. Rejects when the platform cannot make them. */
export async function makeExport(resume: Resume, format: ExportFormat): Promise<MadeFile[]> {
  const stem = fileStem(resume.name);
  if (format === "json") return [{ name: `${stem}.json`, type: "application/json", bytes: new TextEncoder().encode(toBackup(resume)) }];
  if (format === "markdown") return [{ name: `${stem}.md`, type: "text/markdown;charset=utf-8", bytes: new TextEncoder().encode(toMarkdown(resume)) }];
  const { document } = layoutResume(resume, measurer);
  if (format === "pdf") return [{ name: `${stem}.pdf`, type: "application/pdf", bytes: await exportPdf(document.pages, measurer, resume.name, pdfEnvelopeOf(resume)) }];
  // A page an image: one image when there is one page, a numbered one for each when there are more.
  const single = document.pages.length === 1;
  return Promise.all(
    document.pages.map(async (page, index): Promise<MadeFile> => {
      const blob = await pageToPng(page, measurer);
      return { name: single ? `${stem}.png` : `${stem}-${index + 1}.png`, type: "image/png", bytes: new Uint8Array(await blob.arrayBuffer()) };
    }),
  );
}
