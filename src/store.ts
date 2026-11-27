// The app's state: which tab of the title bar is shown.
import { signal } from "nsh";
import type { TabId } from "./data/library";

const activeTab = signal<TabId>("home");

/** The tab shown (tracked where it is read). */
export const currentTab = () => activeTab();

/** Shows the tab `id`. */
export function openTab(id: TabId) {
  activeTab.set(id);
}
