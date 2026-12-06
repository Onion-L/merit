// The field a text with bold runs is written in: the summary's. An `Input`
// knows plain text only, so here it holds the text with its own drawing
// cleared away — its caret, its selection and its input method remain the
// platform's — and what the user reads is a text drawn over it: the same
// words, in the same font, at the same line height and the same width, the
// bold runs in the page's own bold face and tracked back to the width the
// input's text has, so that the caret lands where the eye reads a character
// to be (D20).
import { Input } from "nsh/base";
import { Text, View, effect, keymap, signal } from "nsh";
import type { Accessor, InputRef } from "nsh";
import { anyBold, holdsMark, piecesOf, spansAfterEdit, toggleBold, whereCompositionStands, withMark } from "../domain/bold";
import type { Mark, MarkedText, Told } from "../domain/bold";
import type { Span } from "../domain/resume";
import { tx } from "../i18n";
import { fontVersion, measurer } from "../layout/measure";
import { ToolButton } from "../ui";
import { readPaste } from "./paste";
import type editWith from "./edit";

/** What the field may do to the resume it is a field of. */
type Edit = Pick<ReturnType<typeof editWith>, "summary" | "summaryBold" | "undo" | "redo">;

/** The line height of both layers, `leading-[15px]`: typed text keeps its font's own 15 points on macOS whatever a style says, so both layers are set to that one (L39). */
const LINE = 15;
/** The room each layer leaves around its text: as much as every plain text area of the panels leaves (`px-3 py-2.5`). */
const PAD = { x: 12, y: 10 };
/** The type both layers are set in: the app's own font, at the size of `text-xs`. */
const FACE = { family: "Inter", size: 12 };
/** The weight the page sets what the user made bold in. */
const BOLD = 700;
/** A character with nothing in it, so that a last line a line break leaves empty is laid out and counted. */
const NOTHING = "\u200b";

/**
 * How far each character of a bold run is tracked back. The bold face is a
 * little wider than the body's — some two per cent with the app's font — and
 * the input's text is set in the body's: tracked back by what it gained, the
 * run is as wide as the input's text, the lines break where the input's do,
 * and the caret lands where each run ends.
 */
function trackingOf(text: string): number {
  // Asked again once the app's fonts are all loaded: what was measured before was measured in the font that stood in for them.
  void fontVersion();
  const count = [...text].length;
  const gained = measurer.width(text, { ...FACE, weight: BOLD }) - measurer.width(text, { ...FACE, weight: 400 });
  return Math.max(-0.6, Math.min(0.6, -gained / count));
}

/**
 * A text area whose text can be set in bold in part. Bold is switched over
 * the selection, by the button or by `mod+b`; a paste brings the bold it
 * had, whether it comes as rich text or as Markdown; and while the field has
 * the focus, undo and redo step through the resume's history, so that one
 * switch of bold is one step.
 */
