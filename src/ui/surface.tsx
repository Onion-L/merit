// Surfaces and the lines between things.
import { Button as BaseButton } from "nsh/base";
import { View } from "nsh";
import type { JSX } from "nsh";
import { Icon } from "./icon";
import { SectionTitle } from "./typography";

/** A line between two parts of a panel. */
export function Separator(props: { class?: string; testID?: string }) {
  return <View class={`h-px w-full shrink-0 bg-border ${props.class ?? ""}`} testID={props.testID} />;
}

/** The title row of a collapsible section: a chevron, the title, and what the caller puts at its end. */
export function SectionHeader(props: {
  title: string;
  expanded?: boolean;
  onPress?: () => void;
  class?: string;
  children?: JSX.Element;
  testID?: string;
}) {
  return (
    <BaseButton
      class={`flex-row items-center gap-1.5 ${props.class ?? ""}`}
      onPress={props.onPress}
      accessibilityLabel={props.title}
      testID={props.testID}
    >
      <Icon
        name={props.expanded === false ? "chevron-right" : "chevron-down"}
        size={12}
        class="shrink-0 tint-muted-foreground"
      />
      <SectionTitle>{props.title}</SectionTitle>
      {props.children}
    </BaseButton>
  );
}

/** A card one presses to open what it shows; its content is the caller's. */
export function Card(props: {
  onPress?: () => void;
  accessibilityLabel?: string;
  class?: string;
  children?: JSX.Element;
  testID?: string;
}) {
  return (
    <BaseButton
      class={`w-full flex-col overflow-hidden rounded-[14px] border border-card-border bg-card hover:border-input active:bg-accent ${props.class ?? ""}`}
      onPress={props.onPress}
      accessibilityLabel={props.accessibilityLabel}
      testID={props.testID}
    >
      {props.children}
    </BaseButton>
  );
}

/** The picture of a card: a well with a fixed height, centered in. */
export function CardThumb(props: { height: number; muted?: boolean; class?: string; children?: JSX.Element }) {
  return (
    <View
      class={`w-full items-center justify-center ${props.muted ? "bg-well-muted" : "bg-well"} ${props.class ?? ""}`}
      style={{ height: props.height }}
    >
      {props.children}
    </View>
  );
}

/** The card's caption under its picture. */
export function CardCaption(props: { class?: string; children?: JSX.Element }) {
  return <View class={`w-full flex-col gap-[5px] px-4 py-3.5 ${props.class ?? ""}`}>{props.children}</View>;
}
