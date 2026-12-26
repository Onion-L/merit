import { Bold, Italic, RichEditor, RichTextStyle, StarterKit, TextAlign, Toolbar, ToolbarGroup, ToolbarSeparator, Underline, chain, createRichEditor, extendMarkRange, insertContent, liftListItem, selectAll, setLink, setMark, setTextSelection, sinkListItem, toggleList, toggleMark, unsetAllMarks, unsetLink, unsetMark, updateAttributes } from "nsh/base";
import type { RichCommand, RichEditorClasses, RichEditorSession, RichNodeJSON, RichSelectionJSON } from "nsh/base";
import { Text, View, effect, keymap, signal } from "nsh";
import type { Accessor } from "nsh";
import { DEPTH, alignOf, deeperThanKept, docOf, levelOfPos, posOfOffset, richOfDoc, richSizes, runsBetween, safeLink, sameRich, selectionAfter, sizeIn, sizeOfMark, textOf, tidyRich } from "../domain/rich";
import type { Align, RichRun, RichText } from "../domain/rich";
import { tx } from "../i18n";
import { Button, Dialog, DropdownMenu, FieldControl, IconButton, TextField } from "../ui";
import type { MenuEntry } from "../ui";
import type { IconName } from "../ui";

const CUT = {
  heading: false,
  blockquote: false,
  codeBlock: false,
  code: false,
  horizontalRule: false,
  orderedList: false,
  taskList: false,
  taskItem: false,
  image: false,
  textStyle: false,
  textAlign: false,
  highlight: false,
  strike: false,
  bold: false,
  italic: false,
  underline: false,
  typography: false,
  trailingNode: false,
  history: false,
  bulletList: false,
  listKeymap: false,
};
const MARKS = () => [Bold.extend({ addInputRules: () => [] }), Italic.extend({ addInputRules: () => [] }), Underline.extend({ addInputRules: () => [] })];
const PLACE = () => [RichTextStyle, TextAlign.extend({ addKeyboardShortcuts: () => ({}) })];
const KIT = [StarterKit.configure(CUT), ...MARKS(), ...PLACE()];
const LIST_KIT = [StarterKit.configure({ ...CUT, bulletList: true, orderedList: true, listKeymap: true }), ...MARKS(), ...PLACE()];

const sizeClasses = {
  "textStyle[fontSize=8pt]": "text-[10.5px]",
  "textStyle[fontSize=9pt]": "text-[12px]",
  "textStyle[fontSize=10pt]": "text-[13.5px]",
  "textStyle[fontSize=11pt]": "text-[14.5px]",
  "textStyle[fontSize=12pt]": "text-[16px]",
  "textStyle[fontSize=14pt]": "text-[18.5px]",
  "textStyle[fontSize=16pt]": "text-[21.5px]",
  "textStyle[fontSize=18pt]": "text-[24px]",
  "textStyle[fontSize=20pt]": "text-[26.5px]",
  "textStyle[fontSize=24pt]": "text-[32px]",
};

const classes: RichEditorClasses = {
  root: "text-xs text-foreground",
  content: "px-3 py-2.5",
  selection: "bg-info/25",
  marks: { bold: "font-bold", italic: "italic", underline: "underline", link: "text-info underline", ...sizeClasses },
  nodes: { "paragraph[textAlign=center]": "text-center", "paragraph[textAlign=right]": "text-right", "paragraph[textAlign=justify]": "text-justify" },
};

const classesOf = (points: boolean): RichEditorClasses =>
  points ? { ...classes, listMarker: "text-muted-foreground", nodes: { ...classes.nodes, bulletList: "pl-5", orderedList: "pl-5", listItem: "py-1" } } : classes;

const inlineMarks = ["bold", "italic", "underline"] as const;

interface Active {
  bold: boolean;
  italic: boolean;
  underline: boolean;
  list: boolean;
  bullet: boolean;
  ordered: boolean;
  indent: boolean;
  outdent: boolean;
  link: string | null;
  hasLink: boolean;
  selectedText: boolean;
  size: number | null;
  align: Align | null;
  clear: boolean;
}

