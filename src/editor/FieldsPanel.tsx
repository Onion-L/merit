// The side panel of the editor: the resume's sections as forms. A section
// folds; its records are cards with their fields, a way to add one, and a
// menu to move or take one away. What has the focus here is lit up on the
// page; a record pressed on the page is brought into view here.
import { Button as BaseButton, Collapsible, Select } from "nsh/base";
import { Image, Picker, Scroll, Text, View, effect, signal } from "nsh";
import type { Accessor, JSX, ScrollRef, Signal } from "nsh";
import { isEntryEmpty, isModuleEmpty } from "../domain/resume";
import type { Entry, ListModule } from "../domain/resume";
import { tx } from "../i18n";
import { blockOf, reveal, sameBlock } from "./state";
import type { EditorState } from "./state";
import { basicFields, fieldsOf, hasPeriod, modules } from "./schema";
import type { FieldDef, FieldKind, ModuleDef } from "./schema";
import type { Choice } from "../ui/tabs";
import type { MessageKey } from "../i18n/zh-CN";
import { AddLine, BulletsInput, Field, LineInput, PeriodInput, problemOf } from "./inputs";
import type editWith from "./edit";
import { Count, DropdownMenu, Icon, SegmentedControl, TextArea } from "../ui";
import type { IconName, MenuEntry } from "../ui";
import { motion } from "../ui/motion";

type Edit = ReturnType<typeof editWith>;
type AnyRecord = Entry<Record<string, unknown>>;
type RecordSignal = Accessor<AnyRecord>;

/** The record of a resume by id. */
const records = (state: EditorState, module: ListModule): AnyRecord[] => state.resume()[module] as unknown as AnyRecord[];

/** What a record is called in its card: its company, school or name. */
const titleOf = (entry: AnyRecord) => String(entry.company ?? entry.school ?? entry.name ?? "").trim();

/** A section's title row: what folds it, how many records it holds, and the way to add one. */
function Section(props: {
  id: string;
  icon: IconName;
  title: string;
  count: number;
  folded: Signal<boolean>;
  onAdd?: () => void;
  addLabel?: string;
  children?: JSX.Element;
}) {
  return (
    <Collapsible
      open={!props.folded()}
      reveal
      revealSpring={motion.fold}
      class="flex-col gap-1"
      content={<View class="flex-col gap-2 pb-2 pl-[22px]">{props.children}</View>}
    >
      <View class="group h-9 flex-row items-center gap-1 rounded-md px-1" testID={`section-${props.id}`}>
        <BaseButton
          class="min-w-0 flex-1 flex-row items-center gap-1.5 self-stretch rounded-md px-1 transition duration-100 hover:bg-accent active:scale-[0.99]"
          onPress={() => props.folded.set(!props.folded())}
          accessibilityLabel={props.title}
          testID={`section-${props.id}-toggle`}
        >
          <Icon name="chevron-down" size={12} class={`tint-muted-foreground transition-transform duration-200 ${props.folded() ? "-rotate-90" : ""}`} />
          <Icon name={props.icon} size={14} class="tint-muted-foreground" />
          <Text class="flex-1 truncate text-xs font-semibold text-foreground">{props.title}</Text>
          {props.count > 0 ? <Count n={props.count} /> : null}
        </BaseButton>
        <If when={props.onAdd !== undefined}>
          <BaseButton
            class="flex-row items-center justify-center rounded-md p-1 opacity-0 transition duration-100 group-hover:opacity-100 focus-visible:opacity-100 hover:bg-accent active:scale-90"
            onPress={props.onAdd}
            accessibilityLabel={props.addLabel}
            testID={`section-${props.id}-add`}
          >
            <Icon name="plus" size={14} class="tint-muted-foreground" />
          </BaseButton>
        </If>
      </View>
    </Collapsible>
  );
}

