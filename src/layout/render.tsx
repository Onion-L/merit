// A page of a resume on screen, drawn from what the layout placed on it. The
// PNG export paints the same items, so the two do not drift apart.
import { Image, Text, View, openUrl } from "nsh";
import type { JSX } from "nsh";
import type { BlockRef, Item, Page, PlacedBlock } from "./document";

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
  testID?: string;
}

const sameBlock = (a: BlockRef | null | undefined, b: BlockRef) =>
  !!a && a.module === b.module && a.entryId === b.entryId && (a.field === undefined || a.field === b.field);

/** One laid-out item, at its place. */
function placed(item: Item): JSX.Element {
  switch (item.kind) {
    case "fill":
    case "rule":
      return (
        <View
          class="absolute"
          style={{ left: item.x, top: item.y, width: item.width, height: item.height, backgroundColor: item.color, borderRadius: item.radius }}
        />
      );
    case "image":
      return (
        <Image
          src={item.src}
          class="absolute"
          style={{ left: item.x, top: item.y, width: item.width, height: item.height, borderRadius: item.radius }}
        />
      );
    case "text":
      return (
        <Text
          class="absolute whitespace-nowrap"
          style={{
            left: item.x,
            top: item.y,
            width: item.width + 2,
            height: item.height,
            fontFamily: item.face.family,
            fontSize: item.face.size,
            fontWeight: item.face.weight,
            fontStyle: item.face.italic ? "italic" : "normal",
            lineHeight: item.height,
            color: item.color,
            letterSpacing: item.face.tracking ?? 0,
            textDecorationLine: item.underline ? "underline" : "none",
          }}
          onPress={item.link ? () => void openUrl(item.link ?? "") : undefined}
          role={item.link ? "link" : undefined}
          accessibilityLabel={item.link ? item.text : undefined}
        >
          {item.text}
        </Text>
      );
  }
}

/** One page of the resume, at `scale`. */
export function Sheet(props: SheetProps) {
  const { page } = props;
  const [paper, links] = [page.items.filter((item) => !(item.kind === "text" && item.link)), page.items.filter((item) => item.kind === "text" && item.link)];
  const blocks = (props.blocks ?? []).filter((block) => block.page === page.index);
  return (
    <View
      class="relative shrink-0 overflow-hidden"
      style={{ width: page.width * props.scale, height: page.height * props.scale, backgroundColor: "#FFFFFF" }}
      testID={props.testID}
    >
      <View class="absolute left-0 top-0" style={{ width: page.width, height: page.height, transform: `scale(${props.scale})`, transformOrigin: "top left" }}>
        {paper.map((item, at) => placed(item))}
        {blocks.map((block) => {
          const lit = sameBlock(props.lit, block.ref);
          return (
            <View
              class={`absolute items-start rounded transition-colors duration-200 ${lit ? "bg-primary/10" : "bg-transparent"} ${props.onBlock ? "hover:bg-primary/5" : ""}`}
              style={{
                left: block.x - 6,
                top: block.y - 4,
                width: block.width + 12,
                height: block.height + 8,
                outlineWidth: lit ? 1.5 : 0,
                outlineColor: lit ? "#2563EB" : "transparent",
                outlineOffset: -1,
              }}
              onPress={props.onBlock ? () => props.onBlock?.(block.ref) : undefined}
              accessibilityLabel={block.title}
              testID={`block-${block.ref.module}-${block.ref.entryId ?? "section"}`}
            />
          );
        })}
        {links.map((item) => placed(item))}
      </View>
    </View>
  );
}
