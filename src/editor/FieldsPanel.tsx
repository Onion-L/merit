// The side panel of the editor: the resume's sections as cards of rows. A
// section folds; a record is a row of its section's card — its title and a
// line of what it was — that opens into its fields. What has the focus here
// is lit up on the page; a record pressed on the page is brought into view
// here, its row opened. The sections after the head are the user's to place:
// on a title row the section is hidden or named again, and dragged by its
// grip to another place.
import { Button as BaseButton, Collapsible, Select } from "nsh/base";
import { Image, LayoutAnimation, Picker, Scroll, Text, View, effect, signal, untracked } from "nsh";
import type { Accessor, JSX, PanEvent, ScrollRef, ViewRef } from "nsh";
import { customModuleOf, dateStyleOf, EXTRAS_LIMIT, formatMonth, isHidden, isProficiency, proficiencies, sectionOrderOf } from "../domain/resume";
import type { CustomKind, CustomModule, Entry, Extra, ListModule, OrderedModule, SectionKey } from "../domain/resume";
import { moduleTitle, moduleTitleIn, tx } from "../i18n";
import type { MessageKey, UiLanguage } from "../i18n";
import { historyOf } from "../store/library";
import { uiLanguage } from "../store/settings";
import { sameBlock } from "../layout/document";
import { base64 } from "../platform/files";
import { blockOf } from "./state";
import type { EditorState } from "./state";
import { emptyRich } from "../domain/rich";
import type { RichText } from "../domain/rich";
import { basicFields, customListDef, fieldsOf, hasPeriod, moduleDef } from "./schema";
import type { FieldDef, FieldKind, ModuleDef } from "./schema";
import { Field, LineInput, PeriodInput, problemOf } from "./inputs";
import type editWith from "./edit";
import { listDrag, recordLine } from "./reorder";
import type { ListDrag } from "./reorder";import { RichTextField } from "./RichTextField";
import { Button, Count, Dialog, DropdownMenu, FieldControl, Icon, IconButton, SegmentedControl, TextField, toast } from "../ui";
import type { IconName, MenuEntry } from "../ui";
import { motion } from "../ui/motion";

type Edit = ReturnType<typeof editWith>;
type AnyRecord = Entry<Record<string, unknown>>;
type RecordSignal = Accessor<AnyRecord>;

/** What a section after the head is asked for from its title row, and what drags it. */
interface Tools {
  state: EditorState;
  edit: Edit;
  drag: ListDrag<SectionKey>;
  records: RecordDrag;
  follow: Follow;
}

/** What drags the records of a section: the one list being dragged in, and the grip a row's handle takes. */
interface RecordDrag {
  drag: ListDrag<string>;
  section: Accessor<string | null>;
  grip: (section: string, id: string) => { onPanStart: (e: PanEvent) => void; onPanEnd: (e: PanEvent) => void };
}

/** A request to bring a part of the panel into view, and the way the part that answers it says it is there. */
interface Follow {
  target: Accessor<string | null>;
  arrived: () => void;
}

/** Where the line that marks a dragged section's place is drawn: above the section it goes before, or below the last one. */
type Line = "above" | "below" | null;

/** What a drag marks a section or record with: the line where the dragged one lands beside it, or the ring around the block it comes after. */
interface Landing {
  line: Line;
  ringed: boolean;
}

/** The records of the resume by section: a list module's, or those of a module of the user's own. */
const records = (state: EditorState, module: string): AnyRecord[] => {
  const own = customModuleOf(state.resume(), module);
  if (own && own.kind === "list") return own.records as unknown as AnyRecord[];
  return (state.resume()[module as ListModule] ?? []) as unknown as AnyRecord[];
};

/** What a record is called in its row: its company, school or name. */
const titleOf = (entry: AnyRecord) => String(entry.company ?? entry.school ?? entry.name ?? "").trim();

/** A section after the head as its title shows it: a module of the user's own by what it is made of, a built-in by its own. */
const iconOf = (state: EditorState, module: SectionKey): IconName => {
  const own = customModuleOf(state.resume(), module);
  if (own) return own.kind === "list" ? "list" : "file-text";
  if (module === "summary") return "align-left";
  if (module === "skills") return "sparkles";
  return moduleDef(module as ListModule).icon;
};
/** What a section is called in the panel: the name its user gave a built-in, a module of the user's own by its own title, else its own in the language shown. */
const nameOf = (state: EditorState, module: SectionKey): string => {
  const own = customModuleOf(state.resume(), module);
  return own ? own.title : (state.resume().sectionTitles[module as OrderedModule] ?? moduleTitle(module));
};
/** How many records a section holds. */
const countOf = (state: EditorState, module: SectionKey): number => {
  const own = customModuleOf(state.resume(), module);
  if (own) return own.kind === "list" ? own.records.length : 0;
  if (module === "summary" || module === "skills") return 0;
  return state.resume()[module as ListModule]?.length ?? 0;
};

/** A record's second line: what it was, and when. */
function subtitleOf(def: ModuleDef, entry: AnyRecord): string {
  const value = (key: string) => String(entry[key] ?? "").trim();
  const what =
    def.module === "education"
      ? value("degree") || value("field")
      : def.module === "certificates"
        ? value("issuer")
        : def.module === "languages"
          ? levelTitle(value("proficiency"))
          : value("role");
  const when = hasPeriod(def.module) ? periodOf(entry, uiLanguage()) : "";
  return [what, when].filter((part) => part !== "").join(" · ");
}

/** A record's span of time as a row shows it: `2021.6 – 2023.2`, or the present. */
function periodOf(entry: AnyRecord, language: UiLanguage): string {
  const from = formatMonth(String(entry.start ?? ""), language, "numeric");
  const to = entry.current === true ? tx("date.present") : formatMonth(String(entry.end ?? ""), language, "numeric");
  return from && to ? `${from} – ${to}` : from || to;
}

/** Whether a section of the resume is folded in the panel. */
const isFolded = (state: EditorState, module: string): boolean => state.folded()[module] === true;

/** Folds a section of the resume, or opens it, wherever it is shown from. */
function foldSection(state: EditorState, module: string, folded: boolean): void {
  // The record's own value is read untracked: the effect that opens a section for a record pressed on the page must not wait on what it changes.
  untracked(() => state.folded.set({ ...state.folded(), [module]: folded }));
}

