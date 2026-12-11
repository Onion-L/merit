// How a resume is changed, one edit at a time. Every change goes through
// the library's one way (which saves it, and keeps what it was for undo);
// what names an edit — the field being typed in — decides which edits undo
// together.
import { customModuleOf, emptyCustomRecord, emptyEntry, EXTRAS_LIMIT, listModules, sectionOrderOf, uid } from "../domain/resume";
import type { Basics, CustomKind, CustomModule, CustomRecord, Entry, ListModule, OrderedModule, Resume, ResumeStyle, SectionKey, TemplateId } from "../domain/resume";
import { emptyRich } from "../domain/rich";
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
    case "certificates":
      return emptyEntry("certificates");
    case "languages":
      return emptyEntry("languages");
  }
}

/** The records a section key names: a list module's, or the records of a module of the user's own; `null` where it names neither. */
function recordsOf(resume: Resume, module: string): Entry<unknown>[] | null {
  if ((listModules as readonly string[]).includes(module)) return (resume[module as ListModule] as unknown) as Entry<unknown>[];
  const own = customModuleOf(resume, module);
  return own && own.kind === "list" ? own.records : null;
}

/** The resume with a section's records set: whatever the key named is where they go back. */
function withRecords(resume: Resume, module: string, records: Entry<unknown>[]): Resume {
  if ((listModules as readonly string[]).includes(module)) return { ...resume, [module as ListModule]: records } as Resume;
  return { ...resume, custom: resume.custom.map((own) => (own.id === module && own.kind === "list" ? { ...own, records: records as Entry<CustomRecord>[] } : own)) };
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
     * Whether the head draws the photo it keeps. The photo's data stays whatever the switch says, so turning it back on
     * brings the photo with it. Each press is a step of its own, as a section's hiding is; a press that reads no change
     * returns the resume as it was, which the store records as no step at all.
     */
    showAvatar: (show: boolean) =>
      change((resume) => (resume.basics.showAvatar === show ? resume : { ...resume, basics: { ...resume.basics, showAvatar: show } }), undefined),
    /** The photo a pick brought in, shown from then on: one edit for both, so the one action is one step and one undo takes it whole back. */
    pickAvatar: (dataUrl: string) =>
      change((resume) => ({ ...resume, basics: { ...resume.basics, avatar: dataUrl, showAvatar: true } }), undefined),
    /** A new, empty extra of the head: its id, for the panel to write it by. `null` where the head carries its fill already — nothing is made, and no step of the history is taken. */
    addExtra: (): string | null => {
      const extra = { id: uid(), label: "", value: "" };
      let made = false;
      change((resume) => {
        if (resume.basics.extras.length >= EXTRAS_LIMIT) return resume;
        made = true;
        return { ...resume, basics: { ...resume.basics, extras: [...resume.basics.extras, extra] } };
      }, undefined);
      return made ? extra.id : null;
    },
    /** One side of an extra of the head: its label, or its value. Typing in a side undoes together, as typing in a field does. */
    setExtra: (id: string, field: "label" | "value", value: string) =>
      change((resume) => ({ ...resume, basics: { ...resume.basics, extras: resume.basics.extras.map((extra) => (extra.id === id ? { ...extra, [field]: value } : extra)) } }), `extras.${id}.${field}`),
    /** An extra of the head moved one place up (`-1`) or down (`1`). */
    moveExtra: (id: string, direction: -1 | 1) =>
      change((resume) => {
        const extras = resume.basics.extras;
        const at = extras.findIndex((extra) => extra.id === id);
        const to = at + direction;
        if (at === -1 || to < 0 || to >= extras.length) return resume;
        const next = [...extras];
        [next[at], next[to]] = [next[to], next[at]];
        return { ...resume, basics: { ...resume.basics, extras: next } };
      }, undefined),
    /** An extra of the head taken out. */
    removeExtra: (id: string) =>
      change((resume) => ({ ...resume, basics: { ...resume.basics, extras: resume.basics.extras.filter((extra) => extra.id !== id) } }), undefined),
    /**
     * What the person says of themselves, as its field holds it now. `apart` says the words are the same and only what is made of them
     * changed — a switch of format, a list made or unmade — which is a step of its own in the history, so that one undo takes back one switch.
     */
    summary: (text: RichText, apart = false) => change((resume) => ({ ...resume, summary: text }), apart ? undefined : "summary"),
    /** What the person knows, as its field holds it now. `apart` as the summary's is: only what is made of the words changed (D21). */
    skills: (text: RichText, apart = false) => change((resume) => ({ ...resume, skills: text }), apart ? undefined : "skills"),
    /** A step back through this resume's changes while one of its fields still has the focus: the history the header's buttons step through. */
    undo: (): boolean => undo(resumeId),
    /** A step forward again. */
    redo: (): boolean => redo(resumeId),
    /** One field of one record: a list module's, or a record of a module of the user's own. */
    field: (module: string, id: string, field: Field, value: string | boolean) =>
      change((resume) => {
        const records = recordsOf(resume, module);
        if (!records) return resume;
        return withRecords(resume, module, records.map((entry) => (entry.id === id ? { ...entry, [field]: value } : entry)));
      }, `${module}.${id}.${field}`),
    /** A new, empty record at the end of a section. */
    add: (module: string): string => {
      const entry = (listModules as readonly string[]).includes(module) ? blank(module as ListModule) : emptyCustomRecord();
      change((resume) => {
        const records = recordsOf(resume, module);
        if (!records) return resume;
        return withRecords(resume, module, [...records, entry]);
      }, undefined);
      return entry.id;
    },
    /** A new, empty record inserted before the one at `before`. */
    insert: (module: string, before?: string): string => {
      const entry = (listModules as readonly string[]).includes(module) ? blank(module as ListModule) : emptyCustomRecord();
      change((resume) => {
        const records = recordsOf(resume, module);
        if (!records) return resume;
        const at = before ? records.findIndex((candidate) => candidate.id === before) : -1;
        return withRecords(resume, module, at === -1 ? [...records, entry] : [...records.slice(0, at), entry, ...records.slice(at)]);
      }, undefined);
      return entry.id;
    },
    /** A record taken out of its section. */
    remove: (module: string, id: string) =>
      change((resume) => {
        const records = recordsOf(resume, module);
        if (!records) return resume;
        return withRecords(resume, module, records.filter((entry) => entry.id !== id));
      }, undefined),
    /** A record moved before the one at `before`, or to the end when given none: the order the section shows from then on. */
    moveBefore: (module: string, id: string, before?: string) =>
      change((resume) => {
        const records = recordsOf(resume, module);
        if (!records) return resume;
        const at = records.findIndex((entry) => entry.id === id);
        if (at === -1) return resume;
        const rest = records.filter((entry) => entry.id !== id);
        const to = before ? rest.findIndex((entry) => entry.id === before) : -1;
        const next = to === -1 ? [...rest, records[at]] : [...rest.slice(0, to), records[at], ...rest.slice(to)];
        // A place beside the one it already had is no change, and no step of the history.
        return next.every((entry, index) => entry === records[index]) ? resume : withRecords(resume, module, next);
      }, undefined),
    /**
     * What is said of a record beyond its lines — a description, a note — as its field holds it now, a point at a time. `apart` says the
     * words are the same and only what is made of them changed, or whether they are a point: a switch of its own in the history (D21).
     */
    points: (module: string, id: string, field: Field, text: RichText, apart = false) =>
      change((resume) => {
        const records = recordsOf(resume, module);
        if (!records) return resume;
        return withRecords(resume, module, records.map((entry) => (entry.id === id ? { ...entry, [field]: text } : entry)));
      }, apart ? undefined : `${module}.${id}.${field}`),
    /** A section moved before the one at `before`, or to the end when given none: the order the resume shows its sections from then on. A module of the user's own moves with the built-ins. */
    moveSection: (module: SectionKey, before?: SectionKey) =>
      change((resume) => {
        const rest = sectionOrderOf(resume).filter((other) => other !== module);
        const at = before ? rest.indexOf(before) : -1;
        return { ...resume, sectionOrder: at === -1 ? [...rest, module] : [...rest.slice(0, at), module, ...rest.slice(at)] };
      }, undefined),
    /** A section kept off the page and out of every export, or shown again. What it holds stays. */
    hideSection: (module: SectionKey, hidden: boolean) =>
      change((resume) => ({ ...resume, hidden: hidden ? [...resume.hidden.filter((other) => other !== module), module] : resume.hidden.filter((other) => other !== module) }), undefined),
    /** What the user calls a section in place of its own name, as the page prints it from then on. `null`, or nothing but space, gives the section its own name back. */
    sectionTitle: (module: OrderedModule, title: string | null) =>
      change((resume) => {
        const sectionTitles = { ...resume.sectionTitles };
        if (title === null || title.trim() === "") delete sectionTitles[module];
        else sectionTitles[module] = title;
        return { ...resume, sectionTitles };
      }, `sectionTitle.${module}`),
    /** A module of the user's own, made at the end of the sections: its id, for the panel to open it by. */
    addCustom: (kind: CustomKind, title: string): string => {
      const module: CustomModule = { id: uid(), kind, title: title.trim(), content: emptyRich(), records: [] };
      change((resume) => ({ ...resume, custom: [...resume.custom, module], sectionOrder: [...resume.sectionOrder, module.id] }), undefined);
      return module.id;
    },
    /** A module of the user's own taken out of the resume, wherever its id stood: what the toast's way back restores from. */
    removeCustom: (id: string) =>
      change((resume) => ({
        ...resume,
        custom: resume.custom.filter((module) => module.id !== id),
        sectionOrder: resume.sectionOrder.filter((other) => other !== id),
        hidden: resume.hidden.filter((other) => other !== id),
      }), undefined),
    /**
     * A module of the user's own put back where it was taken from: one edit, so the toast's way back is one step
     * and takes back nothing written while it stood. Each place is asked for where it can still be had, at an end
     * where it cannot.
     */
    restoreCustom: (removed: CustomModule, placeInCustom: number, placeInOrder: number, wasHidden: boolean) =>
      change((resume) => {
        const custom = [...resume.custom];
        custom.splice(Math.min(Math.max(placeInCustom, 0), custom.length), 0, removed);
        const sectionOrder = resume.sectionOrder.filter((other) => other !== removed.id);
        sectionOrder.splice(Math.min(Math.max(placeInOrder, 0), sectionOrder.length), 0, removed.id);
        const hidden = resume.hidden.filter((other) => other !== removed.id);
        return { ...resume, custom, sectionOrder, hidden: wasHidden ? [...hidden, removed.id] : hidden };
      }, undefined),
    /** What the user calls a module of their own, as the page prints it from then on. Nothing but space keeps the name it has. */
    customTitle: (id: string, title: string) =>
      change((resume) => ({ ...resume, custom: resume.custom.map((module) => (module.id === id ? { ...module, title } : module)) }), `custom.${id}.title`),
    /** What a module of the user's own says, as its field holds it now. `apart` says the words are the same and only what is made of them changed (D21). */
    customContent: (id: string, text: RichText, apart = false) =>
      change((resume) => ({ ...resume, custom: resume.custom.map((module) => (module.id === id ? { ...module, content: text } : module)) }), apart ? undefined : `custom.${id}.content`),
    /** The template the resume is set in. Its style stays the user's. */
    template: (template: TemplateId) => change((resume) => ({ ...resume, template }), undefined),
    /** Part of the resume's style. */
    style: (style: Partial<ResumeStyle>, key?: string) => change((resume) => ({ ...resume, style: { ...resume.style, ...style } }), key),
    /** The resume's name. */
    name: (name: string) => change((resume) => ({ ...resume, name }), "name"),
  };
};

export default edit;
