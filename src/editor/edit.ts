// How a resume is changed, one edit at a time. Every change goes through
// the library's one way (which saves it, and keeps what it was for undo);
// what names an edit — the field being typed in — decides which edits undo
// together.
import { emptyEntry, sectionOrderOf } from "../domain/resume";
import type { Basics, Entry, ListModule, OrderedModule, Resume, ResumeStyle, TemplateId } from "../domain/resume";
import type { RichText } from "../domain/rich";
import { redo, undo, updateResume } from "../store/library";

/** A field of a record, and what it holds. */
type Field = string;

/** What a resume is called until the person is written: in either of the app's languages, apart from the others by a number. */
const UNTITLED = /^(?:未命名|Untitled)(?:\s+\d+)?$/i;

/** A new, empty record of a section. */
function blank(module: ListModule): { id: string } {
  switch (module) {
    case "work":
      return emptyEntry("work");
    case "education":
      return emptyEntry("education");
    case "projects":
      return emptyEntry("projects");
    case "skills":
      return emptyEntry("skills");
    case "certificates":
      return emptyEntry("certificates");
    case "languages":
      return emptyEntry("languages");
  }
}

const edit = (resumeId: string) => {
  const change = (change: (resume: Resume) => Resume, key: string | undefined) => updateResume(resumeId, change, { coalesceKey: key });
  return {
    /** One of the basics: the name, how to reach the person, the photo. A resume not yet named takes the person's name, as a letter takes its first line. */
    basics: (field: keyof Basics, value: string | null) =>
      change((resume) => {
        const basics = { ...resume.basics, [field]: value };
        const person = field === "name" ? value?.trim() ?? "" : "";
        // It follows the person's name letter by letter, until the resume is named something else of its own.
        const follows = UNTITLED.test(resume.name) || resume.name === resume.basics.name.trim();
        return { ...resume, basics, name: person && follows ? person : resume.name };
      }, `basics.${field}`),
    /**
     * What the person says of themselves, as its field holds it now. `apart` says the words are the same and only what is made of them
     * changed — a switch of format, a list made or unmade — which is a step of its own in the history, so that one undo takes back one switch.
     */
    summary: (text: RichText, apart = false) => change((resume) => ({ ...resume, summary: text }), apart ? undefined : "summary"),
    /** A step back through this resume's changes while one of its fields still has the focus: the history the header's buttons step through. */
    undo: (): boolean => undo(resumeId),
    /** A step forward again. */
    redo: (): boolean => redo(resumeId),
    /** One field of one record. */
    field: <M extends ListModule>(module: M, id: string, field: Field, value: string | boolean) =>
      change((resume) => ({ ...resume, [module]: ((resume[module] as unknown) as Entry<unknown>[]).map((entry) => (entry.id === id ? { ...entry, [field]: value } : entry)) }) as Resume, `${module}.${id}.${field}`),
    /** A new, empty record at the end of a section. */
    add: (module: ListModule): string => {
      const entry = blank(module);
      change((resume) => ({ ...resume, [module]: [...((resume[module] as unknown) as Entry<unknown>[]), entry] }) as Resume, undefined);
      return entry.id;
    },
    /** A new, empty record inserted before the one at `before`. */
    insert: (module: ListModule, before?: string): string => {
      const entry = blank(module);
      change((resume) => {
        const list = (resume[module] as unknown) as Entry<unknown>[];
        const at = before ? list.findIndex((candidate) => candidate.id === before) : -1;
        return { ...resume, [module]: at === -1 ? [...list, entry] : [...list.slice(0, at), entry, ...list.slice(at)] } as Resume;
      }, undefined);
      return entry.id;
    },
    /** A record taken out of its section. */
    remove: (module: ListModule, id: string) =>
      change((resume) => ({ ...resume, [module]: ((resume[module] as unknown) as Entry<unknown>[]).filter((entry) => entry.id !== id) }) as Resume, undefined),
    /** A record moved one place up (`-1`) or down (`1`) in its section. */
    move: (module: ListModule, id: string, direction: -1 | 1) =>
      change((resume) => {
        const list = (resume[module] as unknown) as Entry<unknown>[];
        const at = list.findIndex((entry) => entry.id === id);
        const to = at + direction;
        if (at === -1 || to < 0 || to >= list.length) return resume;
        const next = [...list];
        [next[at], next[to]] = [next[to], next[at]];
        return { ...resume, [module]: next } as Resume;
      }, undefined),
    /**
     * What is said of a record beyond its lines — a description, a note — as its field holds it now, a point at a time. `apart` says the
     * words are the same and only what is made of them changed, or whether they are a point: a switch of its own in the history (D21).
     */
    points: (module: ListModule, id: string, field: Field, text: RichText, apart = false) =>
      change((resume) => ({ ...resume, [module]: ((resume[module] as unknown) as Entry<Record<string, unknown>>[]).map((entry) => (entry.id === id ? { ...entry, [field]: text } : entry)) }) as Resume, apart ? undefined : `${module}.${id}.${field}`),
    /** A section moved before the one at `before`, or to the end when given none: the order the resume shows its sections from then on. */
    moveSection: (module: OrderedModule, before?: OrderedModule) =>
      change((resume) => {
        const rest = sectionOrderOf(resume).filter((other) => other !== module);
        const at = before ? rest.indexOf(before) : -1;
        return { ...resume, sectionOrder: at === -1 ? [...rest, module] : [...rest.slice(0, at), module, ...rest.slice(at)] };
      }, undefined),
    /** A section kept off the page and out of every export, or shown again. What it holds stays. */
    hideSection: (module: OrderedModule, hidden: boolean) =>
      change((resume) => ({ ...resume, hidden: hidden ? [...resume.hidden.filter((other) => other !== module), module] : resume.hidden.filter((other) => other !== module) }), undefined),
    /** What the user calls a section in place of its own name, as the page prints it from then on. `null`, or nothing but space, gives the section its own name back. */
    sectionTitle: (module: OrderedModule, title: string | null) =>
      change((resume) => {
        const sectionTitles = { ...resume.sectionTitles };
        if (title === null || title.trim() === "") delete sectionTitles[module];
        else sectionTitles[module] = title;
        return { ...resume, sectionTitles };
      }, `sectionTitle.${module}`),
    /** The template the resume is set in. Its style stays the user's. */
    template: (template: TemplateId) => change((resume) => ({ ...resume, template }), undefined),
    /** Part of the resume's style. */
    style: (style: Partial<ResumeStyle>, key?: string) => change((resume) => ({ ...resume, style: { ...resume.style, ...style } }), key),
    /** The resume's name. */
    name: (name: string) => change((resume) => ({ ...resume, name }), "name"),
  };
};

export default edit;