/** The raised card a section's rows sit in. `dim` draws it as what is kept off the resume. */
function Card(props: { dim?: boolean; children?: JSX.Element }) {
  return <View class="flex-col overflow-hidden rounded-xl bg-well" classList={{ "opacity-50": props.dim === true }}>{props.children}</View>;
}

/** A section's title row: what folds it, how many records it holds, and, for a section the user has a hand in, what hides it, names it again and drags it. */
function Section(props: { id: string; icon: IconName; title: string; count: number; folded: Accessor<boolean>; onToggle: () => void; children?: JSX.Element; section?: SectionKey; tools?: Tools; landing?: Landing; follow?: Follow }) {
  const { section, tools } = props;
  // A section after the head comes with what works on it; the head comes with neither.
  const mine = section !== undefined && tools !== undefined ? { section, tools } : null;
  const hidden = () => mine !== null && isHidden(mine.tools.state.resume(), mine.section);
  const naming = () => mine !== null && mine.tools.state.renaming() === mine.section;
  const dragged = () => mine !== null && mine.tools.drag.key() === mine.section;
  // A request names this section: it brings itself into view once it is laid out.
  const follow = props.follow ?? (mine !== null ? mine.tools.follow : undefined);
  let root: ViewRef | undefined;
  effect(() => {
    if (!root || !follow || follow.target() !== props.id) return;
    follow.arrived();
    root.reveal({ vertical: "start" });
  });
  return (
    <Collapsible open={!props.folded()} reveal revealSpring={motion.fold} class="relative flex-col gap-1 pb-3" content={props.children} ref={(node) => (root = node ?? undefined)}>
      <If when={props.landing?.ringed === true}>
        <View class="pointer-events-none absolute -left-1 -right-1 -top-1 bottom-2 rounded-2xl border-[1.5px] border-primary" testID="section-ring" />
      </If>
      <If when={props.landing?.line === "above"}>
        <View class="pointer-events-none absolute left-0 right-0 -top-[5px] h-0.5 rounded-full bg-primary" testID="section-line" />
      </If>
      <If when={props.landing?.line === "below"}>
        <View class="pointer-events-none absolute bottom-1 left-0 right-0 h-0.5 rounded-full bg-primary" testID="section-line" />
      </If>
      <View class="group h-9 flex-row items-center gap-1 rounded-md px-1 transition duration-100 hover:bg-accent" classList={{ "opacity-40": dragged() }} testID={`section-${props.id}`} ref={mine ? mine.tools.drag.row(mine.section) : undefined}>
        <BaseButton
          class={`flex-row items-center gap-1.5 self-stretch rounded-md px-1 transition duration-100 active:scale-[0.99] ${naming() ? "" : "min-w-0 flex-1"}`}
          onPress={props.onToggle}
          accessibilityLabel={props.title}
          testID={`section-${props.id}-toggle`}
        >
          <Icon name="chevron-down" size={12} class={`tint-muted-foreground transition-transform duration-200 ${props.folded() ? "-rotate-90" : ""}`} />
          <Icon name={props.icon} size={14} class="tint-muted-foreground" />
          {naming() ? null : <Text class={`min-w-0 flex-1 truncate text-[13px] font-medium ${hidden() ? "text-muted-foreground" : "text-foreground"}`}>{props.title}</Text>}
        </BaseButton>
        {naming() && mine ? <SectionName mine={mine} /> : null}
        {mine !== null && !naming() ? <SectionActions mine={mine} title={props.title} count={props.count} /> : null}
      </View>
    </Collapsible>
  );
}

/**
 * What the title row of a section offers besides folding: to hide it or show it, to name it again, and the grip that drags it — and, for a
 * module of the user's own, the way to take it away. They come with the pointer and stay while the keyboard's focus is on them. Where they come
 * stands, till then, how many records the section holds — at the row's right end — or a hidden section's 已隐藏: it gives way to the tools and
 * comes back with them gone.
 */
function SectionActions(props: { mine: { section: SectionKey; tools: Tools }; title: string; count: number }) {
  const { section, tools } = props.mine;
  const hidden = () => isHidden(tools.state.resume(), section);
  const own = () => customModuleOf(tools.state.resume(), section);
  const sight = () => tx(hidden() ? "editor.showSection" : "editor.hideSection", { module: props.title });
  /**
   * Takes the module away, with a toast that can put it back: what it is and where it stood is captured before the removal, and the way
   * back is one edit of its own — not the résumé's undo, which steps the whole document back and would take back what the user typed
   * while the toast stood (D27).
   */
  const takeAway = () => {
    const module = own();
    if (!module) return;
    // The name is read before the removal: once it is gone, the row's name is nothing to read but the key.
    const name = props.title;
    const resume = tools.state.resume();
    const placeInCustom = resume.custom.findIndex((one) => one.id === section);
    const placeInOrder = resume.sectionOrder.indexOf(section);
    const wasHidden = hidden();
    const removed = JSON.parse(JSON.stringify(module)) as CustomModule;
    tools.edit.removeCustom(section);
    toast({
      title: tx("editor.moduleDeleted", { name }),
      tone: "success",
      actionLabel: tx("common.undo"),
      duration: 3000,
      onAction: () => tools.edit.restoreCustom(removed, placeInCustom, placeInOrder, wasHidden),
    });
  };
  /** Whether the keyboard focus is on one of the tools: they are in view then, as with the pointer, and what stands in their place is not. */
  const focused = signal(false);
  return (
    <View class="relative flex-row items-center gap-0.5" onFocusIn={() => focused.set(true)} onFocusOut={() => focused.set(false)}>
      <View class="flex-row items-center gap-0.5 opacity-0 transition-opacity duration-100 group-hover:opacity-100 focus-within:opacity-100">
        <IconButton icon={hidden() ? "eye-off" : "eye"} iconSize={14} box={24} onPress={() => tools.edit.hideSection(section, !hidden())} label={sight()} tooltip={sight()} testID={`section-${section}-eye`} />
        <IconButton icon="pen" iconSize={14} box={24} onPress={() => tools.state.renaming.set(section)} label={tx("editor.renameSection", { module: props.title })} tooltip={tx("editor.renameSection", { module: props.title })} testID={`section-${section}-rename`} />
        <If when={own() !== undefined}>
          <IconButton icon="trash-2" iconSize={14} box={24} onPress={takeAway} label={tx("editor.removeModule", { module: props.title })} tooltip={tx("editor.removeModule", { module: props.title })} testID={`section-${section}-remove`} />
        </If>
      </View>
      <View class="flex-row items-center opacity-0 transition-opacity duration-100 group-hover:opacity-100 focus-within:opacity-100" {...tools.drag.grip(section)}>
        <IconButton icon="grip-vertical" iconSize={14} box={24} label={tx("editor.dragSection")} tooltip={tx("editor.dragSection")} testID={`section-${section}-grip`} />
      </View>
      {/* Over the tools, at the row's right end. It takes no press of its own, so the tools underneath still take theirs. */}
      <If when={hidden() || props.count > 0}>
        <View class="pointer-events-none absolute inset-y-0 right-0 flex-row items-center justify-end transition-opacity duration-100 group-hover:opacity-0" classList={{ "opacity-100": !focused(), "opacity-0": focused() }} testID={`section-${section}-count`}>
          {hidden() ? <Text class="rounded-full bg-well px-1.5 text-center text-[10.5px] font-medium leading-4 text-muted-foreground">{tx("editor.sectionHidden")}</Text> : <Count n={props.count} />}
        </View>
      </If>
    </View>
  );
}

