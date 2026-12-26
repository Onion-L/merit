import { View, mount } from "nsh";
import type { Page, TextItem } from "../layout/document";
import { Sheet } from "../layout/render";

const WIDE_TEXT = "PREVIEW CLIP FIXTURE: a line laid out as wide as its own words";

const item: TextItem = {
  kind: "text",
  x: 20,
  y: 20,
  width: 40,
  height: 16,
  text: WIDE_TEXT,
  face: { family: "system-ui", size: 12, weight: 400 },
  color: "#1A1A1A",
  ref: { module: "summary" },
};
const page: Page = { index: 0, width: 595.276, height: 841.89, items: [item] };

mount(() => (
  <View class="flex-1 flex-col bg-background">
    <Sheet page={page} scale={1} />
  </View>
));
