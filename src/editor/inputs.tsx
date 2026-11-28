// The controls a resume's fields are written in: a line of text checked as
// what it claims to be, a start and an end, and a list of points that is
// typed like a list — Return adds a point, Backspace on an empty one takes it
// away, and a point moves with Alt and the arrow keys.
import { Button as BaseButton } from "nsh/base";
import { Text, View, effect, signal } from "nsh";
import type { Accessor, InputRef, JSX } from "nsh";
import { isEmail, isUrl } from "../domain/resume";
import { tx } from "../i18n";
import { FieldControl, MonthField, TextField, Toggle } from "../ui";
import { monthIsOff } from "../ui";

/** A field's name over its control, and what is wrong with the value under it once the user has left it. */
export function Field(props: {
  label: string;
  optional?: boolean;
  /** Why the value does not read as what the field asks for. */
  problem?: string | null;
  children?: JSX.Element;
  testID?: string;
}) {
  const left = signal(false);
  return (
    <View class="flex-col gap-1" testID={props.testID}>
      <Text class="text-[11px] font-medium text-muted-foreground">
        {props.label}
        {props.optional ? <Text class="font-normal text-faint-foreground"> · {tx("field.optional")}</Text> : null}
      </Text>
      <View onBlur={() => left.set(true)} onFocus={() => left.set(false)}>
        {props.children}
      </View>
      <If when={left() && props.problem}>
        <Text class="text-[11px] leading-4 text-destructive">{props.problem}</Text>
      </If>
    </View>
  );
}

/** What is wrong with a line of text, if anything. */
export function problemOf(kind: "text" | "email" | "url" | "month", value: string): string | null {
  const text = value.trim();
  if (text === "") return null;
  if (kind === "email" && !isEmail(text)) return tx("field.invalidEmail");
  if (kind === "url" && !isUrl(text)) return tx("field.invalidUrl");
  if (kind === "month" && monthIsOff(text)) return tx("field.invalidDate");
  return null;
}

/** Only a month's digits and its one dash, in the order the format has them. */
const monthShape = (text: string): string => {
  const digits = text.replace(/[^\d]/g, "").slice(0, 6);
  return digits.length > 4 ? `${digits.slice(0, 4)}-${digits.slice(4)}` : digits;
};

export interface LineInputProps {
  value: string;
  onChange: (value: string) => void;
  kind?: "text" | "email" | "url" | "month";
  placeholder?: string;
  onFocus?: () => void;
  onBlur?: () => void;
  onSubmit?: () => void;
  /** Return reports `onSubmit` and leaves the focus where it is, as a list needs. */
  keepFocusOnReturn?: boolean;
  autoFocus?: boolean;
  /** The whole value is selected when the field takes the focus. */
  selectAllOnFocus?: boolean;
  ref?: (node: InputRef) => void;
  onKeyDown?: (event: { key: string; modifiers: { alt: boolean; altGraph: boolean; shift: boolean }; preventDefault?: () => void }) => void;
  accessibilityLabel: string;
  testID?: string;
}

/** A line of text in the panel's box; a month's digits fall into place around its dash. */
export function LineInput(props: LineInputProps) {
  const month = props.kind === "month";
  return (
    <FieldControl height={30}>
      <TextField
        ref={props.ref}
        value={props.value}
        placeholder={props.placeholder}
        onChange={(e) => props.onChange(month ? monthShape(e.value) : e.value)}
        onFocus={props.onFocus}
        onBlur={props.onBlur}
        onSubmit={props.onSubmit}
        onKeyDown={props.onKeyDown}
        autoFocus={props.autoFocus}
        selectTextOnFocus={props.selectAllOnFocus}
        submitBehavior={props.keepFocusOnReturn ? "submit" : "blurAndSubmit"}
        accessibilityLabel={props.accessibilityLabel}
        class={month && monthIsOff(props.value) ? "text-destructive" : ""}
        testID={props.testID}
      />
    </FieldControl>
  );
}

