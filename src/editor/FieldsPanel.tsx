// The side panel of the editor: the resume's sections as cards of rows. A
// section folds; a record is a row of its section's card — its title and a
// line of what it was — that opens into its fields. What has the focus here
// is lit up on the page; a record pressed on the page is brought into view
// here, its row opened.
import { Button as BaseButton, Collapsible, Select } from "nsh/base";
import { Image, LayoutAnimation, Picker, Scroll, Text, View, effect, untracked } from "nsh";
import type { Accessor, JSX, ScrollRef } from "nsh";
import { formatMonth, isEntryEmpty, isModuleEmpty, isProficiency, proficiencies } from "../domain/resume";
import type { Entry, ListModule } from "../domain/resume";
import { tx } from "../i18n";
import type { MessageKey, UiLanguage } from "../i18n";
import { uiLanguage } from "../store/settings";
import { sameBlock } from "../layout/document";
import { base64 } from "../platform/files";
import { blockOf, reveal } from "./state";
import type { EditorState } from "./state";
import { basicFields, fieldsOf, hasPeriod, modules } from "./schema";
import type { FieldDef, FieldKind, ModuleDef } from "./schema";
import type { Choice } from "../ui/tabs";
import { BulletsInput, Field, LineInput, PeriodInput, problemOf } from "./inputs";
import type editWith from "./edit";
import { Count, DropdownMenu, Icon, SegmentedControl, TextArea, TextField } from "../ui";
import type { IconName, MenuEntry } from "../ui";
import { motion } from "../ui/motion";

type Edit = ReturnType<typeof editWith>;
type AnyRecord = Entry<Record<string, unknown>>;
type RecordSignal = Accessor<AnyRecord>;

/** The record of a resume by id. */
const records = (state: EditorState, module: ListModule): AnyRecord[] => state.resume()[module] as unknown as AnyRecord[];

/** What a record is called in its row: its company, school or name. */
const titleOf = (entry: AnyRecord) => String(entry.company ?? entry.school ?? entry.name ?? "").trim();

/** A record's second line: what it was, and when. */
function subtitleOf(def: ModuleDef, entry: AnyRecord): string {
  const value = (key: string) => String(entry[key] ?? "").trim();
  const what =
    def.module === "education"
      ? value("degree") || value("field")
      : def.module === "certificates"
        ? value("issuer")
        : def.module === "skills"
          ? value("level")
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

/** The raised card a section's rows sit in. */
function Card(props: { children?: JSX.Element }) {
  return <View class="flex-col overflow-hidden rounded-xl bg-well">{props.children}</View>;
}

/** A section's title row: what folds it, and how many records it holds. */
function Section(props: { id: string; icon: IconName; title: string; count: number; folded: Accessor<boolean>; onToggle: () => void; children?: JSX.Element }) {
  return (
    <Collapsible open={!props.folded()} reveal revealSpring={motion.fold} class="flex-col gap-1 pb-3" content={props.children}>
      <View class="h-9 flex-row items-center gap-1 rounded-md px-1" testID={`section-${props.id}`}>
        <BaseButton
          class="min-w-0 flex-1 flex-row items-center gap-1.5 self-stretch rounded-md px-1 transition duration-100 hover:bg-accent active:scale-[0.99]"
          onPress={props.onToggle}
          accessibilityLabel={props.title}
          testID={`section-${props.id}-toggle`}
        >
          <Icon name="chevron-down" size={12} class={`tint-muted-foreground transition-transform duration-200 ${props.folded() ? "-rotate-90" : ""}`} />
          <Icon name={props.icon} size={14} class="tint-muted-foreground" />
          <Text class="flex-1 truncate text-[13px] font-medium text-foreground">{props.title}</Text>
          {props.count > 0 ? <Count n={props.count} /> : null}
        </BaseButton>
      </View>
    </Collapsible>
  );
}

/** The quiet row that adds a record: the last row of a section's card. */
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

/** One record of a section: a row that opens into its fields, and a menu on its grip (to move it, to take it away). */
function EntryRow(props: { def: ModuleDef; entry: RecordSignal; position: Accessor<number>; total: Accessor<number>; state: EditorState; edit: Edit; onLayout: (id: string, y: number) => void; divider: boolean }) {
  const { def, entry, state, edit } = props;
  const id = () => entry().id;
  const value = (key: string) => {
    const field = entry()[key];
    return typeof field === "string" ? field : "";
  };
  const { lines, points } = fieldsOf(def);
  const open = () => state.expanded()[def.module] === id();
  const toggle = () => state.expanded.set({ ...state.expanded(), [def.module]: open() ? "" : id() });
  // The record being written is the one lit on the page.
  const focus = () => state.lit.set(blockOf(def.module, id()));
  const lit = () => sameBlock(state.lit(), blockOf(def.module, id()));
  const set = (key: string, next: string | string[] | boolean) => edit.field(def.module, id(), key, next);
  const menu = (): MenuEntry[] => [
    { id: "up", label: tx("common.moveUp"), icon: "arrow-up", disabled: props.position() === 0 },
    { id: "down", label: tx("common.moveDown"), icon: "arrow-down", disabled: props.position() === props.total() - 1 },
    { id: "remove", label: tx("common.remove"), icon: "trash-2", destructive: true, separated: true },
  ];
  const onMenu = (action: string) => {
    if (action === "up") edit.move(def.module, id(), -1);
    else if (action === "down") edit.move(def.module, id(), 1);
    else if (action === "remove") edit.remove(def.module, id());
  };
  return (
    <View
      class={`flex-col ${props.divider ? "border-b border-card-border" : ""}`}
      onLayout={(e) => props.onLayout(id(), e.bounds.origin.y + e.bounds.size.height / 2)}
      testID={`entry-${id()}`}
    >
      <Collapsible open={open()} reveal revealSpring={motion.fold} class="flex-col" content={<View class="flex-col gap-2.5 px-3 pb-3">{form()}</View>}>
        <View class="flex-row items-center gap-2.5 py-2.5 pl-3 pr-2">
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
          <DropdownMenu
            testID={`entry-${id()}-menu`}
            label={tx("editor.entryActions", { module: tx(def.entryName) })}
            icon="grip-vertical"
            iconOnly
            class="opacity-60 hover:opacity-100"
            items={menu()}
            onSelect={onMenu}
          />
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
            allowCurrent={def.module === "work"}
            onStart={(next) => set("start", next)}
            onEnd={(next) => set("end", next)}
            onCurrent={(next) => set("current", next)}
            onFocus={focus}
            testID={`period-${id()}`}
          />
        </If>
        <Each of={points}>
          {(field: Accessor<FieldDef>) => (
            <BulletsInput
              points={Array.isArray(entry()[field().key]) ? (entry()[field().key] as string[]) : []}
              onChange={(next) => edit.field(def.module, id(), field().key, next)}
              label={tx(field().label)}
              onFocus={focus}
              takeFocus={state.bulletFocus}
              testID={`bullets-${id()}`}
            />
          )}
        </Each>
      </If>
    );
  }
}

