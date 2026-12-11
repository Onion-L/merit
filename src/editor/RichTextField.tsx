// The field a rich text is written in: the summary's, and a record's points (D21). The editor is
// `nsh/base`'s `RichEditor`, which keeps the caret, the selection, the input
// method and the keys of a field of the platform's. Its document is made from
// the résumé's rich text and read back into it. It has no history of its own:
// undo and redo are the résumé's, so that one step is one step wherever it is
// taken, and the editor's document follows them, its selection going with the
// words.
import { Bold, Italic, RichEditor, StarterKit, Toolbar, ToolbarGroup, Underline, chain, createRichEditor, extendMarkRange, insertContent, liftListItem, selectAll, setLink, setTextSelection, sinkListItem, toggleList, toggleMark, unsetAllMarks, unsetLink, unsetMark } from "nsh/base";
import type { RichCommand, RichEditorClasses, RichEditorSession, RichNodeJSON, RichSelectionJSON } from "nsh/base";
import { Text, View, effect, keymap, signal } from "nsh";
import type { Accessor } from "nsh";
import { DEPTH, deeperThanKept, docOf, levelOfPos, posOfOffset, richOfDoc, runsBetween, safeLink, sameRich, selectionAfter, textOf, tidyRich } from "../domain/rich";
import type { RichText } from "../domain/rich";
import { tx } from "../i18n";
import { Button, Dialog, FieldControl, IconButton, TextField } from "../ui";

/**
 * What the editor can make, and no more: paragraphs, bold, italic, underline
 * and links — and, for a text of points, bullet lists two levels deep with
 * their keys. Of the starter kit's rest — headings, quotes, code, rules,
 * ordered lists, images, text styles and alignment, the highlight, the
 * typography that would rewrite what is typed as it is typed, the trailing
 * node, the history — each is left out, so a paste is cut to what stays. The
 * history is the résumé's own (D21).
 */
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
/** Bold, italic and underline without the starter kit's rules for them, which would make `**words**` and `*words*` bold
 * and italic as they are typed: what is typed is typed, and a mark is made with the keys or the toolbar (D20's rule, kept). */
const MARKS = () => [Bold.extend({ addInputRules: () => [] }), Italic.extend({ addInputRules: () => [] }), Underline.extend({ addInputRules: () => [] })];
/** The summary's: paragraphs and marks. */
const KIT = [StarterKit.configure(CUT), ...MARKS()];
/** A record's points: the same, with bullet lists and their keys. */
const LIST_KIT = [StarterKit.configure({ ...CUT, bulletList: true, listKeymap: true }), ...MARKS()];

/**
 * How the field's document is set in type: the app's own font at the size of
 * `text-xs`, in the theme's colours, with the room around its text that every
 * plain text field of the panels leaves. The selection is a colour of the
 * theme's, and a link is under a line, as every link is.
 */
const classes = {
  root: "text-xs text-foreground",
  content: "px-3 py-2.5",
  selection: "bg-info/25",
  marks: { bold: "font-bold", italic: "italic", underline: "underline", link: "text-info underline" },
};

/**
 * A text of points indents its list away from the field's edge under the marker, and the marker stays quiet beside the words: the web
 * host needs the padding said, and the desktop reads the same classes over the list's own room.
 */
const classesOf = (points: boolean): RichEditorClasses =>
  points ? { ...classes, listMarker: "text-muted-foreground", nodes: { bulletList: "pl-3", listItem: "py-1" } } : classes;

const inlineMarks = ["bold", "italic", "underline"] as const;

/** What the toolbar shows of the selection. */
interface Active {
  bold: boolean;
  italic: boolean;
  underline: boolean;
  /** Whether the selection is in an item of a list (a text of points). */
  list: boolean;
  /** Whether the selection's item can go a level deeper, and whether it can come back out. */
  indent: boolean;
  outdent: boolean;
  /** The address shared by all selected text, or by the link at the caret. */
  link: string | null;
  /** A mixed selection can still contain links that can be removed. */
  hasLink: boolean;
  selectedText: boolean;
  /** Whether anything is made of the selection that could be taken off. */
  clear: boolean;
}

/**
 * What the toolbar shows of the selection now. Over a range of text, a mark is shown as made where any of the range is in it: the key
 * and the tool then take it off the range, all of it, and set it where none is, which is what a tool shown as made comes to. The editor
 * would say it is active where all of the range is in it, so that a tool unlit took the mark off. A caret keeps the editor's word.
 */
