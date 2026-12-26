# ui

The design system and localization rules for the app: visual tokens (`theme.json`, `nsh.json`), the component kit (`src/ui/`), and copy/formatting (`src/i18n/`). Starts at `src/ui/index.ts` for shared controls and `src/i18n/zh-CN.ts` for copy.

## Rules of the module

- **`nsh/base` owns behavior; `src/ui/` owns look** ([D7](../DECISION.md#d7--the-interface-kit-is-the-app-s-own-over-nsh-base)). Screens build from `src/ui/` (or `buttonLook()` for custom press targets) and import `nsh/base` directly only where no kit wrapper exists (`TitleBar`, `Collapsible`, `Select`).
- **Callers lay out; components style.** A component takes `variant`, `size`, states and slots; a caller's `class` adds spacing, sizing or positioning and must not restyle the component's visual tokens.
- **UI language and résumé language are independent.** Use `tx` for interface copy and `txIn` for résumé content; never translate language autonyms (`"简体中文"`, `"English"`).
- **Look up messages when rendered, never at module load** (language changes live). Formatters (`formatDay`, `relativeTime`, `formatMonth`) take `language` and `now = Date.now()` explicitly so tests can pin both.

See tests for behavioral verification:
- [language and time format](../../src/i18n/index.test.ts)
- [app-level behavior and layout](../../src/app.test.tsx)
- [visual tour](../../src/dev/tour.test.tsx)

## Design tokens (`theme.json`, `nsh.json`, `src/ui/`)

- **Colors and surfaces**: use semantic tokens from `theme.json` (`bg-*`, `text-*`, `border-*`), never raw hex values in screens. Define every new token in both `light` and `dark`.
  - Surface hierarchy (back to front): `background` / `home-background` (window canvas) → `sidebar` (persistent panels) → `card` / `surface` (elevated containers and controls) → `well` / `well-muted` (recessed tracks and wells); `segment-track` / `segment` / `segment-border` give segmented controls distinct track-to-thumb separation in both themes.
  - Text contrast tiers: `foreground` → `soft-foreground` → `muted-foreground` → `faint-foreground`.
  - Semantic accents: `primary` (main emphasis), `secondary` / `muted` / `accent` (quiet fills and hover states), `destructive` / `success` / `info` (status and feedback), `ring` (focus), plus `border` / `card-border` / `input`.
  - `paper-*` and `sheet-*` tokens belong exclusively to the résumé page canvas and template previews so paper stays decoupled from the app theme ([D4](../DECISION.md#d4--dark-paper-is-a-remap-on-screen-only)).
- **Shape and elevation**: follow a consistent border-radius scale instead of ad-hoc pixel values:
  - Controls, buttons, inputs and toolbar items: `--radius` (`6px` in `theme.json`, via `rounded-(--radius)` or `rounded-md`).
  - Menus, popovers and compact floating panels: `rounded-lg` (`8px`).
  - Cards, sheets and dialog containers: `14px` / `rounded-xl` (matching `Card`).
  - Pills, tabs, badges, toggles and circular avatars: `rounded-full`.
  - Shadows come strictly from `tailwind.shadow` in `nsh.json` (`card`, `card-hover`, `floating`, `menu`, `sheet`, `dialog`, `toast`, `paper`).
- **Typography, icons and motion**:
  - App UI uses `Inter` (`font-sans`, registered via `src/ui/fonts.ts`), scaled by role: `15px` semibold for screen headings (`Heading` in `src/ui/typography.tsx`), `13px` for rows, `12px`–`12.5px` for controls, `11px` for captions. Add a preset in `typography.tsx` when multiple screens share a role.
  - Icons are Lucide SVGs only, stored in `assets/icons/` and mapped in `src/ui/icon.tsx`.
  - Motion durations and springs come from `src/ui/motion.ts` (`fast`, `base`, `slow`, `spring`, `fold`, `layoutSpring`, `feedback`, `easeOutCurve`, `easeDrawerCurve`, `popupMotion`).

## Component kit and messages (`src/ui/`, `src/i18n/`)

- Keep at most one filled `primary` action per screen. Every icon-only control carries an accessible label and tooltip.
- Any displayed `shortcut` label (`⌘N`, via `keymap.label`) must actually be bound in its scope ([D15](../DECISION.md#d15--the-keys-a-menu-shows-are-bound-the-shell-s-for-the-app-the-editor-s-for-a-r-sum)).
- Remove unused kit exports, icon files/entries and message keys together with their last caller.
- `src/i18n/zh-CN.ts` is the source of `MessageKey` and `en.ts` is typed against it ([D6](../DECISION.md#d6--simplified-chinese-is-the-source-of-every-message)); interpolate with `%{name}`.

## Breaks when

- A token is added to `light` and not to `dark`, or a screen hardcodes a color, radius or duration outside tokens/presets.
- A caller's `class` restyles a kit component instead of only laying it out.
- A second filled `primary` action shares a screen with the first.
- An icon SVG lands in `assets/icons/` without a mapping in `src/ui/icon.tsx`, or a dead key/icon/export is left behind.
- A `shortcut` label is shown without a matching `keymap.bind`, or `tx()` is called at module scope or in a component body.
- A date/time is formatted with `toLocaleDateString` or ignores explicit `language` / `now`.

## When to update

- Color, surface, radius, shadow, typography or motion tokens/scales change.
- Component-kit boundaries or `nsh/base` wrapping rules change.
- Key naming, placeholder syntax or language/formatting conventions change.