/** A start and an end: two months side by side; one still going ends in the present. */
export function PeriodInput(props: {
  start: string;
  end: string;
  current: boolean;
  /** The record can still be going, so it offers "Present". */
  allowCurrent: boolean;
  onStart: (value: string) => void;
  onEnd: (value: string) => void;
  onCurrent: (value: boolean) => void;
  onFocus?: () => void;
  onBlur?: () => void;
  testID: string;
}) {
  return (
    <View class="flex-row items-start gap-2" testID={props.testID}>
      <View class="flex-1">
        <Field label={tx("field.startDate")} problem={problemOf("month", props.start)}>
          <LineInput kind="month" value={props.start} onChange={props.onStart} placeholder="2024-06" onFocus={props.onFocus} onBlur={props.onBlur} accessibilityLabel={tx("field.startDate")} testID={`${props.testID}-start`} />
        </Field>
      </View>
      <If when={!(props.allowCurrent && props.current)}>
        <View class="flex-1">
          <Field label={tx("field.endDate")} optional problem={problemOf("month", props.end)}>
            <LineInput kind="month" value={props.end} onChange={props.onEnd} placeholder="2024-06" onFocus={props.onFocus} onBlur={props.onBlur} accessibilityLabel={tx("field.endDate")} testID={`${props.testID}-end`} />
          </Field>
        </View>
      </If>
      <If when={props.allowCurrent}>
        <View class="flex-row items-center gap-1.5 pb-1" testID={`${props.testID}-present`}>
          <Toggle checked={props.current} onChange={props.onCurrent} accessibilityLabel={tx("field.current")} testID={`${props.testID}-current`} />
          <Text class="text-[11px] text-muted-foreground">{tx("field.current")}</Text>
        </View>
      </If>
    </View>
  );
}

/** A list of points, typed like one. */
export function BulletsInput(props: {
  points: string[];
  onChange: (points: string[]) => void;
  label: string;
  onFocus?: () => void;
  onBlur?: () => void;
  /** The index of the point to bring the focus to when it changes; the caller bumps it to ask again. */
  takeFocus?: Accessor<{ index: number; nonce: number } | null>;
  testID: string;
}) {
  const fields: (InputRef | undefined)[] = [];
  const focus = (index: number) => {
    // A point's field is mounted after the list has changed.
    setTimeout(() => fields[index]?.focus(), 0);
  };
  effect(() => {
    const ask = props.takeFocus?.();
    if (ask) focus(ask.index);
  });
  const set = (index: number, text: string) => props.onChange(props.points.map((point, at) => (at === index ? text : point)));
  const add = (index: number) => {
    props.onChange([...props.points.slice(0, index + 1), "", ...props.points.slice(index + 1)]);
    focus(index + 1);
  };
  const take = (index: number) => {
    props.onChange(props.points.filter((_, at) => at !== index));
    if (index > 0) focus(index - 1);
  };
  const move = (index: number, direction: -1 | 1) => {
    const to = index + direction;
    if (to < 0 || to >= props.points.length) return;
    const next = [...props.points];
    [next[index], next[to]] = [next[to], next[index]];
    props.onChange(next);
    focus(to);
  };
  const onKey = (index: number, text: string) => (event: { key: string; modifiers: { alt: boolean; altGraph: boolean }; preventDefault?: () => void }) => {
    if (event.key === "Backspace" && text === "") {
      event.preventDefault?.();
      take(index);
    } else if ((event.key === "ArrowUp" || event.key === "ArrowDown") && event.modifiers.alt && !event.modifiers.altGraph) {
      event.preventDefault?.();
      move(index, event.key === "ArrowUp" ? -1 : 1);
    }
  };
  return (
    <Field label={props.label}>
      <View class="flex-col gap-1" testID={props.testID}>
        <Each of={props.points} key="index">
          {(point, index) => (
            <View class="flex-row items-center gap-1.5">
              <View class="size-1 shrink-0 rounded-full bg-muted-foreground" />
              <View class="min-w-0 flex-1">
                <LineInput
                  ref={(node) => (fields[index()] = node)}
                  value={point()}
                  onChange={(text) => set(index(), text)}
                  placeholder={tx("field.bulletPlaceholder")}
                  onFocus={props.onFocus}
                  onBlur={props.onBlur}
                  onSubmit={() => add(index())}
                  onKeyDown={onKey(index(), point())}
                  keepFocusOnReturn
                  accessibilityLabel={`${props.label} ${index() + 1}`}
                  testID={`${props.testID}-${index()}`}
                />
              </View>
            </View>
          )}
        </Each>
        <AddLine label={tx("field.addBullet")} onPress={() => add(props.points.length - 1)} testID={`${props.testID}-add`} />
      </View>
    </Field>
  );
}


/** A quiet line that adds something: a point, a record. */
export function AddLine(props: { label: string; onPress: () => void; testID?: string }) {
  return (
    <BaseButton class="-mx-1 flex-row items-center gap-1.5 self-start rounded-md px-1 py-1 text-[11px] text-muted-foreground transition duration-100 hover:bg-accent hover:text-foreground active:scale-95" onPress={props.onPress} accessibilityLabel={props.label} testID={props.testID}>
      <AddMark />
      <Text>{props.label}</Text>
    </BaseButton>
  );
}

/** The small plus of "add" lines. */
function AddMark() {
  return (
    <View class="relative size-3">
      <View class="absolute left-0 top-[5px] h-0.5 w-3 rounded-full bg-muted-foreground" />
      <View class="absolute left-[5px] top-0 h-3 w-0.5 rounded-full bg-muted-foreground" />
    </View>
  );
}

