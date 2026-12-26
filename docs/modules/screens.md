# Screens

## Keeping the user's place

A writer should be able to move between the library and several résumés, resize the window and resume an edit without losing their place. Keep each document's view state independent of the panels that happen to be visible. Keep temporary browsing choices local to the library.

Preserve a usable drag region and access to essential actions in narrow windows. Check long names, many tabs, empty documents and both interface languages. A preview selection must lead back to the correct content, even after a move or page break.

## Commands and feedback

- Give each dialog a single owner. Keep application commands available across screens and document commands scoped to the active résumé. Respect the focused field's selection and input method.
- Route changes through the same editing and saving rules regardless of how the user invokes them. Preserve focus and selection when a toolbar acts on text.
- Keep common fields consistent. Provide an alternative to hover for essential actions. Make drag targets and the result of a move clear.
- Make destructive actions recognizable. When offering a way to restore a deletion, preserve edits made after the deletion. Report failure without claiming success.

## Leaving a document

Distinguish switching tabs, closing a document, closing a window and quitting. Keep the user in control of unsaved work and protect it on normal exit. Test cancellation, failed saves and reopening alongside the successful path.

See the [storage rules](resume.md) and [D14, D15, D18, D21 and D27](../DECISION.md).
