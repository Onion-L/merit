// A page of a resume on screen, drawn from what the layout placed on it. The
// PNG export paints the same items, so the two do not drift apart.
import { Image, Text, View, openUrl } from "nsh";
import type { BlockRef, FillItem, ImageItem, Item, Page, PlacedBlock, RuleItem, TextItem } from "./document";
import { paper as printPaper, sameBlock, screenColor } from "./document";

export interface SheetProps {
  page: Page;
  /** The page's size on screen as a share of its points. */
  scale: number;
  /** Where each part of the resume is on this page, to press and to light up. */
  blocks?: readonly PlacedBlock[];
  /** The part being edited: its box is tinted. */
  lit?: BlockRef | null;
  /** A press on a part of the resume: to edit it. */
  onBlock?: (ref: BlockRef) => void;
  /**
   * Whether the sheet is drawn as the dark app shows it: dark paper, light
   * writing, inks and accents lifted until they read there. Only what is on
   * screen; what is exported keeps the print's white.
   */
  dark?: boolean;
  testID?: string;
}

/** A filled rectangle: a rule or a band. */
function Shape(props: { item: () => FillItem | RuleItem; dark: boolean }) {
  const item = props.item;
  const color = () => (props.dark ? screenColor(item().color) : item().color);
  return (
    <View
      class="absolute"
      style={{ left: item().x, top: item().y, width: item().width, height: item().height, backgroundColor: color(), borderRadius: item().radius }}
    />
  );
}

/** A portrait. A picture of another shape than its box fills it with its centered piece, as the page's painters crop it (`coverIn`). */
function Portrait(props: { item: () => ImageItem }) {
  const item = props.item;
  return <Image src={item().src} class="absolute" style={{ left: item().x, top: item().y, width: item().width, height: item().height, borderRadius: item().radius, objectFit: "cover" }} />;
}

/** A line of text. One that is a link is pressed where it is written. */
function Writing(props: { item: () => TextItem; dark: boolean }) {
  const item = props.item;
  const face = () => item().face;
  // The line is drawn as wide as its own words: the width the flow gave it is where it wrapped, not a box to cut it to.
  return (
    <Text
      class="absolute whitespace-nowrap"
      style={{
        left: item().x,
        top: item().y,
        height: item().height,
        fontFamily: face().family,
        fontSize: face().size,
        fontWeight: face().weight,
        fontStyle: face().italic ? "italic" : "normal",
        lineHeight: item().height,
        color: props.dark ? screenColor(item().color) : item().color,
        letterSpacing: face().tracking ?? 0,
        textDecorationLine: item().underline ? "underline" : "none",
      }}
      onPress={item().link ? () => void openUrl(item().link ?? "") : undefined}
      role={item().link ? "link" : undefined}
      accessibilityLabel={item().link ? item().text : undefined}
    >
      {item().text}
    </Text>
  );
}

/**
 * One laid-out item, at its place. It follows the item it is given: the
 * page is laid out again at each change, and what is at a place then may
 * be another kind of thing altogether.
 */
function Placed(props: { item: () => Item; dark: boolean }) {
  const item = props.item;
  const kind = () => item().kind;
  return (
    <>
      <If when={kind() === "fill" || kind() === "rule"}>
        <Shape item={item as () => FillItem | RuleItem} dark={props.dark} />
      </If>
      <If when={kind() === "image"}>
        <Portrait item={item as () => ImageItem} />
      </If>
      <If when={kind() === "text"}>
        <Writing item={item as () => TextItem} dark={props.dark} />
      </If>
    </>
  );
}

/** The tint over a part of the resume on the page: pressed to edit it, lit while it is edited. */
function BlockOverlay(props: { block: () => PlacedBlock; lit?: BlockRef | null; onBlock?: (ref: BlockRef) => void }) {
  const block = props.block;
  const ref = () => block().ref;
  const lit = () => sameBlock(props.lit, ref());
  return (
    <View
      class={`absolute items-start rounded transition-colors duration-200 ${lit() ? "bg-primary/10" : "bg-transparent"} ${props.onBlock ? "hover:bg-primary/5" : ""}`}
      style={{
        left: block().x - 6,
        top: block().y - 4,
        width: block().width + 12,
        height: block().height + 8,
        outlineWidth: lit() ? 1.5 : 0,
        outlineColor: lit() ? "#2563EB" : "transparent",
        outlineOffset: -1,
      }}
      onPress={props.onBlock ? () => props.onBlock?.(ref()) : undefined}
      accessibilityLabel={block().title}
      testID={`block-${ref().module}-${ref().entryId ?? "section"}`}
    />
  );
}

const isLink = (item: Item): item is TextItem => item.kind === "text" && !!item.link;

/** One page of the resume, at `scale`. It follows the page it is given: laid out again at each change. */
export function Sheet(props: SheetProps) {
  // Links are drawn over the tints, so that they can be pressed where they are written.
  const paper = () => props.page.items.filter((item) => !isLink(item));
  const links = () => props.page.items.filter(isLink);
  const blocks = () => (props.blocks ?? []).filter((block) => block.page === props.page.index);
  return (
    <View
      class="relative shrink-0 overflow-hidden"
      style={{ width: props.page.width * props.scale, height: props.page.height * props.scale, backgroundColor: props.dark ? screenColor(printPaper.white) : printPaper.white }}
      testID={props.testID}
    >
      <View class="absolute left-0 top-0" style={{ width: props.page.width, height: props.page.height, transform: `scale(${props.scale})`, transformOrigin: "top left" }}>
        <Each of={paper()} key="index">
          {(item) => <Placed item={item} dark={props.dark === true} />}
        </Each>
        <Each of={blocks()} key={(block) => `${block.ref.module}|${block.ref.entryId ?? ""}|${block.ref.field ?? ""}`}>
          {(block) => <BlockOverlay block={block} lit={props.lit} onBlock={props.onBlock} />}
        </Each>
        <Each of={links()} key="index">
          {(item) => <Placed item={item} dark={props.dark === true} />}
        </Each>
      </View>
    </View>
  );
}