/** A section's name written again in the place of its title. Return or leaving the field keeps what was written; Escape gives the name back. */
function SectionName(props: { mine: { section: SectionKey; tools: Tools } }) {
  const { section, tools } = props.mine;
  const resume = () => tools.state.resume();
  /** The name of the user's the section stands under now: a module of the user's own carries one, a built-in has one where its user gave it. */
  const own = () => customModuleOf(resume(), section)?.title ?? resume().sectionTitles[section as OrderedModule] ?? null;
  // What the name was when the field opened, for Escape.
  const was = own();
  /** The name the page gives the section while the user gave it none: an empty field asks for it. A module of the user's own has none to ask for — it keeps its own. */
  const fallback = () => customModuleOf(resume(), section)?.title ?? moduleTitleIn(dateStyleOf(resume()), section);
  const close = () => untracked(() => tools.state.renaming.set(null));
  const keep = () => {
    // The field is asked for until its name is kept: leaving it again after keeps nothing more.
    if (tools.state.renaming() !== section) return;
    const typed = own()?.trim() ?? "";
    if (customModuleOf(resume(), section)) {
      // The field writes as it is typed, and a module of the user's own has no other name to fall back to:
      // with nothing left in it, the name it had when the field opened comes back.
      if (typed === "" && was) tools.edit.customTitle(section, was);
      close();
      return;
    }
    // The page's own name is no name of the user's: with nothing, or with that, the section names itself again.
    const name = typed === "" || typed === fallback() ? null : typed;
    if (name !== own()) tools.edit.sectionTitle(section as OrderedModule, name);
    close();
  };
  const giveBack = () => {
    if (was !== own()) {
      if (customModuleOf(resume(), section)) tools.edit.customTitle(section, was ?? "");
      else tools.edit.sectionTitle(section as OrderedModule, was);
    }
    close();
  };
  return (
    <FieldControl height={26} class="min-w-0 flex-1">
      <TextField
        class="text-[13px] font-medium"
        value={own() ?? ""}
        onChange={(e) => {
          if (customModuleOf(resume(), section)) tools.edit.customTitle(section, e.value);
          else tools.edit.sectionTitle(section as OrderedModule, e.value);
        }}
        onBlur={keep}
        onSubmit={keep}
        onKeyDown={(event) => (event.key === "Escape" ? giveBack() : undefined)}
        placeholder={fallback()}
        autoFocus
        selectTextOnFocus
        accessibilityLabel={tx("editor.renameSection", { module: moduleTitle(section) })}
        testID={`section-${section}-name`}
      />
    </FieldControl>
  );
}

/** The title of the section being dragged, lifted off the list and following the pointer. */
function FloatingTitle(props: { tools: Tools }) {
  const { state, drag } = props.tools;
  const name = () => {
    const section = drag.key();
    return section === null ? "" : nameOf(state, section);
  };
  const count = () => {
    const section = drag.key();
    return section === null ? 0 : countOf(state, section);
  };
  return (
    <If when={drag.key() !== null}>
      <View class="pointer-events-none absolute left-3 right-3" style={{ top: drag.top() + drag.travel() }} testID="section-ghost">
        <View class="h-9 flex-row items-center gap-1.5 rounded-lg border border-border bg-surface px-3 shadow-menu">
          <If when={drag.key() !== null}>
            <Icon name={iconOf(state, drag.key() ?? "summary")} size={14} class="tint-muted-foreground" />
            <Text class="min-w-0 flex-1 truncate text-[13px] font-medium text-foreground">{name()}</Text>
            <If when={count() > 0}>
              <Count n={count()} />
            </If>
          </If>
        </View>
      </View>
    </If>
  );
}

/** The row of a record being dragged, lifted off the list and following the pointer. */
function FloatingRecord(props: { tools: Tools }) {
  const { state } = props.tools;
  const recordDrag = props.tools.records;
  const entry = (): AnyRecord | undefined => {
    const section = recordDrag.section();
    const id = recordDrag.drag.key();
    return section === null || id === null ? undefined : records(state, section).find((one) => one.id === id);
  };
  const def = (): ModuleDef | null => {
    const section = recordDrag.section();
    if (section === null) return null;
    return customModuleOf(state.resume(), section) ? customListDef() : moduleDef(section as ListModule);
  };
  return (
    <If when={entry() !== undefined}>
      <View class="pointer-events-none absolute left-3 right-3" style={{ top: recordDrag.drag.top() + recordDrag.drag.travel() }} testID="record-ghost">
        <View class="h-[55px] flex-row items-center gap-2.5 rounded-lg border border-border bg-surface px-3 shadow-menu">
          <View class="size-1.5 shrink-0 rounded-full bg-muted-foreground" />
          <View class="min-w-0 flex-1 flex-col justify-center gap-0.5">
            <Text class="max-w-full truncate text-[13px] font-medium leading-[17px] text-foreground">{titleOf(entry()!) || tx(def()!.entryName)}</Text>
            <If when={subtitleOf(def()!, entry()!) !== ""}>
              <Text class="max-w-full truncate text-[11px] leading-[15px] text-muted-foreground">{subtitleOf(def()!, entry()!)}</Text>
            </If>
          </View>
        </View>
      </View>
    </If>
  );
}

