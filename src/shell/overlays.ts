// What the app shows over both of its screens, whichever is in front: the
// settings, the way to export, the way to import, and the choice of a
// template for a new resume. Screens ask for them; the shell shows them.
import { signal } from "nsh";

/** Whether the settings are showing. */
const settings = signal(false);
export const settingsOpen = () => settings();
export function showSettings(open: boolean) {
  settings.set(open);
}

/** The resume to export, when its export is showing. */
const exporting = signal<string | null>(null);
export const exportRequest = () => exporting();
/** Asks to export the resume `id`. */
export function requestExport(id: string) {
  exporting.set(id);
}
export function closeExport() {
  exporting.set(null);
}

/** Whether the file importer is showing: it explains what it takes before opening the picker. */
const importing = signal(false);
export const importOpen = () => importing();
export function requestImport() {
  importing.set(true);
}
export function closeImport() {
  importing.set(false);
}

/** Whether the template chooser for a new resume is showing. */
const choosing = signal(false);
/** Whether the template chooser is showing (tracked where it is read). */
export const templateChooserOpen = () => choosing();
export function requestTemplate() {
  choosing.set(true);
}
export function closeTemplateChooser() {
  choosing.set(false);
}
