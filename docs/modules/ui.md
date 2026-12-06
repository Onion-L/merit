# ui

The interface: the component kit screens are built with, the design it is styled from, and the app's words in the user's language. Starts at `src/ui/index.ts`, which lists what the kit exports; the words start at `src/i18n/zh-CN.ts`.

## Rules of the module

- **Each component wraps an `nsh/base` element or a primitive.** `nsh/base` owns the behavior (press, keyboard, focus, the modal state) and the kit owns the look (D7).
- **Screens build from the kit**, through `src/ui` or the component's own file. `nsh/base` is imported outside `src/ui/` only where the kit has no wrapper (`TitleBar`, `Collapsible`, `Select`), or for a press target dressed with `buttonLook()`.
- **A component takes a `variant`, a `size`, states and slots, and its look from the tokens.** A caller's `class` adds layout; it does not restyle the component.
- **The UI's language and the résumé's language are different things** (REQ-01). The interface follows the user's choice; a résumé's own dates follow its own text. `tx` asks in the first, `txIn` in the second.
- **A language's name is never translated.** "简体中文" and "English" are written as they are, because a language's name is how its speakers find it.

## The kit (`src/ui/`)

`button.tsx`, `field.tsx`, `tabs.tsx`, `menu.tsx`, `dialog.tsx`, `toast.tsx`, `surface.tsx`, `misc.tsx` and `icon.tsx`, exported through `index.ts`.

- **A labeled action is a `Button`; an icon-only one is an `IconButton`.** Both wrap `nsh/base`'s press target, which owns press, keyboard, focus and accessibility. A screen has one filled `primary` action; the others are `secondary`, `outline` or `ghost`. An `IconButton` may be `selected` (lit, as a tool is for a selection it is on about — a mark's tool where any of the selection is in the mark, as a press then takes the mark off it, L56), and takes a `tooltip`, an accessibility `label` and a `hint` that says what a press does to the selection.
- **A press target of your own wraps `nsh/base`'s `Button` and dresses it with `buttonLook(variant, size)`**: a menu's trigger, a tab that acts, the portrait in the editor's basics.
- **A menu's trigger that is an icon alone shows the icon it was given** (`icon`, or an ellipsis when it names none) and says its label to the pointer that rests on it. Every tooltip of the app has `TextTooltip`'s look, in `button.tsx`.
- **A `shortcut` is a label, and what it names is bound.** On a menu item and an `IconButton` it shows the keys as `keymap.label` writes them (`⌘N`, not `mod+n`). The app binds keys itself, with `keymap.bind`: the shell binds the app's (new, import, settings; D15), `src/editor/Editor.tsx` each résumé's, and a rich field its own while it has the focus (`screens.md`). A key shown and not bound is a promise the app does not keep.
- **Icons are Lucide, one family, and each is shown somewhere.** An icon is an SVG in `assets/icons/` and a line in the table in `icon.tsx`; the two change together, and an icon nothing shows is not kept. An icon takes its color from its context through `tint-*` classes.
- **A screen's heading is `Heading`**, the one text preset in `typography.tsx`. The rest of a screen's text is set where it is, in the design's sizes (15 for a heading, 13 for a row, 12 for a control, 11 for a caption); a preset is added when more than one screen shares a role.
- **The kit exports what screens use.** A component, a type or a message nothing calls is removed with what called it, not left in `src/ui/index.ts`: a kit half of which is unused is two kits, one of them wrong.
- **`Dialog`, `confirm()` and `choose()`** wrap `nsh/base`'s dialog, which owns the modal state, the focus and Escape. A question with two answers is `confirm()`; with three it is `choose()`, whose third (`asideLabel`) stands apart at the left — the way out that neither confirms nor goes back, as 不保存 stands between 保存 and 取消. The answer is a promise.
- **A toast says how something went**, briefly, at the bottom of the window, and can carry the one action that follows from it: undoing what was just done.
- **The events are `onPress`, `onOpenChange`, `onSelect` and `onChange`**; the attributes are `class` and `testID`. A drag is the one other: a pan on a view (`onPanStart`, `onPanEnd`) and, around it, the pointer's moves (`onMouseMove`), as a section's title is dragged.

## Design: tokens, type, motion and width

`theme.json` holds the tokens; `tailwind.shadow` in `nsh.json` the shadows; the rest is in `src/ui/`: `typography.tsx`, `motion.ts`, `fonts.ts`, `scroll.ts` and `window.ts`.

- **A color is a token.** `theme.json` holds them as CSS variables, in `theme`, `light` and `dark`; screens use the classes they back (`bg-surface`, `text-muted-foreground`, `border-border`). Every token has a value in both appearances. The résumé page is the exception on purpose: it is set in the print palette of `src/layout/document.ts`, because a page must not follow the app's theme.
- **A shadow is a token too**: one of the eight under `tailwind.shadow` in `nsh.json` (`shadow-card`, `shadow-menu`, `shadow-sheet`, and so on).
- **Inter is the app's font.** `fonts.ts` registers it for its side effect before the first frame, and `font-sans` names it.
- **Motion comes from `motion.ts`.** `fast`, `base` and `slow` are milliseconds; `spring` is for popups and sheets; `fold` is for a section that folds, which stops where it is going and does not overshoot; `feedback` and `opening` are transition classes. Nothing picks a duration of its own.
- **The window's width is read, not inferred from classes.** `viewport()` is `wide` from 1280 points, `medium` from 1024 and `compact` below. `responsive(wide, medium, compact)` picks a value. The width is still read rather than taken from NSH's breakpoint classes (`md:`, `lg:`): until 0.7.2 they followed the window on the web and not on macOS (L4), and the app's breaks are its own.
- **The window is 1024 × 680 at its smallest and 1440 × 900 by default** (`nsh.json`). Below `medium`, the editor's panels come forward as sheets.