/** A language's level: one of the few the app names, shown as the page writes it. */
function LevelInput(props: { value: string; onChange: (value: string) => void; accessibilityLabel: string; testID: string }) {
  const levels = ["native", "fluent", "professional", "conversational", "basic"] as const;
  const chosen = () => (levels.includes(props.value as (typeof levels)[number]) ? tx(`proficiency.${props.value}` as "proficiency.native") : props.value);
  return (
    <Select
      items={[{ value: "", title: tx("field.optional"), disabled: false }, ...levels.map((level) => ({ value: level, title: tx(`proficiency.${level}`), disabled: false }))]}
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
          <Text class={`truncate text-xs ${props.value ? "text-foreground" : "text-muted-foreground"}`}>{props.value ? chosen() : tx("field.optional")}</Text>
          <Icon name="chevrons-up-down" size={11} class="tint-muted-foreground" />
        </View>
      }
    />
  );
}

/** One record of a section: its fields, and its menu (to move it, to take it away). */
function EntryCard(props: { def: ModuleDef; entry: RecordSignal; position: Accessor<number>; total: Accessor<number>; state: EditorState; edit: Edit; onLayout: (id: string, y: number) => void }) {
  const { def, entry, state, edit } = props;
  const id = () => entry().id;
  const value = (key: string) => {
    const field = entry()[key];
    return typeof field === "string" ? field : "";
  };
  const { lines, points } = fieldsOf(def);
  // The record being written is the one lit on the page.
  const focus = () => state.lit.set(blockOf(def.module, id()));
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
      class="flex-col gap-2 rounded-lg border border-input bg-surface p-2.5 transition-colors duration-200"
      classList={{ "border-info": sameBlock(state.lit(), blockOf(def.module, id())) }}
      onLayout={(e) => props.onLayout(id(), e.bounds.origin.y + e.bounds.size.height / 2)}
      testID={`entry-${id()}`}
    >
      <View class="flex-row items-center gap-1.5">
        <View class="size-1.5 shrink-0 rounded-full bg-well-muted" />
        <Text class="min-w-0 flex-1 truncate text-[11px] font-medium text-faint-foreground" testID="entry-title">
          {titleOf(entry()) || tx(def.entryName)}
        </Text>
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
    </View>
  );
}

/** A section that holds any number of records. */
function ListSection(props: { def: ModuleDef; state: EditorState; edit: Edit; onLayout: (id: string, y: number) => void }) {
  const { def, state, edit } = props;
  const folded = signal(false);
  const addLabel = tx("editor.addEntry", { module: tx(def.entryName) });
  const add = () => {
    folded.set(false);
    LayoutAnimation.configureNext({ duration: motion.base, create: motion.layoutSpring, update: motion.layoutSpring });
    edit.add(def.module);
  };
  const list = () => records(state, def.module);
  return (
    <Section icon={def.icon} title={tx(def.name)} count={list().length} folded={folded} id={def.module} onAdd={add} addLabel={addLabel}>
      <Each of={list()} key={(entry) => entry.id}>
        {(entry, index) => (
          <EntryCard def={def} entry={entry as RecordSignal} position={index} total={() => list().length} state={state} edit={edit} onLayout={props.onLayout} />
        )}
      </Each>
      <AddLine label={addLabel} onPress={add} testID={`add-${def.module}`} />
    </Section>
  );
}

import { LayoutAnimation } from "nsh";

/** A photo as a resume keeps it: the file's bytes in a data URL. */
async function toDataUrl(file: File): Promise<string> {
  const bytes = new Uint8Array(await file.arrayBuffer());
  let text = "";
  for (let at = 0; at < bytes.length; at += 0x8000) text += String.fromCharCode(...bytes.subarray(at, at + 0x8000));
  return `data:${file.type || "image/jpeg"};base64,${btoa(text)}`;
}

/** Asks for a photo, kept small: a resume shows it at a few points. */
async function pickPhoto(edit: Edit): Promise<void> {
  const file = (await Picker.pickImages({ maxDimension: 320, quality: 0.85 }))[0]?.file;
  if (file) edit.basics("avatar", await toDataUrl(file));
}

/** A small, quiet action shown by its icon. */
function SmallAction(props: { icon: IconName; label: string; onPress: () => void; testID: string }) {
  return (
    <BaseButton
      class="flex-row items-center gap-1 rounded-md px-1.5 py-1 text-[11px] text-muted-foreground transition duration-100 hover:bg-accent hover:text-foreground active:scale-95"
      onPress={props.onPress}
      accessibilityLabel={props.label}
      testID={props.testID}
    >
      <Icon name={props.icon} size={13} class="tint-muted-foreground" />
    </BaseButton>
  );
}

