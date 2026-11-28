// What the user does with resumes as a whole: start one, name it, copy it,
// throw it away. Each tells the user what it did, and what can be undone
// offers the way back from the message that says so.
import { tx } from "../i18n";
import { createResume, templateDefaults } from "../domain/resume";
import type { Resume, TemplateId } from "../domain/resume";
import {
  addResume,
  duplicateResume,
  forgetHistory,
  library,
  removeResume,
  renameResume,
  restoreResume,
} from "../store/library";
import { closeResume, openResume } from "../store/session";
import { confirm } from "../ui/dialog";
import { toast } from "../ui/toast";

/** A name no other resume has: `base`, then `base 2`, `base 3`, ... */
export function uniqueName(base: string): string {
  const names = new Set(library().map((resume) => resume.name));
  if (!names.has(base)) return base;
  for (let n = 2; ; n++) {
    if (!names.has(`${base} ${n}`)) return `${base} ${n}`;
  }
}

/** Starts an empty resume and shows it. */
export function newBlankResume(): Resume {
  return start(createResume({ name: uniqueName(tx("common.untitled")), template: "classic" }));
}

/** Starts an empty resume in a template's own style and shows it. */
export function newFromTemplate(template: TemplateId): Resume {
  const resume = createResume({ name: uniqueName(tx("common.untitled")), template });
  return start({ ...resume, style: { ...resume.style, ...templateDefaults[template] } });
}

function start(resume: Resume): Resume {
  addResume(resume);
  openResume(resume.id);
  toast({ title: tx("library.created", { name: resume.name }), tone: "success" });
  return resume;
}

/** Gives a resume its new name, if it has one. */
export function rename(id: string, name: string): boolean {
  return renameResume(id, name);
}

/** A copy of a resume, left where the list can see it. */
export function duplicate(id: string): void {
  const copy = duplicateResume(id);
  if (copy) toast({ title: tx("library.duplicated", { name: findName(id) }), tone: "success", actionLabel: tx("common.open"), onAction: () => openResume(copy.id) });
}

function findName(id: string): string {
  return library().find((resume) => resume.id === id)?.name ?? "";
}

/** Throws a resume away after the user says so; the message that says so can take it back. */
export async function remove(id: string): Promise<void> {
  const name = findName(id);
  const yes = await confirm({ title: tx("library.deleteTitle", { name }), body: tx("library.deleteBody"), confirmLabel: tx("common.delete"), destructive: true });
  if (!yes) return;
  const removed = removeResume(id);
  if (!removed) return;
  closeResume(id);
  toast({
    title: tx("library.deleted", { name }),
    tone: "success",
    actionLabel: tx("common.undo"),
    onAction: () => {
      restoreResume(removed);
      forgetHistory(id);
    },
  });
}
