// The app's styled component layer: what pages build with. Each component
// wraps an `nsh/base` element or a primitive, takes `variant`, `size`, states
// and slots, and takes its look from the theme tokens.
export { Icon } from "./icon";
export type { IconName } from "./icon";
export { Button, IconButton } from "./button";
export type { ButtonVariant, IconButtonProps } from "./button";
export { DocTab, PillTabs, SegmentedControl } from "./tabs";
export type { Choice } from "./tabs";
export { Card, CardCaption, CardThumb, SectionHeader, Separator } from "./surface";
export {
  BrandText,
  Body,
  BodyMuted,
  Caption,
  CaptionMuted,
  Heading,
  ItemTitle,
  Label,
  Micro,
  Overline,
  SectionTitle,
  Subheading,
} from "./typography";
export type { TextPresetProps } from "./typography";
export { installScrollbars } from "./scroll";
export { VIEWPORT_MEDIUM, VIEWPORT_WIDE, responsive, viewport } from "./window";
export type { Viewport } from "./window";
