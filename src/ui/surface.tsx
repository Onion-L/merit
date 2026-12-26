// A surface: a card one presses to open what it shows.
import { Button as BaseButton } from "nsh/base";
import type { JSX } from "nsh";
import { easeOutCurve } from "./motion";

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
      class={`w-full flex-col overflow-hidden rounded-[14px] border border-card-border bg-card hover:border-input active:scale-[0.99] active:bg-accent ${props.class ?? ""}`}
      style={{
        transitionProperty: "border-color, background-color, box-shadow, transform",
        transitionDuration: 160,
        transitionTimingFunction: easeOutCurve,
      }}
      onPress={props.onPress}
      accessibilityLabel={props.accessibilityLabel}
      testID={props.testID}
    >
      {props.children}
    </BaseButton>
  );
}
