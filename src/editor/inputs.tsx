// The controls a resume's fields are written in: a line of text checked as
// what it claims to be, and a start and an end. A record's points are written
// in `RichTextField`, as the summary is.
import { Text, View, signal } from "nsh";
import type { Accessor, InputRef, JSX } from "nsh";
import { isEmail, isUrl } from "../domain/resume";
import { tx } from "../i18n";
import { FieldControl, TextField, Toggle, monthIsOff } from "../ui";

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
