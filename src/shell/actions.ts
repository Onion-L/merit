// What the user does with resumes as a whole: start one, name it, copy it,
// throw it away. Each tells the user what it did, and what can be undone
// offers the way back from the message that says so.
import { tx } from "../i18n";
import { createResume } from "../domain/resume";
import type { Resume, TemplateId } from "../domain/resume";
import { addResume, duplicateResume, forgetHistory, library, removeResume, renameResume, restoreResume, uniqueName } from "../store/library";
import { closeResume, openResume } from "../store/session";
import { confirm } from "../ui/dialog";
import { toast } from "../ui/toast";

/** Starts an empty resume and shows it. */
export function newBlankResume(): Resume {
  return newFromTemplate("classic");
}

/** Starts an empty resume in a template's own style (its font and accent) and shows it. */
export function newFromTemplate(template: TemplateId): Resume {
  return start(createResume({ name: uniqueName(tx("common.untitled")), template }));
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
  // Where it stood in the list, to put it back there should the user take the deletion back.
  const place = library().findIndex((resume) => resume.id === id);
  const removed = removeResume(id);
  if (!removed) return;
  closeResume(id);
  toast({
    title: tx("library.deleted", { name }),
    tone: "success",
    actionLabel: tx("common.undo"),
    onAction: () => {
      restoreResume(removed, place);
      forgetHistory(id);
    },
  });
}