## Messages (`src/i18n/`)

`zh-CN.ts` and `en.ts` are the dictionaries. `installTranslations`, `tx`, `txIn`, `moduleTitle`, `moduleTitleIn`, `sectionTitleIn`, `templateName` and `templateDescription` are at the top of `src/i18n/index.ts`.

- **Simplified Chinese is the source of the keys** (D6). `MessageKey` is derived from `zh`, and `en` is typed `Record<MessageKey, string>`, so a key missing on either side fails `nsh check`. A key is added to both files, in the same change, and leaves them both with what said it: `nsh check` cannot see a key nobody asks for. `moduleKeys` and `templateMessages` are typed against `ModuleKey` and `TemplateId`, so a section or a template without its messages fails the check too.
- **Keys are named by where they are used**: `common.*`, `library.*`, `editor.*`, `field.*`, `module.*`, `import.*`, `tab.*`, `status.*`, `time.*`.
- **A placeholder is `%{name}`**, and its value is passed as `{ name }`.
- **A message is looked up when it is drawn, never while a module loads.** The language can change while the app runs, and a string read at module scope keeps the language the app started in. So a list of labels is a function (`const items = () => [...]`), and `tx` is called inside JSX expressions.
- **`txIn(language, key)`** asks in one language in particular: a résumé's own, for its section titles and its dates. `moduleTitle` is a section's name in the language shown; `moduleTitleIn` in the résumé's; `sectionTitleIn` as the résumé prints it, the name its user gave it where there is one.

## Formats that follow a language

`formatDay`, `relativeTime` and `deviceLanguage` in `src/i18n/index.ts`; `formatMonth` and `dateStyleOf` in `src/domain/resume.ts`; `toMarkdown(resume, language)` in `src/platform/markdown.ts`.

- **A format takes its language as an argument**, and the current time too when it needs one (`now = Date.now()`), so a test can pin both.
- **The device's language is decided once, by `deviceLanguage()`**: any Chinese variant is `zh`, everything else is `en`.
- **A résumé's dates follow its own text, not the UI.** `dateStyleOf` reads the name, the title, the summary and the work entries: with a Chinese character anywhere, dates are written as Chinese writes them (`2024.6`); otherwise as English does (`Jun 2024`).
- **A day drops its year when it is this year's**, in both languages.
- **`relativeTime` steps through just now, minutes, hours, yesterday and days, then a date.** Each step is its own message key.

## Breaks when

- An icon file lands in `assets/icons/` without its line in `icon.tsx`: `IconName` has no word for it.
- An icon-only trigger names no icon where its menu differs from its neighbors': it shows the ellipsis, and a way to start something reads as "more".
- A second filled `primary` action shares a screen with the first.
- A screen builds a dialog of its own to offer a third answer: `choose()` has it, and a second host answers one question twice.
- A key is shown on a control and never bound: the user presses it and nothing happens.
- A tool of a selection is `selected` for what a press would put on, not for what the selection already has: it says on where a press turns something off, the other way from what its lit look promises.
- A mark's tool is lit only where all of the selection is in the mark: over a selection bold in part it is unlit, and a press takes the bold off all the same (L56).
- A toolbar of icons has a tool with no tooltip and no `hint`: whoever does not know the icon has nothing to read.
- A toolbar of icons stands where a reader would look for words: beside the field it works on it is the way of every editor, and nowhere else.
- A tooltip shows a key as `keymap` writes it (`mod+n`) instead of as the keyboard does (`⌘N`).
- A control a test looks for has no `testID`.
- A component is styled from outside: a caller's `class` that restyles it makes two screens disagree.
- A message key is kept after what said it is gone: it is translated ever after, for nothing.
- A `md:` or `lg:` class decides a layout: right in a browser, stuck at one width on the Mac.
- A color is typed into a screen, or a token is added to `light` and not to `dark`.
- An animation picks its own duration, and the app stops feeling like one hand.
- A key is added to one dictionary alone: `nsh check` stops it.
- `tx()` is called in a component's body or at the top level of a module: the words do not follow a language switch.
- A user-facing string is typed directly into a component. `nsh check` cannot see these; they are found by searching.
- A date is formatted with `toLocaleDateString` or by hand: the two languages drift apart, and `src/i18n/index.test.ts` no longer covers it.
- A format reads the UI language for something that goes on the résumé's page.
- A control that comes with the pointer has no way to show for the keyboard's focus: the keyboard reaches what it cannot see.

## When to update

- A family of components is added or removed; a variant, the one-primary rule or the icon family changes.
- A token, a text preset, a motion preset or a breakpoint is added, removed or renamed.
- The placeholder syntax, the key naming or the number of languages changes.
- A format, a step of `relativeTime`, or the way the device's language is decided changes.