/** Who the person is: the photo, and how to reach them. */
function Basics(props: { state: EditorState; edit: Edit; folded: Signal<boolean> }) {
  const { state, edit } = props;
  const basics = () => state.resume().basics;
  const focus = () => state.lit.set(blockOf("basics"));
  return (
    <Section icon="user" title={tx("module.basics")} count={0} folded={props.folded} id="basics">
      <View class="flex-row items-center gap-2" testID="avatar">
        <BaseButton
          class="size-10 items-center justify-center overflow-hidden rounded-lg bg-well transition duration-100 hover:bg-accent active:scale-95"
          onPress={() => void pickPhoto(edit)}
          accessibilityLabel={basics().avatar ? tx("field.changeAvatar") : tx("field.addAvatar")}
          testID="change-avatar"
        >
          <If when={basics().avatar}>
            <Image src={basics().avatar ?? ""} style={{ width: 40, height: 40, objectFit: "cover" }} />
          </If>
          <If when={!basics().avatar}>
            <Icon name="image-plus" size={16} class="tint-muted-foreground" />
          </If>
        </BaseButton>
        <If when={basics().avatar}>
          <SmallAction icon="trash-2" label={tx("field.removeAvatar")} onPress={() => edit.basics("avatar", null)} testID="remove-avatar" />
        </If>
      </View>
      <Each of={basicFields}>
        {(field: Accessor<FieldDef>) => (
          <Field label={tx(field().label)} optional={field().optional} problem={problemOf(lineKind(field().kind), basics()[field().key as "name"])} testID={`field-basics-${field().key}`}>
            <LineInput
              value={basics()[field().key as "name"]}
              onChange={(next) => edit.basics(field().key as "name", next)}
              kind={lineKind(field().kind)}
              onFocus={focus}
              accessibilityLabel={tx(field().label)}
              testID={`input-basics-${field().key}`}
            />
          </Field>
        )}
      </Each>
    </Section>
  );
}

/** What the person says of themselves. */
function Summary(props: { state: EditorState; edit: Edit; folded: Signal<boolean> }) {
  const { state, edit } = props;
  return (
    <Section icon="align-left" title={tx("module.summary")} count={0} folded={props.folded} id="summary">
      <TextArea
        value={state.resume().summary}
        onChange={(next) => edit.summary(next)}
        placeholder={tx("field.summaryPlaceholder")}
        minHeight={96}
        onFocus={() => state.lit.set(blockOf("summary"))}
        accessibilityLabel={tx("field.summary")}
        testID="input-summary"
      />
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
  const basicsFolded = signal(false);
  const summaryFolded = signal(false);
  // Where each record's card is in the scrolling content, as the cards report it.
  const places = new Map<string, number>();
  let scroll: ScrollRef | undefined;

  // A record pressed on the page: its section opens, its card comes into view and its points take the focus.
  effect(() => {
    const ask = state.toFields();
    if (!ask || !scroll) return;
    if (ask.ref.module === "summary") summaryFolded.set(false);
    else if (ask.ref.module === "basics") basicsFolded.set(false);
    else state.folded.set({ ...state.folded(), [ask.ref.module]: false });
    if (ask.ref.entryId !== undefined) state.bulletFocus.set({ entryId: ask.ref.entryId, index: 0, nonce: ask.nonce });
    // The card is in its place once the section has opened.
    setTimeout(() => {
      const y = places.get(ask.ref.entryId ?? ask.ref.module) ?? 0;
      scroll?.scrollTo({ y: Math.max(0, y - 110), animated: true });
    }, 80);
  });

  return (
    <View class="min-h-0 flex-1 flex-col bg-sidebar" testID="fields-panel">
      <View class="h-11 flex-row items-center px-3" testID="panel-switch">
        <SegmentedControl
          size="sm"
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
          <Basics state={state} edit={edit} folded={basicsFolded} />
          <Summary state={state} edit={edit} folded={summaryFolded} />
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
      const items = (resume[def.module] as unknown as AnyRecord[]).filter((entry) => !isEntryEmpty(def.module, entry as never));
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
