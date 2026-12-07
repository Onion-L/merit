// The field a rich text is written in: the summary's, and a record's points (D21). The editor is
// `nsh/base`'s `RichEditor`, which keeps the caret, the selection, the input
// method and the keys of a field of the platform's. Its document is made from
// the résumé's rich text and read back into it. It has no history of its own:
// undo and redo are the résumé's, so that one step is one step wherever it is
// taken, and the editor's document follows them, its selection going with the
// words.
import { Bold, Italic, RichEditor, StarterKit, Underline, chain, clearNodes, createRichEditor, extendMarkRange, liftListItem, setLink, setTextSelection, sinkListItem, toggleList, toggleMark, unsetAllMarks, unsetLink } from "nsh/base";
import type { RichCommand, RichEditorSession, RichNodeJSON, RichSelectionJSON } from "nsh/base";
import { Text, View, effect, keymap, platform, signal } from "nsh";
import type { Accessor } from "nsh";
import { DEPTH, deeperThanKept, docOf, levelOfPos, posOfOffset, richOfDoc, runsBetween, safeLink, sameRich, selectionAfter, textOf, tidyRich } from "../domain/rich";
import type { RichText } from "../domain/rich";
import { tx } from "../i18n";
import { Button, Dialog, IconButton, TextField } from "../ui";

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
  selection: "bg-info",
  marks: { bold: "font-bold", italic: "italic", underline: "underline", link: "underline" },
};

/** The web host needs explicit left padding on each list to indent nested points. */
const classesOf = (points: boolean) => (points && platform.os === "web" ? { ...classes, nodes: { bulletList: "pl-3" } } : classes);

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
  /** The address of the link the selection is in, all of it; `null` where it is in none, or in one only in part. */
  link: string | null;
  /** The address of a link the selection meets, wherever in it: what the link's tool opens over, and can take off. `null` where it meets none. */
  met: string | null;
  /** Whether anything is made of the selection that could be taken off. */
  clear: boolean;
}

/**
 * What the toolbar shows of the selection now. Over a range of text, a mark is shown as made where any of the range is in it: the key
 * and the tool then take it off the range, all of it, and set it where none is, which is what a tool shown as made comes to. The editor
 * would say it is active where all of the range is in it, so that a tool unlit took the mark off. A caret keeps the editor's word.
 * The attributes of a link are those of the first the selection meets.
 */
const activeOf = (session: RichEditorSession, points = false): Active => {
  // The document is read once: it is made as JSON each time it is read.
  const range = rangeOf(session.selection);
  const inRange = range ? runsBetween(session.doc, range[0], range[1]) : null;
  const made = (name: "bold" | "italic" | "underline"): boolean => (inRange ? inRange.some((run) => run[name] === true) : session.isActive(name));
  const inLink = session.isActive("link");
  const href = (session.getAttributes("link") as { href?: unknown } | null)?.href;
  const met = typeof href === "string" ? href : null;
  return {
    bold: made("bold"),
    italic: made("italic"),
    underline: made("underline"),
    link: inLink ? met : null,
    met,
    list: points && session.isActive("bulletList"),
    // A point goes a level deeper only where the résumé keeps a deeper one: the editor would make a third, which saves and the page keep as the second.
    indent: points && session.can(sinkListItem("listItem")) && levelOfPos(session.doc, range ? range[0] : (session.selection.head ?? 1)) < DEPTH - 1,
    outdent: points && session.can(liftListItem("listItem")),
    clear: session.can(chain([unsetAllMarks(), clearNodes()])),
  };
};

/** A selection's two places where it is a range of text, the lower first: the whole document for one of all the text. `null` where it is a caret, or a node's. */
const rangeOf = (selection: RichSelectionJSON): [number, number] | null => {
  if (selection.type === "all") return [0, Number.MAX_SAFE_INTEGER];
  if (selection.type !== "text" || selection.anchor === undefined || selection.head === undefined || selection.anchor === selection.head) return null;
  return [Math.min(selection.anchor, selection.head), Math.max(selection.anchor, selection.head)];
};

/** What asking for a link comes to: its address, taking it off, or nothing. */
export type LinkAnswer = { href: string } | "remove" | null;

interface Asked {
  /** Whether the selection meets a link, which the question can take off. */
  linked: boolean;
  answer: (choice: LinkAnswer) => void;
}

