import { customModuleOf, emptyCustomRecord, emptyEntry, EXTRAS_LIMIT, listModules, sectionOrderOf, uid } from "../domain/resume";
import type { Basics, CustomKind, CustomModule, CustomRecord, Entry, ListModule, OrderedModule, Resume, ResumeStyle, SectionKey, TemplateId } from "../domain/resume";
import { emptyRich } from "../domain/rich";
import type { RichText } from "../domain/rich";
import { redo, undo, updateResume } from "../store/library";

type Field = string;

const UNTITLED = /^(?:未命名|Untitled)(?:\s+\d+)?$/i;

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

function recordsOf(resume: Resume, module: string): Entry<unknown>[] | null {
  if ((listModules as readonly string[]).includes(module)) return (resume[module as ListModule] as unknown) as Entry<unknown>[];
  const own = customModuleOf(resume, module);
  return own && own.kind === "list" ? own.records : null;
}

function withRecords(resume: Resume, module: string, records: Entry<unknown>[]): Resume {
  if ((listModules as readonly string[]).includes(module)) return { ...resume, [module as ListModule]: records } as Resume;
  return { ...resume, custom: resume.custom.map((own) => (own.id === module && own.kind === "list" ? { ...own, records: records as Entry<CustomRecord>[] } : own)) };
}

