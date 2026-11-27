// What the editor's panels offer and hold: the fields of the resume, and the
// settings of its look with the values they can take.
import type { Choice, Swatch } from "../ui";

export interface Field {
  id: string;
  label: string;
  value?: string;
  placeholder?: string;
  /** A field the user added, and can remove again. */
  removable?: boolean;
}

export const fields: readonly Field[] = [
  { id: "name", label: "Name", value: "Sam Taylor" },
  { id: "position", label: "Position", placeholder: "Enter position" },
  { id: "phone", label: "Phone", value: "+1 212 555 0147", removable: true },
  { id: "email", label: "Email", value: "sam.taylor@example.com", removable: true },
];

/** The fields that can be added to the basic ones. */
export const customFields = ["Tags", "Age"] as const;

/** How the sidebar shows the resume: field by field, or as its outline. */
export const sidebarViews: readonly Choice[] = [
  { id: "fields", label: "Fields", icon: "pen-line" },
  { id: "outline", label: "Outline", icon: "list" },
];

/** Where the head of the resume sits on the page. */
export const pageLayouts: readonly Choice[] = [
  { id: "left", label: "Left" },
  { id: "center", label: "Center" },
  { id: "right", label: "Right" },
];

export const pageDirections: readonly Choice[] = [
  { id: "portrait", label: "Portrait" },
  { id: "landscape", label: "Landscape" },
];

export const columnCounts: readonly Choice[] = [{ id: "1", label: "1" }, { id: "2", label: "2" }, { id: "3", label: "3" }];

/** The colors the resume can be set in: greys, then accents. */
export const themeColors: readonly Swatch[] = [
  { id: "black", value: "#000000" },
  { id: "charcoal", value: "#1F1F1F" },
  { id: "graphite", value: "#3F3F3F" },
  { id: "slate", value: "#5A5A5A" },
  { id: "steel", value: "#7A7A7A" },
  { id: "silver", value: "#9A9A9A" },
  { id: "mist", value: "#C4C4C4" },
  { id: "blue", value: "#2563EB" },
  { id: "red", value: "#DC2626" },
  { id: "orange", value: "#EA580C" },
  { id: "violet", value: "#7C3AED" },
  { id: "green", value: "#16A34A" },
];

/** The look of the resume, as the inspector sets it. */
export interface Settings {
  font: string;
  size: string;
  color: string;
  paper: string;
  direction: string;
  /** Each of the four margins, in the paper's unit. */
  margin: string;
  columns: string;
}

export const defaultSettings: Settings = {
  font: "Inter",
  size: "12 pt",
  color: "black",
  paper: "A4",
  direction: "portrait",
  margin: "2.00",
  columns: "1",
};
