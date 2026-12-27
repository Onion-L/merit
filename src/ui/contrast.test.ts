import { expect, test } from "nsh/test";
import theme from "../../theme.json";
import { luminance, paper } from "../layout/document";

function contrast(foreground: string, background: string): number {
  const light = (hex: string) => luminance(parseInt(hex.slice(1, 3), 16), parseInt(hex.slice(3, 5), 16), parseInt(hex.slice(5, 7), 16));
  const a = light(foreground);
  const b = light(background);
  return (Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05);
}

test("the blank resume label is readable on its white thumbnail in either appearance", () => {
  expect(contrast(paper.muted, paper.white)).toBeGreaterThanOrEqual(4.5);
});

for (const appearance of ["light", "dark"] as const) {
  const colors = theme.cssVars[appearance];
  for (const [label, text, background] of [
    ["resume card metadata", "faint-foreground", "card"],
    ["library column labels", "faint-foreground", "home-background"],
    ["settings notes and version", "faint-foreground", "surface"],
    ["settings guidance", "muted-foreground", "surface"],
    ["template descriptions", "muted-foreground", "card"],
    ["editor values", "muted-foreground", "well"],
    ["optional field hints", "faint-foreground", "well"],
    ["inspector details", "faint-foreground", "sidebar"],
    ["menu shortcuts on hover", "faint-foreground", "accent"],
    ["save status and page count", "muted-foreground", "sidebar"],
    ["unselected options", "muted-foreground", "segment-track"],
  ] as const) {
    test(`${appearance}: ${label} have at least 4.5:1 contrast`, () => {
      expect(contrast(colors[text], colors[background])).toBeGreaterThanOrEqual(4.5);
    });
  }
  test(`${appearance}: entered values stand out more than placeholders`, () => {
    expect(contrast(colors["muted-foreground"], colors.well)).toBeGreaterThan(contrast(colors["faint-foreground"], colors.well));
  });
}