/** A quiet row that adds a record: the last row of a section's card. */
function AddRow(props: { label: string; onPress: () => void; testID?: string }) {
  return (
    <BaseButton
      class="h-11 flex-row items-center gap-2 px-3 transition duration-100 hover:bg-secondary active:bg-accent"
      onPress={props.onPress}
      accessibilityLabel={props.label}
      testID={props.testID}
    >
      <Icon name="plus" size={14} class="tint-muted-foreground" />
      <Text class="text-[13px] text-muted-foreground">{props.label}</Text>
    </BaseButton>
  );
}

/** A level as the app says it; any other as it was written. */
const levelTitle = (value: string): string => (isProficiency(value) ? tx(`proficiency.${value}`) : value);

/** A language's level: one of the few the app names, shown as the page writes it. */
function LevelInput(props: { value: string; onChange: (value: string) => void; accessibilityLabel: string; testID: string }) {
  return (
    <Select
      items={[{ value: "", title: tx("field.optional"), disabled: false }, ...proficiencies.map((level) => ({ value: level, title: tx(`proficiency.${level}`), disabled: false }))]}
      value={props.value}
      onChange={(e) => props.onChange(e.value ?? "")}
      accessibilityLabel={props.accessibilityLabel}
      placement="bottom"
      align="start"
      offset={4}
      cover={false}
      popupClass="rounded-lg border border-border bg-surface p-1 shadow-menu transition-all duration-150"
      popupStartingClass="scale-95 opacity-0"
      popupEndingClass="scale-95 opacity-0"
      itemClass="h-7 flex-row items-center rounded-md px-2 text-xs text-foreground focus:bg-accent active:bg-accent/70"
      testID={props.testID}
      trigger={
        <View class="h-[30px] w-full flex-row items-center justify-between rounded-[7px] border border-input bg-surface pl-2 pr-1.5 transition-colors duration-150 focus-within:border-muted-foreground" testID={`${props.testID}-trigger`}>
          <Text class={`truncate text-xs ${props.value ? "text-foreground" : "text-muted-foreground"}`}>{props.value ? levelTitle(props.value) : tx("field.optional")}</Text>
          <Icon name="chevrons-up-down" size={11} class="tint-muted-foreground" />
        </View>
      }
    />
  );
}

/** One record of a section: a row that opens into its fields, and a grip that drags it to another place, with the way to take it away beside. A record of a module of the user's own comes with its section's key, its fields being one shape between them. */
function EntryRow(props: { def: ModuleDef; section: SectionKey; entry: RecordSignal; state: EditorState; edit: Edit; records: RecordDrag; follow: Follow; landing: Landing; divider: boolean }) {
  const { def, entry, state, edit } = props;
  const id = () => entry().id;
  // A request names this record: it brings itself into view once it is laid out, its fields open.
  let root: ViewRef | undefined;
  effect(() => {
    if (!root || props.follow.target() !== id()) return;
    props.follow.arrived();
    root.reveal({ vertical: "start" });
  });
  const history = () => historyOf(state.resume().id);
  const value = (key: string) => {
    const field = entry()[key];
    return typeof field === "string" ? field : "";
  };
  const { lines, points } = fieldsOf(def);
  const open = () => state.expanded()[props.section] === id();
  const toggle = () => state.expanded.set({ ...state.expanded(), [props.section]: open() ? "" : id() });
  // The record being written is the one lit on the page.
  const focus = () => state.lit.set(blockOf(props.section, id()));
  const lit = () => sameBlock(state.lit(), blockOf(props.section, id()));
  const dragged = () => props.records.drag.key() === id();
  const set = (key: string, next: string | boolean) => edit.field(props.section, id(), key, next);
  return (
    <View
      class={`relative flex-col ${props.divider ? "border-b border-card-border" : ""}`}
      ref={(node) => {
        root = node ?? undefined;
        if (node) props.records.drag.row(id())(node);
      }}
      testID={`entry-${id()}`}
    >
      <If when={props.landing.line === "above"}>
        <View class="pointer-events-none absolute inset-x-0 -top-[1.5px] h-0.5 rounded-full bg-primary" testID="entry-line" />
      </If>
      <If when={props.landing.line === "below"}>
        <View class="pointer-events-none absolute inset-x-0 -bottom-[1.5px] h-0.5 rounded-full bg-primary" testID="entry-line" />
      </If>
      <Collapsible open={open()} reveal revealSpring={motion.fold} class="flex-col" content={<View class="flex-col gap-2.5 px-3 pb-3">{form()}</View>}>
        <View class="group flex-row items-center gap-2.5 py-2.5 pl-3 pr-2" classList={{ "opacity-40": dragged() }}>
          <View class="size-1.5 shrink-0 rounded-full" classList={{ "bg-info": lit(), "bg-muted-foreground": !lit() }} />
          <BaseButton
            class="min-w-0 flex-1 flex-col items-start justify-center gap-0.5 transition duration-100"
            onPress={toggle}
            accessibilityLabel={titleOf(entry()) || tx(def.entryName)}
            testID={`entry-${id()}-toggle`}
          >
            <Text class="max-w-full truncate text-[13px] font-medium leading-[17px] text-foreground" testID="entry-title">
              {titleOf(entry()) || tx(def.entryName)}
            </Text>
            <If when={subtitleOf(def, entry()) !== ""}>
              <Text class="max-w-full truncate text-[11px] leading-[15px] text-muted-foreground">{subtitleOf(def, entry())}</Text>
            </If>
          </BaseButton>
          <View class="flex-row items-center gap-0.5">
            <IconButton
              icon="trash-2"
              iconSize={14}
              box={24}
              onPress={() => edit.remove(props.section, id())}
              label={tx("editor.removeEntry")}
              tooltip={tx("editor.removeEntry")}
              class="opacity-0 transition-opacity duration-100 group-hover:opacity-100 focus-within:opacity-100"
              testID={`entry-${id()}-remove`}
            />
            <View class="opacity-60 transition-opacity duration-100 hover:opacity-100" {...props.records.grip(props.section, id())}>
              <IconButton icon="grip-vertical" iconSize={14} box={24} label={tx("editor.dragEntry")} tooltip={tx("editor.dragEntry")} testID={`entry-${id()}-grip`} />
            </View>
          </View>
        </View>
      </Collapsible>
    </View>
  );
  // The record's fields, as the row opens into them.
  function form(): JSX.Element {
    return (
      <If when={open()}>
        <Each of={lines}>
          {(field: Accessor<FieldDef>) => (
            <Field
              label={tx(field().label)}
              optional={field().optional}
              problem={problemOf(lineKind(field().kind), value(field().key))}
              testID={`field-${id()}-${field().key}`}
            >
              <If when={field().kind === "level"}>
                <LevelInput value={value(field().key)} onChange={(next) => set(field().key, next)} accessibilityLabel={tx(field().label)} testID={`input-${id()}-${field().key}`} />
              </If>
              <If when={field().kind !== "level"}>
                <LineInput
                  value={value(field().key)}
                  onChange={(next) => set(field().key, next)}
                  kind={lineKind(field().kind)}
                  placeholder={placeholderOf(field().placeholder)}
                  onFocus={focus}
                  accessibilityLabel={tx(field().label)}
                  testID={`input-${id()}-${field().key}`}
                />
              </If>
            </Field>
          )}
        </Each>
        <If when={hasPeriod(def.module)}>
          <PeriodInput
            start={value("start")}
            end={value("end")}
            current={entry().current === true}
            allowCurrent={def.module === "work" || def.module === "custom"}
            onStart={(next) => set("start", next)}
            onEnd={(next) => set("end", next)}
            onCurrent={(next) => set("current", next)}
            onFocus={focus}
            testID={`period-${id()}`}
          />
        </If>
        <Each of={points}>
          {(field: Accessor<FieldDef>) => (
            <Field label={tx(field().label)} optional={field().optional} testID={`field-${id()}-${field().key}`}>
              <RichTextField
                value={() => {
                  const held = entry()[field().key];
                  return Array.isArray(held) ? (held as RichText) : emptyRich();
                }}
                onChange={(next, apart) => edit.points(props.section, id(), field().key, next, apart)}
                points
                placeholder={tx("field.bulletPlaceholder")}
                onFocus={focus}
                takeFocus={() => {
                  const ask = state.bulletFocus();
                  return ask !== null && ask.entryId === id() ? ask : null;
                }}
                bodySize={() => state.resume().style.fontSize}
                history={{ undo: () => edit.undo(), redo: () => edit.redo(), canUndo: () => history().canUndo, canRedo: () => history().canRedo }}
                accessibilityLabel={tx(field().label)}
                testID={`points-${id()}-${field().key}`}
              />
            </Field>
          )}
        </Each>
      </If>
    );
  }
}