const asked = signal<Asked | null>(null);
/** The address written for the link so far. */
const written = signal("");

/** Asks for the address of a link, over the one it has. One question at a time; a new one replaces the last. */
export function askLink(options: { href: string; linked: boolean }): Promise<LinkAnswer> {
  return new Promise<LinkAnswer>((resolve) => {
    written.set(options.href);
    asked.set({ linked: options.linked, answer: resolve });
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
  /** The address as the app would open it: a web page or a mail address. */
  const href = () => safeLink(written());
  return (
    <Dialog
      open={question() !== null}
      onOpenChange={(open) => {
        if (!open) close(null);
      }}
      title={tx("editor.link")}
      description={tx("editor.linkHint")}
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
          <Button variant="primary" onPress={() => close({ href: href() ?? "" })} disabled={!href()} testID="link-ok">
            {tx("common.done")}
          </Button>
        </>
      }
      testID="link-dialog"
    >
      <View class="flex-col gap-1.5">
        <TextField
          value={written()}
          onChange={(e) => written.set(e.value)}
          onSubmit={() => {
            if (href()) close({ href: href() ?? "" });
          }}
          placeholder={tx("editor.linkPlaceholder")}
          accessibilityLabel={tx("editor.linkAddress")}
          testID="link-input"
        />
        <If when={written().trim() !== "" && !href()}>
          <Text class="text-xs text-destructive" testID="link-problem">
            {tx("editor.linkInvalid")}
          </Text>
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
  const session = createRichEditor({ extensions: props.points ? LIST_KIT : KIT, doc: docOf(props.value(), props.points) });
  /** What the editor holds, as the app keeps it: compared with what the résumé holds, to know which of them changed. */
  let held = tidyRich(richOfDoc(session.doc));
  const active = signal<Active>(activeOf(session, props.points));
  let unbound: (() => void) | null = null;

  /** The document follows the résumé, which holds `next`: it is made from it again, and the selection goes with the words. */
  const follow = (before: RichNodeJSON, next: RichText) => {
    const was = richOfDoc(before);
    const selection = session.selection;
    // A selection of all the text stands from its first word to its last, in places that are the text's own.
    const from = selection.type === "text" ? (selection.anchor ?? 1) : posOfOffset(was, 0);
    const to = selection.type === "text" ? (selection.head ?? 1) : posOfOffset(was, textOf(was).length);
    const after = selectionAfter(before, next, from, to);
    held = next;
    session.setContent(docOf(next, props.points));
    session.run(setTextSelection(after.from, after.to));
    active.set(activeOf(session, props.points));
  };

  /** The text as the user made it. */
  const changed = () => {
    active.set(activeOf(session, props.points));
    const before = session.doc;
    const next = richOfDoc(before);
    // A paste brings in a list a level deeper than the résumé keeps, which reads its points as the second level: the document follows the résumé.
    const deeper = props.points === true && deeperThanKept(before);
    if (sameRich(next, held)) {
      if (deeper) follow(before, next);
      return;
    }
    // The words the same and only what is made of them changed: a switch of format, which undoes apart from the typing.
    const apart = textOf(next) === textOf(held);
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
  effect(() => () => session.dispose());
  // The field is mounted after the row that holds it opens: the focus is brought a turn later.
  effect(() => {
    if (props.takeFocus?.()) setTimeout(() => session.focus(), 0);
  });

  /**
   * The keys that are the field's while it has the focus: undo and redo, which step through the résumé's history, and, in a text of points, the
   * list's Tab and Shift-Tab, which go only where the résumé keeps a level. They come before the editor's own keys (`overFocused`): an editor that
   * has the focus takes every key with a modifier, and would keep these for a history it has not, and its Tab would sink a point a third level deep.
   */
  const bind = () => {
    unbound?.();
    const list: Record<string, () => void> = props.points ? { tab: sink, "shift+tab": lift } : {};
    unbound = keymap.bind({ "mod+z": () => void props.history.undo(), "shift+mod+z": () => void props.history.redo(), ...list }, { when: "always", overFocused: true });
  };
  effect(() => () => unbound?.());

  /** Runs a command of the editor, as a press on the toolbar does. The press took the focus off the editor: the command acts on the selection it kept, and the focus comes back. */
  const run = (command: RichCommand) => {
    session.run(command);
    session.focus();
  };
  /** A point goes a level in, with Tab or with its tool, and comes back out, with Shift-Tab or with the other: one way for the key and the tool, and no deeper than the résumé keeps. */
  const sink = () => {
    if (active().indent) run(sinkListItem("listItem"));
  };
  const lift = () => {
    if (active().outdent) run(liftListItem("listItem"));
  };
  /**
   * Asks for the address of a link, then puts the link on the selection. Where the selection is in a link all of it — the caret in
   * a word of one too — a new address is that link's, all of its words. Taking the link off takes off every link the selection
   * meets, and the other marks stay.
   */
  const link = async () => {
    const was = active();
    const answer = await askLink({ href: was.met ?? "", linked: was.met !== null });
    if (answer === "remove") run(unsetLink());
    else if (answer) run(chain([...(was.link !== null ? [extendMarkRange("link")] : []), setLink({ href: answer.href })]));
  };

  const tool = (name: "bold" | "italic" | "underline", command: RichCommand) => (
    <IconButton
      icon={name}
      variant="filled"
      box={24}
      iconSize={14}
      label={tx(`editor.${name}`)}
      hint={tx(`editor.${name}OfSelection`)}
      selected={active()[name]}
      onPress={() => run(command)}
      tooltip={tx(`editor.${name}`)}
      shortcut={`mod+${name[0]}`}
      testID={`${props.testID}-${name}`}
    />
  );

  return (
    <View class="flex-col">
      <View class="flex-row items-center gap-0.5 px-2 pt-1.5" testID={`${props.testID}-toolbar`}>
        {tool("bold", toggleMark("bold"))}
        {tool("italic", toggleMark("italic"))}
        {tool("underline", toggleMark("underline"))}
        <IconButton
          icon="link"
          variant="filled"
          box={24}
          iconSize={14}
          label={tx("editor.link")}
          hint={tx("editor.linkOfSelection")}
          selected={active().link !== null}
          onPress={() => void link()}
          tooltip={tx("editor.link")}
          testID={`${props.testID}-link`}
        />
        <If when={props.points === true}>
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
          <IconButton
            icon="indent-increase"
            box={24}
            iconSize={14}
            label={tx("editor.indent")}
            hint={tx("editor.indentOfSelection")}
            disabled={!active().indent}
            onPress={() => sink()}
            tooltip={tx("editor.indent")}
            testID={`${props.testID}-indent`}
          />
          <IconButton
            icon="indent-decrease"
            box={24}
            iconSize={14}
            label={tx("editor.outdent")}
            hint={tx("editor.outdentOfSelection")}
            disabled={!active().outdent}
            onPress={() => lift()}
            tooltip={tx("editor.outdent")}
            testID={`${props.testID}-outdent`}
          />
        </If>
        <IconButton
          icon="remove-formatting"
          box={24}
          iconSize={14}
          label={tx("editor.clearFormat")}
          hint={tx("editor.clearFormatOfSelection")}
          disabled={!active().clear}
          onPress={() => run(chain([unsetAllMarks(), clearNodes()]))}
          tooltip={tx("editor.clearFormat")}
          testID={`${props.testID}-clear`}
        />
        {/* The room between keeps the history at the end, where the header has it too. */}
        <View class="flex-1" />
        <IconButton icon="undo-2" box={24} iconSize={14} label={tx("common.undo")} disabled={!props.history.canUndo()} onPress={() => props.history.undo()} tooltip={tx("common.undo")} shortcut="mod+z" testID={`${props.testID}-undo`} />
        <IconButton icon="redo-2" box={24} iconSize={14} label={tx("common.redo")} disabled={!props.history.canRedo()} onPress={() => props.history.redo()} tooltip={tx("common.redo")} shortcut="shift+mod+z" testID={`${props.testID}-redo`} />
      </View>
      <RichEditor
        editor={session}
        classes={classesOf(props.points === true)}
        style={{ minHeight: props.minHeight ?? 96 }}
        placeholder={props.placeholder}
        onChange={changed}
        onSelectionChange={changed}
        onFocus={() => {
          bind();
          props.onFocus?.();
        }}
        onBlur={() => {
          // The hold the field has on its keys ends with the focus that gave it.
          unbound?.();
          unbound = null;
        }}
        accessibilityLabel={props.accessibilityLabel}
        testID={props.testID}
      />
    </View>
  );
}
