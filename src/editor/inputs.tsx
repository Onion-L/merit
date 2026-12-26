// The controls a resume's fields are written in: a line of text checked as
// what it claims to be, and a start and an end. A record's points are written
// in `RichTextField`, as the summary is.
import { Button as BaseButton, Popover } from "nsh/base";
import { Text, View, effect, signal, untracked } from "nsh";
import type { Accessor, InputRef, JSX } from "nsh";
import { isEmail, isMonth, isUrl } from "../domain/resume";
import { tx } from "../i18n";
import type { UiLanguage } from "../i18n";
import { uiLanguage } from "../store/settings";
import { FieldControl, Icon, IconButton, TextField, Toggle, monthIsOff } from "../ui";
import { easeOutCurve, popupMotion } from "../ui/motion";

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

/** The months as the app's languages name them, for the picker's grid: a month is chosen by its name under its year. */
const monthNames: Record<UiLanguage, string[]> = {
  zh: ["1 月", "2 月", "3 月", "4 月", "5 月", "6 月", "7 月", "8 月", "9 月", "10 月", "11 月", "12 月"],
  en: ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"],
};

/** The months of the picker's grid, three to a row. */
const monthsByRow: number[][] = [[1, 2, 3], [4, 5, 6], [7, 8, 9], [10, 11, 12]];

/**
 * A month written or picked: the line stays, and a calendar beside it opens the year's months to choose. The picker opens on the
 * month the field holds, or on this one where it holds none; a month chosen is the field's value, and the picker closes.
 */
function MonthPicker(props: { value: string; onChange: (value: string) => void; accessibilityLabel: string; testID: string }) {
  const open = signal(false);
  const shown = signal(fieldYear(props.value));
  const chosen = () => (isMonth(props.value.trim()) ? Number(props.value.trim().slice(5, 7)) : 0);
  // Each opening starts on the month the field holds: what was paged through last time is not there for the next.
  effect(() => {
    if (open()) untracked(() => shown.set(fieldYear(props.value)));
  });
  const pick = (month: number) => {
    props.onChange(`${shown()}-${String(month).padStart(2, "0")}`);
    open.set(false);
  };
  const arrow = (side: "previous" | "next") => (
    <IconButton
      icon="chevron-right"
      iconSize={14}
      box={24}
      class={side === "previous" ? "rotate-180" : ""}
      label={tx(side === "previous" ? "date.previousYear" : "date.nextYear")}
      tooltip={tx(side === "previous" ? "date.previousYear" : "date.nextYear")}
      onPress={() => shown.set(shown() + (side === "previous" ? -1 : 1))}
      testID={`${props.testID}-${side}`}
    />
  );
  return (
    <Popover
      open={open()}
      onOpenChange={(event) => open.set(event.open)}
      placement="bottom"
      align="end"
      offset={4}
      trigger={
        <BaseButton
          class="size-[30px] shrink-0 items-center justify-center rounded-[7px] border border-input bg-surface hover:bg-secondary active:scale-95"
          style={{
            transitionProperty: "background-color, border-color, transform",
            transitionDuration: 120,
            transitionTimingFunction: easeOutCurve,
          }}
          accessibilityLabel={props.accessibilityLabel}
          testID={`${props.testID}-picker`}
        >
          <Icon name="calendar" size={13} class="tint-muted-foreground" />
        </BaseButton>
      }
      popupClass="rounded-lg border border-border bg-surface p-2 shadow-menu"
      {...popupMotion("end")}
    >
      <View class="w-[188px] flex-col gap-2" testID={`${props.testID}-months`}>
        <View class="flex-row items-center justify-between">
          {arrow("previous")}
          <Text class="text-[13px] font-medium text-foreground">{shown()}</Text>
          {arrow("next")}
        </View>
        <Each of={monthsByRow} key={(row) => String(row[0])}>
          {(row) => (
            <View class="flex-row gap-1">
              <Each of={row()} key={(month) => String(month)}>
                {(month) => (
                  <BaseButton
                    class="h-7 flex-1 items-center justify-center rounded-md text-xs text-foreground hover:bg-accent active:scale-95 active:bg-accent/70"
                    classList={{ "bg-primary text-primary-foreground hover:bg-primary": month() === chosen() }}
                    style={{
                      transitionProperty: "background-color, color, transform",
                      transitionDuration: 120,
                      transitionTimingFunction: easeOutCurve,
                    }}
                    onPress={() => pick(month())}
                    accessibilityLabel={`${shown()} ${monthNames[uiLanguage()][month() - 1]}`}
                    testID={`${props.testID}-month-${month()}`}
                  >
                    <Text>{monthNames[uiLanguage()][month() - 1]}</Text>
                  </BaseButton>
                )}
              </Each>
            </View>
          )}
        </Each>
      </View>
    </Popover>
  );
}

/** The year a month field's picker opens on: the field's own, or this one where the field holds no month. */
const fieldYear = (value: string): number => (isMonth(value.trim()) ? Number(value.trim().slice(0, 4)) : new Date().getFullYear());

/** A month's line, with the picker beside it: the field as it was, and the calendar's button where it now stands. */
function MonthInput(props: { value: string; onChange: (value: string) => void; onFocus?: () => void; onBlur?: () => void; accessibilityLabel: string; testID: string }) {
  return (
    <View class="flex-row items-center gap-1">
      <View class="flex-1">
        <LineInput kind="month" value={props.value} onChange={props.onChange} placeholder="2024-06" onFocus={props.onFocus} onBlur={props.onBlur} accessibilityLabel={props.accessibilityLabel} testID={props.testID} />
      </View>
      <MonthPicker value={props.value} onChange={props.onChange} accessibilityLabel={tx("field.pickMonth")} testID={props.testID} />
    </View>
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
          <MonthInput value={props.start} onChange={props.onStart} onFocus={props.onFocus} onBlur={props.onBlur} accessibilityLabel={tx("field.startDate")} testID={`${props.testID}-start`} />
        </Field>
      </View>
      <If when={!(props.allowCurrent && props.current)}>
        <View class="flex-1">
          <Field label={tx("field.endDate")} optional problem={problemOf("month", props.end)}>
            <MonthInput value={props.end} onChange={props.onEnd} onFocus={props.onFocus} onBlur={props.onBlur} accessibilityLabel={tx("field.endDate")} testID={`${props.testID}-end`} />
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