/** A section that holds any number of records: a list module's own shape of record, or a module of the user's own at its key. The key is the row's: the panel draws one of these a section. */
function ListSection(props: { def: ModuleDef; section: SectionKey; tools: Tools; landing: Landing }) {
  const { def, tools } = props;
  const { state, edit } = tools;
  const section = props.section;
  // Asked for when drawn, so that the words follow a change of language.
  const addLabel = () => tx("editor.addEntry", { module: tx(def.entryName) });
  const add = () => {
    foldSection(state, section, false);
    LayoutAnimation.configureNext({ duration: motion.base, create: motion.layoutSpring, update: motion.layoutSpring });
    state.expanded.set({ ...state.expanded(), [section]: edit.add(section) });
  };
  const list = () => records(state, section);
  const folded = () => isFolded(state, section);
  /** Where the line that marks a dragged record's place is drawn, for the record `id`: above the one it goes before, or, at the end, below the last one that is not the dragged one. */
  const lineOf = (id: string): Line => recordLine(list().map((entry) => entry.id), section, tools.records.section(), tools.records.drag.key(), tools.records.drag.before(), id);
  return (
    <Section icon={def.icon} title={nameOf(state, section)} count={list().length} folded={folded} onToggle={() => foldSection(state, section, !folded())} id={section} section={section} tools={tools} landing={props.landing}>
      <Card dim={isHidden(state.resume(), section)}>
        <Each of={list()} key={(entry) => entry.id}>
          {(entry) => (
            <EntryRow def={def} section={section} entry={entry as RecordSignal} state={state} edit={edit} records={tools.records} follow={tools.follow} landing={{ line: lineOf(entry().id), ringed: false }} divider />
          )}
        </Each>
        <AddRow label={addLabel()} onPress={add} testID={`add-${section}`} />
      </Card>
    </Section>
  );
}

/** A photo as a resume keeps it: the file's bytes in a data URL. */
async function toDataUrl(file: File): Promise<string> {
  return `data:${file.type || "image/jpeg"};base64,${await base64(new Uint8Array(await file.arrayBuffer()))}`;
}

/** Asks for a photo, kept small: a resume shows it at a few points. The resume keeps the photo it had when none is picked or none can be read. */
async function pickPhoto(edit: Edit): Promise<void> {
  try {
    const file = (await Picker.pickImages({ maxDimension: 320, quality: 0.85 }))[0]?.file;
    // A photo that just arrived shows, in the one step of the history the pick is.
    if (file) edit.pickAvatar(await toDataUrl(file));
  } catch {
    // The picker was dismissed, or the photo could not be read: there is nothing to change.
  }
}

/** A small, quiet action shown by its icon. */
function SmallAction(props: { icon: IconName; label: string; onPress: () => void; testID: string }) {
  return (
    <BaseButton
      class="flex-row items-center gap-1 rounded-md px-1.5 py-1 text-[11px] text-muted-foreground transition duration-100 hover:bg-secondary hover:text-foreground active:scale-95"
      onPress={props.onPress}
      accessibilityLabel={props.label}
      testID={props.testID}
    >
      <Icon name={props.icon} size={13} class="tint-muted-foreground" />
    </BaseButton>
  );
}

