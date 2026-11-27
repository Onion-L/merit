// The app's text styles. Each preset is one typographic role of the design,
// so a caption is the same on every screen; a caller's `class` adds layout
// and can override a token color (it comes after the preset's classes).
import { Text } from "nsh";
import type { JSX } from "nsh";

export interface TextPresetProps {
  class?: string;
  /** Cuts the text after its first line, with an ellipsis. */
  truncate?: boolean;
  children?: JSX.Element;
  testID?: string;
}

function preset(base: string) {
  return (props: TextPresetProps) => (
    <Text class={`${base} ${props.truncate ? "truncate" : ""} ${props.class ?? ""}`} testID={props.testID}>
      {props.children}
    </Text>
  );
}

/** The wordmark beside the brand icon. */
export const BrandText = preset("text-[15px] font-semibold text-foreground");
/** A column's or a list's own heading ("最近使用"). */
export const Heading = preset("text-[15px] font-semibold text-foreground");
/** A heading one step down ("模板"). */
export const Subheading = preset("text-sm font-semibold text-foreground");
/** The title of a collapsible section of a panel. */
export const SectionTitle = preset("text-[13px] font-semibold text-foreground");
/** The name of an item in a quiet list. */
export const ItemTitle = preset("text-[13.5px] leading-[18px] text-soft-foreground");
/** Control text and values. */
export const Body = preset("text-[12.5px] leading-[16px] text-foreground");
export const BodyMuted = preset("text-[12.5px] leading-[16px] text-muted-foreground");
/** The name of a group in a quiet list ("今天"). */
export const Overline = preset("text-xs leading-4 text-faint-foreground");
/** A field's name beside its control. */
export const Label = preset("text-xs text-muted-foreground");
/** A line under an item's title: when it changed, how long it is. */
export const Caption = preset("text-[11.5px] leading-[15px] text-faint-foreground");
export const CaptionMuted = preset("text-[11.5px] leading-[15px] text-muted-foreground");
/** The smallest text of the chrome: the status bar. */
export const Micro = preset("text-[11px] text-muted-foreground");