/** A section that holds any number of records. */
function ListSection(props: { def: ModuleDef; state: EditorState; edit: Edit; onLayout: (id: string, y: number) => void }) {
  const { def, state, edit } = props;
  // Asked for when drawn, so that the words follow a change of language.
  const addLabel = () => tx("editor.addEntry", { module: tx(def.entryName) });
  const add = () => {
    foldSection(state, def.module, false);
    LayoutAnimation.configureNext({ duration: motion.base, create: motion.layoutSpring, update: motion.layoutSpring });
    state.expanded.set({ ...state.expanded(), [def.module]: edit.add(def.module) });
  };
  const list = () => records(state, def.module);
  const folded = () => isFolded(state, def.module);
  return (
    <Section icon={def.icon} title={tx(def.name)} count={list().length} folded={folded} onToggle={() => foldSection(state, def.module, !folded())} id={def.module}>
      <Card>
        <Each of={list()} key={(entry) => entry.id}>
          {(entry, index) => (
            <EntryRow def={def} entry={entry as RecordSignal} position={index} total={() => list().length} state={state} edit={edit} onLayout={props.onLayout} divider />
          )}
        </Each>
        <AddRow label={addLabel()} onPress={add} testID={`add-${def.module}`} />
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
    if (file) edit.basics("avatar", await toDataUrl(file));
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

/** Who the person is: the photo, and how to reach them, a row each. */
function Basics(props: { state: EditorState; edit: Edit }) {
  const { state, edit } = props;
  const basics = () => state.resume().basics;
  const focus = () => state.lit.set(blockOf("basics"));
  const folded = () => isFolded(state, "basics");
  return (
    <Section icon="user" title={tx("module.basics")} count={0} folded={folded} onToggle={() => foldSection(state, "basics", !folded())} id="basics">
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
            <View class={`h-11 flex-row items-center gap-3 px-3 ${index() < basicFields.length - 1 ? "border-b border-card-border" : ""}`} testID={`field-basics-${field().key}`}>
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
      </Card>
    </Section>
  );
}

/** What the person says of themselves. */
function Summary(props: { state: EditorState; edit: Edit }) {
  const { state, edit } = props;
  const folded = () => isFolded(state, "summary");
  return (
    <Section icon="align-left" title={tx("module.summary")} count={0} folded={folded} onToggle={() => foldSection(state, "summary", !folded())} id="summary">
      <Card>
        <TextArea
          plain
          value={state.resume().summary}
          onChange={(next) => edit.summary(next)}
          placeholder={tx("field.summaryPlaceholder")}
          minHeight={96}
          onFocus={() => state.lit.set(blockOf("summary"))}
          accessibilityLabel={tx("field.summary")}
          testID="input-summary"
        />
      </Card>
    </Section>
  );
}

// Asked for when drawn, as the words are the language shown then, not the one when the module loaded.
const viewItems = (): Choice[] => [
  { id: "fields", label: tx("editor.fields"), icon: "pen-line" },
  { id: "outline", label: tx("editor.outline"), icon: "list" },
];

/** How a field's value is checked when it is a line; a list or a level is not a line. */
const lineKind = (kind: FieldKind): "text" | "email" | "url" | "month" => (kind === "text" || kind === "email" || kind === "url" || kind === "month" ? kind : "text");

/** A field's placeholder in the language shown. */
const placeholderOf = (key: MessageKey | undefined): string | undefined => (key ? tx(key) : undefined);

export function FieldsPanel(props: { state: EditorState; edit: Edit }) {
  const { state, edit } = props;
  // Where each record's row is in the scrolling content, as the rows report it.
  const places = new Map<string, number>();
  let scroll: ScrollRef | undefined;

  // A record pressed on the page: its section opens, its row opens, and its points take the focus.
  effect(() => {
    const ask = state.toFields();
    if (!ask || !scroll) return;
    foldSection(state, ask.ref.module, false);
    const entryId = ask.ref.entryId;
    if (entryId !== undefined) {
      untracked(() => state.expanded.set({ ...state.expanded(), [ask.ref.module]: entryId }));
      state.bulletFocus.set({ entryId, index: 0, nonce: ask.nonce });
    }
    // The row is in its place once the section and the row have opened.
    setTimeout(() => {
      const y = places.get(ask.ref.entryId ?? ask.ref.module) ?? 0;
      scroll?.scrollTo({ y: Math.max(0, y - 110), animated: true });
    }, 80);
  });

  return (
    <View class="min-h-0 flex-1 flex-col bg-sidebar" testID="fields-panel">
      <View class="h-11 flex-row items-center px-3" testID="panel-switch">
        <SegmentedControl
          size="md"
          items={viewItems()}
          value={state.view()}
          onChange={(id) => state.view.set(id as "fields" | "outline")}
          accessibilityLabel={tx("editor.fields")}
          class="flex-1"
          testID="panel-view"
        />
      </View>
      <Scroll ref={(node) => (scroll = node)} class="flex-1" contentClass="px-3 pb-6" testID="fields-scroll">
        <If when={state.view() === "fields"}>
          <Basics state={state} edit={edit} />
          <Summary state={state} edit={edit} />
          <Each of={modules} key={(def) => def.module}>
            {(def) => <ListSection def={def()} state={state} edit={edit} onLayout={(id, y) => places.set(id, y)} />}
          </Each>
        </If>
        <If when={state.view() === "outline"}>
          <Outline state={state} />
        </If>
      </Scroll>
    </View>
  );
}

/** The resume's shape: each section, and its records. Pressing one brings it into view on the page. */
export function Outline(props: { state: EditorState }) {
  const { state } = props;
  const show = (module: string, entryId?: string) => {
    const ref = blockOf(module, entryId);
    state.lit.set(ref);
    reveal(state.toPreview, ref);
  };
  const sections = () => {
    const resume = state.resume();
    const out: { module: string; title: string; items: AnyRecord[] }[] = [];
    if (!isModuleEmpty(resume, "summary")) out.push({ module: "summary", title: tx("module.summary"), items: [] });
    for (const def of modules) {
      const items = (resume[def.module] as unknown as AnyRecord[]).filter((entry) => !isEntryEmpty(def.module, entry));
      if (items.length > 0) out.push({ module: def.module, title: tx(def.name), items });
    }
    return out;
  };
  return (
    <View class="flex-col gap-1" testID="outline">
      <If when={sections().length === 0}>
        <Text class="px-2 py-6 text-[12px] leading-5 text-muted-foreground">{tx("editor.outlineEmpty")}</Text>
      </If>
      <Each of={sections()} key={(section) => section.module}>
        {(section) => (
          <View class="flex-col gap-0.5 pt-2">
            <BaseButton
              class="h-7 flex-row items-center rounded-md px-2 text-[11px] font-semibold text-muted-foreground transition duration-100 hover:bg-accent hover:text-foreground"
              onPress={() => show(section().module)}
              accessibilityLabel={section().title}
              testID={`outline-${section().module}`}
            >
              {section().title}
            </BaseButton>
            <Each of={section().items} key={(item) => item.id}>
              {(item) => (
                <BaseButton
                  class={`h-7 flex-row items-center rounded-md px-2 text-xs transition duration-100 hover:bg-accent ${sameBlock(state.lit(), blockOf(section().module, item().id)) ? "bg-accent text-foreground" : "text-foreground"}`}
                  onPress={() => show(section().module, item().id)}
                  testID={`outline-${section().module}-${item().id}`}
                >
                  <Text class="truncate">{titleOf(item()) || tx("common.untitled")}</Text>
                </BaseButton>
              )}
            </Each>
          </View>
        )}
      </Each>
    </View>
  );
}
