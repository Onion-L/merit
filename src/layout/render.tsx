import { Image, Text, View, openUrl } from "nsh";
import type { BlockRef, FillItem, ImageItem, Item, Page, PlacedBlock, RuleItem, TextItem } from "./document";
import { paper as printPaper, sameBlock, screenColor } from "./document";

export interface SheetProps {
  page: Page;
  scale: number;
  blocks?: readonly PlacedBlock[];
  lit?: BlockRef | null;
  onBlock?: (ref: BlockRef) => void;
  dark?: boolean;
  testID?: string;
}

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

function Portrait(props: { item: () => ImageItem }) {
  const item = props.item;
  return <Image src={item().src} class="absolute" style={{ left: item().x, top: item().y, width: item().width, height: item().height, borderRadius: item().radius, objectFit: "cover" }} />;
}

function Writing(props: { item: () => TextItem; dark: boolean }) {
  const item = props.item;
  const face = () => item().face;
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

export function Sheet(props: SheetProps) {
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