export function BoldTextArea(props: {
  /** The text. */
  text: Accessor<string>;
  /** What of the text is bold. */
  bold: Accessor<readonly Span[]>;
  edit: Edit;
  placeholder?: string;
  /** The field's least height in points (96). It grows with its text, and never scrolls inside. */
  minHeight?: number;
  accessibilityLabel: string;
  onFocus?: () => void;
  testID: string;
}) {
  const { text, bold, edit } = props;
  /** The selection as the input last told it while it had the focus. It outlives the focus: the bold button is pressed after it takes the focus off the input. */
  const range = signal<[number, number]>([0, 0]);
  const focused = signal(false);
  /** When that selection was told, and the one before it with when: a composition's place is told from the two (L44). */
  let told: Told = { from: 0, to: 0, at: -Infinity };
  let before: Told | null = null;
  /** What an input method is still making of its keystrokes, and what it stands in place of, as the input shows it. */
  const composing = signal<Mark | null>(null);
  /** How tall the text is as each layer lays it out: the field grows to the taller. */
  const drawn = signal(0);
  const typed = signal(0);
  let input: InputRef | null = null;
  /** The paste whose text is about to go in, with the bold it brought. */
  let paste: MarkedText | null = null;
  let unbound: (() => void) | null = null;

  /** Whether anything is selected. */
  const chosen = () => range()[1] > range()[0];
  /** The text as it is read: what an input method is still making is marked where it stands. */
  const shown = () => withMark(text(), bold(), composing());
  const pieces = () => {
    const { text: whole, bold: runs, marked } = shown();
    return piecesOf(whole, runs, marked);
  };

  /** The text changed by the user's hand: its bold follows it, or is brought by a paste. */
  const changed = (next: string) => {
    // macOS reports what an input method made once, when it is committed. A browser reports it as typed as it goes, so
    // the text holds it where it stands while it is still being made: the mark stays until the composition ends, and
    // goes as soon as the text does not hold it.
    const mark = composing();
    if (mark && mark.text !== "" && !holdsMark(next, mark)) composing.set(null);
    const was = text();
    if (next === was) return;
    const brought = paste;
    paste = null;
    edit.summary(next, spansAfterEdit(was, bold(), next, brought));
  };
  /** A paste brings its words and where they are bold. The input inserts nothing of its own: what the paste is goes in as the user's edit. */
  const pasted = (given: { text: string; html: string }) => {
    const read = readPaste(given);
    if (read && input) {
      paste = read;
      input.insertText(read.text);
    }
  };
  /** Switches bold over the selection: where nothing in it was bold all of it is set bold, where anything was all of it is set plain. A step of the history of its own. */
  const toggle = () => {
    if (!chosen()) return;
    const [from, to] = range();
    edit.summaryBold(toggleBold(text(), bold(), from, to));
  };
  /** A step back or forward through the resume's changes: the history the header's buttons step through, taken while the field still has the focus. */
  const step = (direction: -1 | 1) => {
    const [from, to] = range();
    if (!(direction < 0 ? edit.undo() : edit.redo())) return;
    composing.set(null);
    // The text is another once the field has drawn it; the selection stays where it was, as far as that text reaches.
    setTimeout(() => input?.setSelection(Math.min(from, text().length), Math.min(to, text().length)), 0);
  };
  /** The bold button: pressed after it has taken the focus off the input, it acts on the selection the input last had, and gives the input both back. */
  const press = () => {
    const [from, to] = range();
    if (!chosen()) return;
    toggle();
    input?.focus();
    // As far as the text reaches: the selection the input last had may stand past its end.
    input?.setSelection(Math.min(from, text().length), Math.min(to, text().length));
  };
  /** While the input has the focus its keys are the field's: undo and redo among them, which an input keeps for its own text otherwise. */
  const bind = () => {
    unbound?.();
    unbound = keymap.bind({ "mod+b": toggle, "mod+z": () => step(-1), "shift+mod+z": () => step(1) }, { when: "always" });
  };
  effect(() => () => unbound?.());

  return (
    <View class="flex-col">
      <View class="flex-row items-center justify-end px-2 pt-1.5">
        <ToolButton
          icon="bold"
          label={tx("editor.bold")}
          hint={tx("editor.boldOfSelection")}
          on={chosen() && anyBold(bold(), range()[0], range()[1])}
          disabled={!chosen()}
          onPress={press}
          tooltip={tx("editor.bold")}
          shortcut="mod+b"
          testID={`${props.testID}-bold`}
        />
      </View>
      <View class="relative" style={{ minHeight: Math.max(props.minHeight ?? 96, Math.max(drawn(), typed()) + PAD.y * 2) }} testID={`${props.testID}-box`}>
        <Input
          ref={(node) => (input = node)}
          multiline
          scrollbar={false}
          // The selection is given a colour of the theme's: macOS draws an input's selection over everything under the input, this
          // field's text included, and its own default is opaque there — the selected words would go under it. A colour of the app's
          // is drawn see-through, and the words read on through it (L40).
          class="absolute inset-0 px-3 py-2.5 text-xs leading-[15px] caret-foreground selection:bg-info placeholder:text-muted-foreground"
          style={{ color: "transparent" }}
          value={text()}
          placeholder={props.placeholder}
          pasteBehavior="report"
          onChange={(e) => changed(e.value)}
          onPaste={pasted}
          onSelectionChange={(e) => {
            if (!focused()) return;
            before = told;
            told = { from: Math.min(e.start, e.end), to: Math.max(e.start, e.end), at: performance.now() };
            range.set([told.from, told.to]);
          }}
          onCompositionChange={(e) => {
            if (!e.composing) {
              composing.set(null);
              return;
            }
            // A composition stands where it began, in place of what was selected then; the selection moves on with it (L44).
            const standing = composing();
            composing.set(standing ? { ...standing, text: e.text } : { text: e.text, ...whereCompositionStands(told, before, e.text.length, text().length, performance.now()) });
          }}
          onContentSizeChange={(e) => typed.set(e.size.height)}
          onFocus={() => {
            focused.set(true);
            bind();
            props.onFocus?.();
          }}
          onBlur={() => {
            focused.set(false);
            // A composition ends with the focus that was making it.
            composing.set(null);
            unbound?.();
            unbound = null;
          }}
          accessibilityLabel={props.accessibilityLabel}
          testID={props.testID}
        />
        {/* The text as it is read. It takes no press and no selection of its own: what lands on it lands on the input. */}
        <Text
          class="absolute inset-0 px-3 py-2.5 text-xs text-foreground"
          style={{ lineHeight: LINE, pointerEvents: "none" }}
          accessibilityElementsHidden
          onTextLayout={(e) => {
            const last = e.lines.at(-1);
            drawn.set(last ? last.bounds.origin.y + last.bounds.size.height : 0);
          }}
        >
          {pieces().map((piece) =>
            piece.bold || piece.marked ? (
              <Text class={piece.bold ? "font-bold" : undefined} style={{ letterSpacing: piece.bold ? trackingOf(piece.text) : 0, textDecorationLine: piece.marked ? "underline" : "none" }}>
                {piece.text}
              </Text>
            ) : (
              piece.text
            ),
          )}
          {text().endsWith("\n") ? NOTHING : null}
        </Text>
      </View>
    </View>
  );
}