/** One extra of the head: its label and its value in a row, and the menu that moves it or takes it away. */
function ExtraRow(props: { extra: Accessor<Entry<Extra>>; position: Accessor<number>; total: Accessor<number>; edit: Edit; onFocus: () => void }) {
  const extra = props.extra;
  const menu = (): MenuEntry[] => [
    { id: "up", label: tx("common.moveUp"), icon: "arrow-up", disabled: props.position() === 0 },
    { id: "down", label: tx("common.moveDown"), icon: "arrow-down", disabled: props.position() === props.total() - 1 },
    { id: "remove", label: tx("common.remove"), icon: "trash-2", destructive: true, separated: true },
  ];
  const onMenu = (action: string) => {
    if (action === "up") props.edit.moveExtra(extra().id, -1);
    else if (action === "down") props.edit.moveExtra(extra().id, 1);
    else if (action === "remove") props.edit.removeExtra(extra().id);
  };
  return (
    <View class="h-11 flex-row items-center gap-2 border-b border-card-border px-3" testID={`extra-${extra().id}`}>
      <LineInput
        value={extra().label}
        onChange={(next) => props.edit.setExtra(extra().id, "label", next)}
        placeholder={tx("field.extras.label")}
        onFocus={props.onFocus}
        accessibilityLabel={tx("field.extras.label")}
        testID={`input-extra-${extra().id}-label`}
      />
      <LineInput
        value={extra().value}
        onChange={(next) => props.edit.setExtra(extra().id, "value", next)}
        placeholder={tx("field.extras.value")}
        onFocus={props.onFocus}
        accessibilityLabel={tx("field.extras.value")}
        testID={`input-extra-${extra().id}-value`}
      />
      <DropdownMenu
        testID={`extra-${extra().id}-menu`}
        label={tx("editor.entryActions", { module: tx("field.extras") })}
        icon="grip-vertical"
        iconOnly
        class="opacity-60 hover:opacity-100"
        items={menu()}
        onSelect={onMenu}
      />
    </View>
  );
}

/** Who the person is: the photo, and how to reach them, a row each. The head is always first and always shown, so its title offers nothing but folding. */
function Basics(props: { state: EditorState; edit: Edit; follow: Follow }) {
  const { state, edit } = props;
  const basics = () => state.resume().basics;
  const focus = () => state.lit.set(blockOf("basics"));
  const folded = () => isFolded(state, "basics");
  return (
    <Section icon="user" title={tx("module.basics")} count={0} folded={folded} onToggle={() => foldSection(state, "basics", !folded())} id="basics" follow={props.follow}>
      <Card>
        <View class="h-11 flex-row items-center gap-2.5 border-b border-card-border pl-3 pr-2" testID="field-basics-avatar">
          <BaseButton
            class="size-9 items-center justify-center overflow-hidden rounded-lg bg-secondary transition duration-100 hover:bg-accent active:scale-95"
            onPress={() => void pickPhoto(edit)}
            accessibilityLabel={basics().avatar ? tx("field.changeAvatar") : tx("field.addAvatar")}
            testID="change-avatar"
          >
            <If when={basics().avatar}>
              <Image src={basics().avatar ?? ""} style={{ width: 36, height: 36, objectFit: "cover" }} />
            </If>
            <If when={!basics().avatar}>
              <Icon name="image-plus" size={16} class="tint-muted-foreground" />
            </If>
          </BaseButton>
          <Text class="min-w-0 flex-1 truncate text-[13px] text-foreground">{tx("field.photo")}</Text>
          <View class="flex-row items-center gap-0.5">
            <If when={basics().avatar}>
              <SmallAction icon="trash-2" label={tx("field.removeAvatar")} onPress={() => edit.basics("avatar", null)} testID="remove-avatar" />
            </If>
            <BaseButton
              class="rounded-md px-1.5 py-1 transition duration-100 hover:bg-secondary active:scale-95"
              onPress={() => void pickPhoto(edit)}
              accessibilityLabel={tx("field.changeAvatar")}
              testID="change-avatar-text"
            >
              <Text class="text-[13px] text-muted-foreground">{tx("field.change")}</Text>
            </BaseButton>
          </View>
        </View>
        <Each of={basicFields}>
          {(field: Accessor<FieldDef>, index) => (
            <View class={`h-11 flex-row items-center gap-3 px-3 ${index() < basicFields.length - 1 || basics().extras.length > 0 ? "border-b border-card-border" : ""}`} testID={`field-basics-${field().key}`}>
              <Text class="shrink-0 text-[13px] text-foreground">{tx(field().label)}</Text>
              <TextField
                value={basics()[field().key as "name"]}
                onChange={(e) => edit.basics(field().key as "name", e.value)}
                placeholder={field().optional ? tx("field.optional") : undefined}
                onFocus={focus}
                accessibilityLabel={tx(field().label)}
                testID={`input-basics-${field().key}`}
                class={`text-right text-[13px] ${problemOf(lineKind(field().kind), basics()[field().key as "name"]) ? "text-destructive" : "text-muted-foreground"}`}
              />
            </View>
          )}
        </Each>
        {/* What the user adds to the head beside its fields: at most EXTRAS_LIMIT pairs, the quiet add row giving way to the full head's word. */}
        <Each of={basics().extras} key={(extra) => extra.id}>
          {(extra: Accessor<Entry<Extra>>, index) => <ExtraRow extra={extra} position={index} total={() => basics().extras.length} edit={edit} onFocus={focus} />}
        </Each>
        <If when={basics().extras.length < EXTRAS_LIMIT}>
          <AddRow label={tx("field.extras.add")} onPress={() => edit.addExtra()} testID="add-basics-extra" />
        </If>
        <If when={basics().extras.length >= EXTRAS_LIMIT}>
          <View class="h-11 flex-row items-center px-3" testID="extras-limit">
            <Text class="text-[12px] text-muted-foreground">{tx("field.extras.limit")}</Text>
          </View>
        </If>
      </Card>
    </Section>
  );
}

/** What the person says of themselves, with what they made of its words. */
function Summary(props: { tools: Tools; landing: Landing }) {
  const { state, edit } = props.tools;
  const folded = () => isFolded(state, "summary");
  const history = () => historyOf(state.resume().id);
  return (
    <Section icon="align-left" title={nameOf(state, "summary")} count={0} folded={folded} onToggle={() => foldSection(state, "summary", !folded())} id="summary" section="summary" tools={props.tools} landing={props.landing}>
      <Card dim={isHidden(state.resume(), "summary")}>
        <RichTextField
          value={() => state.resume().summary}
          onChange={(next, apart) => edit.summary(next, apart)}
          placeholder={tx("field.summaryPlaceholder")}
          minHeight={96}
          onFocus={() => state.lit.set(blockOf("summary"))}
          bodySize={() => state.resume().style.fontSize}
          history={{ undo: () => edit.undo(), redo: () => edit.redo(), canUndo: () => history().canUndo, canRedo: () => history().canRedo }}
          accessibilityLabel={tx("field.summary")}
          testID="input-summary"
        />
      </Card>
    </Section>
  );
}