const activeOf = (session: RichEditorSession, points = false): Active => {
  const selection = session.selection;
  const range = rangeOf(selection);
  const doc = range ? session.doc : null;
  const inRange = range && doc ? runsBetween(doc, range[0], range[1]) : null;
  const made = (name: typeof inlineMarks[number]): boolean => (inRange ? inRange.some((run) => run[name] === true) : session.isActive(name));
  const bold = made("bold");
  const italic = made("italic");
  const underline = made("underline");
  const href = inRange ? inRange[0]?.link : safeLink((session.getAttributes("link") as { href?: unknown } | null)?.href);
  const hasLink = inRange ? inRange.some((run) => !!run.link) : !!href;
  const size = inRange ? sharedSize(inRange) : sizeOfMark((session.getAttributes("textStyle") as { fontSize?: unknown } | null)?.fontSize) ?? null;
  const align = alignOf((session.getAttributes("paragraph") as { textAlign?: unknown } | null)?.textAlign) ?? null;
  return {
    bold,
    italic,
    underline,
    link: href && (!inRange || inRange.every((run) => run.link === href)) ? href : null,
    hasLink,
    selectedText: !!inRange?.some((run) => run.text.trim()),
    size,
    align,
    list: points && (session.isActive("bulletList") || session.isActive("orderedList")),
    bullet: points && session.isActive("bulletList"),
    ordered: points && session.isActive("orderedList"),
    indent: points && session.can(sinkListItem("listItem")) && levelOfPos(doc ?? session.doc, range?.[0] ?? selection.head ?? 1) < DEPTH - 1,
    outdent: points && session.can(liftListItem("listItem")),
    clear: bold || italic || underline || (!!inRange && hasLink) || size !== null || align !== null,
  };
};

const sharedSize = (runs: readonly RichRun[]): number | null => {
  const sizes = new Set(runs.map((run) => run.size ?? 0));
  return sizes.size === 1 ? (runs[0]?.size ?? null) : null;
};

const alignItems = (): MenuEntry[] => [
  { id: "default", label: tx("editor.alignDefault"), icon: "minus" },
  { id: "left", label: tx("editor.alignLeft"), icon: "align-left" },
  { id: "center", label: tx("editor.alignCenter"), icon: "align-center" },
  { id: "right", label: tx("editor.alignRight"), icon: "align-right" },
  { id: "justify", label: tx("editor.alignJustify"), icon: "align-justify" },
];

const alignIcon = (align: Align | null): IconName => (align === "center" ? "align-center" : align === "right" ? "align-right" : align === "justify" ? "align-justify" : "align-left");

const alignName = (align: Align | null): string => (align === "left" ? tx("editor.alignLeft") : align === "center" ? tx("editor.alignCenter") : align === "right" ? tx("editor.alignRight") : align === "justify" ? tx("editor.alignJustify") : tx("editor.alignDefault"));

const rangeOf = (selection: RichSelectionJSON): [number, number] | null => {
  if (selection.type === "all") return [0, Number.MAX_SAFE_INTEGER];
  if (selection.type !== "text" || selection.anchor === undefined || selection.head === undefined || selection.anchor === selection.head) return null;
  return [Math.min(selection.anchor, selection.head), Math.max(selection.anchor, selection.head)];
};

type LinkAnswer = { href: string; text: string } | "remove" | null;

interface Asked {
  linked: boolean;
  insert: boolean;
  selection: string;
  answer: (choice: LinkAnswer) => void;
}

const asked = signal<Asked | null>(null);
const written = signal("");
const displayText = signal("");

function askLink(options: Omit<Asked, "answer"> & { href: string }): Promise<LinkAnswer> {
  return new Promise<LinkAnswer>((resolve) => {
    written.set(options.href);
    displayText.set("");
    asked.set({ ...options, answer: resolve });
  });
}