const activeOf = (session: RichEditorSession, points = false): Active => {
  // The document is read once: it is made as JSON each time it is read.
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
  return {
    bold,
    italic,
    underline,
    link: href && (!inRange || inRange.every((run) => run.link === href)) ? href : null,
    hasLink,
    selectedText: !!inRange?.some((run) => run.text.trim()),
    list: points && session.isActive("bulletList"),
    // A point goes a level deeper only where the résumé keeps a deeper one: the editor would make a third, which saves and the page keep as the second.
    indent: points && session.can(sinkListItem("listItem")) && levelOfPos(doc ?? session.doc, range?.[0] ?? selection.head ?? 1) < DEPTH - 1,
    outdent: points && session.can(liftListItem("listItem")),
    clear: bold || italic || underline || (!!inRange && hasLink),
  };
};

/** A selection's two places where it is a range of text, the lower first: the whole document for one of all the text. `null` where it is a caret, or a node's. */
const rangeOf = (selection: RichSelectionJSON): [number, number] | null => {
  if (selection.type === "all") return [0, Number.MAX_SAFE_INTEGER];
  if (selection.type !== "text" || selection.anchor === undefined || selection.head === undefined || selection.anchor === selection.head) return null;
  return [Math.min(selection.anchor, selection.head), Math.max(selection.anchor, selection.head)];
};

/** What asking for a link comes to: its address, taking it off, or nothing. */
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

/** Asks for a link at the caret or over selected text. */
function askLink(options: Omit<Asked, "answer"> & { href: string }): Promise<LinkAnswer> {
  return new Promise<LinkAnswer>((resolve) => {
    written.set(options.href);
    displayText.set("");
    asked.set({ ...options, answer: resolve });
  });
}

/** Where the app asks for a link's address. Put once, at the root, as `ConfirmHost` is. */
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
          {/* The room between keeps taking the link off at the left and the other two where every dialog has them. */}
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

/**
 * A field for a rich text. What the user does in it reaches the résumé
 * through `onChange`, as the text it is now; what reaches the résumé another
 * way — an undo, a redo, another résumé — comes back into it. A change whose
 * words are the same, where only what is made of them changed, is told apart
 * from typing, so that it undoes apart.
 */
