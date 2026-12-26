import { signal } from "nsh";

const settings = signal(false);
export const settingsOpen = () => settings();
export function showSettings(open: boolean) {
  settings.set(open);
}

const exporting = signal<string | null>(null);
export const exportRequest = () => exporting();
export function requestExport(id: string) {
  exporting.set(id);
}
export function closeExport() {
  exporting.set(null);
}

const importing = signal(false);
export const importOpen = () => importing();
export function requestImport() {
  importing.set(true);
}
export function closeImport() {
  importing.set(false);
}

const choosing = signal(false);
export const templateChooserOpen = () => choosing();
export function requestTemplate() {
  choosing.set(true);
}
export function closeTemplateChooser() {
  choosing.set(false);
}