export function LinkHost() {
  const question = () => asked();
  const close = (choice: LinkAnswer) => {
    const open = asked();
    asked.set(null);
    open?.answer(choice);
  };
  const href = () => safeLink(written());
  const invalid = () => written().trim() !== "" && !href();
  const submit = () => {
    const address = href();
    if (address) close({ href: address, text: displayText().trim() || written().trim() });
  };
  return (
    <Dialog
      open={question() !== null}
      onOpenChange={(open) => {
        if (!open) close(null);
      }}
      title={tx(question()?.linked ? "editor.editLink" : "editor.insertLink")}
      width={380}
      footer={
        <>
          <If when={question()?.linked === true}>
            <Button variant="secondary" onPress={() => close("remove")} testID="link-remove">
              {tx("editor.removeLink")}
            </Button>
          </If>
          <View class="flex-1" />
          <Button variant="secondary" onPress={() => close(null)} testID="link-cancel">
            {tx("common.cancel")}
          </Button>
          <Button variant="primary" class="disabled:opacity-40" onPress={submit} disabled={!href()} testID="link-ok">
            {tx(question()?.linked ? "common.done" : "editor.insertLink")}
          </Button>
        </>
      }
      testID="link-dialog"
    >
      <View class="flex-col gap-3">
        <If when={!!question()?.selection}>
          <Text class="truncate rounded-md bg-well px-2.5 py-2 text-xs text-foreground">{question()?.selection}</Text>
        </If>
        <View class="flex-col gap-1.5">
          <Text class="text-xs font-medium text-foreground">{tx("editor.linkAddress")}</Text>
          <FieldControl height={32} invalid={invalid()}>
            <TextField value={written()} onChange={(e) => written.set(e.value)} onSubmit={submit} autoFocus selectTextOnFocus placeholder={tx("editor.linkPlaceholder")} accessibilityLabel={tx("editor.linkAddress")} testID="link-input" />
          </FieldControl>
          <If when={invalid()}>
            <Text class="text-xs text-destructive" testID="link-problem">{tx("editor.linkInvalid")}</Text>
          </If>
        </View>
        <If when={question()?.insert === true}>
          <View class="flex-col gap-1.5">
            <Text class="text-xs font-medium text-foreground">{tx("editor.linkText")}</Text>
            <FieldControl height={32}>
              <TextField value={displayText()} onChange={(e) => displayText.set(e.value)} onSubmit={submit} placeholder={tx("editor.linkTextPlaceholder")} accessibilityLabel={tx("editor.linkText")} testID="link-text" />
            </FieldControl>
          </View>
        </If>
      </View>
    </Dialog>
  );
}