/** What the person knows: one text, with the list a description has, rather than a record a line. */
function Skills(props: { tools: Tools; landing: Landing }) {
  const { state, edit } = props.tools;
  const folded = () => isFolded(state, "skills");
  const history = () => historyOf(state.resume().id);
  return (
    <Section icon="sparkles" title={nameOf(state, "skills")} count={0} folded={folded} onToggle={() => foldSection(state, "skills", !folded())} id="skills" section="skills" tools={props.tools} landing={props.landing}>
      <Card dim={isHidden(state.resume(), "skills")}>
        <RichTextField
          value={() => state.resume().skills}
          onChange={(next, apart) => edit.skills(next, apart)}
          placeholder={tx("field.skillsPlaceholder")}
          minHeight={96}
          points
          onFocus={() => state.lit.set(blockOf("skills"))}
          bodySize={() => state.resume().style.fontSize}
          history={{ undo: () => edit.undo(), redo: () => edit.redo(), canUndo: () => history().canUndo, canRedo: () => history().canRedo }}
          accessibilityLabel={tx("module.skills")}
          testID="input-skills"
        />
      </Card>
    </Section>
  );
}

/** A text module of the user's own: a card of its own words, as the summary is. Its records' section is a `ListSection` at its key. */
function OwnSection(props: { module: Accessor<SectionKey>; tools: Tools; landing: Landing }) {
  const { tools } = props;
  const state = tools.state;
  // The module stands one read longer than the section drawn for it: what it last was is kept for that read, so that taking
  // it away does not read through nothing on its way out. The section is gone the moment the key names nothing.
  let known: CustomModule | undefined;
  const own = (): CustomModule => {
    const found = customModuleOf(state.resume(), props.module());
    if (found) known = found;
    return (found ?? known)!;
  };
  const folded = () => isFolded(state, own().id);
  const history = () => historyOf(state.resume().id);
  return (
    <Section icon={iconOf(state, own().id)} title={nameOf(state, own().id)} count={countOf(state, own().id)} folded={folded} onToggle={() => foldSection(state, own().id, !folded())} id={own().id} section={own().id} tools={tools} landing={props.landing}>
      <Card dim={isHidden(state.resume(), own().id)}>
        <RichTextField
          value={() => own().content}
          onChange={(next, apart) => tools.edit.customContent(own().id, next, apart)}
          placeholder={tx("field.customTextPlaceholder")}
          minHeight={96}
          onFocus={() => state.lit.set(blockOf(own().id))}
          bodySize={() => state.resume().style.fontSize}
          history={{ undo: () => tools.edit.undo(), redo: () => tools.edit.redo(), canUndo: () => history().canUndo, canRedo: () => history().canRedo }}
          accessibilityLabel={nameOf(state, own().id)}
          testID={`input-${own().id}`}
        />
      </Card>
    </Section>
  );
}

/** A section after the head, in the place the resume gives it: a module of the user's own among the built-ins. */
function OrderedSection(props: { module: Accessor<SectionKey>; tools: Tools; landing: Landing }) {
  const module = () => props.module();
  const own = () => customModuleOf(props.tools.state.resume(), module());
  return (
    <If
      when={own() === undefined}
      else={
        <If when={own()!.kind === "list"} else={<OwnSection module={props.module} tools={props.tools} landing={props.landing} />}>
          <ListSection def={customListDef()} section={module()} tools={props.tools} landing={props.landing} />
        </If>
      }
    >
      <If
        when={module() === "summary"}
        else={
          <If when={module() === "skills"} else={<ListSection def={moduleDef(module() as ListModule)} section={module()} tools={props.tools} landing={props.landing} />}>
            <Skills tools={props.tools} landing={props.landing} />
          </If>
        }
      >
        <Summary tools={props.tools} landing={props.landing} />
      </If>
    </If>
  );
}

/** How a field's value is checked when it is a line; a list or a level is not a line. */
const lineKind = (kind: FieldKind): "text" | "email" | "url" | "month" => (kind === "text" || kind === "email" || kind === "url" || kind === "month" ? kind : "text");

/** A field's placeholder in the language shown. */
const placeholderOf = (key: MessageKey | undefined): string | undefined => (key ? tx(key) : undefined);

/** The names a press on 添加模块 suggests, in the language shown. */
const presetKeys = [
  { id: "campus", key: "editor.preset.campus" },
  { id: "internship", key: "editor.preset.internship" },
  { id: "awards", key: "editor.preset.awards" },
  { id: "selfReview", key: "editor.preset.selfReview" },
] as const;

