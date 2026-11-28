// What each section of the resume is made of: the fields of its records, how
// each is written, and what it is called. The editor draws a section's form
// from this, so adding a field is one line here.
import type { ListModule } from "../domain/resume";
import type { IconName } from "../ui/icon";
import type { MessageKey } from "../i18n/zh-CN";

/** How a field is written: a line of text, an email address, a web address, a month (`2024-06`), a list of points, or one of a few levels. */
export type FieldKind = "text" | "email" | "url" | "month" | "bullets" | "level";

export interface FieldDef {
  key: string;
  label: MessageKey;
  kind: FieldKind;
  placeholder?: MessageKey;
  /** Nothing has to go in it. */
  optional?: boolean;
}

/** A section whose records each hold the same fields. */
export interface ModuleDef {
  module: ListModule;
  icon: IconName;
  name: MessageKey;
  /** The record's name as a word: "experience", "skill". */
  entryName: MessageKey;
  fields: FieldDef[];
}

/** The basics: who the person is and how to reach them. */
export const basicFields: readonly FieldDef[] = [
  { key: "name", label: "field.name", kind: "text" },
  { key: "title", label: "field.title", kind: "text", optional: true },
  { key: "email", label: "field.email", kind: "email", optional: true },
  { key: "phone", label: "field.phone", kind: "text", optional: true },
  { key: "location", label: "field.location", kind: "text", optional: true },
  { key: "website", label: "field.website", kind: "url", optional: true },
];

export const modules: readonly ModuleDef[] = [
  {
    module: "work",
    icon: "briefcase",
    name: "module.work",
    entryName: "module.entry.work",
    fields: [
      { key: "company", label: "field.company", kind: "text" },
      { key: "role", label: "field.role", kind: "text", optional: true },
      { key: "location", label: "field.workLocation", kind: "text", optional: true },
      { key: "description", label: "field.description", kind: "bullets" },
    ],
  },
  {
    module: "education",
    icon: "graduation-cap",
    name: "module.education",
    entryName: "module.entry.education",
    fields: [
      { key: "school", label: "field.school", kind: "text" },
      { key: "degree", label: "field.degree", kind: "text", optional: true },
      { key: "field", label: "field.fieldOfStudy", kind: "text", optional: true },
      { key: "notes", label: "field.notes", kind: "text", optional: true },
    ],
  },
  {
    module: "projects",
    icon: "boxes",
    name: "module.projects",
    entryName: "module.entry.projects",
    fields: [
      { key: "name", label: "field.projectName", kind: "text" },
      { key: "role", label: "field.projectRole", kind: "text", optional: true },
      { key: "link", label: "field.projectLink", kind: "url", optional: true },
      { key: "description", label: "field.projectDescription", kind: "bullets" },
    ],
  },
  {
    module: "skills",
    icon: "sparkles",
    name: "module.skills",
    entryName: "module.entry.skills",
    fields: [
      { key: "name", label: "field.skillName", kind: "text" },
      { key: "level", label: "field.skillLevel", kind: "text", optional: true },
    ],
  },
  {
    module: "certificates",
    icon: "award",
    name: "module.certificates",
    entryName: "module.entry.certificates",
    fields: [
      { key: "name", label: "field.certificateName", kind: "text" },
      { key: "issuer", label: "field.issuer", kind: "text", optional: true },
      { key: "date", label: "field.issuedDate", kind: "month", optional: true },
    ],
  },
  {
    module: "languages",
    icon: "languages",
    name: "module.languages",
    entryName: "module.entry.languages",
    fields: [
      { key: "name", label: "field.languageName", kind: "text" },
      { key: "proficiency", label: "field.proficiency", kind: "level", optional: true },
    ],
  },
];

/** The fields of a record's module. */
export const moduleDef = (module: ListModule): ModuleDef => modules.find((def) => def.module === module) ?? modules[0];

/** A record reads top to bottom and ends with its points: its lines first, then its points. */
export const fieldsOf = (def: ModuleDef) => ({
  lines: def.fields.filter((field) => field.kind !== "bullets"),
  points: def.fields.filter((field) => field.kind === "bullets"),
});

/** Which sections have a start and an end. */
export const hasPeriod = (module: ListModule): boolean => module === "work" || module === "education" || module === "projects";

/** What a record is called before it has a name of its own: "New experience". */
export const recordPlaceholder = (def: ModuleDef): MessageKey => def.entryName;