const edit = (resumeId: string) => {
  const change = (change: (resume: Resume) => Resume, key: string | undefined) => updateResume(resumeId, change, { coalesceKey: key });
  return {
    basics: (field: keyof Basics, value: string | null) =>
      change((resume) => {
        const basics = { ...resume.basics, [field]: value };
        const person = field === "name" ? value?.trim() ?? "" : "";
        const follows = UNTITLED.test(resume.name) || resume.name === resume.basics.name.trim();
        return { ...resume, basics, name: person && follows ? person : resume.name };
      }, `basics.${field}`),
    showAvatar: (show: boolean) =>
      change((resume) => (resume.basics.showAvatar === show ? resume : { ...resume, basics: { ...resume.basics, showAvatar: show } }), undefined),
    pickAvatar: (dataUrl: string) =>
      change((resume) => ({ ...resume, basics: { ...resume.basics, avatar: dataUrl, showAvatar: true } }), undefined),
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
    setExtra: (id: string, field: "label" | "value", value: string) =>
      change((resume) => ({ ...resume, basics: { ...resume.basics, extras: resume.basics.extras.map((extra) => (extra.id === id ? { ...extra, [field]: value } : extra)) } }), `extras.${id}.${field}`),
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
    removeExtra: (id: string) =>
      change((resume) => ({ ...resume, basics: { ...resume.basics, extras: resume.basics.extras.filter((extra) => extra.id !== id) } }), undefined),
    summary: (text: RichText, apart = false) => change((resume) => ({ ...resume, summary: text }), apart ? undefined : "summary"),
    skills: (text: RichText, apart = false) => change((resume) => ({ ...resume, skills: text }), apart ? undefined : "skills"),
    undo: (): boolean => undo(resumeId),
    redo: (): boolean => redo(resumeId),
    field: (module: string, id: string, field: Field, value: string | boolean) =>
      change((resume) => {
        const records = recordsOf(resume, module);
        if (!records) return resume;
        return withRecords(resume, module, records.map((entry) => (entry.id === id ? { ...entry, [field]: value } : entry)));
      }, `${module}.${id}.${field}`),
    add: (module: string): string => {
      const entry = (listModules as readonly string[]).includes(module) ? blank(module as ListModule) : emptyCustomRecord();
      change((resume) => {
        const records = recordsOf(resume, module);
        if (!records) return resume;
        return withRecords(resume, module, [...records, entry]);
      }, undefined);
      return entry.id;
    },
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
    remove: (module: string, id: string) =>
      change((resume) => {
        const records = recordsOf(resume, module);
        if (!records) return resume;
        return withRecords(resume, module, records.filter((entry) => entry.id !== id));
      }, undefined),
    moveBefore: (module: string, id: string, before?: string) =>
      change((resume) => {
        const records = recordsOf(resume, module);
        if (!records) return resume;
        const at = records.findIndex((entry) => entry.id === id);
        if (at === -1) return resume;
        const rest = records.filter((entry) => entry.id !== id);
        const to = before ? rest.findIndex((entry) => entry.id === before) : -1;
        const next = to === -1 ? [...rest, records[at]] : [...rest.slice(0, to), records[at], ...rest.slice(to)];
        return next.every((entry, index) => entry === records[index]) ? resume : withRecords(resume, module, next);
      }, undefined),
    points: (module: string, id: string, field: Field, text: RichText, apart = false) =>
      change((resume) => {
        const records = recordsOf(resume, module);
        if (!records) return resume;
        return withRecords(resume, module, records.map((entry) => (entry.id === id ? { ...entry, [field]: text } : entry)));
      }, apart ? undefined : `${module}.${id}.${field}`),
    moveSection: (module: SectionKey, before?: SectionKey) =>
      change((resume) => {
        const rest = sectionOrderOf(resume).filter((other) => other !== module);
        const at = before ? rest.indexOf(before) : -1;
        return { ...resume, sectionOrder: at === -1 ? [...rest, module] : [...rest.slice(0, at), module, ...rest.slice(at)] };
      }, undefined),
    hideSection: (module: SectionKey, hidden: boolean) =>
      change((resume) => ({ ...resume, hidden: hidden ? [...resume.hidden.filter((other) => other !== module), module] : resume.hidden.filter((other) => other !== module) }), undefined),
    sectionTitle: (module: OrderedModule, title: string | null) =>
      change((resume) => {
        const sectionTitles = { ...resume.sectionTitles };
        if (title === null || title.trim() === "") delete sectionTitles[module];
        else sectionTitles[module] = title;
        return { ...resume, sectionTitles };
      }, `sectionTitle.${module}`),
    addCustom: (kind: CustomKind, title: string): string => {
      const module: CustomModule = { id: uid(), kind, title: title.trim(), content: emptyRich(), records: [] };
      change((resume) => ({ ...resume, custom: [...resume.custom, module], sectionOrder: [...resume.sectionOrder, module.id] }), undefined);
      return module.id;
    },
    removeCustom: (id: string) =>
      change((resume) => ({
        ...resume,
        custom: resume.custom.filter((module) => module.id !== id),
        sectionOrder: resume.sectionOrder.filter((other) => other !== id),
        hidden: resume.hidden.filter((other) => other !== id),
      }), undefined),
    restoreCustom: (removed: CustomModule, placeInCustom: number, placeInOrder: number, wasHidden: boolean) =>
      change((resume) => {
        const custom = [...resume.custom];
        custom.splice(Math.min(Math.max(placeInCustom, 0), custom.length), 0, removed);
        const sectionOrder = resume.sectionOrder.filter((other) => other !== removed.id);
        sectionOrder.splice(Math.min(Math.max(placeInOrder, 0), sectionOrder.length), 0, removed.id);
        const hidden = resume.hidden.filter((other) => other !== removed.id);
        return { ...resume, custom, sectionOrder, hidden: wasHidden ? [...hidden, removed.id] : hidden };
      }, undefined),
    customTitle: (id: string, title: string) =>
      change((resume) => ({ ...resume, custom: resume.custom.map((module) => (module.id === id ? { ...module, title } : module)) }), `custom.${id}.title`),
    customContent: (id: string, text: RichText, apart = false) =>
      change((resume) => ({ ...resume, custom: resume.custom.map((module) => (module.id === id ? { ...module, content: text } : module)) }), apart ? undefined : `custom.${id}.content`),
    template: (template: TemplateId) => change((resume) => ({ ...resume, template }), undefined),
    style: (style: Partial<ResumeStyle>, key?: string) => change((resume) => ({ ...resume, style: { ...resume.style, ...style } }), key),
    name: (name: string) => change((resume) => ({ ...resume, name }), "name"),
  };
};

export default edit;