/** What a module of the user's own is made of, asked over the panel: the kind it takes, and what its user calls it. */
function AddModuleDialog(props: { state: EditorState; edit: Edit }) {
  const { state, edit } = props;
  const kind = signal<CustomKind>("text");
  const name = signal("");
  // Each time it opens it starts over: what was typed for the last module is not there for the next.
  effect(() => {
    if (state.addingModule()) {
      untracked(() => {
        kind.set("text");
        name.set("");
      });
    }
  });
  const close = (open: boolean) => {
    if (!open) state.addingModule.set(false);
  };
  const make = () => {
    const title = name().trim();
    if (title === "") return;
    edit.addCustom(kind(), title);
    state.addingModule.set(false);
  };
  return (
    <Dialog
      open={state.addingModule()}
      onOpenChange={close}
      title={tx("editor.addModule")}
      description={tx("editor.addModuleBody")}
      width={420}
      testID="add-module-dialog"
      footer={
        <>
          <Button variant="secondary" onPress={() => state.addingModule.set(false)} testID="add-module-cancel">
            {tx("common.cancel")}
          </Button>
          <Button variant="primary" disabled={name().trim() === ""} onPress={make} testID="add-module-ok">
            {tx("editor.addModule")}
          </Button>
        </>
      }
    >
      <View class="flex-col gap-3" testID="add-module-form">
        <View class="flex-col gap-1">
          <Text class="text-[11px] font-medium text-muted-foreground">{tx("editor.addModuleKind")}</Text>
          <SegmentedControl
            items={[{ id: "text", label: tx("editor.moduleKind.text") }, { id: "list", label: tx("editor.moduleKind.list") }]}
            value={kind()}
            onChange={(id) => kind.set(id as CustomKind)}
            accessibilityLabel={tx("editor.addModuleKind")}
            size="md"
            testID="add-module-kind"
          />
          <Text class="text-[11px] leading-4 text-muted-foreground">{tx(kind() === "text" ? "editor.moduleKind.textHint" : "editor.moduleKind.listHint")}</Text>
        </View>
        <View class="flex-col gap-1">
          <Text class="text-[11px] font-medium text-muted-foreground">{tx("editor.moduleNameLabel")}</Text>
          <FieldControl height={30}>
            <TextField value={name()} onChange={(e) => name.set(e.value)} placeholder={tx("editor.moduleNamePlaceholder")} onSubmit={make} accessibilityLabel={tx("editor.moduleNameLabel")} testID="add-module-name" />
          </FieldControl>
          <View class="flex-row flex-wrap gap-1.5">
            <Each of={presetKeys} key={(preset) => preset.id}>
              {(preset) => (
                <BaseButton
                  class="rounded-full border border-border px-2 py-0.5 transition duration-100 hover:bg-secondary active:scale-95"
                  onPress={() => name.set(tx(preset().key))}
                  accessibilityLabel={tx(preset().key)}
                  testID={`add-module-preset-${preset().id}`}
                >
                  <Text class="text-[11px] text-muted-foreground">{tx(preset().key)}</Text>
                </BaseButton>
              )}
            </Each>
          </View>
        </View>
      </View>
    </Dialog>
  );
}

export function FieldsPanel(props: { state: EditorState; edit: Edit }) {
  const { state, edit } = props;
  let scroll: ScrollRef | undefined;
  // Where the list is scrolled to now, so that a drag can scroll it further.
  let scrolled = 0;
  // The part of the panel a request on the page names: the section or record that answers it brings itself into view.
  const targetKey = signal<string | null>(null);
  const follow: Follow = { target: targetKey, arrived: () => targetKey.set(null) };
  /** The sections after the head, in the order the resume shows them. */
  const order = () => sectionOrderOf(state.resume());
  const drag = listDrag<SectionKey>({
    order,
    move: (module, before) => {
      LayoutAnimation.configureNext({ duration: motion.base, create: motion.layoutSpring, update: motion.layoutSpring });
      edit.moveSection(module, before ?? undefined);
    },
    scrollBy: (by) => scroll?.scrollTo({ y: scrolled + by, animated: false }),
  });
  // The records of one section at a time, dragged by their grips: the section under the drag tells the list what it holds.
  const recordSection = signal<string | null>(null);
  const movedRecords = listDrag<string>({
    order: () => {
      const section = recordSection();
      return section === null ? [] : records(state, section).map((entry) => entry.id);
    },
    move: (id, before) => {
      const section = recordSection();
      if (section !== null) edit.moveBefore(section, id, before ?? undefined);
    },
    scrollBy: (by) => scroll?.scrollTo({ y: scrolled + by, animated: false }),
  });
  const recordDrag: RecordDrag = {
    drag: movedRecords,
    section: recordSection,
    grip: (section, id) => {
      const grip = movedRecords.grip(id);
      return {
        onPanStart: (e) => {
          recordSection.set(section);
          grip.onPanStart(e);
        },
        onPanEnd: (e) => {
          grip.onPanEnd(e);
          recordSection.set(null);
        },
      };
    },
  };
  const tools: Tools = { state, edit, drag, records: recordDrag, follow };
  /** Where the line that marks a dragged section's place is, for the section `module`: above the one it goes before, or, at the end, below the last one that is not the dragged one. */
  const lineOf = (module: SectionKey): Line => {
    if (!drag.moves()) return null;
    const list = order();
    if (drag.before() === module) return "above";
    return drag.before() === null && list[list.length - 1] === module && drag.key() !== module ? "below" : null;
  };
  /** What the drag marks the section `module` with: the line above the one the dragged section goes before, or below the last one at the end; or the ring around the block it comes after. */
  const landingOf = (module: SectionKey): Landing => ({
    ringed: drag.landsAfter() === module,
    line: lineOf(module),
  });

  // Follow the reveal request only. Tracking the folding or expansion state
  // here would rerun the effect on its own writes.
  effect(() => {
    const ask = state.toFields();
    if (!ask) return;
    foldSection(state, ask.ref.module, false);
    const entryId = ask.ref.entryId;
    if (entryId !== undefined) {
      untracked(() => state.expanded.set({ ...state.expanded(), [ask.ref.module]: entryId }));
      state.bulletFocus.set({ entryId, nonce: ask.nonce });
    }
    // The row or section it names brings itself into view once it is laid out.
    targetKey.set(ask.ref.entryId ?? ask.ref.module);
  });

  return (
    <View class="relative min-h-0 flex-1 flex-col bg-sidebar" testID="fields-panel" onMouseMove={(e) => {
      drag.move(e.pagePosition.y);
      movedRecords.move(e.pagePosition.y);
    }} ref={(node) => {
      drag.panel(node);
      movedRecords.panel(node);
    }}>
      <Scroll
        ref={(node) => (scroll = node)}
        class="flex-1"
        contentClass="px-3 pt-2 pb-6"
        onScroll={(e) => {
          scrolled = e.offset.y;
          drag.scrolled();
          movedRecords.scrolled();
        }}
        testID="fields-scroll"
      >
        <Basics state={state} edit={edit} follow={follow} />
        <Each of={order()} key={(section) => section}>
          {(section) => <OrderedSection module={section} tools={tools} landing={landingOf(section())} />}
        </Each>
        {/* A module of the user's own is made here, at the end of the sections it will join. */}
        <AddRow label={tx("editor.addModule")} onPress={() => state.addingModule.set(true)} testID="add-module" />
      </Scroll>
      <FloatingTitle tools={tools} />
      <FloatingRecord tools={tools} />
      <AddModuleDialog state={state} edit={edit} />
    </View>
  );
}
