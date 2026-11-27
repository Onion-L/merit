// The app's state: which documents are open, and which tab is shown.
import { signal } from "nsh";
import type { TabId } from "./data/library";

const openIds = signal<TabId[]>(["sam-taylor", "backend"]);
const activeTab = signal<TabId>("home");

/** The tab shown (tracked where it is read). */
export const currentTab = () => activeTab();

/** The documents whose tabs are open (tracked where it is read). */
export const openTabs = () => openIds();

/** Shows the tab `id`. */
export function openTab(id: TabId) {
  activeTab.set(id);
}

/** Closes a document's tab; the tab shown changes only if it was that one. */
export function closeTab(id: TabId) {
  openIds.set(openIds().filter((tab) => tab !== id));
  if (activeTab() === id) activeTab.set("home");
}