export function RichTextField(props: {
  value: Accessor<RichText>;
  onChange: (next: RichText, apart: boolean) => void;
  placeholder?: string;
  minHeight?: number;
  framed?: boolean;
  points?: boolean;
  takeFocus?: Accessor<{ nonce: number } | null>;
  accessibilityLabel: string;
  onFocus?: () => void;
  history: { undo: () => boolean; redo: () => boolean };
  bodySize?: Accessor<number>;
  testID: string;
}) {
  const session = createRichEditor({ extensions: props.points ? LIST_KIT : KIT, doc: docOf(props.value()) });
  let held = tidyRich(richOfDoc(session.doc));
  const active = signal<Active>(activeOf(session, props.points));
  const focused = signal(false);
  const showSelection = signal(false);
  const composing = signal(false);
  let focusInside = false;
  let disposed = false;
  let replacement = 0;

  const follow = (before: RichNodeJSON, next: RichText) => {
    const was = richOfDoc(before);
    const selection = session.selection;
    const from = selection.type === "text" ? (selection.anchor ?? 1) : posOfOffset(was, 0);
    const to = selection.type === "text" ? (selection.head ?? 1) : posOfOffset(was, textOf(was).length);
    const after = selectionAfter(before, next, from, to);
    replacement++;
    held = next;
    session.setContent(docOf(next));
    session.run(setTextSelection(after.from, after.to));
  };

  const changed = (separate = false) => {
    const before = session.doc;
    const next = richOfDoc(before);
    const deeper = props.points === true && deeperThanKept(before);
    if (sameRich(next, held)) {
      if (deeper) follow(before, next);
      return;
    }
    const apart = separate || textOf(next) === textOf(held);
    held = next;
    props.onChange(next, apart);
    if (deeper) follow(before, next);
  };
  effect(() => {
    const next = tidyRich(props.value());
    if (sameRich(next, held)) return;
    follow(session.doc, next);
  });
  effect(() => {
    const off = session.on("revision", () => active.set(activeOf(session, props.points)));
    return () => {
      disposed = true;
      off();
      session.dispose();
    };
  });
  effect(() => {
    if (props.takeFocus?.()) setTimeout(() => {
      if (!disposed) session.focus();
    }, 0);
  });

  const run = (command: RichCommand, separate = false) => {
    if (session.run(command) && separate) changed(true);
    session.focus();
  };
  const step = (action: () => boolean) => {
    action();
    session.focus();
  };
  const clear = () => {
    if (!active().clear) return;
    const command = rangeOf(session.selection) ? unsetAllMarks() : chain(inlineMarks.map((name) => unsetMark(name)));
    run(chain([command, unsetMark("textStyle"), updateAttributes("paragraph", { textAlign: null })]));
  };
  const sizeTo = (size: number | null) => run(size === null ? unsetMark("textStyle") : setMark("textStyle", { fontSize: `${size}pt` }), true);
  const alignTo = (align: Align | null) => run(updateAttributes("paragraph", { textAlign: align }), true);
  const sink = () => {
    if (active().indent) run(sinkListItem("listItem"));
  };
  const lift = () => {
    if (active().outdent) run(liftListItem("listItem"));
  };
  const link = async () => {
    if (asked() || session.composing) return;
    const was = activeOf(session, props.points);
    const selection = session.selection;
    const range = rangeOf(selection);
    const selected = selection.type === "all" ? session.getText() : range ? session.textBetween(...range) : "";
    const insert = !range && !was.hasLink;
    const version = replacement;
    const answer = await askLink({ href: was.link ?? safeLink(selected) ?? "", linked: was.hasLink, insert, selection: selected.trim().replace(/\s+/g, " ") });
    if (disposed || version !== replacement) return;

    const restore = selection.type === "all" ? selectAll() : setTextSelection(selection.anchor ?? 1, selection.head);
    const current = session.selection;
    if (current.type !== selection.type || current.anchor !== selection.anchor || current.head !== selection.head) session.run(restore);
    if (answer === "remove") {
      run(unsetLink());
    } else if (answer && insert) {
      const marks = inlineMarks.filter((name) => was[name]).map((type) => ({ type }));
      run(insertContent({ type: "text", text: answer.text, marks: [...marks, { type: "link", attrs: { href: answer.href } }] }), true);
    } else if (answer) {
      const apply = setLink({ href: answer.href });
      run(was.link && selection.type === "text" ? chain([extendMarkRange("link", { href: was.link }), apply, restore]) : apply);
    } else {
      session.focus();
    }
  };

  effect(() => {
    if (!focused()) return;
    return keymap.bind({ "mod+z": () => step(props.history.undo), "shift+mod+z": () => step(props.history.redo), "mod+k": () => void link() }, { when: "always", overFocused: true });
  });
  effect(() => {
    if (!focused() || !active().list) return;
    return keymap.bind({ tab: sink, "shift+tab": lift }, { when: "always", overFocused: true });
  });

  const shownSize = () => active().size ?? props.bodySize?.() ?? null;
  const tool = (name: typeof inlineMarks[number], prefix: string) => (
    <IconButton
      icon={name}
      variant="filled"
      box={22}
      iconSize={13}
      label={tx(`editor.${name}`)}
      hint={tx(`editor.${name}OfSelection`)}
      selected={active()[name]}
      onPress={() => run(toggleMark(name))}
      tooltip={tx(`editor.${name}`)}
      shortcut={`mod+${name[0]}`}
      testID={`${prefix}-${name}`}
    />
  );
  const linkTool = (prefix: string) => (
    <IconButton
      icon="link"
      variant="filled"
      box={22}
      iconSize={13}
      label={tx(active().hasLink ? "editor.editLink" : "editor.insertLink")}
      hint={tx("editor.linkOfSelection")}
      selected={active().link !== null}
      onPress={() => void link()}
      tooltip={tx(active().hasLink ? "editor.editLink" : "editor.insertLink")}
      shortcut="mod+k"
      testID={`${prefix}-link`}
    />
  );
  const marks = (prefix: string) => <>{tool("bold", prefix)}{tool("italic", prefix)}{tool("underline", prefix)}{linkTool(prefix)}</>;
  const clearTool = (prefix: string) => (
    <IconButton icon="remove-formatting" box={22} iconSize={13} label={tx("editor.clearFormat")} hint={tx("editor.clearFormatOfSelection")} disabled={!active().clear} onPress={clear} tooltip={tx("editor.clearFormat")} testID={`${prefix}-clear`} />
  );
  const sizeTool = () => (
    <DropdownMenu
      items={[{ id: "default", label: tx("editor.sizeDefault") }, ...richSizes.map((size) => ({ id: String(size), label: `${size} pt` }))]}
      onSelect={(id) => sizeTo(id === "default" ? null : sizeIn(Number(id)) ?? null)}
      label={shownSize() === null ? tx("editor.sizeDefault") : `${shownSize()} pt`}
      tooltip={tx("editor.fontSize")}
      variant="ghost"
      size="xs"
      testID={`${props.testID}-size`}
    />
  );
  const alignTool = () => (
    <DropdownMenu
      items={alignItems()}
      onSelect={(id) => alignTo(id === "default" ? null : (id as Align))}
      icon={alignIcon(active().align)}
      iconOnly
      chevron
      selected={active().align !== null}
      label={tx("editor.alignValue", { align: alignName(active().align) })}
      variant="ghost"
      size="xs"
      testID={`${props.testID}-align`}
    />
  );
  return (
    <View class={props.framed ? "flex-col overflow-hidden rounded-[7px] border border-input bg-surface transition-colors duration-150 focus-within:border-muted-foreground" : "flex-col"}>
      <Toolbar class={`flex-wrap items-center gap-0.5 border-b border-border px-1 py-1 ${props.framed ? "bg-muted/60" : "bg-surface/60"}`} accessibilityLabel={tx("editor.formatting")} testID={`${props.testID}-toolbar`}>
        <If
          when={props.points === true}
          else={
            <>
              <ToolbarGroup class="shrink-0 items-center">{marks(props.testID)}</ToolbarGroup>
              <ToolbarGroup class="shrink-0 items-center gap-0.5">
                {sizeTool()}
                {alignTool()}
              </ToolbarGroup>
              <View class="min-w-0 flex-1" />
              <ToolbarGroup class="shrink-0 items-center">{clearTool(props.testID)}</ToolbarGroup>
            </>
          }
        >
          <ToolbarGroup class="w-full flex-wrap items-center gap-0.5">
            {marks(props.testID)}
            <ToolbarSeparator class="mx-1 h-3.5 w-px bg-border" />
            {sizeTool()}
            {alignTool()}
          </ToolbarGroup>
          <ToolbarGroup class="w-full flex-wrap items-center gap-0.5">
            <IconButton
              icon="list"
              variant="filled"
              box={22}
              iconSize={13}
              label={tx("editor.bulletList")}
              hint={tx("editor.bulletListOfSelection")}
              selected={active().bullet}
              onPress={() => run(toggleList("bulletList", "listItem"))}
              tooltip={tx("editor.bulletList")}
              testID={`${props.testID}-list`}
            />
            <IconButton
              icon="list-ordered"
              variant="filled"
              box={22}
              iconSize={13}
              label={tx("editor.orderedList")}
              hint={tx("editor.orderedListOfSelection")}
              selected={active().ordered}
              onPress={() => run(toggleList("orderedList", "listItem"))}
              tooltip={tx("editor.orderedList")}
              testID={`${props.testID}-ordered`}
            />
            <IconButton icon="indent-increase" box={22} iconSize={13} label={tx("editor.indent")} hint={tx("editor.indentOfSelection")} disabled={!active().indent} onPress={sink} tooltip={tx("editor.indent")} shortcut="tab" testID={`${props.testID}-indent`} />
            <IconButton icon="indent-decrease" box={22} iconSize={13} label={tx("editor.outdent")} hint={tx("editor.outdentOfSelection")} disabled={!active().outdent} onPress={lift} tooltip={tx("editor.outdent")} shortcut="shift+tab" testID={`${props.testID}-outdent`} />
            <View class="min-w-1 flex-1" />
            {clearTool(props.testID)}
          </ToolbarGroup>
        </If>
      </Toolbar>
      <View
        onFocusIn={() => {
          focusInside = true;
          showSelection.set(true);
        }}
        onFocusOut={() => {
          focusInside = false;
          setTimeout(() => {
            if (!disposed && !focusInside) showSelection.set(false);
          }, 150);
        }}
      >
        <RichEditor
          editor={session}
          classes={classesOf(props.points === true)}
          style={{ minHeight: props.minHeight ?? 96 }}
          placeholder={props.placeholder}
          includeChildren={props.points === true}
          bubbleMenuPlacement="bottom"
          bubbleMenu={showSelection() && active().selectedText && !composing() && !asked() ? (
            <Toolbar class="pointer-events-auto items-center rounded-lg border border-border bg-surface p-0.5 shadow-menu" accessibilityLabel={tx("editor.formatting")}>
              {marks(`${props.testID}-selection`)}
              {clearTool(`${props.testID}-selection`)}
            </Toolbar>
          ) : undefined}
          onChange={() => changed()}
          onCompositionChange={(event) => composing.set(event.composing)}
          onFocus={() => {
            focused.set(true);
            props.onFocus?.();
          }}
          onBlur={() => focused.set(false)}
          accessibilityLabel={props.accessibilityLabel}
          testID={props.testID}
        />
      </View>
    </View>
  );
}