export function RichTextField(props: {
  /** The text. */
  value: Accessor<RichText>;
  onChange: (next: RichText, apart: boolean) => void;
  placeholder?: string;
  /** The field's least height in points (96). It grows with its text, and never scrolls inside. */
  minHeight?: number;
  /** A text of points: an empty text starts in an item of a list, so that what is typed first is a point, and the toolbar offers the list and its levels. */
  points?: boolean;
  /** A request to bring the field the focus (a record pressed on the page): read for its change. */
  takeFocus?: Accessor<{ nonce: number } | null>;
  accessibilityLabel: string;
  onFocus?: () => void;
  /** The résumé's history, stepped while the field has the focus. */
  history: { undo: () => boolean; redo: () => boolean; canUndo: Accessor<boolean>; canRedo: Accessor<boolean> };
  testID: string;
}) {
  const session = createRichEditor({ extensions: props.points ? LIST_KIT : KIT, doc: docOf(props.value()) });
  /** What the editor holds, as the app keeps it: compared with what the résumé holds, to know which of them changed. */
  let held = tidyRich(richOfDoc(session.doc));
  const active = signal<Active>(activeOf(session, props.points));
  const focused = signal(false);
  const showSelection = signal(false);
  const composing = signal(false);
  let focusInside = false;
  let disposed = false;
  let replacement = 0;

  /** The document follows the résumé, which holds `next`: it is made from it again, and the selection goes with the words. */
  const follow = (before: RichNodeJSON, next: RichText) => {
    const was = richOfDoc(before);
    const selection = session.selection;
    // A selection of all the text stands from its first word to its last, in places that are the text's own.
    const from = selection.type === "text" ? (selection.anchor ?? 1) : posOfOffset(was, 0);
    const to = selection.type === "text" ? (selection.head ?? 1) : posOfOffset(was, textOf(was).length);
    const after = selectionAfter(before, next, from, to);
    replacement++;
    held = next;
    session.setContent(docOf(next));
    session.run(setTextSelection(after.from, after.to));
  };

  /** The text as the user made it. */
  const changed = (separate = false) => {
    const before = session.doc;
    const next = richOfDoc(before);
    // A paste brings in a list a level deeper than the résumé keeps, which reads its points as the second level: the document follows the résumé.
    const deeper = props.points === true && deeperThanKept(before);
    if (sameRich(next, held)) {
      if (deeper) follow(before, next);
      return;
    }
    // The words the same and only what is made of them changed: a switch of format, which undoes apart from the typing.
    const apart = separate || textOf(next) === textOf(held);
    // What the editor holds is said first: the change reaches the résumé at once, and what the résumé then holds is compared with this
    // before the next line runs.
    held = next;
    props.onChange(next, apart);
    if (deeper) follow(before, next);
  };
  /** What the résumé holds changed under the editor, by an undo, a redo or another résumé coming in: its document follows, and the selection goes with the words. */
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
  // The field is mounted after the row that holds it opens: the focus is brought a turn later.
  effect(() => {
    if (props.takeFocus?.()) setTimeout(() => {
      if (!disposed) session.focus();
    }, 0);
  });

  /** Runs a command of the editor, as a press on the toolbar does. The press took the focus off the editor: the command acts on the selection it kept, and the focus comes back. */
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
    run(command);
  };
  /** A point goes a level in, with Tab or with its tool, and comes back out, with Shift-Tab or with the other: one way for the key and the tool, and no deeper than the résumé keeps. */
  const sink = () => {
    if (active().indent) run(sinkListItem("listItem"));
  };
  const lift = () => {
    if (active().outdent) run(liftListItem("listItem"));
  };
  /**
   * Opens the link dialog at the caret or over a selection. A link edit restores the selection after changing the URL.
   */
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

  // Bind before the host editor takes modifier keys or handles list indentation itself.
  effect(() => {
    if (!focused()) return;
    return keymap.bind({ "mod+z": () => step(props.history.undo), "shift+mod+z": () => step(props.history.redo), "mod+k": () => void link() }, { when: "always", overFocused: true });
  });
  effect(() => {
    if (!focused() || !active().list) return;
    return keymap.bind({ tab: sink, "shift+tab": lift }, { when: "always", overFocused: true });
  });

  const tool = (name: typeof inlineMarks[number], prefix: string) => (
    <IconButton
      icon={name}
      variant="filled"
      box={24}
      iconSize={14}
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
      box={24}
      iconSize={14}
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
    <IconButton icon="remove-formatting" box={24} iconSize={14} label={tx("editor.clearFormat")} hint={tx("editor.clearFormatOfSelection")} disabled={!active().clear} onPress={clear} tooltip={tx("editor.clearFormat")} testID={`${prefix}-clear`} />
  );

  return (
    <View class="flex-col">
      <Toolbar class="flex-wrap items-center gap-0.5 border-b border-border bg-surface/60 px-1 pb-0.5 pt-[3px]" accessibilityLabel={tx("editor.formatting")} testID={`${props.testID}-toolbar`}>
        <ToolbarGroup class="items-center">{marks(props.testID)}</ToolbarGroup>
        <If when={props.points === true}>
          <ToolbarGroup class="items-center border-l border-border pl-1">
            <IconButton
              icon="list"
              variant="filled"
              box={24}
              iconSize={14}
              label={tx("editor.bulletList")}
              hint={tx("editor.bulletListOfSelection")}
              selected={active().list}
              onPress={() => run(toggleList("bulletList", "listItem"))}
              tooltip={tx("editor.bulletList")}
              testID={`${props.testID}-list`}
            />
            <IconButton icon="indent-increase" box={24} iconSize={14} label={tx("editor.indent")} hint={tx("editor.indentOfSelection")} disabled={!active().indent} onPress={sink} tooltip={tx("editor.indent")} shortcut="tab" testID={`${props.testID}-indent`} />
            <IconButton icon="indent-decrease" box={24} iconSize={14} label={tx("editor.outdent")} hint={tx("editor.outdentOfSelection")} disabled={!active().outdent} onPress={lift} tooltip={tx("editor.outdent")} shortcut="shift+tab" testID={`${props.testID}-outdent`} />
          </ToolbarGroup>
        </If>
        {clearTool(props.testID)}
        <ToolbarGroup class="min-w-12 flex-1 justify-end">
          <IconButton icon="undo-2" box={24} iconSize={14} label={tx("common.undo")} disabled={!props.history.canUndo()} onPress={() => step(props.history.undo)} tooltip={tx("common.undo")} shortcut="mod+z" testID={`${props.testID}-undo`} />
          <IconButton icon="redo-2" box={24} iconSize={14} label={tx("common.redo")} disabled={!props.history.canRedo()} onPress={() => step(props.history.redo)} tooltip={tx("common.redo")} shortcut="shift+mod+z" testID={`${props.testID}-redo`} />
        </ToolbarGroup>
      </Toolbar>
      {/* Focus can move from the text to a button in the bubble before the press is released. */}
      <View
        onFocusIn={() => {
          focusInside = true;
          showSelection.set(true);
        }}
        onFocusOut={() => {
          focusInside = false;
          // Web can report a blur before it reports focus entering the floating button.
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
