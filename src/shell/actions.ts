import { tx } from "../i18n";
import { createResume } from "../domain/resume";
import type { Resume, TemplateId } from "../domain/resume";
import { addResume, discardChanges, duplicateResume, forgetHistory, library, librarySaveState, removeResume, renameResume, restoreResume, saveNow, uniqueName, unsavedResumes } from "../store/library";
import { closeResume, openResume } from "../store/session";
import { choose, confirm } from "../ui/dialog";
import { toast } from "../ui/toast";

export function newBlankResume(): Resume {
  return newFromTemplate("classic");
}

export function newFromTemplate(template: TemplateId): Resume {
  return start(createResume({ name: uniqueName(tx("common.untitled")), template }));
}

function start(resume: Resume): Resume {
  addResume(resume);
  openResume(resume.id);
  toast({ title: tx("library.created", { name: resume.name }), tone: "success" });
  return resume;
}

export function rename(id: string, name: string): boolean {
  return renameResume(id, name);
}

export function duplicate(id: string): void {
  const copy = duplicateResume(id);
  if (copy) toast({ title: tx("library.duplicated", { name: findName(id) }), tone: "success", actionLabel: tx("common.open"), onAction: () => openResume(copy.id) });
}

function findName(id: string): string {
  return library().find((resume) => resume.id === id)?.name ?? "";
}

export async function closeTab(id: string): Promise<void> {
  if (unsavedResumes().includes(id)) {
    const answer = await choose({ title: tx("tab.closeTitle", { name: findName(id) }), body: tx("tab.closeBody"), confirmLabel: tx("common.save"), asideLabel: tx("tab.closeDiscard") });
    if (answer === "cancel") return;
    if (answer === "confirm" && (!(await saveNow(id)) || unsavedResumes().includes(id))) return;
    if (answer === "aside") discardChanges(id);
  }
  closeResume(id);
}

export async function saveAll(): Promise<void> {
  if (unsavedResumes().length === 0 && librarySaveState() !== "error") return;
  const saved = await saveNow();
  if (saved && librarySaveState() !== "saved") return;
  toast({ title: tx(saved ? "library.savedAll" : "status.saveError"), tone: saved ? "success" : "error" });
}

export async function remove(id: string): Promise<void> {
  const name = findName(id);
  const yes = await confirm({ title: tx("library.deleteTitle", { name }), body: tx("library.deleteBody"), confirmLabel: tx("common.delete"), destructive: true });
  if (!yes) return;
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
